import { randomUUID } from "node:crypto";
import {
  AccessRequestStatus,
  approveAccessRequest,
  closeAccessRequest,
  getAccessRequestForServer,
  getMembershipForServer,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { provisionClientAccount } from "@/server/clientAccounts";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, optionalString, readJson } from "@/server/http";
import { invitationExpiry } from "@/server/invitations";

/**
 * EzPath approves or declines a client administrator's request.
 * Approve returns the invitation; the admin's browser then emails the
 * one-time sign-in link, exactly like a client invitation.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ requestId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { requestId } = await params;
    if (!isUuid(requestId)) throw new ApiError(404, "not_found", "Request not found.");
    const body = await readJson(request);
    const dataConnect = adminDataConnect();
    const { data } = await getAccessRequestForServer(dataConnect, { id: requestId });
    const row = data.workspaceAccessRequest;
    if (!row) throw new ApiError(404, "not_found", "Request not found.");
    if (row.status !== "PENDING") {
      throw new ApiError(409, "already_decided", "This request was already handled.");
    }
    const workspaceId = row.workspace.id;

    if (body.action === "decline") {
      await closeAccessRequest(dataConnect, {
        id: requestId,
        entityId: requestId,
        workspaceId,
        status: AccessRequestStatus.DECLINED,
        decisionNote: optionalString(body.note, "Note", 500),
        actorId: admin.uid,
        action: "access_request.decline",
      });
      return Response.json({ status: "declined" });
    }
    if (body.action !== "approve") {
      throw new ApiError(400, "invalid_field", "Approve or decline the request.");
    }
    if (row.workspace.status !== "ACTIVE") {
      throw new ApiError(409, "workspace_inactive", "This client isn’t active.");
    }

    // Creates the login if needed; refuses staff and deactivated accounts.
    const userId = await provisionClientAccount(row.email, row.displayName ?? null);
    const { data: membershipData } = await getMembershipForServer(dataConnect, { workspaceId, userId });
    if (membershipData.workspaceMembership?.isActive && membershipData.workspaceMembership.acceptedAt) {
      throw new ApiError(409, "already_member", "That person already has access to this client.");
    }

    const invitationId = randomUUID();
    await approveAccessRequest(dataConnect, {
      requestId,
      requestEntityId: requestId,
      workspaceId,
      userId,
      email: row.email,
      access: row.access,
      scope: row.scope ?? null,
      invitationId,
      expiresAt: invitationExpiry(),
      adminId: admin.uid,
    });
    return Response.json({ status: "approved", invitationId, email: row.email });
  } catch (error) {
    return jsonError(error);
  }
}
