import "server-only";

import { createHash } from "node:crypto";
import readExcelFile from "read-excel-file/node";
import { listStatementFormats } from "@dataconnect/admin-generated";
import {
  checkRunningBalance,
  findExisting,
  fingerprint,
  MAX_IMPORT_ROWS,
  normalizeRows,
  parseCsv,
  type StatementFormatConfig,
  validateFormat,
} from "@/lib/statementCsv";
import { type AccountKind, guessFormat, guessKind } from "@/lib/statementGuess";
import { adminBucket, adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, optionalString } from "./http";
import { requireLedgerAccess } from "./ledger";
import { sameId } from "./records";
import { getStatementDocument, listKnownTransactions, type StatementDocument } from "./statementDb";
import { readPdfStatement } from "./statementReader";
import { requireWorkspaceAccess } from "./workspaceAccess";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_TABLE_BYTES = 10 * 1024 * 1024;

export type StatementRow = {
  rowNumber: number;
  date: string;
  postedDate: string | null;
  description: string;
  amount: number;
};

export type StatementReading = {
  source: "pdf" | "table";
  /** Layout that read the PDF. */
  reader: string | null;
  kind: AccountKind;
  rows: StatementRow[];
  /** Lines of a CSV or Excel file that aren't a full transaction. */
  unreadable: { rowNumber: number; text: string; reason: string }[];
  periodStart: string | null;
  periodEnd: string | null;
  openingCents: number | null;
  closingCents: number | null;
  /** 0 = the rows explain the closing balance; null = nothing to check. */
  differenceCents: number | null;
  /** Running balance of a CSV, if it has one. */
  balance: { ok: boolean; message: string } | null;
  warnings: string[];
  /** Changes when the reading changes between the preview and the move. */
  digest: string;
};

/** A filed document that staff may move. The business or person comes from its label. */
export async function loadStatement(request: Request, workspaceId: string, documentId: string) {
  const access = await requireWorkspaceAccess(request, workspaceId);
  if (!access.isAdmin) throw new ApiError(403, "forbidden", "Only EzPath can do that.");
  if (!isUuid(documentId)) throw new ApiError(404, "not_found", "Document not found.");
  const { document, status } = await getStatementDocument(documentId);
  if (!document?.isActive || !sameId(document.workspace.id, workspaceId)) {
    throw new ApiError(404, "not_found", "Document not found.");
  }
  const owner = document.company
    ? `company:${document.company.id}`
    : document.person
      ? `person:${document.person.id}`
      : null;
  if (!owner || document.category !== "BANK_STATEMENT") {
    throw new ApiError(
      409,
      "not_filed",
      "Organize this file first: choose the business or person and the Bank statement folder.",
    );
  }
  if (status === "MOVED") {
    throw new ApiError(409, "already_moved", "This statement is already in Transactions. Undo its import there to move it again.");
  }
  const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, owner, { staffOnly: true });
  return { document, caller, dataConnect, book };
}

function isPdf(document: StatementDocument) {
  return document.contentType === "application/pdf";
}

async function download(document: StatementDocument) {
  if (document.sizeBytes > MAX_TABLE_BYTES) throw new ApiError(413, "too_large", "This file is over 10 MB.");
  const file = adminBucket().file(document.storagePath);
  const [exists] = await file.exists();
  if (!exists) throw new ApiError(404, "not_found", "The file is no longer available.");
  const [data] = await file.download();
  return data;
}

/** CSV text: UTF-8, or the older Windows encoding some banks and Excel still use. */
function decode(data: Buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

function delimiterOf(text: string) {
  const sample = text.split(/\r?\n/).slice(0, 10).join("\n");
  const counts = [",", ";", "\t"].map((mark) => ({ mark, count: sample.split(mark).length }));
  return counts.sort((a, b) => b.count - a.count)[0].mark;
}

async function readTable(document: StatementDocument, delimiter?: string): Promise<string[][]> {
  const data = await download(document);
  if (document.contentType === XLSX) {
    let sheets: { data: unknown[][] }[];
    try {
      sheets = await readExcelFile(data);
    } catch {
      throw new ApiError(422, "unreadable", "This Excel file couldn’t be read. It may be damaged or password-protected.");
    }
    return (sheets[0]?.data ?? [])
      .map((row) =>
        row.map((cell) =>
          cell === null || cell === undefined ? "" : cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell as string | number | boolean),
        ),
      )
      .filter((row) => row.some((cell) => cell.trim() !== ""));
  }
  if (document.contentType !== "text/csv" && document.contentType !== "text/plain") {
    throw new ApiError(
      415,
      "unsupported",
      "Only CSV, Excel (.xlsx) and PDF statements can be moved. Type a photo into a CSV and upload that.",
    );
  }
  const text = decode(data);
  return parseCsv(text, delimiter ?? delimiterOf(text));
}

export type ReadOptions = {
  /** One of the saved bank formats, when the layout can't be worked out. */
  formatId: string | null;
  /** Staff saw that money in and out are the wrong way round. */
  swapSigns: boolean;
  kind: AccountKind | null;
};

export function parseReadOptions(body: Record<string, unknown>): ReadOptions {
  const formatId = optionalString(body.formatId, "Format", 40);
  if (formatId && !isUuid(formatId)) throw new ApiError(400, "invalid_field", "Choose a valid format.");
  return {
    formatId,
    swapSigns: body.swapSigns === true,
    kind: body.kind === "card" || body.kind === "bank" ? body.kind : null,
  };
}

async function savedFormat(formatId: string) {
  const { data } = await listStatementFormats(adminDataConnect());
  const format = data.statementFormats.find((row) => row.isActive && sameId(row.id, formatId));
  const config = validateFormat(format?.configuration);
  if (!config) throw new ApiError(404, "not_found", "That bank format no longer exists.");
  return config;
}

/** Reads the stored file. The same file always gives the same rows. */
export async function readStatement(document: StatementDocument, options: ReadOptions): Promise<StatementReading> {
  let reading: Omit<StatementReading, "digest">;
  if (isPdf(document)) {
    const pdf = await readPdfStatement(document.storagePath);
    const sum = pdf.rows.reduce((total, row) => total + row.amountCents, 0);
    reading = {
      source: "pdf",
      reader: pdf.account,
      kind: pdf.kind,
      rows: pdf.rows.map(({ amountCents, ...row }) => ({ ...row, amount: amountCents / 100 })),
      unreadable: [],
      periodStart: pdf.periodStart,
      periodEnd: pdf.periodEnd,
      openingCents: pdf.openingCents,
      closingCents: pdf.closingCents,
      differenceCents: pdf.closingCents - pdf.openingCents - sum,
      balance: null,
      warnings: pdf.warnings,
    };
  } else {
    let config: StatementFormatConfig;
    let kind: AccountKind;
    let table: string[][];
    if (options.formatId) {
      config = await savedFormat(options.formatId);
      kind = guessKind(`${document.detail ?? ""} ${document.displayFilename}`);
      table = await readTable(document, config.delimiter);
    } else {
      table = await readTable(document);
      const guess = guessFormat(table);
      if ("problem" in guess) {
        throw new ApiError(
          422,
          "choose_format",
          `${guess.problem} Nothing was moved. Choose a saved bank format below, or add one under “Import statement” in Transactions.`,
        );
      }
      config = guess.config;
      kind = guess.kind;
    }
    if (options.swapSigns) config = { ...config, invertSign: !config.invertSign };
    const parsed = normalizeRows(table, config);
    const swapTwoColumns = options.swapSigns && config.amountMode === "debitCredit" ? -1 : 1;
    const good = parsed.filter((row) => row.errors.length === 0);
    reading = {
      source: "table",
      reader: null,
      kind: options.kind ?? kind,
      rows: good.map((row) => ({
        rowNumber: row.rowNumber,
        date: row.date!,
        postedDate: row.postedDate ?? null,
        description: row.description,
        amount: row.amount! * swapTwoColumns,
      })),
      unreadable: parsed
        .filter((row) => row.errors.length > 0)
        .map((row) => ({
          rowNumber: row.rowNumber,
          text: (table[row.rowNumber - 1] ?? []).filter(Boolean).join(" · ").slice(0, 200),
          reason: row.errors.join(" "),
        })),
      periodStart: null,
      periodEnd: null,
      openingCents: null,
      closingCents: null,
      differenceCents: null,
      balance: options.swapSigns ? null : checkRunningBalance(parsed),
      warnings: [],
    };
    const today = new Date().toISOString().slice(0, 10);
    const late = reading.rows.filter((row) => row.date > today);
    if (late.length > 0) {
      reading.warnings.push(`${late.length} date${late.length === 1 ? " is" : "s are"} in the future. Check day and month.`);
    }
    const dates = reading.rows.map((row) => row.date).sort();
    if (dates.length > 1 && Date.parse(dates[dates.length - 1]) - Date.parse(dates[0]) > 400 * 86_400_000) {
      reading.warnings.push(`The dates run from ${dates[0]} to ${dates[dates.length - 1]}. Check them.`);
    }
  }
  if (reading.rows.length === 0) throw new ApiError(422, "no_rows", "There are no transactions in this file.");
  if (reading.rows.length > MAX_IMPORT_ROWS) {
    throw new ApiError(422, "too_many_rows", `This file has more than ${MAX_IMPORT_ROWS} transactions. Split it first.`);
  }
  const digest = createHash("sha256")
    .update(JSON.stringify([reading.kind, reading.rows, reading.openingCents, reading.closingCents]))
    .digest("hex");
  return { ...reading, digest };
}

/** What must be accepted, with a reason, before the rows can be moved. */
export function reasonsToCheck(reading: StatementReading) {
  const reasons: string[] = [];
  if (reading.differenceCents) {
    reasons.push(`The transactions don’t explain the closing balance: ${(reading.differenceCents / 100).toFixed(2)} is missing.`);
  }
  if (reading.balance && !reading.balance.ok) reasons.push(reading.balance.message);
  if (reading.unreadable.length > 0) {
    reasons.push(`${reading.unreadable.length} line${reading.unreadable.length === 1 ? "" : "s"} can’t be read and won’t be moved.`);
  }
  return reasons;
}

const shiftDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Rows already in Transactions, and rows listed twice in an unproved CSV. */
export async function findDuplicates(bookKey: string, accountName: string, reading: StatementReading) {
  const dates = reading.rows.flatMap((row) => [row.date, row.postedDate ?? row.date]).sort();
  const known = await listKnownTransactions(bookKey, shiftDays(dates[0], -10), shiftDays(dates[dates.length - 1], 10));
  const existing = findExisting(reading.rows, known, accountName);
  const repeated = new Set<number>();
  // A balance that follows proves that a repeated row is real.
  if (reading.source === "table" && !reading.balance?.ok) {
    const seen = new Set<string>();
    for (const row of reading.rows) {
      const print = fingerprint(row.date, row.amount, row.description, accountName);
      if (seen.has(print)) repeated.add(row.rowNumber);
      seen.add(print);
    }
  }
  return { existing, repeated };
}

/** "RBC-Chequing-Nov.pdf" → "RBC-Chequing", when nothing better is known. */
export function accountNameFor(document: StatementDocument, reader: string | null) {
  return (
    document.detail ||
    reader ||
    document.displayFilename
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_ ](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*([-_ ]?\d{4})?$/i, "")
  ).slice(0, 120);
}
