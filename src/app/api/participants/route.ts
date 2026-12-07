import { connection } from "next/server";
import { errorResponse } from "@/lib/auth-server";
import { getStatus } from "@/lib/status";

/** Public: the name list with registered / drawn flags (no pairings). */
export async function GET() {
  await connection();
  try {
    return Response.json({ participants: await getStatus() });
  } catch (error) {
    return errorResponse(error);
  }
}
