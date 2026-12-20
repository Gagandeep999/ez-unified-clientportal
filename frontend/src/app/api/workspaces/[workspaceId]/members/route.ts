import { listWorkspaceMembersForClient } from "@dataconnect/admin-generated";
import { ApiError, jsonError } from "@/server/http";
import { isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * Who has access to the workspace and the access requests made, for a client
 * administrator (or EzPath). Staff accounts are not listed.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const { isAdmin, policy, dataConnect } = await requireWorkspaceAccess(request, workspaceId);
    if (!isAdmin && !isClientAdministrator(policy)) {
      throw new ApiError(403, "forbidden", "Only your client administrator can manage access.");
    }
    const { data } = await listWorkspaceMembersForClient(dataConnect, { workspaceId });
    const members = data.workspaceMemberships
      .filter((member) => member.user.platformRole === "CLIENT")
      .map((member) => ({
        userId: member.user.id,
        email: member.user.email,
        displayName: member.user.displayName,
        role: member.role,
        access: member.access,
        scope: member.scope ?? [],
        isActive: member.isActive && member.user.isActive,
        acceptedAt: member.acceptedAt,
        invitedAt: member.invitedAt,
      }));
    return Response.json({ members, requests: data.workspaceAccessRequests });
  } catch (error) {
    return jsonError(error);
  }
}
