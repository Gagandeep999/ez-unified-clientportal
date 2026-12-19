import { adminListOpenFollowUps } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError } from "@/server/http";

/** Notes with an open follow-up date across clients, soonest first. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListOpenFollowUps(adminDataConnect());
    return Response.json({ followUps: data.clientNotes });
  } catch (error) {
    return jsonError(error);
  }
}
