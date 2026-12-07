import "server-only";
import type { Pairs } from "./draw";
import { adminAuth, drawStateRef } from "./firebase-admin";
import { emailFor, PARTICIPANTS } from "./participants";

export type ParticipantStatus = {
  id: string;
  name: string;
  registered: boolean;
  hasDrawn: boolean;
};

export async function readPairs(): Promise<Pairs> {
  const snap = await drawStateRef().get();
  return (snap.data()?.pairs as Pairs | undefined) ?? {};
}

/** Who has registered and who has drawn. Never includes who drew whom. */
export async function getStatus(): Promise<ParticipantStatus[]> {
  const [users, pairs] = await Promise.all([
    adminAuth().getUsers(PARTICIPANTS.map((p) => ({ email: emailFor(p.id) }))),
    readPairs(),
  ]);
  const registeredEmails = new Set(users.users.map((u) => u.email?.toLowerCase()));
  return PARTICIPANTS.map((p) => ({
    id: p.id,
    name: p.name,
    registered: registeredEmails.has(emailFor(p.id)),
    hasDrawn: p.id in pairs,
  }));
}
