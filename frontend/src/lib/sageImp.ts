// Creates Sage 50 import (.IMP) files. Must give exactly what the desktop
// tool gives (D:\Sage\Code\Sage-Expert\bank_to_imp.py), which Sage accepts.
// Amounts are whole cents and every step is whole-number arithmetic.

export type ImpRow = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  vendor: string;
  item: string;
  taxCode: string;
  isSale: boolean;
  /** What the customer paid or the vendor charged; negative for a refund. */
  totalCents: number;
};

// Rates in thousandths of a percent: 9.975% = 9975.
const GST = ["GST/HST", 5000] as const;
const TAXES: Record<string, readonly (readonly [string, number])[]> = {
  AB: [GST],
  BC: [["PST", 7000], GST],
  MB: [["PST", 7000], GST],
  NB: [["GST/HST", 15000]],
  NL: [["GST/HST", 15000]],
  NS: [["GST/HST", 15000]],
  NT: [GST],
  NU: [GST],
  ON: [["GST/HST", 13000]],
  PE: [["GST/HST", 15000]],
  QC: [GST, ["QST", 9975]],
  SK: [["PST", 6000], GST],
  YT: [GST],
  GST: [GST],
};

export const TAX_CODES = ["QC", "ON", "GST", "AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "PE", "SK", "YT"];

/** Rounds half away from zero, like the desktop tool. */
function divideHalfUp(value: number, by: number) {
  const size = Math.abs(value) * 2 + by;
  return Math.sign(value) * ((size - (size % (by * 2))) / (by * 2));
}

/** Drops the remainder, like the desktop tool. */
function divideDown(value: number, by: number) {
  return (value - (value % by)) / by;
}

/** Splits a tax-included total into the amount before tax and each tax. */
export function splitTaxes(totalCents: number, taxCode: string) {
  const profile = TAXES[taxCode] ?? [];
  if (profile.length === 0) return { subtotalCents: totalCents, taxes: [] as { name: string; rate: number; cents: number }[] };
  const combined = profile.reduce((sum, [, rate]) => sum + rate, 0);
  const subtotal = divideDown(totalCents * 100_000, 100_000 + combined);
  const taxes = profile.map(([name, rate]) => ({
    name,
    rate,
    cents: profile.length === 1 ? totalCents - subtotal : divideHalfUp(subtotal * rate, 100_000),
  }));
  // A leftover cent goes to the last tax, so the parts add up to the total.
  taxes[taxes.length - 1].cents += totalCents - subtotal - taxes.reduce((sum, tax) => sum + tax.cents, 0);
  return { subtotalCents: subtotal, taxes };
}

export function centsText(value: number) {
  const size = Math.abs(value);
  return `${value < 0 ? "-" : ""}${Math.floor(size / 100)}.${String(size % 100).padStart(2, "0")}`;
}

const withCommas = (value: number) => centsText(value).replace(/\B(?=(\d{3})+(?=\.))/g, ",");
const rateText = (rate: number) => (rate % 1000 ? (rate / 1000).toFixed(3) : (rate / 1000).toFixed(2));
const line = (values: string[]) => values.map((value) => `"${value.replace(/"/g, '""')}"`).join(",");

function suffix(index: number) {
  let text = "";
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(65 + ((n - 1) % 26)) + text;
  return text;
}

/** First word of the vendor: invoice numbers are counted per vendor and day. */
function vendorKey(vendor: string) {
  return (vendor.split("/")[0].trim().split(/\s+/)[0] ?? "").toLowerCase();
}

export function invoiceKey(vendor: string, invoiceNumber: string) {
  return `${vendorKey(vendor)}|${invoiceNumber}`;
}

/**
 * Numbers like 2026-10-22-A, counted per vendor and day. used: numbers
 * already given in this business's other files, which are skipped, so two
 * accounts never share one.
 */
export function assignInvoiceNumbers(rows: ImpRow[], used: Set<string> = new Set()) {
  const counts = new Map<string, number>();
  return rows.map((row) => {
    const group = `${row.date}|${vendorKey(row.vendor)}`;
    let index = counts.get(group) ?? 0;
    let number: string;
    do {
      const end = suffix(row.isSale ? index : index + 1);
      number = end ? `${row.date}-${end}` : row.date;
      index += 1;
    } while (used.has(invoiceKey(row.vendor, number)));
    counts.set(group, index);
    return { ...row, invoiceNumber: number };
  });
}

/** The .IMP file for rows that already have invoice numbers. */
export function buildImp(rows: (ImpRow & { invoiceNumber: string })[]) {
  const output = ["<Version>", line(["12001", "1"]), "</Version>"];
  for (const row of rows) {
    const { subtotalCents, taxes } = splitTaxes(row.totalCents, row.taxCode);
    const [year, month, day] = row.date.split("-");
    const date = `${month}-${day}-${year}`;
    const section = row.isSale ? "SalInvoice" : "PurInvoice";
    output.push(`<${section}>`, line([row.vendor, ...Array<string>(12).fill("")]));
    output.push(
      row.isSale
        ? line(["1", "", row.invoiceNumber, date, "0", "", withCommas(row.totalCents), "0.00"])
        : `"1","","${row.invoiceNumber}","${date}","${centsText(row.totalCents)}","0.00","0","0","0.00"`,
    );
    output.push(
      line([
        row.item,
        "1",
        centsText(subtotalCents),
        centsText(subtotalCents),
        ...taxes.flatMap((tax) => [tax.name, "0", "1", rateText(tax.rate), centsText(tax.cents)]),
      ]),
      `</${section}>`,
    );
  }
  return `${output.join("\r\n")}\r\n`;
}
