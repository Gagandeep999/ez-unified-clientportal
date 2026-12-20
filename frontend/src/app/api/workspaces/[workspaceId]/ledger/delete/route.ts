import { deleteLedgerTransactions, getLedgerTransactionsForServer } from "@dataconnect/admin-generated";
import { jsonError, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";

/** Staff remove selected transactions (e.g. duplicates imported by mistake). */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const ids = parseIds(body.ids, 2000);
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids });
    assertSameBook(data.ledgerTransactions, book, ids.length);
    await deleteLedgerTransactions(dataConnect, {
      ids,
      workspaceId,
      actorId: caller.uid,
      metadata: { count: ids.length, book: book.bookKey },
    });
    return Response.json({ deleted: ids.length });
  } catch (error) {
    return jsonError(error);
  }
}
