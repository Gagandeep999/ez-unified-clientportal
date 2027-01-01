// How a transaction is prepared for Sage. Same rules as the desktop tool
// (D:\Sage\Code\Sage-Expert\sage_expert_core.py). Money in is positive.

import type { AccountKind } from "./statementGuess";

export type MapperRule = { pattern: string; vendor: string; item: string };
export type SageFields = { vendor: string; item: string; taxCode: string; include: boolean; isSale: boolean };
export type SageSource = { description: string; amount: number; kind: AccountKind };
export type PastRow = { vendor: string; taxCode: string; include: boolean };

const PROVINCES = "QC|ON|BC|AB|MB|SK|NS|NB|NL|PE|YT|NT|NU";
const CITIES: [string, RegExp][] = [
  ["ON", /\b(TORONTO|MARKHAM|MISSISSAUGA|NORTH YORK|SCARBOROUGH|WHITBY|OTTAWA|HALTON HILLS|RICHMOND HILL|BRAMPTON|KINGSTON|CORNWALL|VAUGHAN|HAMILTON|OSHAWA|MALLORYTOWN|ODESSA|MORRISBURG|BAINSVILLE)\b/i],
  ["BC", /\b(VANCOUVER|RICHMOND BC)\b/i],
  ["AB", /\b(CALGARY|EDMONTON)\b/i],
  ["NS", /\bHALIFAX\b/i],
];
const CARD_PAYMENT = /PAYMENT THANK YOU|PAYMENT RECEIVED|SCOTIABANK TRANSIT|PAYMENT - THANK YOU|AUTOMATIC PAYMENT|^PAYMENT FROM|PAIEMENT MERCI/i;
const BANK_ITEM =
  /SERVICE CHARGE|PLAN FEE|E-TFR|E-TRANSFER|\bFEE\b|INTEREST|^INTERET|ACHATS REGULIERS|PMT CODE|PAYMENT CODE|G-QST|ONLINE BILL PAYMENT|TRANSFER (IN|OUT)|ONLINE BANKING TRANSFER|COMMERCIAL TAXES|PAY-FILE FEES|WITHDRAWAL|TFR-/i;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The longest matching text wins, and it must start a word: PAY matches
 * "QUEBE PAY" but not "HELPPAY". Texts of 3 letters or fewer must be whole words.
 */
export function findVendor<T extends MapperRule>(description: string, rules: T[]): T | null {
  let best: T | null = null;
  for (const rule of rules) {
    if (!rule.pattern || (best && rule.pattern.length <= best.pattern.length)) continue;
    const end = rule.pattern.length <= 3 ? "(?!\\p{L})" : "";
    if (new RegExp(`(?<!\\p{L})${escape(rule.pattern)}${end}`, "iu").test(description)) best = rule;
  }
  return best;
}

export function provinceOf(description: string) {
  const end = new RegExp(`\\b(${PROVINCES})$`).exec(description.trim());
  if (end) return end[1];
  return CITIES.find(([, cities]) => cities.test(description))?.[0] ?? "";
}

export function isCardPayment(row: SageSource) {
  return CARD_PAYMENT.test(row.description);
}

const isRefund = (row: SageSource) => row.kind === "card" && row.amount > 0;

function mostCommon(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** past: how this vendor was treated in earlier statements, newest first. */
export function suggest(row: SageSource, rules: MapperRule[], past: PastRow[]): SageFields {
  const rule = isCardPayment(row) ? null : findVendor(row.description, rules);
  const vendor = rule?.vendor ?? "";
  const item = rule?.item ?? "";
  const known = Boolean(vendor && item);
  const earlier = past.filter((entry) => entry.vendor.toLowerCase() === vendor.toLowerCase()).slice(0, 10);
  const included = earlier.filter((entry) => entry.include);
  let taxCode = "";
  // Insurance carries no GST/QST.
  if (known && !/insurance/i.test(item)) {
    taxCode = provinceOf(row.description) || (mostCommon(included.map((entry) => entry.taxCode)) ?? "QC");
  }
  return {
    vendor,
    item,
    taxCode,
    include: known && !isRefund(row) && (earlier.length === 0 || included.length * 2 >= earlier.length),
    isSale: row.kind === "bank" && row.amount > 0,
  };
}

export type RowNote = { kind: "look" | "ok" | "bank"; text: string };

/** What staff should notice about a row. "look" rows are listed first. */
export function noteFor(row: SageSource, fields: SageFields): RowNote {
  if (isCardPayment(row)) return { kind: "bank", text: "Card payment" };
  if (isRefund(row)) return { kind: "look", text: "Refund: decide" };
  const known = Boolean(fields.vendor && fields.item);
  if (fields.include && !known) return { kind: "look", text: "Needs a vendor and item" };
  if (known) {
    return fields.include && fields.taxCode && row.kind === "card" && !provinceOf(row.description)
      ? { kind: "ok", text: `No province shown: ${fields.taxCode} assumed` }
      : { kind: "ok", text: "" };
  }
  return BANK_ITEM.test(row.description) ? { kind: "bank", text: "Bank item" } : { kind: "look", text: "New vendor" };
}

/** Problems that stop an IMP file from being created. */
export function problemsWith(row: SageSource, fields: SageFields, taxCodes: readonly string[]): string[] {
  if (!fields.include) return [];
  const problems: string[] = [];
  if (!fields.vendor.trim() || !fields.item.trim()) problems.push("Needs a vendor and an item.");
  if (row.amount === 0) problems.push("The amount is zero.");
  if (isCardPayment(row)) problems.push("This is a card payment, not a purchase.");
  if (row.kind === "card" && fields.isSale) problems.push("A card transaction can’t be a sale.");
  if (row.kind === "bank" && row.amount > 0 && !fields.isSale) problems.push("Money came in, but Sale is off.");
  if (row.kind === "bank" && row.amount < 0 && fields.isSale) problems.push("Money went out, but Sale is on.");
  if (fields.taxCode && !taxCodes.includes(fields.taxCode)) problems.push(`Unknown tax code ${fields.taxCode}.`);
  return problems;
}

/** What Sage receives: a sale or purchase total, negative for a refund. */
export function totalCents(row: SageSource, isSale: boolean) {
  const cents = Math.round(row.amount * 100);
  return isSale ? cents : -cents;
}

/** A short text from a description that is likely to repeat every month. */
export function patternFrom(description: string) {
  return description
    .replace(/^(Debit Card Purchase|Direct Deposit|Pre-Authorized Payment),\s*/i, "")
    .replace(/^(Contactless )?Interac purchase - \d+ (\w*\d\w* )?|^(Payroll Deposit|Misc Payment|Bill Payment) /i, "")
    .split(/\s+(?=[#*\d])|\*/)[0]
    .split(/\s+/)
    .slice(0, 2)
    .join(" ");
}
