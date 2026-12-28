import {
  getInvitationForServer,
  getUserProfileByEmailForServer,
  getWorkspaceForServer,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { clientInvitationEmail, firstNameFrom, portalOrigin } from "@/server/inviteEmails";
import { sendPortalEmail } from "@/server/mailer";

type RouteContext = { params: Promise<{ invitationId: string }> };

/**
 * Emails a pending client invitation from the firm's own address, with the
 * one-time sign-in link. Only goes to the address on the invitation.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    await requirePlatformAdmin(request);
    const { invitationId } = await params;
    if (!isUuid(invitationId)) throw new ApiError(404, "not_found", "Invitation not found.");

    const dataConnect = adminDataConnect();
    const { data } = await getInvitationForServer(dataConnect, { id: invitationId });
    const invitation = data.workspaceInvitation;
    if (!invitation) throw new ApiError(404, "not_found", "Invitation not found.");
    if (invitation.status !== "PENDING" || new Date(invitation.expiresAt).getTime() <= Date.now()) {
      throw new ApiError(409, "invitation_not_pending", "This invitation is no longer pending. Send a new one.");
    }

    const [{ data: workspaceData }, { data: profileData }] = await Promise.all([
      getWorkspaceForServer(dataConnect, { id: invitation.workspace.id }),
      getUserProfileByEmailForServer(dataConnect, { email: invitation.email }),
    ]);

    const origin = portalOrigin(request);
    const link = await adminAuth().generateSignInWithEmailLink(invitation.email, {
      url: `${origin}/accept-invite?invitation=${encodeURIComponent(invitation.id)}`,
      handleCodeInApp: true,
    });
    const message = clientInvitationEmail({
      origin,
      link,
      firstName: firstNameFrom(profileData.userProfiles[0]?.displayName),
      workspaceName: workspaceData.workspace?.name ?? "",
    });
    await sendPortalEmail({ to: invitation.email, ...message });

    return Response.json({ sent: true });
  } catch (error) {
    return jsonError(error);
  }
}
