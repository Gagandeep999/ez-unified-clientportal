import "server-only";

import { MAX_IMPORT_ROWS } from "@/lib/statementCsv";
import { ApiError } from "./http";

export type ImportRow = { rowNumber: number; date: string; description: string; amount: number };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Normalized rows sent by the browser, re-validated here. */
export function parseImportRows(value: unknown): ImportRow[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError(400, "no_rows", "There are no transactions to import.");
  }
  if (value.length > MAX_IMPORT_ROWS) {
    throw new ApiError(400, "too_many_rows", `Import at most ${MAX_IMPORT_ROWS} transactions at a time.`);
  }
  return value.map((raw, index) => {
    const row = raw as Record<string, unknown>;
    const date = typeof row.date === "string" ? row.date : "";
    const description = typeof row.description === "string" ? row.description.trim().slice(0, 500) : "";
    const amount = typeof row.amount === "number" ? Math.round(row.amount * 100) / 100 : NaN;
    const rowNumber = typeof row.rowNumber === "number" && Number.isInteger(row.rowNumber) ? row.rowNumber : index + 1;
    if (!DATE_PATTERN.test(date) || Number.isNaN(Date.parse(date)) || !description || !Number.isFinite(amount) || Math.abs(amount) >= 1e10) {
      throw new ApiError(400, "invalid_row", `Row ${rowNumber} isn’t valid. Fix the format and preview again.`);
    }
    return { rowNumber, date, description, amount };
  });
}

/** First rule whose text appears in the description (case-insensitive). */
export function matchRule(
  rules: { pattern: string; category: { id: string; isActive: boolean } }[],
  description: string,
) {
  const text = description.toLowerCase();
  const rule = rules
    .filter((candidate) => candidate.category.isActive)
    .sort((a, b) => b.pattern.length - a.pattern.length)
    .find((candidate) => text.includes(candidate.pattern.toLowerCase()));
  return rule?.category.id ?? null;
}
