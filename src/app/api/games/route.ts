import { FieldValue } from "firebase-admin/firestore";
import { connection } from "next/server";
import { errorResponse, requireParticipant } from "@/lib/auth-server";
import { gameVotesRef } from "@/lib/firebase-admin";
import { GameVoteError, validatePicks } from "@/lib/games";

/** My team-building picks, or null if I haven't voted yet. */
export async function GET(request: Request) {
  await connection();
  try {
    const me = await requireParticipant(request);
    const votes = (await gameVotesRef().get()).data()?.votes as Record<string, string[]> | undefined;
    return Response.json({ picks: votes?.[me.id] ?? null });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Save (or change) my 3 picks. Only my own entry is written, so other votes are never touched. */
export async function POST(request: Request) {
  try {
    const me = await requireParticipant(request);
    const body = (await request.json().catch(() => null)) as { picks?: unknown } | null;
    const picks = validatePicks(body?.picks);
    await gameVotesRef().set({ votes: { [me.id]: picks }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return Response.json({ picks });
  } catch (error) {
    if (error instanceof GameVoteError) return Response.json({ error: error.message }, { status: 400 });
    return errorResponse(error);
  }
}
