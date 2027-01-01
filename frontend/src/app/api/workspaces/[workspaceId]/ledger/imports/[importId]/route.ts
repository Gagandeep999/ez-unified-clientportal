import { getLedgerImportForServer } from "@dataconnect/admin-generated";
import { adminBucket } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { listFilesOfImport, undoImport } from "@/server/statementDb";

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
    const files = await listFilesOfImport(importId);
    if (files.some((file) => file.importedAt)) {
      throw new ApiError(409, "locked", "This statement is already in Sage, so its import can’t be undone.");
    }
    await undoImport({
      id: importId,
      entityId: importId,
      workspaceId,
      actorId: caller.uid,
      // The import record goes away; the log keeps what it was.
      metadata: { fileName: undone.fileName, accountName: undone.accountName, rowCount: undone.rowCount },
    });
    for (const file of files) {
      await adminBucket()
        .file(file.storagePath)
        .delete({ ignoreNotFound: true })
        .catch((error: unknown) => {
          console.error("Stored IMP file not removed", error instanceof Error ? error.message : "");
        });
    }
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
