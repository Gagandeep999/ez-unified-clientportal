import { listLedgerFingerprints, listLedgerRulesForImport } from "@dataconnect/admin-generated";
import { jsonError, readJson, requiredString } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { parseImportRows, matchRule } from "@/server/ledgerImport";
import { fingerprint } from "@/lib/statementCsv";

/**
 * Before importing: which rows look like duplicates (already in this book,
 * or twice in the file) and which category the rules would give them.
 */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const accountName = requiredString(body.accountName, "Account", 120);
    const rows = parseImportRows(body.rows);
    const dates = rows.map((row) => row.date).sort();
    const { data } = await listLedgerFingerprints(dataConnect, {
      bookKey: book.bookKey,
      from: dates[0],
      to: dates[dates.length - 1],
    });
    const existing = new Set(data.ledgerTransactions.map((row) => row.fingerprint));
    const { data: ruleData } = await listLedgerRulesForImport(dataConnect, { bookKey: book.bookKey });
    const seen = new Set<string>();
    const result = rows.map((row) => {
      const print = fingerprint(row.date, row.amount, row.description, accountName);
      const duplicate = existing.has(print) ? "existing" : seen.has(print) ? "file" : null;
      seen.add(print);
      return { rowNumber: row.rowNumber, duplicate, categoryId: matchRule(ruleData.ledgerRules, row.description) };
    });
    return Response.json({ rows: result });
  } catch (error) {
    return jsonError(error);
  }
}
