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
  /** Kept for documents organized earlier; not offered for new ones. */
  legacy?: boolean;
};

export const FOLDERS: FolderDef[] = [
  // Company
  {
    category: "BANK_STATEMENT",
    label: "Bank and card statements",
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
    label: "Payroll and source deductions",
    folder: "SourceDeductions",
    scopes: ["company"],
    period: "quarterOrYear",
  },
  {
    category: "INVOICE_RECEIPT",
    label: "Sales and invoices",
    folder: "Invoices",
    scopes: ["company"],
    period: "quarterOrMonth",
  },
  {
    category: "EXPENSE_RECEIPT",
    label: "Expenses and receipts",
    folder: "Expenses",
    scopes: ["company"],
    period: "quarterOrMonth",
  },
  {
    category: "SALES_RECEIPT",
    label: "Sales receipts",
    folder: "SaleReceipts",
    scopes: ["company"],
    period: "quarterOrMonth",
    legacy: true,
  },
  {
    category: "FINANCIAL_STATEMENT",
    label: "Financial statements",
    folder: "FinancialDocuments",
    scopes: ["company"],
    period: "fiscalYear",
  },
  {
    category: "CORPORATE_TAX",
    label: "Income tax return",
    folder: "CorporateIncomeTax",
    scopes: ["company"],
    period: "fiscalYear",
  },
  {
    category: "ANNUAL_RETURN",
    label: "Annual registry filings",
    folder: "AnnualFilings",
    scopes: ["company"],
    period: "year",
    yearFolder: true,
  },
  {
    category: "LEGAL_REGISTRATION",
    label: "Business records",
    folder: "Misc",
    scopes: ["company"],
    period: "none",
    detail: {
      label: "Type",
      kind: "select",
      required: true,
      options: [
        { value: "INCORPORATION", label: "Incorporation and amendments", folder: "Incorporation" },
        { value: "REGISTRATION", label: "Business registration", folder: "Registration" },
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
    label: "Contracts and leases",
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
  return FOLDERS.filter((folder) => folder.scopes.includes(scope) && !folder.legacy);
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
    const owner = { company: "a business", person: "a person", general: "general documents" }[labels.scope];
    return `${folder.label} can’t be used for ${owner}.`;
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

/** A safe local folder name as typed (letters, digits, spaces, - _ .). */
export function localFolderName(value: string | null | undefined) {
  const cleaned = (value ?? "")
    .replace(/[^A-Za-z0-9 ._-]+/g, "")
    .replace(/^[ .]+|[ .]+$/g, "")
    .slice(0, 100);
  return cleaned || null;
}

/** Root folder for a business: its local folder name, else the name without spaces. */
export function businessFolder(company: { name: string; localFolderName?: string | null }) {
  return localFolderName(company.localFolderName) ?? folderName(company.name);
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
  person?: { id?: string; firstName: string; lastName: string } | null;
  company?: {
    id?: string;
    name: string;
    localFolderName?: string | null;
    businessType?: string | null;
  } | null;
};

/** Labels implied by a folder (used to pre-fill uploads into that folder). */
export type FolderContext = {
  belongsTo?: string;
  category?: string;
  detail?: string;
  periodYear?: number;
  periodMonth?: number;
};

export type PathSegment = { name: string; context: FolderContext };

export function personFolder(person: { firstName: string; lastName: string }) {
  return folderName(`${person.firstName}${person.lastName}`);
}

/**
 * Folders (without the file name) for a document, each with the labels it
 * stands for, mirroring the Sage folders:
 * Business/Documents/<Folder>[/<sub>][/<Year>[/<MM-Mon>]],
 * Person/[<Year>/]<Folder>[/<sub>], <CODE>-General/<Folder>[/<sub>][/<Year>].
 */
export function documentFolders(document: PathDocument, workspaceCode: string): PathSegment[] {
  if (document.state !== "FILED" || !document.category) {
    return [{ name: "_ToReview", context: {} }];
  }
  const folder = FOLDER_BY_CATEGORY[document.category];
  const subOption = folder?.detail?.options?.find((option) => option.value === document.detail);
  const sub = subOption?.folder;
  // Income tax returns: CorporateIncomeTax for corporations, IncomeTax otherwise.
  const mainFolder =
    document.category === "CORPORATE_TAX" &&
    document.company?.businessType &&
    document.company.businessType !== "CORPORATION"
      ? "IncomeTax"
      : folder?.folder ?? "Misc";
  const year = document.periodYear ?? null;
  const month = document.periodMonth ?? null;
  const category = document.category;
  const detail = document.detail ?? undefined;

  const segments: PathSegment[] = [];
  const push = (name: string, context: FolderContext) => {
    segments.push({ name, context: { ...(segments.at(-1)?.context ?? {}), ...context } });
  };
  // The folder for the category, plus its sub-folder when the detail has one.
  // Corporate/business records go straight into their own folder.
  const pushCategory = () => {
    if (category === "LEGAL_REGISTRATION") {
      push(sub ?? "Misc", { category, ...(detail ? { detail } : {}) });
    } else {
      push(mainFolder, { category });
      if (sub) push(sub, { detail });
    }
  };

  if (document.company) {
    push(businessFolder(document.company), {
      belongsTo: document.company.id ? `company:${document.company.id}` : undefined,
    });
    push("Documents", {});
    pushCategory();
    if (folder?.yearFolder && year) {
      push(String(year), { periodYear: year });
      if (folder.period === "month" && month) {
        push(`${String(month).padStart(2, "0")}-${MONTH_SHORT[month - 1]}`, { periodMonth: month });
      }
    }
    return segments;
  }
  if (document.person) {
    push(personFolder(document.person), {
      belongsTo: document.person.id ? `person:${document.person.id}` : undefined,
    });
    if (year) push(String(year), { periodYear: year });
    pushCategory();
    return segments;
  }
  push(`${workspaceCode}-General`, { belongsTo: "" });
  pushCategory();
  if (year) push(String(year), { periodYear: year });
  return segments;
}

/** Full path inside the ZIP / folder view, ending with the file name. */
export function documentPath(document: PathDocument, workspaceCode: string): string[] {
  return [...documentFolders(document, workspaceCode).map((segment) => segment.name), document.displayFilename];
}

// ---------------------------------------------------------------------------
// Client view: friendly names instead of EzPath's local folder names.
// Person or business › year › folder, plus "Sent to EzPath" for uploads not
// yet organized and "Shared documents" for general files.
// ---------------------------------------------------------------------------

export const CLIENT_SENT_FOLDER = "Sent to EzPath";
export const CLIENT_FROM_EZPATH_FOLDER = "From EzPath";
export const CLIENT_SHARED_FOLDER = "Shared documents";

export type ClientPathDocument = {
  state: string;
  category?: string | null;
  periodYear?: number | null;
  person?: { firstName: string; lastName: string; preferredName?: string | null } | null;
  company?: { name: string; fiscalYearEndMonth?: number | null } | null;
  uploadedByStaff?: boolean;
};

export function clientDocumentFolders(document: ClientPathDocument): string[] {
  if (document.state !== "FILED" || !document.category) {
    return [document.uploadedByStaff ? CLIENT_FROM_EZPATH_FOLDER : CLIENT_SENT_FOLDER];
  }
  const owner = document.company
    ? document.company.name
    : document.person
      ? `${document.person.preferredName?.trim() || document.person.firstName} ${document.person.lastName}`.trim()
      : CLIENT_SHARED_FOLDER;
  const fiscal =
    document.company && !isCalendarYearEnd(document.company.fiscalYearEndMonth);
  const year = document.periodYear
    ? fiscal
      ? `FY${document.periodYear}`
      : String(document.periodYear)
    : null;
  return [owner, ...(year ? [year] : []), folderLabel(document.category)];
}
