import { getLedgerBook } from "@dataconnect/admin-generated";
import { jsonError } from "@/server/http";
import { requireLedgerAccess, yearRange } from "@/server/ledger";

type RouteContext = { params: Promise<{ workspaceId: string }> };

/** One book's categories and transactions for a year (?book=company:<id>&year=2026). */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId } = await params;
    const url = new URL(request.url);
    const { isAdmin, dataConnect, book } = await requireLedgerAccess(request, workspaceId, url.searchParams.get("book"));
    const { from, to } = yearRange(url.searchParams.get("year"));
    const { data } = await getLedgerBook(dataConnect, { bookKey: book.bookKey, from, to });
    return Response.json({
      categories: data.ledgerCategories,
      transactions: data.ledgerTransactions,
      // Import history and rules are EzPath's working details.
      imports: isAdmin ? data.ledgerImports : [],
      rules: isAdmin ? data.ledgerRules : [],
    });
  } catch (error) {
    return jsonError(error);
  }
}
