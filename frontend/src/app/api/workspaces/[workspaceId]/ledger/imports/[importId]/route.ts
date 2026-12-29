import { deleteLedgerImport, getLedgerImportForServer } from "@dataconnect/admin-generated";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";

/** Undo an import: removes its transactions (and their category history). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; importId: string }> },
) {
  try {
    const { workspaceId, importId } = await params;
    const url = new URL(request.url);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, url.searchParams.get("book"), { staffOnly: true });
    if (!isUuid(importId)) throw new ApiError(404, "not_found", "Import not found.");
    const { data } = await getLedgerImportForServer(dataConnect, { id: importId });
    if (!data.ledgerImport || data.ledgerImport.bookKey !== book.bookKey) {
      throw new ApiError(404, "not_found", "Import not found.");
    }
    const undone = data.ledgerImport;
    await deleteLedgerImport(dataConnect, {
      id: importId,
      entityId: importId,
      workspaceId,
      actorId: caller.uid,
      // The import record goes away; the log keeps what it was.
      metadata: { fileName: undone.fileName, accountName: undone.accountName, rowCount: undone.rowCount },
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
