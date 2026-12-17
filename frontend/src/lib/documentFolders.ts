// Document folders, modelled on EzPath's Sage client folders
// (e.g. 14268644CanadaInc/Documents/BankStatements/2026/03-Mar/...).
// Shared by the labelling form, server validation, the "Saved as" preview
// and the ZIP export.

import { fiscalQuarterRange, isCalendarYearEnd, MONTH_SHORT } from "./fiscal";

export type Scope = "company" | "person" | "general";

/** Which period a folder asks for. */
export type PeriodRule =
  | "month" // required month (bank statements)
  | "quarterOrYear" // quarter, or whole year (GST/QST, source deductions)
  | "quarterOrMonth" // quarter or month (invoices, sales receipts)
  | "fiscalYear" // fiscal year (company) / year
  | "year" // required year
  | "optionalYear"
  | "none";

export type DetailRule = {
  label: string;
  kind: "free" | "select";
  required?: boolean;
  options?: { value: string; label: string; folder?: string }[];
  suggestions?: string[];
};

export type FolderDef = {
  category: string;
  label: string;
  folder: string; // folder name in the export
  scopes: Scope[];
  period: PeriodRule;
  detail?: DetailRule;
  /** Export puts files in a year folder (and month folder for "month"). */
  yearFolder?: boolean;
};

export const FOLDERS: FolderDef[] = [
  // Company
  {
    category: "BANK_STATEMENT",
    label: "Bank statements",
    folder: "BankStatements",
    scopes: ["company"],
    period: "month",
    yearFolder: true,
    detail: {
      label: "Account",
      kind: "free",
      required: true,
      suggestions: ["Chequing", "Savings", "Visa", "Mastercard", "Line of credit"],
    },
  },
  {
    category: "GST_QST_RETURN",
    label: "GST/QST filings",
    folder: "GST-QST-Filings",
    scopes: ["company"],
    period: "quarterOrYear",
    yearFolder: true,
    detail: {
      label: "Tax",
      kind: "select",
      options: [
        { value: "GST", label: "GST/HST (RT)" },
        { value: "QST", label: "QST (TQ)" },
        { value: "GST_QST", label: "GST and QST" },
      ],
    },
  },
  {
    category: "PAYROLL",
    label: "Source deductions",
    folder: "SourceDeductions",
    scopes: ["company"],
    period: "quarterOrYear",
  },
  {
    category: "INVOICE_RECEIPT",
    label: "Invoices",
    folder: "Invoices",
    scopes: ["company"],
    period: "quarterOrMonth",
  },
  {
    category: "SALES_RECEIPT",
    label: "Sales receipts",
    folder: "SaleReceipts",
    scopes: ["company"],
    period: "quarterOrMonth",
  },
  {
    category: "FINANCIAL_STATEMENT",
    label: "Financial documents",
    folder: "FinancialDocuments",
    scopes: ["company"],
    period: "fiscalYear",
  },
  {
    category: "CORPORATE_TAX",
    label: "Corporate income tax",
    folder: "CorporateIncomeTax",
    scopes: ["company"],
    period: "fiscalYear",
  },
  {
    category: "ANNUAL_RETURN",
    label: "Annual filings",
    folder: "AnnualFilings",
    scopes: ["company"],
    period: "year",
    yearFolder: true,
  },
  {
    category: "LEGAL_REGISTRATION",
    label: "Corporate records",
    folder: "Misc",
    scopes: ["company"],
    period: "none",
    detail: {
      label: "Type",
      kind: "select",
      required: true,
      options: [
        { value: "INCORPORATION", label: "Incorporation and amendments", folder: "Incorporation" },
        { value: "ADDRESS_CHANGE", label: "Address change", folder: "Address-Change" },
        { value: "REVIVAL", label: "Revival", folder: "RevivalDocuments" },
        { value: "EFILE_REGISTRATION", label: "E-file registration", folder: "EFile-Reg" },
        { value: "POWER_OF_ATTORNEY", label: "Power of attorney / authorization", folder: "PowerOfAttorney" },
        { value: "OTHER", label: "Other record", folder: "Misc" },
      ],
    },
  },
  {
    category: "CONTRACT",
    label: "Contracts",
    folder: "WorkContract",
    scopes: ["company"],
    period: "none",
  },
  // Person
  { category: "TAX_SLIP", label: "Tax slips", folder: "TaxSlips", scopes: ["person"], period: "year" },
  {
    category: "RECEIPT_DEDUCTION",
    label: "Receipts and deductions",
    folder: "ReceiptsAndDeductions",
    scopes: ["person"],
    period: "year",
  },
  {
    category: "NOTICE_OF_ASSESSMENT",
    label: "Notices of assessment",
    folder: "NoticesOfAssessment",
    scopes: ["person"],
    period: "year",
  },
  {
    category: "RETURN_SUMMARY",
    label: "Return and summary",
    folder: "ReturnAndSummary",
    scopes: ["person"],
    period: "year",
  },
  {
    category: "PERSONAL_DOCUMENT",
    label: "ID and personal info",
    folder: "Personal-Info",
    scopes: ["person"],
    period: "none",
  },
  // Any
  {
    category: "GOVERNMENT_NOTICE",
    label: "Government notices",
    folder: "NoticeFromGovt",
    scopes: ["company", "person", "general"],
    period: "optionalYear",
    detail: {
      label: "Agency",
      kind: "select",
      required: true,
      options: [
        { value: "CRA", label: "CRA", folder: "CRA" },
        { value: "RQ", label: "Revenu Québec", folder: "RevQC" },
        { value: "OTHER", label: "Other", folder: "Other" },
      ],
    },
  },
  {
    category: "SIGNED_DOCUMENT",
    label: "Signed documents",
    folder: "SignedDocuments",
    scopes: ["company", "person", "general"],
    period: "optionalYear",
  },
  {
    category: "OTHER",
    label: "Other",
    folder: "Misc",
    scopes: ["company", "person", "general"],
    period: "optionalYear",
  },
];

export const FOLDER_BY_CATEGORY: Record<string, FolderDef> = Object.fromEntries(
  FOLDERS.map((folder) => [folder.category, folder]),
);

export function scopeOf(belongsTo: string): Scope {
  if (belongsTo.startsWith("company:")) return "company";
  if (belongsTo.startsWith("person:")) return "person";
  return "general";
}

export function foldersFor(scope: Scope) {
  return FOLDERS.filter((folder) => folder.scopes.includes(scope));
}

export function folderLabel(category: string | null | undefined) {
  return category ? FOLDER_BY_CATEGORY[category]?.label ?? category : "";
}

export function detailLabel(category: string | null | undefined, detail: string | null | undefined) {
  if (!category || !detail) return detail ?? "";
  const rule = FOLDER_BY_CATEGORY[category]?.detail;
  return rule?.options?.find((option) => option.value === detail)?.label ?? detail;
}

export type Labels = {
  scope: Scope;
  category: string;
  periodYear: number | null;
  periodMonth: number | null;
  periodQuarter: number | null;
  detail: string | null;
};

/** Returns an error message, or null when the labels fit the folder's rules. */
export function validateLabels(labels: Labels): string | null {
  const folder = FOLDER_BY_CATEGORY[labels.category];
  if (!folder) return "Choose a folder.";
  if (!folder.scopes.includes(labels.scope)) {
    return `${folder.label} can’t be used for ${labels.scope === "general" ? "general documents" : `a ${labels.scope}`}.`;
  }
  const { periodYear: year, periodMonth: month, periodQuarter: quarter } = labels;
  if ((month || quarter) && !year) return "Choose a year.";
  if (month && quarter) return "Choose a month or a quarter, not both.";
  switch (folder.period) {
    case "month":
      if (!year || !month) return "Choose the statement month.";
      break;
    case "quarterOrYear":
      if (!year) return "Choose a year.";
      if (month) return "Choose a quarter or the whole year.";
      break;
    case "quarterOrMonth":
      if (!year || (!month && !quarter)) return "Choose a quarter or a month.";
      break;
    case "fiscalYear":
    case "year":
      if (!year) return "Choose a year.";
      if (month || quarter) return "This folder only needs a year.";
      break;
    case "optionalYear":
      if (month || quarter) return "This folder only needs a year.";
      break;
    case "none":
      if (year || month || quarter) return "This folder doesn’t use a period.";
      break;
  }
  if (folder.detail) {
    const value = labels.detail?.trim() ?? "";
    if (folder.detail.required && !value) return `Choose the ${folder.detail.label.toLowerCase()}.`;
    if (value && folder.detail.kind === "select" && !folder.detail.options?.some((o) => o.value === value)) {
      return `Choose a valid ${folder.detail.label.toLowerCase()}.`;
    }
  } else if (labels.detail) {
    return "This folder doesn’t take extra details.";
  }
  return null;
}

/** Period text for lists: "Mar 2026", "Q1 FY2026 (Dec–Feb)", "FY2026", "2026". */
export function periodText(
  category: string | null | undefined,
  year: number | null | undefined,
  month: number | null | undefined,
  quarter: number | null | undefined,
  yearEndMonth?: number | null,
) {
  if (!year) return "";
  if (month) return `${MONTH_SHORT[month - 1]} ${year}`;
  const fiscal = !isCalendarYearEnd(yearEndMonth);
  if (quarter) {
    const { start, end } = fiscalQuarterRange(year, quarter, yearEndMonth ?? 12);
    const months = `${MONTH_SHORT[start.month - 1]}–${MONTH_SHORT[end.month - 1]}`;
    return fiscal ? `Q${quarter} FY${year} (${months})` : `Q${quarter} ${year} (${months})`;
  }
  const folder = category ? FOLDER_BY_CATEGORY[category] : undefined;
  return fiscal && folder?.scopes.includes("company") ? `FY${year}` : String(year);
}

/** Letters and digits only, like the existing folder names. */
export function folderName(value: string) {
  const cleaned = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "");
  return cleaned || "Unnamed";
}

export type PathDocument = {
  displayFilename: string;
  state: string;
  category?: string | null;
  detail?: string | null;
  periodYear?: number | null;
  periodMonth?: number | null;
  person?: { firstName: string; lastName: string } | null;
  company?: { name: string } | null;
};

/**
 * Folder path (without the export root) for a document, mirroring the Sage
 * folders: Company/Documents/<Folder>[/<sub>][/<Year>[/<MM-Mon>]]/file,
 * Person/<Year>/<Folder>/file, <CODE>-General/<Folder>/.../file.
 */
export function documentPath(document: PathDocument, workspaceCode: string): string[] {
  if (document.state !== "FILED" || !document.category) {
    return ["_ToReview", document.displayFilename];
  }
  const folder = FOLDER_BY_CATEGORY[document.category];
  const sub = folder?.detail?.options?.find((option) => option.value === document.detail)?.folder;
  // Corporate records go straight into their own folder (Address-Change, ...).
  const base =
    document.category === "LEGAL_REGISTRATION"
      ? [sub ?? "Misc"]
      : [folder?.folder ?? "Misc", ...(sub ? [sub] : [])];
  const year = document.periodYear ? String(document.periodYear) : null;
  const month = document.periodMonth
    ? `${String(document.periodMonth).padStart(2, "0")}-${MONTH_SHORT[document.periodMonth - 1]}`
    : null;

  if (document.company) {
    const period =
      folder?.yearFolder && year ? [year, ...(folder.period === "month" && month ? [month] : [])] : [];
    return [folderName(document.company.name), "Documents", ...base, ...period, document.displayFilename];
  }
  if (document.person) {
    const person = folderName(`${document.person.firstName}${document.person.lastName}`);
    return year
      ? [person, year, ...base, document.displayFilename]
      : [person, ...base, document.displayFilename];
  }
  return [`${workspaceCode}-General`, ...base, ...(year ? [year] : []), document.displayFilename];
}
