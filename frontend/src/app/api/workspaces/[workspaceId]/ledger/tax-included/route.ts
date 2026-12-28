import { getLedgerTransactionsForServer } from "@dataconnect/admin-generated";
import { setLedgerTaxIncluded } from "@/server/ledgerWrites";
import { ApiError, jsonError, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";

/** Sets (or clears) "sales tax included" on selected transactions. Anyone who can categorize. */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book);
    if (typeof body.taxIncluded !== "boolean") {
      throw new ApiError(400, "invalid_field", "Tax included must be yes or no.");
    }
    const ids = parseIds(body.ids, 2000);
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids });
    assertSameBook(data.ledgerTransactions, book, ids.length);
    const changed = data.ledgerTransactions.filter((row) => row.taxIncluded !== body.taxIncluded).map((row) => row.id);
    if (changed.length > 0) await setLedgerTaxIncluded(changed, body.taxIncluded);
    return Response.json({ updated: changed.length });
  } catch (error) {
    return jsonError(error);
  }
}
