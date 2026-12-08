"use client";

import type { User } from "firebase/auth";
import { useEffect, useState } from "react";
import { fetchMyGames, saveMyGames } from "@/lib/api-client";
import { GAMES, PICKS_REQUIRED } from "@/lib/games";
import { CheckIcon, SpinnerIcon } from "./icons";

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** Team-building vote: tick any 3 activities. Picks can be changed any time. */
export function GamesVote({ user }: { user: User }) {
  /** undefined = loading, null = not voted yet */
  const [saved, setSaved] = useState<string[] | null | undefined>(undefined);
  const [picks, setPicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMyGames(user).then(
      (p) => {
        if (cancelled) return;
        setSaved(p);
        setPicks(p ?? []);
      },
      (err: Error) => {
        if (cancelled) return;
        setSaved(null);
        setError(err.message);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [user]);

  const full = picks.length >= PICKS_REQUIRED;
  const unchanged = !!saved && sameSet(saved, picks);
  const canSave = picks.length === PICKS_REQUIRED && !unchanged && !busy;

  function toggle(id: string) {
    setError(null);
    setPicks((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : current.length < PICKS_REQUIRED ? [...current, id] : current,
    );
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const result = await saveMyGames(user, picks);
      setSaved(result);
      setPicks(result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="games-heading" className="mt-8 border-t-2 border-dashed border-pine-100 pt-6">
      <h2 id="games-heading" className="font-display text-xl font-semibold text-ink">
        Team building: pick your top {PICKS_REQUIRED}
      </h2>
      <p className="mt-1 text-ink-muted">Which activities would you most like to do? Tick any {PICKS_REQUIRED}.</p>

      {saved === undefined ? (
        <div className="flex justify-center py-8">
          <SpinnerIcon className="h-8 w-8 text-pine-600" />
        </div>
      ) : (
        <>
          <fieldset className="mt-4">
            <legend className="sr-only">Pick {PICKS_REQUIRED} activities</legend>
            <div className="grid gap-2">
              {GAMES.map((game) => {
                const on = picks.includes(game.id);
                const disabled = busy || (!on && full);
                return (
                  <label
                    key={game.id}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 transition-colors duration-200 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-500 ${
                      on ? "border-pine-600 bg-pine-50" : "border-pine-100 bg-white"
                    } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-pine-500"}`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      disabled={disabled}
                      onChange={() => toggle(game.id)}
                    />
                    <span
                      aria-hidden
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
                        on ? "border-pine-600 bg-pine-600 text-white" : "border-pine-100 bg-white"
                      }`}
                    >
                      {on && <CheckIcon className="h-4 w-4" />}
                    </span>
                    <span className="font-semibold text-ink">{game.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <p aria-live="polite" className="mt-3 text-sm font-bold text-ink-muted">
            {picks.length} of {PICKS_REQUIRED} picked
          </p>

          {error && (
            <p role="alert" className="mt-3 rounded-2xl bg-cranberry-50 p-3 font-semibold text-cranberry-700">
              {error}
            </p>
          )}
          {unchanged && !error && (
            <p role="status" className="mt-3 flex items-center gap-2 rounded-2xl bg-pine-100 p-3 font-semibold text-pine-800">
              <CheckIcon className="h-5 w-5 shrink-0" /> Saved. You can change your picks any time.
            </p>
          )}

          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="mt-4 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-pine-700 font-display text-lg font-semibold text-white shadow-button transition-colors duration-200 hover:bg-pine-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold-500 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && <SpinnerIcon className="h-5 w-5" />}
            {unchanged ? "Picks saved" : saved ? "Save my new picks" : "Save my picks"}
          </button>
        </>
      )}
    </section>
  );
}
