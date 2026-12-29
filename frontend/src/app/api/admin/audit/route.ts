import { adminGetAuditSubjects, adminListAuditEvents, adminListWorkspaceAuditEvents } from "@dataconnect/admin-generated";
import { assertWorkspace, canAccessWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";

type LoggedEvent = { entityType: string; entityId: string; metadata?: unknown };

/** What an entry was about, e.g. the imported file: "statement.csv · 42 rows · Chequing". */
function importDetail(item: { fileName?: unknown; accountName?: unknown; rowCount?: unknown }) {
  const parts = [
    typeof item.fileName === "string" && item.fileName ? item.fileName : "File",
    typeof item.rowCount === "number" ? `${item.rowCount} row${item.rowCount === 1 ? "" : "s"}` : "",
    typeof item.accountName === "string" ? item.accountName : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

/** Adds a readable `detail` to entries about an import or a document. */
async function withDetails<T extends LoggedEvent>(events: T[], dataConnect: ReturnType<typeof adminDataConnect>) {
  const ids = (type: string) =>
    [...new Set(events.filter((event) => event.entityType === type && isUuid(event.entityId)).map((event) => event.entityId))];
  const importIds = ids("LedgerImport");
  const documentIds = ids("WorkspaceDocument");
  const { data } =
    importIds.length || documentIds.length
      ? await adminGetAuditSubjects(dataConnect, { importIds, documentIds })
      : { data: { ledgerImports: [], workspaceDocuments: [] } };
  const imports = new Map(data.ledgerImports.map((row) => [row.id.replace(/-/g, ""), row]));
  const documents = new Map(data.workspaceDocuments.map((row) => [row.id.replace(/-/g, ""), row.displayFilename]));
  const key = (id: string) => id.replace(/-/g, "");
  return events.map((event) => {
    const saved = event.metadata && typeof event.metadata === "object" ? (event.metadata as Record<string, unknown>) : null;
    let detail: string | null = null;
    if (event.entityType === "LedgerImport") {
      const row = saved?.fileName !== undefined ? saved : imports.get(key(event.entityId));
      detail = row ? importDetail(row) : null;
    } else if (event.entityType === "WorkspaceDocument") {
      detail = documents.get(key(event.entityId)) ?? null;
    }
    return { ...event, detail };
  });
}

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
      return Response.json({ events: await withDetails(data.auditEvents, dataConnect) });
    }
    const { data } = await adminListAuditEvents(dataConnect, { limit });
    // Managers see events of their clients only (not staff-wide events).
    const events = staff.isAdmin
      ? data.auditEvents
      : data.auditEvents.filter((event) => event.workspace && canAccessWorkspace(staff, event.workspace.id));
    return Response.json({ events: await withDetails(events, dataConnect) });
  } catch (error) {
    return jsonError(error);
  }
}
