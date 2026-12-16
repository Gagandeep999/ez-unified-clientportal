import "server-only";

import { WorkspaceRole } from "@dataconnect/admin-generated";

export const INVITATION_TTL_DAYS = 7;

/** Roles an admin may grant through a client invitation. */
export const INVITABLE_ROLES: readonly WorkspaceRole[] = [
  WorkspaceRole.CLIENT,
  WorkspaceRole.WORKSPACE_ADMIN,
];

export function parseInvitableRole(value: unknown): WorkspaceRole | null {
  return INVITABLE_ROLES.find((role) => role === value) ?? null;
}

export function invitationExpiry(now = new Date()) {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}
