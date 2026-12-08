"use client";

import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import {
  drawMyMatch,
  fetchMyMatch,
  fetchParticipants,
  type Match,
  type ParticipantStatus,
} from "@/lib/api-client";
import { clientAuth } from "@/lib/firebase-client";
import Link from "next/link";
import { getParticipant, idFromEmail, isAdminId, PARTICIPANTS } from "@/lib/participants";
import { DrawReveal, MatchCard } from "./DrawReveal";
import { GamesVote } from "./GamesVote";
import { LogOutIcon, SpinnerIcon } from "./icons";
import { NamePicker } from "./NamePicker";
import { PasswordForm } from "./PasswordForm";

export function SecretSantaApp() {
  /** undefined = still checking for a saved session */
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [participants, setParticipants] = useState<ParticipantStatus[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [picked, setPicked] = useState<ParticipantStatus | null>(null);
  /** undefined = loading, null = not drawn yet */
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const loadParticipants = useCallback(
    () =>
      fetchParticipants().then(
        (list) => {
          setParticipants(list);
          setListError(null);
        },
        (err: unknown) =>
          setListError(err instanceof Error ? err.message : "Couldn't load the names."),
      ),
    [],
  );

  useEffect(() => {
    void loadParticipants();
  }, [loadParticipants]);

  useEffect(
    () =>
      onAuthStateChanged(clientAuth(), (next) => {
        setUser(next);
        setMatch(undefined);
        setMatchError(null);
        setCelebrate(false);
        if (next) void loadParticipants();
      }),
    [loadParticipants],
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchMyMatch(user)
      .then((m) => !cancelled && setMatch(m))
      .catch((err: Error) => !cancelled && setMatchError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function logOut() {
    await signOut(clientAuth());
    setPicked(null);
  }

  const me = user ? getParticipant(idFromEmail(user.email) ?? "") : undefined;
  const drawnCount = participants?.filter((p) => p.hasDrawn).length ?? 0;

  let content: React.ReactNode;
  if (user === undefined) {
    content = (
      <div className="flex justify-center py-16">
        <SpinnerIcon className="h-10 w-10 text-pine-600" />
      </div>
    );
  } else if (!user) {
    content = picked ? (
      <PasswordForm
        key={picked.id}
        participant={picked}
        onBack={() => setPicked(null)}
        onStatusChanged={loadParticipants}
      />
    ) : (
      <NamePicker
        participants={participants}
        error={listError}
        onPick={setPicked}
        onRetry={loadParticipants}
      />
    );
  } else {
    content = (
      <section className="animate-fade-up">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="text-ink-muted">
            Hi <span className="font-display text-xl font-semibold text-ink">{me?.name ?? "there"}</span>
          </p>
          <button
            type="button"
            onClick={logOut}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 font-bold text-pine-700 transition-colors duration-200 hover:bg-pine-50 focus-visible:outline-3 focus-visible:outline-gold-500"
          >
            <LogOutIcon className="h-4 w-4" /> Log out
          </button>
        </div>

        {!me ? (
          <p role="alert" className="rounded-2xl bg-cranberry-50 p-4 text-cranberry-700">
            This account isn&apos;t on the Secret Santa list. Please log out and pick your name.
          </p>
        ) : matchError ? (
          <p role="alert" className="rounded-2xl bg-cranberry-50 p-4 text-cranberry-700">
            {matchError}
          </p>
        ) : match === undefined ? (
          <div className="flex justify-center py-12">
            <SpinnerIcon className="h-10 w-10 text-pine-600" />
          </div>
        ) : match ? (
          <MatchCard match={match} celebrate={celebrate} />
        ) : (
          <DrawReveal
            selfId={me.id}
            onDraw={() => drawMyMatch(user)}
            onDrawn={(m) => {
              setCelebrate(true);
              setMatch(m);
              void loadParticipants();
            }}
          />
        )}

        {me && <GamesVote key={user.uid} user={user} />}

        {me && isAdminId(me.id) && (
          <Link
            href="/admin"
            className="mt-6 flex min-h-11 items-center justify-center rounded-xl font-bold text-pine-700 underline underline-offset-2 transition-colors duration-200 hover:bg-pine-50 focus-visible:outline-3 focus-visible:outline-gold-500"
          >
            Open organizer page
          </Link>
        )}
      </section>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-10 pt-8 sm:pt-14">
      <header className="text-center">
        <p className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-pine-100 ring-1 ring-white/15">
          EzyAgric
        </p>
        <h1 className="mt-3 font-display text-5xl font-bold text-gold-400 drop-shadow-sm sm:text-6xl">
          Secret Santa
        </h1>
        <p className="mt-2 text-lg text-pine-100">Pick your name. Draw your person. Keep it secret.</p>
      </header>

      <div className="mt-8 rounded-[28px] bg-cream p-5 shadow-clay sm:p-7">{content}</div>

      <footer className="mt-6 space-y-1 text-center text-sm text-pine-100/90">
        {participants && (
          <p className="font-bold">
            {drawnCount} of {PARTICIPANTS.length} have drawn
          </p>
        )}
        <p>Nobody draws themselves. Everyone gives one gift and gets one gift.</p>
      </footer>
    </main>
  );
}
