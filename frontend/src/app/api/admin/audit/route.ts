import { adminListAuditEvents, adminListWorkspaceAuditEvents } from "@dataconnect/admin-generated";
import { assertWorkspace, canAccessWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";

/** The latest audit events, for one client (?workspaceId=) or everyone. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId");
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 300) || 300, 1), 1000);
    const dataConnect = adminDataConnect();
    if (workspaceId) {
      if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
      assertWorkspace(staff, workspaceId);
      const { data } = await adminListWorkspaceAuditEvents(dataConnect, { workspaceId, limit });
      return Response.json({ events: data.auditEvents });
    }
    const { data } = await adminListAuditEvents(dataConnect, { limit });
    // Managers see events of their clients only (not staff-wide events).
    const events = staff.isAdmin
      ? data.auditEvents
      : data.auditEvents.filter((event) => event.workspace && canAccessWorkspace(staff, event.workspace.id));
    return Response.json({ events });
  } catch (error) {
    return jsonError(error);
  }
}
