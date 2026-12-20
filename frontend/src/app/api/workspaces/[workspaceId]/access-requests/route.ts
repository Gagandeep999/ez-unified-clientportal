import { randomUUID } from "node:crypto";
import { createAccessRequest, listWorkspaceMembersForClient } from "@dataconnect/admin-generated";
import { ApiError, jsonError, optionalString, readJson, requiredEmail } from "@/server/http";
import { MAX_PENDING_REQUESTS, parseAccess, parseScope } from "@/server/team";
import { isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * A client administrator asks EzPath to give someone access. Nothing is sent
 * to that person until EzPath approves.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const { caller, policy, dataConnect } = await requireWorkspaceAccess(request, workspaceId);
    if (!isClientAdministrator(policy)) {
      throw new ApiError(403, "forbidden", "Only your client administrator can invite people.");
    }
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");
    const displayName = optionalString(body.displayName, "Name", 200);
    const message = optionalString(body.message, "Message", 1000);
    const access = parseAccess(body.access, false);
    const scope = await parseScope(body.scope, workspaceId);

    const { data } = await listWorkspaceMembersForClient(dataConnect, { workspaceId });
    if (data.workspaceMemberships.some((member) => member.isActive && member.user.email.toLowerCase() === email)) {
      throw new ApiError(409, "already_member", "That person already has access.");
    }
    const pending = data.workspaceAccessRequests.filter((row) => row.status === "PENDING");
    if (pending.some((row) => row.email.toLowerCase() === email)) {
      throw new ApiError(409, "already_requested", "You already asked for that person. EzPath will review it.");
    }
    if (pending.length >= MAX_PENDING_REQUESTS) {
      throw new ApiError(429, "too_many_requests", "You have several requests waiting. Wait for EzPath to review them.");
    }

    const id = randomUUID();
    await createAccessRequest(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      requestedById: caller.uid,
      email,
      displayName,
      access,
      scope,
      message,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
