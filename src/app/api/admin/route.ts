import { FieldValue } from "firebase-admin/firestore";
import { connection } from "next/server";
import { errorResponse, HttpError, requireAdmin } from "@/lib/auth-server";
import { adminAuth, drawStateRef } from "@/lib/firebase-admin";
import { ADMIN_IDS, emailFor, getParticipant, PARTICIPANTS } from "@/lib/participants";
import { getStatus } from "@/lib/status";

/** Organizer status: same as the public list (never shows pairings). Organizers only. */
export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin(request);
    return Response.json({ participants: await getStatus() });
  } catch (error) {
    return errorResponse(error);
  }
}

type AdminAction =
  | { action: "resetLogin"; id: string }
  | { action: "resetDraw" }
  | { action: "resetEverything" };

async function deleteLogins(ids: string[]) {
  if (!ids.length) return 0;
  const { users } = await adminAuth().getUsers(ids.map((id) => ({ email: emailFor(id) })));
  if (users.length) await adminAuth().deleteUsers(users.map((u) => u.uid));
  return users.length;
}

async function clearPairs() {
  await drawStateRef().set({ pairs: {}, updatedAt: FieldValue.serverTimestamp() });
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = (await request.json().catch(() => null)) as AdminAction | null;

    switch (body?.action) {
      case "resetLogin": {
        // Deletes the login only. Their match is kept, so they see the same person after re-registering.
        const participant = getParticipant(body.id);
        if (!participant) throw new HttpError(400, "Unknown participant.");
        if (participant.id === admin.id) {
          throw new HttpError(
            400,
            "You can't reset your own login here. Delete it in the Firebase console (Authentication → Users), then register again.",
          );
        }
        await deleteLogins([participant.id]);
        return Response.json({ ok: true, message: `${participant.name} can now register again.` });
      }
      case "resetDraw": {
        await clearPairs();
        return Response.json({ ok: true, message: "All draws cleared. Logins kept." });
      }
      case "resetEverything": {
        // Organizer logins are kept so nobody else can grab an organizer name in the gap.
        const others = PARTICIPANTS.map((p) => p.id).filter((id) => !ADMIN_IDS.includes(id));
        const deleted = await deleteLogins(others);
        await clearPairs();
        return Response.json({
          ok: true,
          message: `Cleared all draws and ${deleted} logins (organizer login kept).`,
        });
      }
      default:
        throw new HttpError(400, "Unknown action.");
    }
  } catch (error) {
    return errorResponse(error);
  }
}
