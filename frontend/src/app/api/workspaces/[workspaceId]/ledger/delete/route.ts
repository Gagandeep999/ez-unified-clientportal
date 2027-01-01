import { getLedgerTransactionsForServer } from "@dataconnect/admin-generated";
import { ApiError, jsonError, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";
import { listFilesOfTransactions, removeTransactions } from "@/server/statementDb";

/** Staff remove selected transactions (e.g. duplicates imported by mistake). */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const ids = parseIds(body.ids, 2000);
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids });
    assertSameBook(data.ledgerTransactions, book, ids.length);
    const files = await listFilesOfTransactions(ids);
    if (files.some((file) => file.importedAt)) {
      throw new ApiError(409, "locked", "Some of these transactions are already in Sage, so they can’t be deleted.");
    }
    await removeTransactions({
      ids,
      fileIds: [...new Set(files.map((file) => file.id))],
      workspaceId,
      actorId: caller.uid,
      metadata: { count: ids.length, book: book.bookKey },
    });
    return Response.json({ deleted: ids.length });
  } catch (error) {
    return jsonError(error);
  }
}
