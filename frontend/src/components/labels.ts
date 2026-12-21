export const RELATIONSHIP_LABELS: Record<string, string> = {
  PRIMARY: "Primary",
  SPOUSE: "Spouse / partner",
  DEPENDANT: "Dependant",
  OTHER: "Other",
};

export const COMPANY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  FORMER: "Former",
};

export const REGISTRATION_AUTHORITIES = [
  "CRA",
  "Revenu Québec",
  "Registraire des entreprises (REQ)",
  "Corporations Canada",
];

export const REGISTRATION_TYPES = [
  "Business number (BN)",
  "GST/HST account (RT)",
  "Payroll account (RP)",
  "Corporate income tax (RC)",
  "Import/export (RM)",
  "QST account (TQ)",
  "Source deductions (RS)",
  "NEQ",
  "Identification number (IC)",
  "Corporation number",
];

export const AUTHORIZATION_AUTHORITIES = ["CRA", "Revenu Québec"];

export const AUTHORIZATION_TYPES = [
  "Represent a Client (RepID)",
  "ClicSÉQUR procuration",
  "Business account access",
];

export function personName(person: { firstName: string; lastName: string; preferredName?: string | null }) {
  const first = person.preferredName?.trim() || person.firstName;
  return `${first} ${person.lastName}`;
}

export const BUSINESS_TYPE_LABELS: Record<string, string> = {
  CORPORATION: "Corporation",
  SOLE_PROPRIETORSHIP: "Sole proprietorship",
  PARTNERSHIP: "Partnership",
  RENTAL_PROPERTY: "Rental property",
};

export const ACCESS_LABELS: Record<string, string> = {
  FULL: "Everything",
  VIEW_UPLOAD: "Documents and filings",
  UPLOAD_ONLY: "Upload only",
};

export const ACCESS_DESCRIPTIONS: Record<string, string> = {
  FULL: "Sees everything EzPath shares with the client.",
  VIEW_UPLOAD: "Sees documents and filings, and can send files.",
  UPLOAD_ONLY: "Can send files and sees only what they uploaded.",
};

export const COMPANY_ROLE_LABELS: Record<string, string> = {
  SHAREHOLDER: "Shareholder",
  DIRECTOR: "Director",
  OFFICER: "Officer",
  SIGNING_AUTHORITY: "Signing authority",
  PARTNER: "Partner",
};
