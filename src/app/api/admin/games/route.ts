import { connection } from "next/server";
import { errorResponse, requireAdmin } from "@/lib/auth-server";
import { gameVotesRef } from "@/lib/firebase-admin";
import { tallyVotes } from "@/lib/games";
import { PARTICIPANTS } from "@/lib/participants";

/** Team-building vote totals. Organizers only; never says who picked what. */
export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    const votes = ((await gameVotesRef().get()).data()?.votes ?? {}) as Record<string, string[]>;
    const { results, voters, tiedForThird } = tallyVotes(votes);
    return Response.json({ voters, totalPeople: PARTICIPANTS.length, results, tiedForThird });
  } catch (error) {
    return errorResponse(error);
  }
}
