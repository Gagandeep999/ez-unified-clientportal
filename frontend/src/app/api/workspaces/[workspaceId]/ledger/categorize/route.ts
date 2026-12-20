import { getLedgerTransactionsForServer } from "@dataconnect/admin-generated";
import { categorizeLedgerTransactions } from "@/server/ledgerWrites";
import { jsonError, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";
import { loadBookCategory } from "@/server/ledgerCategories";

/** Sets (or clears, with categoryId null) the category of selected transactions. */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book);
    const ids = parseIds(body.ids, 2000);
    const categoryId = body.categoryId === null || body.categoryId === "" ? null : (await loadBookCategory(body.categoryId, book)).id;
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids });
    assertSameBook(data.ledgerTransactions, book, ids.length);
    const changed = data.ledgerTransactions.filter((row) => (row.category?.id ?? null) !== categoryId);
    if (changed.length > 0) {
      await categorizeLedgerTransactions({
        ids: changed.map((row) => row.id),
        categoryId,
        actorId: caller.uid,
        events: changed.map((row) => ({
          transactionId: row.id,
          workspaceId,
          actorId: caller.uid,
          ...(row.category ? { oldCategoryId: row.category.id } : {}),
          ...(categoryId ? { newCategoryId: categoryId } : {}),
        })),
      });
    }
    return Response.json({ updated: changed.length });
  } catch (error) {
    return jsonError(error);
  }
}
