import { connection } from "next/server";
import { errorResponse, requireAdmin } from "@/lib/auth-server";
import { getParticipant, PARTICIPANTS } from "@/lib/participants";
import { readPairs } from "@/lib/status";

/** Who drew whom. Organizers only (Arnold and Juliet); fetched only when they choose to reveal it. */
export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    const pairs = await readPairs();
    const pairings = PARTICIPANTS.filter((p) => pairs[p.id]).map((giver) => {
      const receiverId = pairs[giver.id];
      return {
        giver: { id: giver.id, name: giver.name },
        receiver: { id: receiverId, name: getParticipant(receiverId)?.name ?? receiverId },
      };
    });
    return Response.json({ pairings });
  } catch (error) {
    return errorResponse(error);
  }
}
