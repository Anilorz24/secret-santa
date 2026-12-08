"use client";

import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminStatus,
  fetchGameResults,
  fetchPairings,
  fetchParticipants,
  runAdminAction,
  type AdminAction,
  type GameResults,
  type Pairing,
  type ParticipantStatus,
} from "@/lib/api-client";
import { clientAuth } from "@/lib/firebase-client";
import { ADMIN_NAMES, getParticipant, idFromEmail, isAdminId } from "@/lib/participants";
import {
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  LogOutIcon,
  SparkleIcon,
  SpinnerIcon,
} from "./icons";
import { PasswordForm } from "./PasswordForm";

type DangerAction = "resetDraw" | "resetEverything";

const DANGER: Record<DangerAction, { label: string; detail: string }> = {
  resetDraw: {
    label: "Reset all draws",
    detail: "Clears every match. Everyone keeps their login and must draw again.",
  },
  resetEverything: {
    label: "Reset everything",
    detail: `Clears every match and deletes every login except the organizers' (${ADMIN_NAMES}). Use after testing, before the real event.`,
  },
};

const alertBox = "rounded-2xl bg-cranberry-50 p-3 font-semibold text-cranberry-700";
const linkButton =
  "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 font-bold text-pine-700 transition-colors duration-200 hover:bg-pine-50 focus-visible:outline-3 focus-visible:outline-gold-500";

export function AdminPanel() {
  /** undefined = still checking for a saved session */
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [organizers, setOrganizers] = useState<ParticipantStatus[] | null>(null);
  const [picked, setPicked] = useState<ParticipantStatus | null>(null);
  const [rows, setRows] = useState<ParticipantStatus[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<DangerAction | null>(null);
  const [confirmText, setConfirmText] = useState("");
  /** null = hidden; organizers reveal the matches on purpose */
  const [pairings, setPairings] = useState<Pairing[] | null>(null);
  const [loadingPairings, setLoadingPairings] = useState(false);
  const [games, setGames] = useState<GameResults | null>(null);
  const [loadingGames, setLoadingGames] = useState(false);

  const loadOrganizers = useCallback(
    () =>
      fetchParticipants().then(
        (list) => setOrganizers(list.filter((p) => isAdminId(p.id))),
        (err: Error) => setError(err.message),
      ),
    [],
  );

  const loadRows = useCallback(
    (u: User) =>
      fetchAdminStatus(u).then(
        (list) => setRows(list),
        (err: Error) => setError(err.message),
      ),
    [],
  );

  const loadGames = useCallback((u: User) => {
    setLoadingGames(true);
    return fetchGameResults(u)
      .then(
        (result) => setGames(result),
        (err: Error) => setError(err.message),
      )
      .finally(() => setLoadingGames(false));
  }, []);

  useEffect(() => {
    void loadOrganizers();
  }, [loadOrganizers]);

  useEffect(
    () =>
      onAuthStateChanged(clientAuth(), (next) => {
        setUser(next);
        setRows(null);
        setMessage(null);
        setError(null);
        setPicked(null);
        setPairings(null);
        setGames(null);
        if (next && isAdminId(idFromEmail(next.email))) {
          void loadRows(next);
          void loadGames(next);
        }
        if (!next) void loadOrganizers();
      }),
    [loadRows, loadGames, loadOrganizers],
  );

  async function run(action: AdminAction, busyId: string) {
    if (!user) return;
    setBusy(busyId);
    setMessage(null);
    setError(null);
    try {
      setMessage(await runAdminAction(user, action));
      setPairings(null); // matches may have changed; hide until revealed again
      await loadRows(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      setConfirming(null);
      setConfirmText("");
    }
  }

  async function showPairings() {
    if (!user) return;
    setLoadingPairings(true);
    setError(null);
    try {
      setPairings(await fetchPairings(user));
      await loadRows(user); // keep the "not drawn yet" list in step
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingPairings(false);
    }
  }

  // Still restoring a saved session
  if (user === undefined) {
    return (
      <div className="flex justify-center py-12">
        <SpinnerIcon className="h-10 w-10 text-pine-600" />
      </div>
    );
  }

  // Not logged in: organizers log in (or create their password) with their normal Secret Santa login
  if (!user) {
    if (picked) {
      return (
        <PasswordForm
          key={picked.id}
          participant={picked}
          onBack={() => setPicked(null)}
          onStatusChanged={loadOrganizers}
        />
      );
    }
    return (
      <section className="animate-fade-up">
        <h2 className="font-display text-2xl font-semibold text-ink">Organizer login</h2>
        <p className="mt-1 text-ink-muted">
          Only {ADMIN_NAMES} can open this page. Use your Secret Santa password, or create it if this is
          your first time.
        </p>
        {error && (
          <p role="alert" className={`mt-4 ${alertBox}`}>
            {error}
          </p>
        )}
        <ul className="mt-5 grid grid-cols-2 gap-3">
          {organizers === null && !error
            ? [0, 1].map((i) => <li key={i} className="h-16 animate-pulse rounded-2xl bg-pine-100/70" />)
            : organizers?.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(p)}
                    className="flex min-h-16 w-full cursor-pointer flex-col items-start justify-center rounded-2xl border-2 border-pine-100 bg-white px-4 py-2.5 text-left shadow-button transition-colors duration-200 hover:border-pine-500 hover:bg-pine-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold-500 active:translate-y-0.5 active:shadow-none"
                  >
                    <span className="font-display text-lg font-semibold text-ink">{p.name}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-ink-muted">
                      {p.registered ? (
                        <>
                          <LockIcon className="h-3.5 w-3.5" /> Registered
                        </>
                      ) : (
                        <>
                          <SparkleIcon className="h-3.5 w-3.5 text-gold-500" /> New
                        </>
                      )}
                    </span>
                  </button>
                </li>
              ))}
        </ul>
      </section>
    );
  }

  const me = getParticipant(idFromEmail(user.email) ?? "");

  // Logged in, but not an organizer
  if (!me || !isAdminId(me.id)) {
    return (
      <section className="space-y-4">
        <p role="alert" className={alertBox}>
          Only {ADMIN_NAMES} can open the organizer page. You&apos;re logged in as {me?.name ?? "someone else"}.
        </p>
        <button type="button" onClick={() => signOut(clientAuth())} className={linkButton}>
          <LogOutIcon className="h-4 w-4" /> Log out
        </button>
      </section>
    );
  }

  const registered = rows?.filter((r) => r.registered).length ?? 0;
  const drawn = rows?.filter((r) => r.hasDrawn).length ?? 0;
  const thirdPlaceVotes = games?.results[2]?.votes ?? 0;
  const tiedForThird = games?.tiedForThird
    ? games.results.filter((g) => g.votes === thirdPlaceVotes).map((g) => g.name)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-ink-muted">
          Organizer: <span className="font-display text-xl font-semibold text-ink">{me.name}</span>
        </p>
        <button type="button" onClick={() => signOut(clientAuth())} className={linkButton}>
          <LogOutIcon className="h-4 w-4" /> Log out
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        {(
          [
            ["People", rows?.length ?? 0],
            ["Registered", registered],
            ["Drawn", drawn],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-pine-50 p-3">
            <p className="font-display text-3xl font-semibold text-pine-800">{rows ? value : "–"}</p>
            <p className="text-sm font-bold text-ink-muted">{label}</p>
          </div>
        ))}
      </div>

      <p className="rounded-2xl bg-gold-100 p-3 text-sm text-ink">
        Matches stay hidden until you tap &quot;Show who got whom&quot; further down.
      </p>

      {message && (
        <p role="status" className="rounded-2xl bg-pine-100 p-3 font-semibold text-pine-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className={alertBox}>
          {error}
        </p>
      )}

      <div className="overflow-x-auto">
        {!rows && !error && (
          <div className="flex justify-center py-8">
            <SpinnerIcon className="h-8 w-8 text-pine-600" />
          </div>
        )}
        {rows && (
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-pine-100 text-sm text-ink-muted">
              <th className="py-2 pr-2 font-bold">Name</th>
              <th className="py-2 pr-2 font-bold">Registered</th>
              <th className="py-2 pr-2 font-bold">Drawn</th>
              <th className="py-2 font-bold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id} className="border-b border-pine-100/70">
                <td className="py-2 pr-2 font-semibold">
                  <span className="block">{r.name}</span>
                  {isAdminId(r.id) && (
                    <span className="mt-0.5 inline-block rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-ink">
                      Organizer
                    </span>
                  )}
                </td>
                <td className="py-2 pr-2">
                  {r.registered ? (
                    <>
                      <CheckIcon className="h-5 w-5 text-pine-600" />
                      <span className="sr-only">Yes</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2 pr-2">
                  {r.hasDrawn ? (
                    <>
                      <CheckIcon className="h-5 w-5 text-pine-600" />
                      <span className="sr-only">Yes</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2 text-right">
                  {r.registered && r.id !== me.id && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => run({ action: "resetLogin", id: r.id }, r.id)}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-2 text-sm font-bold text-cranberry-700 transition-colors duration-200 hover:bg-cranberry-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {busy === r.id && <SpinnerIcon className="h-4 w-4" />}
                      Reset<span className="sr-only"> login for {r.name}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
        <p className="mt-2 text-sm text-ink-muted">
          &quot;Reset&quot; clears someone&apos;s login so they can set a new password (forgot it, or someone else
          took their name). It logs them out right away, and their match is kept.
        </p>
      </div>

      <section aria-labelledby="pairings-heading" className="space-y-3 rounded-2xl border-2 border-pine-100 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="pairings-heading" className="font-display text-lg font-semibold text-pine-800">
            Who got whom
          </h2>
          {pairings && (
            <button type="button" onClick={() => setPairings(null)} className={linkButton}>
              <EyeOffIcon className="h-4 w-4" /> Hide
            </button>
          )}
        </div>

        {!pairings ? (
          <>
            <p className="text-sm text-ink-muted">
              Hidden so nobody sees it over your shoulder. Heads-up: this also shows who is gifting you.
            </p>
            <button
              type="button"
              onClick={showPairings}
              disabled={loadingPairings}
              className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-pine-700 px-4 font-display text-lg font-semibold text-white shadow-button transition-colors duration-200 hover:bg-pine-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingPairings ? <SpinnerIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
              Show who got whom
            </button>
          </>
        ) : pairings.length === 0 ? (
          <p className="text-ink-muted">Nobody has drawn yet.</p>
        ) : (
          <>
            <ul className="divide-y divide-pine-100/70">
              {pairings.map(({ giver, receiver }) => (
                <li key={giver.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2">
                  <span className="font-semibold text-ink">{giver.name}</span>
                  <ArrowRightIcon className="h-4 w-4 text-cranberry-600" />
                  <span className="sr-only"> is gifting </span>
                  <span className="font-display text-lg font-semibold text-cranberry-700">{receiver.name}</span>
                </li>
              ))}
            </ul>
            {rows && rows.some((r) => !r.hasDrawn) && (
              <p className="text-sm text-ink-muted">
                Not drawn yet:{" "}
                {rows
                  .filter((r) => !r.hasDrawn)
                  .map((r) => r.name)
                  .join(", ")}
              </p>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="games-results-heading" className="space-y-3 rounded-2xl border-2 border-pine-100 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="games-results-heading" className="font-display text-lg font-semibold text-pine-800">
            Team building vote
          </h2>
          <button
            type="button"
            onClick={() => void loadGames(user)}
            disabled={loadingGames}
            className={`${linkButton} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {loadingGames && <SpinnerIcon className="h-4 w-4" />}
            Refresh
          </button>
        </div>

        {!games ? (
          <div className="flex justify-center py-6">
            <SpinnerIcon className="h-8 w-8 text-pine-600" />
          </div>
        ) : (
          <>
            <p className="text-sm font-bold text-ink-muted">
              {games.voters} of {games.totalPeople} have voted
            </p>
            <ol className="space-y-2">
              {games.results.map((game, index) => {
                const top = index < 3 && game.votes > 0;
                const width = games.voters ? Math.round((game.votes / games.voters) * 100) : 0;
                return (
                  <li key={game.id} className={`rounded-xl p-2.5 ${top ? "bg-gold-100" : "bg-pine-50"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {game.name}
                        {top && (
                          <span className="ml-2 rounded-full bg-cranberry-600 px-2 py-0.5 text-xs font-bold text-white">
                            Top 3
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-display font-semibold text-pine-800">
                        {game.votes} {game.votes === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                    <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-pine-600" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
            {tiedForThird.length > 0 && (
              <p className="text-sm text-ink-muted">
                Tie for 3rd place: {tiedForThird.join(", ")} ({thirdPlaceVotes} votes each).
              </p>
            )}
            {games.voters === 0 && <p className="text-sm text-ink-muted">Nobody has voted yet.</p>}
          </>
        )}
      </section>

      <div className="space-y-3 rounded-2xl border-2 border-cranberry-50 p-4">
        <h2 className="font-display text-lg font-semibold text-cranberry-700">Danger zone</h2>
        {(Object.keys(DANGER) as DangerAction[]).map((action) =>
          confirming === action ? (
            <form
              key={action}
              onSubmit={(e) => {
                e.preventDefault();
                if (confirmText === "RESET") void run({ action }, action);
              }}
              className="space-y-2 rounded-xl bg-cranberry-50 p-3"
            >
              <label htmlFor={`confirm-${action}`} className="block text-sm font-semibold text-cranberry-700">
                {DANGER[action].detail} Type RESET to confirm.
              </label>
              <div className="flex gap-2">
                <input
                  id={`confirm-${action}`}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoFocus
                  autoComplete="off"
                  className="h-11 min-w-0 flex-1 rounded-xl border-2 border-cranberry-500/40 bg-white px-3 outline-none focus:border-cranberry-600"
                />
                <button
                  type="submit"
                  disabled={confirmText !== "RESET" || busy !== null}
                  className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-xl bg-cranberry-600 px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === action && <SpinnerIcon className="h-4 w-4" />}
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(null);
                    setConfirmText("");
                  }}
                  className="h-11 cursor-pointer rounded-xl px-3 font-bold text-ink-muted hover:bg-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div key={action} className="flex items-center justify-between gap-3">
              <p className="text-sm text-ink-muted">{DANGER[action].detail}</p>
              <button
                type="button"
                onClick={() => {
                  setConfirming(action);
                  setConfirmText("");
                }}
                className="min-h-11 shrink-0 cursor-pointer rounded-xl border-2 border-cranberry-600 px-3 text-sm font-bold text-cranberry-700 transition-colors duration-200 hover:bg-cranberry-50"
              >
                {DANGER[action].label}
              </button>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
