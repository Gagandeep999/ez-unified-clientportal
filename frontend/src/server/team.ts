import "server-only";

import { clientGetWorkspaceDetail, MemberAccess, WorkspaceRole } from "@dataconnect/admin-generated";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError } from "./http";
import { scopeKey } from "./workspaceAccess";

const ACCESS_LEVELS = Object.values(MemberAccess) as string[];

/** Access a client administrator may request: never another administrator. */
export function parseAccess(value: unknown, allowFull: boolean) {
  const access = String(value ?? "VIEW_UPLOAD") as MemberAccess;
  if (!ACCESS_LEVELS.includes(access) || (!allowFull && access === MemberAccess.FULL)) {
    throw new ApiError(400, "invalid_field", "Choose what they can see.");
  }
  return access;
}

export function parseRole(value: unknown) {
  const role = String(value ?? "CLIENT") as WorkspaceRole;
  if (role !== WorkspaceRole.CLIENT && role !== WorkspaceRole.WORKSPACE_ADMIN) {
    throw new ApiError(400, "invalid_field", "Choose a valid role.");
  }
  return role;
}

/**
 * "person:<id>" / "company:<id>" entries that must belong to the workspace.
 * An empty list means everything.
 */
export async function parseScope(value: unknown, workspaceId: string) {
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new ApiError(400, "invalid_field", "Choose which people and businesses they can see.");
  }
  if (value.length === 0) return null;
  const { data } = await clientGetWorkspaceDetail(adminDataConnect(), { id: workspaceId });
  const allowed = new Set([
    ...(data.workspace?.people_on_workspace ?? []).map((person) => scopeKey("person", person.id)),
    ...(data.workspace?.companies_on_workspace ?? []).map((company) => scopeKey("company", company.id)),
  ]);
  const scope = [...new Set(value as string[])].map((entry) => {
    const [kind, id = ""] = entry.split(":");
    if (kind !== "person" && kind !== "company") {
      throw new ApiError(400, "invalid_field", "Choose which people and businesses they can see.");
    }
    const key = scopeKey(kind, id);
    if (!allowed.has(key)) {
      throw new ApiError(400, "invalid_field", "That person or business isn’t part of this workspace.");
    }
    return key;
  });
  return scope;
}

export const MAX_PENDING_REQUESTS = 5;
