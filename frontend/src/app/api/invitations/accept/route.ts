import {
  acceptWorkspaceInvitation,
  getInvitationForServer,
  getMembershipForServer,
  getUserProfileForServer,
} from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, readJson, requiredString } from "@/server/http";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Accepts an invitation for the signed-in, email-verified caller. The caller
 * verified their email by opening the one-time link sent to that address.
 */
export async function POST(request: Request) {
  try {
    const caller = await requireVerifiedUser(request);
    const body = await readJson(request);
    const invitationId = requiredString(body.invitationId, "Invitation", 36);
    if (!UUID_PATTERN.test(invitationId)) {
      throw new ApiError(404, "invitation_not_found", "This invitation link isn't valid.");
    }

    const dataConnect = adminDataConnect();
    const { data } = await getInvitationForServer(dataConnect, { id: invitationId });
    const invitation = data.workspaceInvitation;

    // Same response for missing and foreign invitations to avoid leaking data.
    if (!invitation || invitation.email.toLowerCase() !== caller.email) {
      throw new ApiError(404, "invitation_not_found", "This invitation link isn't valid for your account.");
    }
    if (invitation.authUser && invitation.authUser.id !== caller.uid) {
      throw new ApiError(404, "invitation_not_found", "This invitation link isn't valid for your account.");
    }
    if (invitation.status === "ACCEPTED") {
      return Response.json({ status: "accepted", workspaceId: invitation.workspace.id });
    }
    if (invitation.status !== "PENDING") {
      throw new ApiError(410, "invitation_inactive", "This invitation was replaced or cancelled. Ask EzPath to resend it.");
    }
    if (new Date(invitation.expiresAt).getTime() <= Date.now()) {
      throw new ApiError(410, "invitation_expired", "This invitation has expired. Ask EzPath to resend it.");
    }
    if (invitation.workspace.status !== "ACTIVE") {
      throw new ApiError(410, "workspace_inactive", "This client workspace is no longer active.");
    }

    const { data: profileData } = await getUserProfileForServer(dataConnect, { id: caller.uid });
    if (!profileData.userProfile || !profileData.userProfile.isActive) {
      throw new ApiError(403, "no_profile", "Your portal account isn't set up. Contact EzPath.");
    }

    // A cancelled or replaced invitee must not regain access by accepting.
    const { data: membershipData } = await getMembershipForServer(dataConnect, {
      workspaceId: invitation.workspace.id,
      userId: caller.uid,
    });
    if (!membershipData.workspaceMembership?.isActive) {
      throw new ApiError(410, "invitation_inactive", "This invitation was replaced or cancelled. Ask EzPath to resend it.");
    }

    await acceptWorkspaceInvitation(dataConnect, {
      invitationId,
      invitationEntityId: invitationId,
      workspaceId: invitation.workspace.id,
      userId: caller.uid,
    });

    return Response.json({ status: "accepted", workspaceId: invitation.workspace.id });
  } catch (error) {
    return jsonError(error);
  }
}
