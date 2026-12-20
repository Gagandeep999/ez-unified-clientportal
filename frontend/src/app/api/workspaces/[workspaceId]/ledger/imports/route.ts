import { randomUUID } from "node:crypto";
import { listLedgerRulesForImport } from "@dataconnect/admin-generated";
import { createLedgerImport } from "@/server/ledgerWrites";
import { fingerprint } from "@/lib/statementCsv";
import { ApiError, isUuid, jsonError, optionalString, readJson, requiredString } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { matchRule, parseImportRows } from "@/server/ledgerImport";

/**
 * Imports the rows staff chose after the preview. Rules set categories on
 * import; nothing a person categorized is ever overwritten (rows are new).
 */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const accountName = requiredString(body.accountName, "Account", 120);
    const fileName = optionalString(body.fileName, "File name", 200);
    const formatId = optionalString(body.formatId, "Format", 40);
    if (formatId && !isUuid(formatId)) throw new ApiError(400, "invalid_field", "Choose a valid format.");
    const skippedCount = typeof body.skippedCount === "number" && body.skippedCount >= 0 ? Math.floor(body.skippedCount) : 0;
    const rows = parseImportRows(body.rows);

    const { data: ruleData } = await listLedgerRulesForImport(dataConnect, { bookKey: book.bookKey });
    const importId = randomUUID();
    await createLedgerImport({
      id: importId,
      workspaceId,
      companyId: book.companyId,
      personId: book.personId,
      bookKey: book.bookKey,
      formatId,
      accountName,
      fileName,
      rowCount: rows.length,
      skippedCount,
      actorId: caller.uid,
      rows: rows.map((row) => {
        const categoryId = matchRule(ruleData.ledgerRules, row.description);
        return {
          workspaceId,
          companyId: book.companyId,
          personId: book.personId,
          bookKey: book.bookKey,
          ledgerImportId: importId,
          rowNumber: row.rowNumber,
          transactionDate: row.date,
          description: row.description,
          amount: row.amount,
          accountName,
          fingerprint: fingerprint(row.date, row.amount, row.description, accountName),
          ...(categoryId ? { categoryId } : {}),
        };
      }),
    });
    return Response.json({ id: importId, imported: rows.length }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
