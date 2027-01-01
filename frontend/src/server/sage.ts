import "server-only";

import { assignInvoiceNumbers, buildImp, centsText, type ImpRow, invoiceKey, TAX_CODES } from "@/lib/sageImp";
import { noteFor, problemsWith, type SageFields, suggest, totalCents } from "@/lib/sageRules";
import { type AccountKind, guessKind } from "@/lib/statementGuess";
import { ApiError, isUuid } from "./http";
import {
  getSageBook,
  getSageStatement,
  listInvoiceNumbers,
  listPastDetails,
  type SageDetailWrite,
} from "./statementDb";

/** One line of text for Sage: no line breaks or other control characters. */
export function sageText(value: unknown, field: string, maxLength = 100) {
  if (typeof value !== "string") throw new ApiError(400, "invalid_field", `${field} must be text.`);
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (text.length > maxLength) throw new ApiError(400, "invalid_field", `${field} must be ${maxLength} characters or fewer.`);
  return text;
}

/** The fields staff changed, from a request. */
export function parseSageChanges(value: unknown): Partial<SageFields> {
  const body = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const changes: Partial<SageFields> = {};
  if (body.vendor !== undefined) changes.vendor = sageText(body.vendor, "Vendor");
  if (body.item !== undefined) changes.item = sageText(body.item, "Item");
  if (body.taxCode !== undefined) {
    if (body.taxCode !== "" && !TAX_CODES.includes(body.taxCode as string)) {
      throw new ApiError(400, "invalid_field", "Choose a tax code from the list.");
    }
    changes.taxCode = body.taxCode as string;
  }
  for (const field of ["include", "isSale"] as const) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "boolean") throw new ApiError(400, "invalid_field", "Tick or untick the box.");
    changes[field] = body[field];
  }
  if (Object.keys(changes).length === 0) throw new ApiError(400, "invalid_field", "Nothing to change.");
  return changes;
}

/**
 * One imported statement with what goes into Sage for each transaction: what
 * staff saved, or the mapper's suggestion where nobody has touched the row.
 */
export async function loadSageStatement(bookKey: string, importId: string) {
  if (!isUuid(importId)) throw new ApiError(404, "not_found", "Statement not found.");
  const [statement, sageBook] = await Promise.all([getSageStatement(bookKey, importId), getSageBook(bookKey)]);
  const ledgerImport = statement.ledgerImport;
  if (!ledgerImport || ledgerImport.bookKey !== bookKey) throw new ApiError(404, "not_found", "Statement not found.");
  const transactions = statement.ledgerTransactions;
  const kind: AccountKind =
    ledgerImport.accountKind === "card" || ledgerImport.accountKind === "bank"
      ? ledgerImport.accountKind
      : guessKind(ledgerImport.accountName);
  const firstDate = transactions.map((row) => row.transactionDate).sort()[0];
  const past = firstDate ? await listPastDetails(bookKey, firstDate) : [];
  const saved = new Map(statement.sageDetails.map((row) => [row.transaction.id, row]));
  const files = sageBook.sageFiles.filter((file) => file.ledgerImport.id === ledgerImport.id);
  const current = files.find((file) => !file.replacedAt) ?? null;
  const rows = transactions.map((transaction) => {
    const source = { description: transaction.description, amount: transaction.amount, kind };
    const detail = saved.get(transaction.id);
    const fields: SageFields = detail
      ? { vendor: detail.vendor, item: detail.item, taxCode: detail.taxCode, include: detail.include, isSale: detail.isSale }
      : suggest(source, sageBook.sageMapperRules, past);
    return {
      id: transaction.id,
      rowNumber: transaction.rowNumber,
      date: transaction.transactionDate,
      description: transaction.description,
      amount: transaction.amount,
      clientNote: transaction.note,
      category: transaction.category?.name ?? null,
      ...fields,
      saved: Boolean(detail),
      invoiceNumber: current ? (detail?.invoiceNumber ?? null) : null,
      note: noteFor(source, fields),
      problems: problemsWith(source, fields, TAX_CODES),
    };
  });
  return { ledgerImport, kind, rows, files, current, locked: Boolean(current?.importedAt), rules: sageBook.sageMapperRules };
}

export type SageStatement = Awaited<ReturnType<typeof loadSageStatement>>;
export type SageRow = SageStatement["rows"][number];

export function assertUnlocked(statement: SageStatement) {
  if (statement.locked) {
    throw new ApiError(409, "locked", "This statement is already in Sage, so it can’t be changed here.");
  }
}

export function detailWrite(
  row: SageRow,
  changes: Partial<SageFields>,
  context: { workspaceId: string; bookKey: string; actorId: string; now: string },
): SageDetailWrite {
  const { vendor, item, taxCode, include, isSale } = { ...row, ...changes };
  return {
    transactionId: row.id,
    workspaceId: context.workspaceId,
    bookKey: context.bookKey,
    vendor,
    item,
    taxCode,
    include,
    isSale,
    invoiceNumber: null,
    sageFileId: null,
    updatedById: context.actorId,
    updatedAt: context.now,
  };
}

/** Builds the IMP text, or throws with what still has to be fixed. */
export async function prepareImp(bookKey: string, statement: SageStatement) {
  const wrong = statement.rows.filter((row) => row.problems.length > 0);
  if (wrong.length > 0) {
    throw new ApiError(
      422,
      "fix_rows",
      `Fix ${wrong.length} transaction${wrong.length === 1 ? "" : "s"} first. ${wrong[0].description}: ${wrong[0].problems[0]}`,
    );
  }
  const included = statement.rows.filter((row) => row.include);
  if (included.length === 0) throw new ApiError(422, "nothing_ticked", "Tick at least one transaction for Sage.");
  const impRows: ImpRow[] = included.map((row) => ({
    id: row.id,
    date: row.date,
    vendor: row.vendor,
    item: row.item,
    taxCode: row.taxCode,
    isSale: row.isSale,
    totalCents: totalCents({ ...row, kind: statement.kind }, row.isSale),
  }));
  const dates = impRows.map((row) => row.date).sort();
  const others = await listInvoiceNumbers(bookKey, statement.ledgerImport.id, dates[0], dates[dates.length - 1]);
  const used = new Set(others.flatMap((row) => (row.invoiceNumber ? [invoiceKey(row.vendor, row.invoiceNumber)] : [])));
  const numbered = assignInvoiceNumbers(impRows, used);
  const purchases = numbered.filter((row) => !row.isSale);
  const sales = numbered.filter((row) => row.isSale);
  const sum = (rows: ImpRow[]) => rows.reduce((total, row) => total + row.totalCents, 0);
  const account = statement.ledgerImport.accountName
    .normalize("NFD")
    .replace(/[^\w -]+/g, "")
    .trim()
    .replace(/\s+/g, "-");
  return {
    text: buildImp(numbered),
    invoiceNumbers: new Map(numbered.map((row) => [row.id, row.invoiceNumber])),
    fileName: `${account || "Statement"}-${dates[dates.length - 1].slice(0, 7)}.IMP`,
    purchaseCount: purchases.length,
    saleCount: sales.length,
    purchaseCents: sum(purchases),
    saleCents: sum(sales),
    totals: { purchases: centsText(sum(purchases)), sales: centsText(sum(sales)) },
  };
}
