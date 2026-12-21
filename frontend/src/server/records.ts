import "server-only";

import { BusinessType, getPersonForServer, PersonRelationship } from "@dataconnect/admin-generated";
import { localFolderName } from "@/lib/documentFolders";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, optionalString, requiredString } from "./http";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function optionalEmail(value: unknown, field: string) {
  const email = optionalString(value, field, 254)?.toLowerCase() ?? null;
  if (email && !EMAIL_PATTERN.test(email)) {
    throw new ApiError(400, "invalid_email", `${field} must be a valid email address.`);
  }
  return email;
}

export function optionalDate(value: unknown, field: string) {
  const date = optionalString(value, field, 10);
  if (date && (!DATE_PATTERN.test(date) || Number.isNaN(Date.parse(date)))) {
    throw new ApiError(400, "invalid_date", `${field} must be a date (YYYY-MM-DD).`);
  }
  return date;
}

function optionalBoolean(value: unknown, field: string, fallback: boolean) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") {
    throw new ApiError(400, "invalid_field", `${field} must be yes or no.`);
  }
  return value;
}

const RELATIONSHIPS = Object.values(PersonRelationship) as string[];

export function parsePerson(body: Record<string, unknown>) {
  const relationship = (body.relationship ?? "PRIMARY") as PersonRelationship;
  if (!RELATIONSHIPS.includes(relationship)) {
    throw new ApiError(400, "invalid_field", "Choose a valid relationship.");
  }
  return {
    firstName: requiredString(body.firstName, "First name", 100),
    lastName: requiredString(body.lastName, "Last name", 100),
    preferredName: optionalString(body.preferredName, "Preferred name", 100),
    relationship,
    contactEmail: optionalEmail(body.contactEmail, "Email"),
    contactPhone: optionalString(body.contactPhone, "Phone", 40),
    isActive: optionalBoolean(body.isActive, "Active", true),
    filesPersonalTaxes: optionalBoolean(body.filesPersonalTaxes, "Personal taxes", true),
  };
}

export const COMPANY_STATUSES = ["ACTIVE", "FORMER"] as const;

function fiscalYearEndMonth(value: unknown) {
  if (value === undefined || value === null || value === "") return 12;
  const month = Number(value);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new ApiError(400, "invalid_field", "Choose the month the fiscal year ends.");
  }
  return month;
}

const BUSINESS_TYPES = Object.values(BusinessType) as string[];

export function parseCompany(body: Record<string, unknown>) {
  const status = String(body.status ?? "ACTIVE");
  if (!(COMPANY_STATUSES as readonly string[]).includes(status)) {
    throw new ApiError(400, "invalid_field", "Status must be Active or Former.");
  }
  const businessType = String(body.businessType ?? "CORPORATION") as BusinessType;
  if (!BUSINESS_TYPES.includes(businessType)) {
    throw new ApiError(400, "invalid_field", "Choose a valid business type.");
  }
  const ownerValue = optionalString(body.ownerId, "Owner", 40);
  if (ownerValue && !isUuid(ownerValue)) {
    throw new ApiError(400, "invalid_field", "Choose a valid owner.");
  }
  return {
    name: requiredString(body.name, "Business name", 200),
    businessType,
    ownerId: ownerValue,
    localFolderName: localFolderName(optionalString(body.localFolderName, "Local folder name", 100)),
    corporationNumber: optionalString(body.corporationNumber, "Corporation number", 50),
    status,
    fiscalYearEndMonth: fiscalYearEndMonth(body.fiscalYearEndMonth),
    industry: optionalString(body.industry, "Industry", 120),
    contactEmail: optionalEmail(body.contactEmail, "Email"),
    contactPhone: optionalString(body.contactPhone, "Phone", 40),
    address: optionalString(body.address, "Address", 500),
  };
}

export function parseRegistration(body: Record<string, unknown>) {
  return {
    authority: requiredString(body.authority, "Authority", 120),
    registrationType: requiredString(body.registrationType, "Registration type", 120),
    jurisdiction: optionalString(body.jurisdiction, "Jurisdiction", 60),
    registrationNumber: optionalString(body.registrationNumber, "Number", 60),
    status: optionalString(body.status, "Status", 60),
    registeredAt: optionalDate(body.registeredAt, "Effective date"),
    expiresAt: optionalDate(body.expiresAt, "End date"),
    notes: optionalString(body.notes, "Notes", 1000),
  };
}

export function parseAuthorization(body: Record<string, unknown>) {
  return {
    authorityName: requiredString(body.authorityName, "Authority", 120),
    registryType: requiredString(body.registryType, "Authorization type", 120),
    isAuthorized: optionalBoolean(body.isAuthorized, "Authorized", false),
    status: optionalString(body.status, "Status", 60),
    notes: optionalString(body.notes, "Notes", 1000),
  };
}

export function isForeignKeyViolation(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return /foreign key|violates|still referenced/i.test(message);
}

/** IDs from Data Connect have no dashes; normalize for comparisons. */
export function sameId(a: string, b: string) {
  return a.replace(/-/g, "").toLowerCase() === b.replace(/-/g, "").toLowerCase();
}

/** The owner of a business must be one of the same client's filers. */
export async function assertOwnerInWorkspace(ownerId: string | null, workspaceId: string) {
  if (!ownerId) return;
  const { data } = await getPersonForServer(adminDataConnect(), { id: ownerId });
  if (!data.person || !sameId(data.person.workspace.id, workspaceId)) {
    throw new ApiError(400, "invalid_field", "Choose one of this client’s people.");
  }
}

const COMPANY_ROLES = ["SHAREHOLDER", "DIRECTOR", "OFFICER", "SIGNING_AUTHORITY", "PARTNER"] as const;

/** A person's role in a business (Owners & directors). */
export function parseCompanyRole(body: Record<string, unknown>) {
  const role = String(body.role ?? "") as (typeof COMPANY_ROLES)[number];
  if (!(COMPANY_ROLES as readonly string[]).includes(role)) {
    throw new ApiError(400, "invalid_field", "Choose a role.");
  }
  const personId = requiredString(body.personId, "Person", 40);
  if (!isUuid(personId)) throw new ApiError(400, "invalid_field", "Choose a person.");
  let ownershipPercent: number | null = null;
  if (body.ownershipPercent !== undefined && body.ownershipPercent !== null && body.ownershipPercent !== "") {
    ownershipPercent = Number(body.ownershipPercent);
    if (!Number.isFinite(ownershipPercent) || ownershipPercent <= 0 || ownershipPercent > 100) {
      throw new ApiError(400, "invalid_field", "Ownership must be between 0 and 100%.");
    }
    ownershipPercent = Math.round(ownershipPercent * 100) / 100;
  }
  const startDate = optionalDate(body.startDate, "Start date");
  const endDate = optionalDate(body.endDate, "End date");
  if (startDate && endDate && endDate < startDate) {
    throw new ApiError(400, "invalid_field", "The end date can’t be before the start date.");
  }
  return {
    personId,
    role,
    title: optionalString(body.title, "Title", 80),
    ownershipPercent,
    startDate,
    endDate,
    notes: optionalString(body.notes, "Notes", 500),
  };
}
