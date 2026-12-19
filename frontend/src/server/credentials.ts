import "server-only";

import { getCredentialForServer, getPersonPiiForServer } from "@dataconnect/admin-generated";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, optionalString, requiredString } from "./http";
import { optionalDate } from "./records";

export function parseCredentialFields(body: Record<string, unknown>) {
  return {
    label: requiredString(body.label, "What it’s for", 160),
    agency: optionalString(body.agency, "Agency", 120),
    notes: optionalString(body.notes, "Notes", 2000),
  };
}

/** undefined = keep as is, null = clear, string = new value. */
export function secretInput(value: unknown, field: string, maxLength: number) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new ApiError(400, "invalid_field", `${field} must be text.`);
  if (value.length > maxLength) {
    throw new ApiError(400, "invalid_field", `${field} must be ${maxLength} characters or fewer.`);
  }
  return value;
}

export async function loadCredential(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Credential not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getCredentialForServer(dataConnect, { id });
  if (!data.credential) throw new ApiError(404, "not_found", "Credential not found.");
  return { dataConnect, credential: data.credential };
}

export async function loadPersonPii(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Person not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getPersonPiiForServer(dataConnect, { id });
  if (!data.person) throw new ApiError(404, "not_found", "Person not found.");
  return { dataConnect, person: data.person };
}

/** A real past date of birth (YYYY-MM-DD). */
export function parseDateOfBirth(value: unknown) {
  const date = optionalDate(value, "Date of birth");
  if (!date) return null;
  const year = Number(date.slice(0, 4));
  if (year < 1900 || date > new Date().toISOString().slice(0, 10)) {
    throw new ApiError(400, "invalid_date", "Enter a real date of birth.");
  }
  return date;
}
