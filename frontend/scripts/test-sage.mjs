// Checks the Sage rules and the IMP file against what the desktop tool
// (D:\\Sage\\Code\\Sage-Expert\\bank_to_imp.py) gives for the same made-up
// transactions. Run it after any change to src/lib/sageImp.ts or sageRules.ts:
//   npm run test:sage
import assert from "node:assert/strict";
import { test } from "node:test";
import { assignInvoiceNumbers, buildImp, invoiceKey } from "../src/lib/sageImp.ts";
import { findVendor, problemsWith, suggest } from "../src/lib/sageRules.ts";

const row = (date, vendor, item, taxCode, totalCents, isSale = false) => ({ id: date, date, vendor, item, taxCode, totalCents, isSale });
const ROWS = [
  row("2026-10-22", "Corner Cafe", "Meals", "QC", 5491),
  row("2026-10-22", "Corner Cafe", "Meals", "ON", 1000),
  row("2026-10-23", "Parts Shop", "Supplies", "QC", -2005),
  row("2026-10-24", "Bank", "Fees", "", 700),
  row("2026-10-25", 'Acme "North"', "Services", "BC", 1234567, true),
];
const EXPECTED = `<Version>
"12001","1"
</Version>
<PurInvoice>
"Corner Cafe","","","","","","","","","","","",""
"1","","2026-10-22-A","10-22-2026","54.91","0.00","0","0","0.00"
"Meals","1","47.75","47.75","GST/HST","0","1","5.00","2.39","QST","0","1","9.975","4.77"
</PurInvoice>
<PurInvoice>
"Corner Cafe","","","","","","","","","","","",""
"1","","2026-10-22-B","10-22-2026","10.00","0.00","0","0","0.00"
"Meals","1","8.84","8.84","GST/HST","0","1","13.00","1.16"
</PurInvoice>
<PurInvoice>
"Parts Shop","","","","","","","","","","","",""
"1","","2026-10-23-A","10-23-2026","-20.05","0.00","0","0","0.00"
"Supplies","1","-17.43","-17.43","GST/HST","0","1","5.00","-0.87","QST","0","1","9.975","-1.75"
</PurInvoice>
<PurInvoice>
"Bank","","","","","","","","","","","",""
"1","","2026-10-24-A","10-24-2026","7.00","0.00","0","0","0.00"
"Fees","1","7.00","7.00"
</PurInvoice>
<SalInvoice>
"Acme ""North""","","","","","","","","","","","",""
"1","","2026-10-25","10-25-2026","0","","12,345.67","0.00"
"Services","1","11022.91","11022.91","PST","0","1","7.00","771.60","GST/HST","0","1","5.00","551.16"
</SalInvoice>
`;

test("the IMP file is what the desktop tool creates", () => {
  assert.equal(buildImp(assignInvoiceNumbers(ROWS)).replaceAll("\r\n", "\n"), EXPECTED);
});

test("an invoice number used in another account is skipped", () => {
  const used = new Set([invoiceKey("Corner Cafe", "2026-10-22-A")]);
  assert.deepEqual(assignInvoiceNumbers(ROWS.slice(0, 2), used).map((item) => item.invoiceNumber), ["2026-10-22-B", "2026-10-22-C"]);
});

const RULES = [
  { pattern: "PAY", vendor: "Trucking Co", item: "Services" },
  { pattern: "COSTCO", vendor: "Costco", item: "Food" },
  { pattern: "COSTCO ESSENCE", vendor: "Costco Gas", item: "Fuel" },
];

test("the longest text wins and short texts match whole words", () => {
  assert.equal(findVendor("Costco Essence W1", RULES).vendor, "Costco Gas");
  assert.equal(findVendor("QUEBE PAY", RULES).vendor, "Trucking Co");
  assert.equal(findVendor("HELPPAY", RULES), null);
  assert.equal(findVendor("PAYROLL", RULES), null);
});

test("refunds and card payments are left for staff", () => {
  const refund = { description: "COSTCO POINTE-CLAIRE QC", amount: 17.24, kind: "card" };
  assert.deepEqual(suggest(refund, RULES, []), { vendor: "Costco", item: "Food", taxCode: "QC", include: false, isSale: false });
  const payment = { description: "PAYMENT THANK YOU/PAIEMENT MERCI", amount: 900, kind: "card" };
  assert.equal(suggest(payment, RULES, []).vendor, "");
  const ticked = { vendor: "A", item: "B", taxCode: "", include: true, isSale: false };
  assert.equal(problemsWith(payment, ticked, []).length, 1);
});
