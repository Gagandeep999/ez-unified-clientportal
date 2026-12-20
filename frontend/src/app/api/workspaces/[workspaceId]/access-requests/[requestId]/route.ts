import { AccessRequestStatus, closeAccessRequest, getAccessRequestForServer } from "@dataconnect/admin-generated";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { sameId } from "@/server/records";
import { isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/** The client administrator withdraws a request EzPath hasn't decided yet. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; requestId: string }> },
) {
  try {
    const { workspaceId, requestId } = await params;
    const { caller, profile, policy, dataConnect } = await requireWorkspaceAccess(request, workspaceId);
    // Platform admins or the client's own administrator; not managers.
    const isAdmin = profile.platformRole === "PLATFORM_ADMIN";
    if (!isAdmin && !isClientAdministrator(policy)) {
      throw new ApiError(403, "forbidden", "Only your client administrator can manage access.");
    }
    if (!isUuid(requestId)) throw new ApiError(404, "not_found", "Request not found.");
    const { data } = await getAccessRequestForServer(dataConnect, { id: requestId });
    const row = data.workspaceAccessRequest;
    if (!row || !sameId(row.workspace.id, workspaceId)) {
      throw new ApiError(404, "not_found", "Request not found.");
    }
    if (row.status !== "PENDING") {
      throw new ApiError(409, "already_decided", "EzPath already reviewed this request.");
    }
    await closeAccessRequest(dataConnect, {
      id: requestId,
      entityId: requestId,
      workspaceId,
      status: AccessRequestStatus.CANCELLED,
      decisionNote: null,
      actorId: caller.uid,
      action: "access_request.cancel",
    });
    return Response.json({ status: "cancelled" });
  } catch (error) {
    return jsonError(error);
  }
}
