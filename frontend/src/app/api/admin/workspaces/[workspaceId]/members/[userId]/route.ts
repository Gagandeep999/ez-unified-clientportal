import {
  getMembershipForServer,
  revokeMemberInvitations,
  updateWorkspaceMember,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseAccess, parseRole, parseScope } from "@/server/team";

/**
 * EzPath changes someone's access to one client: role (client or client
 * administrator), what they see, or removes / restores them. This only
 * affects this client; the login itself stays as is.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; userId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId, userId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    const dataConnect = adminDataConnect();
    const { data } = await getMembershipForServer(dataConnect, { workspaceId, userId });
    const membership = data.workspaceMembership;
    if (!membership) throw new ApiError(404, "not_found", "That person has no access to this client.");

    const body = await readJson(request);
    const role = body.role === undefined ? parseRole(membership.role) : parseRole(body.role);
    const access = body.access === undefined ? parseAccess(membership.access, true) : parseAccess(body.access, true);
    const scope = body.scope === undefined ? (membership.scope ?? null) : await parseScope(body.scope, workspaceId);
    const isActive = body.isActive === undefined ? membership.isActive : body.isActive === true;
    if (role === "WORKSPACE_ADMIN" && access !== "FULL") {
      throw new ApiError(400, "invalid_field", "A client administrator needs full access.");
    }

    await updateWorkspaceMember(dataConnect, {
      workspaceId,
      userId,
      role,
      access,
      scope,
      isActive,
      actorId: admin.uid,
      action: !isActive ? "member.remove" : !membership.isActive ? "member.restore" : "member.update",
    });
    if (!isActive) await revokeMemberInvitations(dataConnect, { workspaceId, userId });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
