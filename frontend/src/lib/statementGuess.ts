// Works out how a bank's CSV or Excel export is laid out, so staff usually
// don't have to describe it. Staff always see the preview before anything is
// saved. Handles the exports in use: BMO, CIBC (no header row), RBC, TD,
// Wealthsimple and EzPath's own statement CSVs.

import { DATE_FORMATS, parseAmount, parseDate, type DateFormat, type StatementFormatConfig } from "./statementCsv";

export type AccountKind = "card" | "bank";

const clean = (value: string | undefined) => (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

const TRANSACTION_DATE = ["transaction_date", "transaction date", "trans. date", "trans date", "date"];
const POSTED_DATE = ["posting_date", "posting date", "posted date", "date posted", "posted_date"];
const DESCRIPTION = ["description", "transaction description", "activity description", "details", "narrative", "description 1"];
const DEBIT = ["debit", "withdrawals", "withdrawal", "debits", "cheques & debits ($)", "money out"];
const CREDIT = ["credit", "deposits", "deposit", "credits", "deposits & credits ($)", "money in"];
const AMOUNT = ["amount_cad", "amount", "amount ($)", "amount($)", "amount (cad)", "cad$", "amount ($cad)"];
const BALANCE = ["balance", "running balance", "balance ($)", "balance (cad)"];

export function guessKind(accountName: string): AccountKind {
  return /visa|master ?card|amex|american express|credit card|\bcard\b/i.test(accountName) ? "card" : "bank";
}

/** The layout of a file, or why it can't be worked out. */
export function guessFormat(
  rows: string[][],
): { config: StatementFormatConfig; kind: AccountKind } | { problem: string } {
  const lines = rows.slice(0, 15);
  const find = (header: string[], names: string[]) => {
    for (const name of names) {
      const index = header.indexOf(name);
      if (index >= 0) return index + 1;
    }
    return undefined;
  };
  let headerIndex = lines.findIndex((row) => {
    const header = row.map(clean);
    return find(header, [...TRANSACTION_DATE, ...POSTED_DATE]) && find(header, DESCRIPTION);
  });
  let dateColumn: number;
  let postedDateColumn: number | undefined;
  let descriptionColumn: number;
  let debitColumn: number | undefined;
  let creditColumn: number | undefined;
  let amountColumn: number | undefined;
  let balanceColumn: number | undefined;
  let typeColumn: number | undefined;
  let cardNumber = false;
  let amountIsCharge = false;

  if (headerIndex >= 0) {
    const header = lines[headerIndex].map(clean);
    const transaction = find(header, TRANSACTION_DATE);
    const posted = find(header, POSTED_DATE);
    dateColumn = (transaction ?? posted)!;
    postedDateColumn = transaction && posted ? posted : undefined;
    descriptionColumn = find(header, DESCRIPTION)!;
    debitColumn = find(header, DEBIT);
    creditColumn = find(header, CREDIT);
    amountColumn = find(header, AMOUNT);
    balanceColumn = find(header, BALANCE);
    typeColumn = find(header, ["transaction_type", "type"]);
    amountIsCharge = header.includes("amount_cad");
  } else {
    // A bank download without a heading row (CIBC): date, description, out, in, card number.
    const first = lines[0] ?? [];
    if (!DATE_FORMATS.some((format) => parseDate(first[0] ?? "", format)) || first.length < 4 || first.length > 5) {
      return { problem: "I can’t tell which columns hold the date, description and amount." };
    }
    headerIndex = -1;
    dateColumn = 1;
    descriptionColumn = 2;
    debitColumn = 3;
    creditColumn = 4;
    cardNumber = /\*{2,}/.test(first[4] ?? "");
    if (first.length === 5 && !cardNumber) balanceColumn = 5;
  }
  const twoColumns = Boolean(debitColumn && creditColumn);
  if (!twoColumns && !amountColumn) return { problem: "I can’t find an amount column." };

  const data = rows.slice(headerIndex + 1);
  const dates = data.map((row) => (row[dateColumn - 1] ?? "").trim()).filter(Boolean);
  const possible = DATE_FORMATS.filter((format) => dates.length > 0 && dates.every((date) => parseDate(date, format)));
  // Formats that read every date the same way aren't a conflict.
  const readings = new Map<string, DateFormat>();
  for (const format of possible) {
    const key = dates.map((date) => parseDate(date, format)).join();
    if (!readings.has(key)) readings.set(key, format);
  }
  if (readings.size === 0) return { problem: `I can’t read the dates, such as “${dates[0] ?? ""}”.` };
  if (readings.size > 1) {
    return { problem: `Dates such as “${dates[0]}” could be day/month or month/day. Choose the bank format yourself.` };
  }
  const amounts = data.map((row) => parseAmount(row[(amountColumn ?? 1) - 1] ?? "", false));
  const types = typeColumn ? data.map((row) => clean(row[typeColumn! - 1])) : [];
  const kind: AccountKind =
    cardNumber || amountIsCharge || (Boolean(postedDateColumn) && !balanceColumn) ? "card" : "bank";
  // Cards list purchases as positive; in the portal money out is negative.
  const chargesArePositive = types.some((type) => type.startsWith("purchase"))
    ? types.some((type, index) => type.startsWith("purchase") && (amounts[index] ?? 0) > 0)
    : kind === "card" && amounts.filter((amount) => (amount ?? 0) > 0).length * 2 >= amounts.length;
  return {
    kind,
    config: {
      delimiter: ",",
      skipRows: headerIndex + 1,
      dateColumn,
      dateFormat: [...readings.values()][0],
      descriptionColumns: [descriptionColumn],
      amountMode: twoColumns ? "debitCredit" : "single",
      ...(twoColumns ? { debitColumn, creditColumn } : { amountColumn }),
      ...(postedDateColumn ? { postedDateColumn } : {}),
      ...(balanceColumn ? { balanceColumn } : {}),
      invertSign: !twoColumns && chargesArePositive,
      decimalComma: false,
    },
  };
}
