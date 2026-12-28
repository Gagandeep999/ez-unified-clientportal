import { randomUUID } from "node:crypto";
import {
  cancelWorkspaceInvitation,
  getMembershipForServer,
  getUserProfileByEmailForServer,
  getWorkspaceForServer,
  reissueWorkspaceInvitation,
  replaceWorkspaceContact,
  replaceWorkspaceInvitation,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { provisionClientAccount } from "@/server/clientAccounts";
import { adminDataConnect } from "@/server/firebaseAdmin";
import {
  ApiError,
  isUuid,
  jsonError,
  optionalString,
  readJson,
  requiredEmail,
} from "@/server/http";
import { invitationExpiry, parseInvitableRole } from "@/server/invitations";

type RouteContext = { params: Promise<{ workspaceId: string }> };


/**
 * Loads the workspace and the invitee's membership and checks that the
 * invitation has not been accepted. Only pre-acceptance invitees can be
 * resent, cancelled or replaced here.
 */
async function loadPendingInvitee(workspaceId: string, email: string, requireActive: boolean) {
  if (!isUuid(workspaceId)) {
    throw new ApiError(404, "not_found", "Client not found.");
  }
  const dataConnect = adminDataConnect();

  const { data: workspaceData } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
  if (!workspaceData.workspace) {
    throw new ApiError(404, "not_found", "Client not found.");
  }

  const { data: profileData } = await getUserProfileByEmailForServer(dataConnect, { email });
  const profile = profileData.userProfiles[0];
  if (!profile) {
    throw new ApiError(404, "not_found", "No portal account uses that email.");
  }

  const { data: membershipData } = await getMembershipForServer(dataConnect, {
    workspaceId,
    userId: profile.id,
  });
  const membership = membershipData.workspaceMembership;
  if (!membership || (requireActive && !membership.isActive)) {
    throw new ApiError(404, "not_found", "That person isn't invited to this client.");
  }
  if (membership.acceptedAt) {
    throw new ApiError(
      409,
      "already_accepted",
      "This person already accepted and is using the portal. Their invitation can’t be changed here.",
    );
  }
  const role = parseInvitableRole(membership.role);
  if (!role) {
    throw new ApiError(409, "invalid_role", "Only client invitations can be changed here.");
  }

  return { dataConnect, profile, role, membership, workspace: workspaceData.workspace };
}

/** Invite / resend: revokes any pending invitation and issues a fresh one. */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    const body = await readJson(request);
    const inviteEmail = requiredEmail(body.email, "Email");
    const { dataConnect, profile, role, membership, workspace } = await loadPendingInvitee(
      workspaceId,
      inviteEmail,
      false,
    );
    // A cancelled invitation can be sent again, but only to the client's
    // current contact (not an address that was replaced or removed).
    if (!membership.isActive && workspace.contactEmail?.toLowerCase() !== inviteEmail) {
      throw new ApiError(404, "not_found", "That person isn't invited to this client.");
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

/**
 * Change email: replaces a not-yet-accepted contact with a corrected address.
 * With sendInvite=false (client not invited yet) no invitation is issued.
 */
export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    const body = await readJson(request);
    const oldEmail = requiredEmail(body.oldEmail, "Current email");
    const newEmail = requiredEmail(body.newEmail, "New email");
    const contactName = optionalString(body.contactName, "Contact name", 200);
    if (newEmail === oldEmail) {
      throw new ApiError(400, "same_email", `${newEmail} is already this client’s contact email, so there’s nothing to change.`);
    }
    const { dataConnect, profile: oldProfile, role } = await loadPendingInvitee(
      workspaceId,
      oldEmail,
      false,
    );

    const newUserId = await provisionClientAccount(newEmail, contactName);

    if (body.sendInvite === false) {
      await replaceWorkspaceContact(dataConnect, {
        workspaceId,
        workspaceEntityId: workspaceId,
        oldEmail,
        oldUserId: oldProfile.id,
        newEmail,
        newUserId,
        role,
        adminId: admin.uid,
      });
      return Response.json({ inviteEmail: newEmail, invited: false });
    }

    const invitationId = randomUUID();
    await replaceWorkspaceInvitation(dataConnect, {
      workspaceId,
      workspaceEntityId: workspaceId,
      oldEmail,
      oldUserId: oldProfile.id,
      newEmail,
      newUserId,
      role,
      adminId: admin.uid,
      invitationId,
      expiresAt: invitationExpiry(),
    });

    return Response.json({ invitationId, inviteEmail: newEmail, invited: true }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

/** Cancel: revokes the pending invitation and removes the invitee's access. */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    const body = await readJson(request);
    const inviteEmail = requiredEmail(body.email, "Email");
    const { dataConnect, profile } = await loadPendingInvitee(workspaceId, inviteEmail, false);

    await cancelWorkspaceInvitation(dataConnect, {
      workspaceId,
      workspaceEntityId: workspaceId,
      inviteEmail,
      userId: profile.id,
      adminId: admin.uid,
    });

    return Response.json({ status: "cancelled" });
  } catch (error) {
    return jsonError(error);
  }
}
