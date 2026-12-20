import { adminListAuditEvents, adminListWorkspaceAuditEvents } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";

/** The latest audit events, for one client (?workspaceId=) or everyone. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId");
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 300) || 300, 1), 1000);
    const dataConnect = adminDataConnect();
    if (workspaceId) {
      if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
      const { data } = await adminListWorkspaceAuditEvents(dataConnect, { workspaceId, limit });
      return Response.json({ events: data.auditEvents });
    }
    const { data } = await adminListAuditEvents(dataConnect, { limit });
    return Response.json({ events: data.auditEvents });
  } catch (error) {
    return jsonError(error);
  }
}
