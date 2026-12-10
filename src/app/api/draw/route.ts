import { randomInt } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { connection } from "next/server";
import { errorResponse, requireParticipant } from "@/lib/auth-server";
import { DrawError, pickReceiver, type Pairs } from "@/lib/draw";
import { adminDb, drawStateRef } from "@/lib/firebase-admin";
import { FIXED_RECEIVERS, getParticipant, PARTICIPANT_IDS } from "@/lib/participants";
import { readPairs } from "@/lib/status";

const ABORTED = 10; // gRPC code Firestore uses for transaction contention

/**
 * If many people press "Draw" at the same instant, Firestore may abort some of the
 * competing transactions. An aborted transaction writes nothing, so retrying is safe.
 */
async function withContentionRetry<T>(fn: () => Promise<T>, attempts = 8): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const contention = (error as { code?: number }).code === ABORTED;
      if (!contention || attempt >= attempts) throw error;
      await new Promise((r) => setTimeout(r, randomInt(100, 400) * attempt));
    }
  }
}

function matchFor(receiverId: string | undefined) {
  const receiver = receiverId ? getParticipant(receiverId) : undefined;
  return receiver ? { id: receiver.id, name: receiver.name } : null;
}

/** My existing match, or null if I haven't drawn yet. */
export async function GET(request: Request) {
  await connection();
  try {
    const me = await requireParticipant(request);
    const pairs = await readPairs();
    return Response.json({ me, match: matchFor(pairs[me.id]) });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Draw my person. Runs in a transaction on the single draw/state document, so
 * simultaneous draws are serialized and nobody can be drawn twice.
 */
export async function POST(request: Request) {
  try {
    const me = await requireParticipant(request);
    const result = await withContentionRetry(() =>
      adminDb().runTransaction(
        async (tx) => {
          const ref = drawStateRef();
          const snap = await tx.get(ref);
          const pairs: Pairs = { ...((snap.data()?.pairs as Pairs | undefined) ?? {}) };

          if (pairs[me.id]) return { receiverId: pairs[me.id], fresh: false };

          const receiverId = pickReceiver(me.id, PARTICIPANT_IDS, pairs, randomInt, FIXED_RECEIVERS);
          pairs[me.id] = receiverId;
          tx.set(ref, { pairs, updatedAt: FieldValue.serverTimestamp() });
          return { receiverId, fresh: true };
        },
        { maxAttempts: 10 },
      ),
    );

    return Response.json({ me, match: matchFor(result.receiverId), fresh: result.fresh });
  } catch (error) {
    if (error instanceof DrawError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    return errorResponse(error);
  }
}
