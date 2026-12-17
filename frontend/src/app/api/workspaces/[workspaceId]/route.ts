import { clientGetWorkspaceDetail } from "@dataconnect/admin-generated";
import { ApiError, jsonError } from "@/server/http";
import { requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * Client-facing workspace detail (people, companies, registrations) with an
 * allowlisted field set. Requires an active profile and active membership.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const { dataConnect } = await requireWorkspaceAccess(request, workspaceId);

    const { data } = await clientGetWorkspaceDetail(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Workspace not found.");
    return Response.json({ workspace: data.workspace });
  } catch (error) {
    return jsonError(error);
  }
}
