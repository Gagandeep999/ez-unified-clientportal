import { randomUUID } from "node:crypto";
import { adminInviteMember, getMembershipForServer, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { provisionClientAccount } from "@/server/clientAccounts";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, optionalString, readJson, requiredEmail } from "@/server/http";
import { invitationExpiry } from "@/server/invitations";
import { parseAccess, parseRole, parseScope } from "@/server/team";

type RouteContext = { params: Promise<{ workspaceId: string }> };

/**
 * EzPath invites another person to a client directly: creates their login if
 * needed, their access, and a pending invitation. The browser then asks the
 * server to email it (same email as every invitation).
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");
    const displayName = optionalString(body.displayName, "Name", 200);
    const role = parseRole(body.role);
    // A client administrator always sees everything.
    const access = role === "WORKSPACE_ADMIN" ? parseAccess("FULL", true) : parseAccess(body.access, true);
    const scope = role === "WORKSPACE_ADMIN" || access === "UPLOAD_ONLY" ? null : await parseScope(body.scope, workspaceId);

    const dataConnect = adminDataConnect();
    const { data: workspaceData } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!workspaceData.workspace) throw new ApiError(404, "not_found", "Client not found.");
    if (workspaceData.workspace.status !== "ACTIVE") {
      throw new ApiError(409, "workspace_inactive", "This client is archived. Reactivate it first.");
    }

    // Creates the login if needed; refuses staff and deactivated accounts.
    const userId = await provisionClientAccount(email, displayName);
    const { data: membershipData } = await getMembershipForServer(dataConnect, { workspaceId, userId });
    const membership = membershipData.workspaceMembership;
    if (membership?.isActive && membership.acceptedAt) {
      throw new ApiError(409, "already_member", "That person already has access to this client.");
    }

    const invitationId = randomUUID();
    await adminInviteMember(dataConnect, {
      workspaceId,
      workspaceEntityId: workspaceId,
      userId,
      email,
      role,
      access,
      scope,
      invitationId,
      expiresAt: invitationExpiry(),
      adminId: admin.uid,
    });
    return Response.json({ invitationId, email }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
