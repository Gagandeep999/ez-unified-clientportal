import { getLedgerTransactionsForServer, recordAuditEvent } from "@dataconnect/admin-generated";
import { csvCell } from "@/lib/statementCsv";
import { jsonError, readJson } from "@/server/http";
import { assertSameBook, parseIds, requireLedgerAccess } from "@/server/ledger";

/** CSV of the selected transactions (staff), oldest first. Audited. */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const ids = parseIds(body.ids);
    const { data } = await getLedgerTransactionsForServer(dataConnect, { ids });
    assertSameBook(data.ledgerTransactions, book, ids.length);
    await recordAuditEvent(dataConnect, {
      actorId: caller.uid,
      workspaceId,
      action: "ledger.export",
      entityType: "LedgerTransaction",
      entityId: `${ids.length} rows`,
    });
    const rows = [...data.ledgerTransactions].sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));
    const lines = [
      ["Date", "Description", "Amount", "Money in", "Money out", "Account", "Category", "Tax included", "Note"].join(","),
      ...rows.map((row) =>
        [
          row.transactionDate,
          row.description,
          row.amount.toFixed(2),
          row.amount > 0 ? row.amount.toFixed(2) : "",
          row.amount < 0 ? (-row.amount).toFixed(2) : "",
          row.accountName,
          row.category?.name ?? "",
          row.taxIncluded ? "Yes" : "No",
          row.note ?? "",
        ]
          .map(csvCell)
          .join(","),
      ),
    ];
    // BOM so Excel reads accents (é, à) correctly.
    return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="transactions.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
