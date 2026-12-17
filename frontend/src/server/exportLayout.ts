import "server-only";

import { quarterFolder } from "@/lib/fiscal";

// Folder names follow EzPath's existing Sage client folders, e.g.
// 14268644CanadaInc/Documents/BankStatements/2026/03-Mar/statement.pdf

const COMPANY_FOLDERS: Record<string, string> = {
  BANK_STATEMENT: "BankStatements",
  GST_QST_RETURN: "GST-QST-Filings",
  ANNUAL_RETURN: "AnnualFilings",
  CORPORATE_TAX: "CorporateIncomeTax",
  FINANCIAL_STATEMENT: "FinancialDocuments",
  INVOICE_RECEIPT: "Invoices",
  PAYROLL: "SourceDeductions",
  LEGAL_REGISTRATION: "LegalAndRegistration",
  CONTRACT: "Contracts",
  GOVERNMENT_NOTICE: "NoticeFromGovt",
  SIGNED_DOCUMENT: "SignedDocuments",
  TAX_SLIP: "TaxSlips",
  RECEIPT_DEDUCTION: "Receipts",
  NOTICE_OF_ASSESSMENT: "NoticesOfAssessment",
  RETURN_SUMMARY: "ReturnSummaries",
  PERSONAL_DOCUMENT: "Personal",
  OTHER: "Other",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Letters and digits only, like the existing folder names. */
export function folderName(value: string) {
  const cleaned = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "");
  return cleaned || "Unnamed";
}

function periodFolders(
  year: number | null | undefined,
  month: number | null | undefined,
  quarter: number | null | undefined,
  yearEndMonth?: number | null,
) {
  if (!year) return ["NoYear"];
  if (month) return [String(year), `${String(month).padStart(2, "0")}-${MONTHS[month - 1]}`];
  if (quarter) return [String(year), quarterFolder(year, quarter, yearEndMonth)];
  return [String(year)];
}

export type ExportDocument = {
  displayFilename: string;
  state: string;
  category?: string | null;
  periodYear?: number | null;
  periodMonth?: number | null;
  periodQuarter?: number | null;
  person?: { firstName: string; lastName: string; preferredName?: string | null } | null;
  company?: { name: string; fiscalYearEndMonth?: number | null } | null;
};

/** Path inside the ZIP for one document. */
export function exportPath(document: ExportDocument, workspaceCode: string) {
  if (document.state !== "FILED" || !document.category) {
    return ["_ToReview", document.displayFilename];
  }
  const category = COMPANY_FOLDERS[document.category] ?? "Other";
  const period = periodFolders(
    document.periodYear,
    document.periodMonth,
    document.periodQuarter,
    document.company?.fiscalYearEndMonth,
  );

  if (document.company) {
    return [folderName(document.company.name), "Documents", category, ...period, document.displayFilename];
  }
  if (document.person) {
    const name = folderName(`${document.person.firstName}${document.person.lastName}`);
    // Personal files: Person / Year / Category (month/quarter folded into the year).
    return [name, period[0], category, document.displayFilename];
  }
  return [`${workspaceCode}-General`, category, ...period, document.displayFilename];
}
