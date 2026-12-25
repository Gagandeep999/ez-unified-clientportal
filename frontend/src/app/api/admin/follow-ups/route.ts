import { adminListOpenFollowUps } from "@dataconnect/admin-generated";
import { canAccessWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { isDemoWorkspace } from "@/server/demo";
import { jsonError } from "@/server/http";

/** Notes with an open follow-up date across clients, soonest first. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const { data } = await adminListOpenFollowUps(adminDataConnect());
    const followUps = data.clientNotes.filter(
      (note) => note.workspace.status === "ACTIVE" &&
        !isDemoWorkspace(note.workspace) &&
        canAccessWorkspace(staff, note.workspace.id),
    );
    return Response.json({ followUps });
  } catch (error) {
    return jsonError(error);
  }
}
