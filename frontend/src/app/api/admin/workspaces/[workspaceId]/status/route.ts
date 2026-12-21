import { getWorkspaceForServer, setWorkspaceStatus } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";

/**
 * Archives a client EzPath no longer serves, or reactivates it. Archived
 * clients keep all their records; they're hidden from lists, deadlines and
 * the To review inbox, and their logins can't open the workspace.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    const body = await readJson(request);
    if (body.status !== "ARCHIVED" && body.status !== "ACTIVE") {
      throw new ApiError(400, "invalid_field", "Choose archive or reactivate.");
    }
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");
    if (data.workspace.status !== body.status) {
      await setWorkspaceStatus(dataConnect, {
        id: workspaceId,
        entityId: workspaceId,
        status: body.status,
        adminId: admin.uid,
        action: body.status === "ARCHIVED" ? "workspace.archive" : "workspace.reactivate",
      });
    }
    return Response.json({ status: body.status });
  } catch (error) {
    return jsonError(error);
  }
}
