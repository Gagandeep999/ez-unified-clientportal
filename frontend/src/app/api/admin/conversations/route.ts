import { adminListInboxConversations } from "@dataconnect/admin-generated";
import { canAccessWorkspace, requireStaff } from "@/server/auth";
import { summarize } from "@/server/conversations";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError } from "@/server/http";

/** Staff inbox: open and waiting conversations across the clients they can see. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const { data } = await adminListInboxConversations(adminDataConnect(), { userId: staff.uid });
    const conversations = data.conversations
      .filter((row) => row.workspace.status === "ACTIVE" && canAccessWorkspace(staff, row.workspace.id))
      .map((row) => ({
        ...summarize(row, staff.uid),
        workspace: { id: row.workspace.id, name: row.workspace.name, workspaceCode: row.workspace.workspaceCode },
      }));
    return Response.json({ conversations });
  } catch (error) {
    return jsonError(error);
  }
}
