import { randomUUID } from "node:crypto";
import {
  getMembershipForServer,
  getUserProfileByEmailForServer,
  getWorkspaceForServer,
  reissueWorkspaceInvitation,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, readJson, requiredEmail } from "@/server/http";
import { invitationExpiry, parseInvitableRole } from "@/server/invitations";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Revokes the pending invitation for a member and issues a new one. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    if (!UUID_PATTERN.test(workspaceId)) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    const body = await readJson(request);
    const inviteEmail = requiredEmail(body.email, "Email");
    const dataConnect = adminDataConnect();

    const { data: workspaceData } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!workspaceData.workspace) {
      throw new ApiError(404, "not_found", "Client not found.");
    }

    const { data: profileData } = await getUserProfileByEmailForServer(dataConnect, {
      email: inviteEmail,
    });
    const profile = profileData.userProfiles[0];
    if (!profile || !profile.isActive) {
      throw new ApiError(404, "not_found", "No active portal account uses that email.");
    }

    const { data: membershipData } = await getMembershipForServer(dataConnect, {
      workspaceId,
      userId: profile.id,
    });
    const membership = membershipData.workspaceMembership;
    if (!membership || !membership.isActive) {
      throw new ApiError(404, "not_found", "That person isn't a member of this client.");
    }
    if (membership.acceptedAt) {
      throw new ApiError(409, "already_accepted", "This invitation was already accepted.");
    }
    const role = parseInvitableRole(membership.role);
    if (!role) {
      throw new ApiError(409, "invalid_role", "Only client invitations can be resent here.");
    }

    const invitationId = randomUUID();
    await reissueWorkspaceInvitation(dataConnect, {
      workspaceId,
      inviteEmail,
      role,
      userId: profile.id,
      adminId: admin.uid,
      invitationId,
      invitationEntityId: invitationId,
      expiresAt: invitationExpiry(),
    });

    return Response.json({ invitationId, inviteEmail }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
