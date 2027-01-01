// Reading bank / credit card CSV exports. Runs in the browser (preview while
// setting up a format) and on the server (validation). Nothing here keeps
// the file: only normalized rows are sent to the server.

export type DateFormat =
  | "YYYY-MM-DD"
  | "MM/DD/YYYY"
  | "DD/MM/YYYY"
  | "YYYY/MM/DD"
  | "DD-MM-YYYY"
  | "MM-DD-YYYY"
  | "MMM DD YYYY"
  | "DD MMM YYYY"
  | "YYYY MMM DD";

export type StatementFormatConfig = {
  delimiter: "," | ";" | "\t";
  /** Rows to skip before the data (including the header row). */
  skipRows: number;
  /** 1-based column numbers. */
  dateColumn: number;
  dateFormat: DateFormat;
  /** Joined with " " (e.g. description + memo). */
  descriptionColumns: number[];
  amountMode: "single" | "debitCredit";
  amountColumn?: number;
  debitColumn?: number;
  creditColumn?: number;
  /** Credit card exports often show purchases as positive: flip the sign. */
  invertSign: boolean;
  /** "1 234,56" style amounts. */
  decimalComma: boolean;
  /** When the bank recorded it, if the file has both dates. */
  postedDateColumn?: number;
  /** Running balance, used only to check that no row is missing. */
  balanceColumn?: number;
};

export const DATE_FORMATS: DateFormat[] = ["YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY/MM/DD", "DD-MM-YYYY", "MM-DD-YYYY", "MMM DD YYYY", "DD MMM YYYY", "YYYY MMM DD"];

export const DEFAULT_FORMAT: StatementFormatConfig = {
  delimiter: ",",
  skipRows: 1,
  dateColumn: 1,
  dateFormat: "YYYY-MM-DD",
  descriptionColumns: [2],
  amountMode: "single",
  amountColumn: 3,
  invertSign: false,
  decimalComma: false,
};

export type ParsedRow = {
  rowNumber: number;
  date: string | null;
  description: string;
  amount: number | null;
  errors: string[];
  postedDate?: string | null;
  balance?: number | null;
};

export const MAX_IMPORT_ROWS = 3000;

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCsv(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

export function guessDelimiter(text: string): StatementFormatConfig["delimiter"] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = { ",": firstLine.split(",").length, ";": firstLine.split(";").length, "\t": firstLine.split("\t").length };
  return (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] as StatementFormatConfig["delimiter"]) ?? ",";
}

function validDate(year: number, month: number, day: number) {
  if (!year || month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Jan 30 2026", "JAN 30, 2026", "JAN302026" and "06-Apr-26", "6 April 2026". */
function parseNamedMonth(value: string, monthFirst: boolean) {
  const match = monthFirst
    ? /^([a-z]{3})[a-z]*\.?[\s-]*(\d{1,2}),?[\s-]*(\d{4}|\d{2})$/i.exec(value)
    : /^(\d{1,2})[\s-]*([a-z]{3})[a-z]*\.?,?[\s-]*(\d{4}|\d{2})$/i.exec(value);
  if (!match) return null;
  const month = MONTHS.indexOf((monthFirst ? match[1] : match[2]).toLowerCase()) + 1;
  const year = Number(match[3]);
  return validDate(year < 100 ? 2000 + year : year, month, Number(monthFirst ? match[2] : match[1]));
}

export function parseDate(value: string, format: DateFormat): string | null {
  if (format === "YYYY MMM DD") {
    const match = /^(\d{4})[\s-]*([a-z]{3}[a-z]*\.?[\s-]*\d{1,2})$/i.exec(value.trim());
    return match ? parseNamedMonth(`${match[2]} ${match[1]}`, true) : null;
  }
  if (format === "MMM DD YYYY" || format === "DD MMM YYYY") {
    return parseNamedMonth(value.trim(), format === "MMM DD YYYY");
  }
  const parts = value.trim().split(/[-/.\s]+/).map((part) => Number(part));
  if (parts.length < 3 || parts.some((part) => !Number.isInteger(part))) return null;
  const [a, b, c] = parts;
  const year = (y: number) => (y < 100 ? 2000 + y : y);
  switch (format) {
    case "YYYY-MM-DD":
    case "YYYY/MM/DD":
      return validDate(year(a), b, c);
    case "MM/DD/YYYY":
    case "MM-DD-YYYY":
      return validDate(year(c), a, b);
    case "DD/MM/YYYY":
    case "DD-MM-YYYY":
      return validDate(year(c), b, a);
  }
}

/** "$1,234.56", "(12.00)", "1 234,56", "-12" → number; "" → 0 for debit/credit. */
export function parseAmount(value: string, decimalComma: boolean): number | null {
  let text = value.trim().replace(/[$\s\u00a0]/g, "").replace(/CAD|USD/gi, "");
  if (text === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  if (text.endsWith("-")) {
    negative = true;
    text = text.slice(0, -1);
  }
  text = decimalComma ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  if (!/^[-+]?\d*\.?\d+$/.test(text)) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount)) return null;
  return Math.round((negative ? -amount : amount) * 100) / 100;
}

function cell(row: string[], column: number | undefined) {
  if (!column || column < 1) return "";
  return (row[column - 1] ?? "").trim();
}

/** Applies a format to parsed CSV rows. Row numbers are 1-based file lines. */
export function normalizeRows(rows: string[][], config: StatementFormatConfig): ParsedRow[] {
  return rows.slice(config.skipRows).map((row, index) => {
    const errors: string[] = [];
    const rawDate = cell(row, config.dateColumn);
    const date = parseDate(rawDate, config.dateFormat);
    if (!date) errors.push(`Date “${rawDate}” isn’t ${config.dateFormat}`);
    const description = config.descriptionColumns
      .map((column) => cell(row, column))
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .slice(0, 500);
    if (!description) errors.push("No description");
    let amount: number | null;
    if (config.amountMode === "single") {
      amount = parseAmount(cell(row, config.amountColumn), config.decimalComma);
    } else {
      const debit = parseAmount(cell(row, config.debitColumn), config.decimalComma);
      const credit = parseAmount(cell(row, config.creditColumn), config.decimalComma);
      amount = debit === null && credit === null ? null : Math.round(((credit ?? 0) - Math.abs(debit ?? 0)) * 100) / 100;
    }
    if (amount === null) errors.push("No amount");
    else if (config.invertSign) amount = -amount;
    return {
      rowNumber: config.skipRows + index + 1,
      date,
      description,
      amount,
      errors,
      ...(config.postedDateColumn ? { postedDate: parseDate(cell(row, config.postedDateColumn), config.dateFormat) } : {}),
      ...(config.balanceColumn ? { balance: parseAmount(cell(row, config.balanceColumn), config.decimalComma) } : {}),
    };
  });
}

const cents = (amount: number) => Math.round(amount * 100);

/**
 * Whether each running balance follows from the one before (oldest or newest
 * first). null = no balances to check.
 */
export function checkRunningBalance(rows: ParsedRow[]): { ok: boolean; message: string } | null {
  const valid = rows.filter((row) => row.errors.length === 0);
  if (valid.length < 2 || valid.some((row) => row.balance === null || row.balance === undefined)) return null;
  const firstBreak = (ordered: ParsedRow[]) => {
    const breaks = ordered.filter(
      (row, index) => index > 0 && cents(ordered[index - 1].balance!) + cents(row.amount!) !== cents(row.balance!),
    );
    return { count: breaks.length, row: breaks[0] };
  };
  const oldest = firstBreak(valid);
  const newest = firstBreak([...valid].reverse());
  const best = oldest.count <= newest.count ? oldest : newest;
  return best.count === 0
    ? { ok: true, message: "Every running balance follows." }
    : { ok: false, message: `The balance doesn’t follow at “${best.row.description}” (line ${best.row.rowNumber}).` };
}

export type KnownTransaction = {
  transactionDate: string;
  postedDate?: string | null;
  amount: number;
  accountName: string;
};

/**
 * Rows that are probably in the portal already: same account and amount, and
 * a transaction or posting date in common. Descriptions are ignored because a
 * bank's CSV and PDF word them differently. Each known transaction accounts
 * for one row, so two real purchases on a day aren't both flagged for one.
 */
export function findExisting(
  rows: { rowNumber: number; date: string; postedDate?: string | null; amount: number }[],
  known: KnownTransaction[],
  accountName: string,
) {
  const account = accountName.trim().toLowerCase();
  const byAmount = new Map<number, KnownTransaction[]>();
  for (const item of known) {
    if (item.accountName.trim().toLowerCase() !== account) continue;
    const key = cents(item.amount);
    byAmount.set(key, [...(byAmount.get(key) ?? []), item]);
  }
  const found = new Set<number>();
  for (const row of rows) {
    const list = byAmount.get(cents(row.amount)) ?? [];
    const dates = [row.date, row.postedDate].filter(Boolean);
    const index = list.findIndex((item) => dates.includes(item.transactionDate) || (item.postedDate && dates.includes(item.postedDate)));
    if (index >= 0) {
      found.add(row.rowNumber);
      list.splice(index, 1);
    }
  }
  return found;
}

/** Same date, amount, description and account = likely the same transaction. */
export function fingerprint(date: string, amount: number, description: string, accountName: string) {
  const normalized = description.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${date}|${amount.toFixed(2)}|${normalized}|${accountName.trim().toLowerCase()}`;
}

/** Validates a saved format (from the database or a request). */
export function validateFormat(value: unknown): StatementFormatConfig | null {
  if (!value || typeof value !== "object") return null;
  const config = value as Partial<StatementFormatConfig>;
  const column = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100;
  if (![",", ";", "\t"].includes(config.delimiter as string)) return null;
  if (typeof config.skipRows !== "number" || config.skipRows < 0 || config.skipRows > 50) return null;
  if (!column(config.dateColumn) || !DATE_FORMATS.includes(config.dateFormat as DateFormat)) return null;
  if (!Array.isArray(config.descriptionColumns) || config.descriptionColumns.length === 0 || !config.descriptionColumns.every(column)) return null;
  if (config.amountMode === "single" ? !column(config.amountColumn) : !(column(config.debitColumn) && column(config.creditColumn))) return null;
  if (config.postedDateColumn !== undefined && !column(config.postedDateColumn)) return null;
  if (config.balanceColumn !== undefined && !column(config.balanceColumn)) return null;
  return {
    ...(config.postedDateColumn ? { postedDateColumn: config.postedDateColumn } : {}),
    ...(config.balanceColumn ? { balanceColumn: config.balanceColumn } : {}),
    delimiter: config.delimiter as StatementFormatConfig["delimiter"],
    skipRows: config.skipRows,
    dateColumn: config.dateColumn as number,
    dateFormat: config.dateFormat as DateFormat,
    descriptionColumns: config.descriptionColumns,
    amountMode: config.amountMode === "debitCredit" ? "debitCredit" : "single",
    amountColumn: config.amountColumn,
    debitColumn: config.debitColumn,
    creditColumn: config.creditColumn,
    invertSign: config.invertSign === true,
    decimalComma: config.decimalComma === true,
  };
}

export function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(amount);
}

/** CSV cell that spreadsheets won't treat as a formula. */
export function csvCell(value: string | number | boolean | null | undefined) {
  let text = value === null || value === undefined ? "" : String(value);
  const plainNumber = /^-?\d+(\.\d+)?$/.test(text);
  if (typeof value === "string" && !plainNumber && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
