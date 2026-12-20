import { getLedgerTransactionsForServer, updateLedgerTransactionDetails } from "@dataconnect/admin-generated";
import { ApiError, jsonError, optionalString, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";

/** Tax-included flag and the shared note on one transaction. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; transactionId: string }> },
) {
  try {
    const { workspaceId, transactionId } = await params;
    const body = await readJson(request);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book);
    const [id] = parseIds([transactionId], 1);
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids: [id] });
    assertSameBook(data.ledgerTransactions, book, 1);
    const current = data.ledgerTransactions[0];
    if (body.taxIncluded !== undefined && typeof body.taxIncluded !== "boolean") {
      throw new ApiError(400, "invalid_field", "Tax included must be yes or no.");
    }
    await updateLedgerTransactionDetails(dataConnect, {
      id,
      taxIncluded: typeof body.taxIncluded === "boolean" ? body.taxIncluded : current.taxIncluded,
      note: body.note === undefined ? (current.note ?? null) : optionalString(body.note, "Note", 1000),
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
