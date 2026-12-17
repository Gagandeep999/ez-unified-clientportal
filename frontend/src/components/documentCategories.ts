export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  BANK_STATEMENT: "Bank statements",
  GST_QST_RETURN: "GST/QST returns",
  ANNUAL_RETURN: "Annual returns (registry)",
  CORPORATE_TAX: "Corporate tax (T2/CO-17)",
  FINANCIAL_STATEMENT: "Financial statements",
  INVOICE_RECEIPT: "Invoices and receipts",
  PAYROLL: "Payroll / source deductions",
  LEGAL_REGISTRATION: "Legal and registration",
  CONTRACT: "Contracts",
  TAX_SLIP: "Tax slips (T4, RL-1…)",
  RECEIPT_DEDUCTION: "Receipts and deductions",
  NOTICE_OF_ASSESSMENT: "Notices of assessment",
  RETURN_SUMMARY: "Return summaries",
  PERSONAL_DOCUMENT: "Personal documents",
  GOVERNMENT_NOTICE: "Government notices",
  SIGNED_DOCUMENT: "Signed documents",
  OTHER: "Other",
};

export const DOCUMENT_CATEGORY_GROUPS: { label: string; values: string[] }[] = [
  {
    label: "Business",
    values: [
      "BANK_STATEMENT",
      "INVOICE_RECEIPT",
      "GST_QST_RETURN",
      "PAYROLL",
      "FINANCIAL_STATEMENT",
      "CORPORATE_TAX",
      "ANNUAL_RETURN",
      "LEGAL_REGISTRATION",
      "CONTRACT",
    ],
  },
  {
    label: "Personal",
    values: ["TAX_SLIP", "RECEIPT_DEDUCTION", "NOTICE_OF_ASSESSMENT", "RETURN_SUMMARY", "PERSONAL_DOCUMENT"],
  },
  { label: "Either", values: ["GOVERNMENT_NOTICE", "SIGNED_DOCUMENT", "OTHER"] },
];

export const INLINE_PREVIEW_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export const UPLOAD_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.tif,.tiff,.csv,.txt,.xls,.xlsx,.doc,.docx";

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const MONTH_OPTIONS = MONTH_NAMES.map((name, index) => ({ value: String(index + 1), label: name }));

export function formatPeriod(year: number | null, month: number | null, quarter: number | null) {
  if (!year) return "";
  if (month) return `${MONTH_NAMES[month - 1]} ${year}`;
  if (quarter) return `Q${quarter} ${year}`;
  return String(year);
}

export function yearOptions() {
  const current = new Date().getFullYear();
  return Array.from({ length: 12 }, (_, index) => String(current + 1 - index));
}
