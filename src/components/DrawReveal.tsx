"use client";

import { useState } from "react";
import type { Match } from "@/lib/api-client";
import { PARTICIPANTS } from "@/lib/participants";
import { Confetti } from "./Confetti";
import { GiftIcon, SpinnerIcon } from "./icons";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Outcome = { ok: true; match: Match } | { ok: false; message: string };

type DrawProps = {
  selfId: string;
  onDraw: () => Promise<Match>;
  onDrawn: (match: Match) => void;
};

/** The "Draw my person" button and the slot-machine shuffle while the server picks. */
export function DrawReveal({ selfId, onDraw, onDrawn }: DrawProps) {
  const [spinning, setSpinning] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setSpinning(true);
    setError(null);

    // Ask the server right away; the shuffle runs while it answers.
    const outcome: Promise<Outcome> = onDraw().then(
      (match) => ({ ok: true, match }),
      (err: unknown) => ({ ok: false, message: err instanceof Error ? err.message : "Draw failed." }),
    );

    // The shuffle only cycles through the public name list (minus you), so it reveals nothing.
    const pool = PARTICIPANTS.filter((p) => p.id !== selfId).map((p) => p.name);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion) {
      let delay = 50;
      let index = Math.floor(Math.random() * pool.length);
      for (let step = 0; step < 18; step++) {
        setShown(pool[index++ % pool.length]);
        await sleep(delay);
        delay *= 1.14;
      }
    }

    const result = await outcome;
    if (result.ok) {
      onDrawn(result.match);
    } else {
      setError(result.message);
      setSpinning(false);
      setShown(null);
    }
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div
        className={`flex h-36 w-full items-center justify-center rounded-3xl border-2 border-dashed ${
          spinning ? "border-gold-500 bg-gold-100" : "border-pine-100 bg-pine-50"
        } transition-colors duration-200`}
        aria-live="polite"
      >
        {spinning && shown ? (
          <span className="font-display text-4xl font-semibold text-pine-800">{shown}</span>
        ) : spinning ? (
          <SpinnerIcon className="h-10 w-10 text-pine-600" />
        ) : (
          <GiftIcon className="h-16 w-16 text-cranberry-600" />
        )}
      </div>

      <p className="mt-5 text-ink-muted">
        {spinning ? "Shaking the gift box…" : "Ready to find out who you're gifting?"}
      </p>

      {error && (
        <p role="alert" className="mt-3 w-full rounded-2xl bg-cranberry-50 p-3 font-semibold text-cranberry-700">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={start}
        disabled={spinning}
        className="mt-5 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-cranberry-600 font-display text-lg font-semibold text-white shadow-button transition-colors duration-200 hover:bg-cranberry-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold-500 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GiftIcon className="h-5 w-5" />
        {spinning ? "Drawing…" : "Draw my person"}
      </button>
    </div>
  );
}

type MatchProps = { match: Match; celebrate: boolean };

/** Shows the person you are gifting. Confetti only right after a fresh draw. */
export function MatchCard({ match, celebrate }: MatchProps) {
  return (
    <div className="flex flex-col items-center text-center">
      {celebrate && <Confetti />}
      <p className="font-bold uppercase tracking-widest text-pine-700">You are gifting</p>
      <div className="mt-3 w-full animate-pop rounded-3xl bg-gradient-to-br from-cranberry-600 to-cranberry-700 px-6 py-8 text-white shadow-clay">
        <GiftIcon className="mx-auto h-10 w-10 text-gold-400" />
        <p className="mt-2 font-display text-5xl font-semibold leading-tight break-words">{match.name}</p>
      </div>
      <p className="mt-5 text-ink-muted">
        Shh, keep it secret! Your match is saved, so you can log in any time to check again.
      </p>
    </div>
  );
}
