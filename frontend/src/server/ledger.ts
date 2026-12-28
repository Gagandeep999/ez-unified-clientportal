import "server-only";

import { getCompanyForServer, getPersonForServer } from "@dataconnect/admin-generated";
import { ApiError, isUuid } from "./http";
import { sameId } from "./records";
import { canSeeEntity, isClientAdministrator, requireWorkspaceAccess } from "./workspaceAccess";

const normalizeId = (id: string) => id.replace(/-/g, "").toLowerCase();

export type Book = {
  bookKey: string;
  kind: "company" | "person";
  companyId: string | null;
  personId: string | null;
};

export function bookKeyOf(kind: "company" | "person", id: string) {
  return `${kind}:${normalizeId(id)}`;
}

/**
 * Access to one book (a business's or person's transactions) of a
 * workspace: EzPath staff with access to the client, or a client login that
 * can see that business/person (not upload-only). staffOnly: imports,
 * categories, rules, deletions and exports.
 */
export async function requireLedgerAccess(
  request: Request,
  workspaceId: string,
  bookParam: unknown,
  { staffOnly = false, staffOrClientAdmin = false } = {},
) {
  const access = await requireWorkspaceAccess(request, workspaceId);
  if (staffOnly && !access.isAdmin) {
    throw new ApiError(403, "forbidden", "Only EzPath can do that.");
  }
  // Some book settings (categories) are also the client administrator's to manage.
  if (staffOrClientAdmin && !access.isAdmin && !isClientAdministrator(access.policy)) {
    throw new ApiError(403, "forbidden", "Only EzPath or the client’s administrator can do that.");
  }
  if (typeof bookParam !== "string") throw new ApiError(400, "invalid_field", "Choose a business or person.");
  const [kind, id = ""] = bookParam.split(":");
  if ((kind !== "company" && kind !== "person") || !isUuid(id)) {
    throw new ApiError(400, "invalid_field", "Choose a business or person.");
  }
  const owner =
    kind === "company"
      ? (await getCompanyForServer(access.dataConnect, { id })).data.company
      : (await getPersonForServer(access.dataConnect, { id })).data.person;
  if (!owner || !sameId(owner.workspace.id, workspaceId) || !canSeeEntity(access.policy, kind, id)) {
    throw new ApiError(404, "not_found", "Not found.");
  }
  const book: Book = {
    bookKey: bookKeyOf(kind, id),
    kind,
    companyId: kind === "company" ? id : null,
    personId: kind === "person" ? id : null,
  };
  return { ...access, book };
}

/** Transactions the caller asked about must all belong to this book. */
export function assertSameBook(rows: { bookKey: string }[], book: Book, expected: number) {
  if (rows.length !== expected || rows.some((row) => row.bookKey !== book.bookKey)) {
    throw new ApiError(404, "not_found", "Some transactions weren’t found.");
  }
}

export function parseIds(value: unknown, max = 5000) {
  if (!Array.isArray(value) || value.length === 0 || value.length > max || value.some((id) => typeof id !== "string" || !isUuid(id))) {
    throw new ApiError(400, "invalid_field", "Select at least one transaction.");
  }
  return [...new Set(value as string[])];
}

export function yearRange(value: string | null) {
  const year = Number(value ?? new Date().getFullYear());
  if (!Number.isInteger(year) || year < 1990 || year > 2100) {
    throw new ApiError(400, "invalid_field", "Choose a valid year.");
  }
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}
