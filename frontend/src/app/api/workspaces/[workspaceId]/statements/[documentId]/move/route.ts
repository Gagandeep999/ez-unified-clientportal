import { randomUUID } from "node:crypto";
import { listLedgerRulesForImport } from "@dataconnect/admin-generated";
import { fingerprint } from "@/lib/statementCsv";
import { ApiError, jsonError, optionalString, readJson, requiredString } from "@/server/http";
import { matchRule } from "@/server/ledgerImport";
import { createStatementImport } from "@/server/statementDb";
import { loadStatement, parseReadOptions, readStatement, reasonsToCheck } from "@/server/statements";

/**
 * Staff: adds a statement's transactions. The file is read again here; the
 * browser only says which rows to leave out, never what a row contains.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> },
) {
  try {
    const { workspaceId, documentId } = await params;
    const body = await readJson(request);
    const { document, caller, dataConnect, book } = await loadStatement(request, workspaceId, documentId);
    const accountName = requiredString(body.accountName, "Account", 120);
    const approvalReason = optionalString(body.approvalReason, "Reason", 500);
    const skip = new Set(Array.isArray(body.skipRows) ? body.skipRows : []);
    const reading = await readStatement(document, parseReadOptions(body));
    if (body.digest !== reading.digest) {
      throw new ApiError(409, "changed", "This statement now reads differently. Check the preview again.");
    }
    const reasons = reasonsToCheck(reading);
    if (reasons.length > 0 && !approvalReason) {
      throw new ApiError(422, "check_first", `${reasons[0]} Check the statement, then say why it’s fine.`);
    }
    const rows = reading.rows.filter((row) => !skip.has(row.rowNumber));
    if (rows.length === 0) throw new ApiError(400, "no_rows", "Every transaction is unticked, so there is nothing to move.");

    const { data: ruleData } = await listLedgerRulesForImport(dataConnect, { bookKey: book.bookKey });
    const importId = randomUUID();
    await createStatementImport({
      id: importId,
      entityId: importId,
      workspaceId,
      companyId: book.companyId,
      personId: book.personId,
      bookKey: book.bookKey,
      accountName,
      accountKind: reading.kind,
      fileName: document.displayFilename,
      rowCount: rows.length,
      skippedCount: reading.rows.length - rows.length + reading.unreadable.length,
      documentId: document.id,
      reader: reading.reader,
      periodStart: reading.periodStart,
      periodEnd: reading.periodEnd,
      openingCents: reading.openingCents,
      closingCents: reading.closingCents,
      differenceCents: reading.differenceCents,
      approvalReason: reasons.length > 0 ? approvalReason : null,
      actorId: caller.uid,
      metadata: {
        fileName: document.displayFilename,
        accountName,
        rowCount: rows.length,
        ...(reasons.length > 0 ? { approvalReason } : {}),
      },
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
          postedDate: row.postedDate,
          description: row.description.slice(0, 500),
          amount: row.amount,
          accountName,
          fingerprint: fingerprint(row.date, row.amount, row.description, accountName),
          ...(categoryId ? { categoryId } : {}),
        };
      }),
    });
    return Response.json({ id: importId, moved: rows.length }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
