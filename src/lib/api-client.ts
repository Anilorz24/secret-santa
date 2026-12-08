"use client";

import { signOut, type User } from "firebase/auth";
import { clientAuth } from "./firebase-client";

export type ParticipantStatus = {
  id: string;
  name: string;
  registered: boolean;
  hasDrawn: boolean;
};

export type Match = { id: string; name: string };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const body = await res.json().catch(() => ({}));
  // The server rejected the session (e.g. the organizer reset this login): sign out locally too.
  if (res.status === 401 && clientAuth().currentUser) void signOut(clientAuth());
  if (!res.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body as T;
}

async function authHeaders(user: User): Promise<HeadersInit> {
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

export async function fetchParticipants(): Promise<ParticipantStatus[]> {
  const { participants } = await request<{ participants: ParticipantStatus[] }>("/api/participants");
  return participants;
}

export async function fetchMyMatch(user: User): Promise<Match | null> {
  const { match } = await request<{ match: Match | null }>("/api/draw", {
    headers: await authHeaders(user),
  });
  return match;
}

export async function fetchAdminStatus(user: User): Promise<ParticipantStatus[]> {
  const { participants } = await request<{ participants: ParticipantStatus[] }>("/api/admin", {
    headers: await authHeaders(user),
  });
  return participants;
}

export type Pairing = { giver: Match; receiver: Match };

export async function fetchPairings(user: User): Promise<Pairing[]> {
  const { pairings } = await request<{ pairings: Pairing[] }>("/api/admin/pairings", {
    headers: await authHeaders(user),
  });
  return pairings;
}

export async function fetchMyGames(user: User): Promise<string[] | null> {
  const { picks } = await request<{ picks: string[] | null }>("/api/games", { headers: await authHeaders(user) });
  return picks;
}

export async function saveMyGames(user: User, picks: string[]): Promise<string[]> {
  const { picks: saved } = await request<{ picks: string[] }>("/api/games", {
    method: "POST",
    headers: { ...(await authHeaders(user)), "Content-Type": "application/json" },
    body: JSON.stringify({ picks }),
  });
  return saved;
}

export type GameResults = {
  voters: number;
  totalPeople: number;
  results: { id: string; name: string; votes: number }[];
  tiedForThird: boolean;
};

export async function fetchGameResults(user: User): Promise<GameResults> {
  return request<GameResults>("/api/admin/games", { headers: await authHeaders(user) });
}

export type AdminAction = { action: "resetLogin"; id: string } | { action: "resetDraw" } | { action: "resetEverything" };

export async function runAdminAction(user: User, action: AdminAction): Promise<string> {
  const { message } = await request<{ message: string }>("/api/admin", {
    method: "POST",
    headers: { ...(await authHeaders(user)), "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  return message;
}

export async function drawMyMatch(user: User): Promise<Match> {
  const { match } = await request<{ match: Match }>("/api/draw", {
    method: "POST",
    headers: await authHeaders(user),
  });
  return match;
}
