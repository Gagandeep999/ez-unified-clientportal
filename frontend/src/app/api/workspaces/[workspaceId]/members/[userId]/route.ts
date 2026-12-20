import { getMembershipForServer, revokeMemberInvitations, updateWorkspaceMember } from "@dataconnect/admin-generated";
import { ApiError, jsonError } from "@/server/http";
import { isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * A client administrator removes someone from their workspace. They can't
 * remove themselves or another administrator (EzPath can).
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; userId: string }> },
) {
  try {
    const { workspaceId, userId } = await params;
    const { caller, profile, policy, dataConnect } = await requireWorkspaceAccess(request, workspaceId);
    // Platform admins or the client's own administrator; not managers.
    const isAdmin = profile.platformRole === "PLATFORM_ADMIN";
    if (!isAdmin && !isClientAdministrator(policy)) {
      throw new ApiError(403, "forbidden", "Only your client administrator can manage access.");
    }
    if (userId === caller.uid) {
      throw new ApiError(400, "cannot_remove_self", "You can’t remove yourself. Contact EzPath.");
    }
    const { data } = await getMembershipForServer(dataConnect, { workspaceId, userId });
    const membership = data.workspaceMembership;
    if (!membership || !membership.isActive) {
      throw new ApiError(404, "not_found", "That person doesn’t have access.");
    }
    if (!isAdmin && membership.role === "WORKSPACE_ADMIN") {
      throw new ApiError(403, "forbidden", "Contact EzPath to remove another administrator.");
    }
    await updateWorkspaceMember(dataConnect, {
      workspaceId,
      userId,
      role: membership.role,
      access: membership.access,
      scope: membership.scope ?? null,
      isActive: false,
      actorId: caller.uid,
      action: "member.remove",
    });
    await revokeMemberInvitations(dataConnect, { workspaceId, userId });
    return Response.json({ status: "removed" });
  } catch (error) {
    return jsonError(error);
  }
}
