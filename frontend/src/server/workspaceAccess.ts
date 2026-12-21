import "server-only";

import {
  getMembershipForServer,
  getStaffAssignment,
  getUserProfileForServer,
} from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "./auth";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid } from "./http";

export type MemberAccessLevel = "FULL" | "VIEW_UPLOAD" | "UPLOAD_ONLY";

/** What a client-side login may see. Staff get `null` (everything). */
export type MemberPolicy = {
  role: string;
  access: MemberAccessLevel;
  /** Normalized "person:<id>" / "company:<id>" keys; null = everything. */
  scope: Set<string> | null;
};

const normalizeId = (id: string) => id.replace(/-/g, "").toLowerCase();

export function scopeKey(kind: "person" | "company", id: string) {
  return `${kind}:${normalizeId(id)}`;
}

/** Scope entries from the database or a request, normalized. */
export function normalizeScope(scope: readonly string[] | null | undefined) {
  if (!scope || scope.length === 0) return null;
  return new Set(
    scope.map((entry) => {
      const [kind, id = ""] = entry.split(":");
      return `${kind}:${normalizeId(id)}`;
    }),
  );
}

/**
 * Verifies the caller and that they may access this workspace: an active
 * platform admin, or a user with an active profile and an active, accepted
 * membership.
 * Unknown and forbidden workspaces get the same 404.
 */
export async function requireWorkspaceAccess(request: Request, workspaceId: string) {
  const caller = await requireVerifiedUser(request);
  if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Workspace not found.");
  const dataConnect = adminDataConnect();

  const { data: profileData } = await getUserProfileForServer(dataConnect, { id: caller.uid });
  const profile = profileData.userProfile;
  if (!profile || !profile.isActive) {
    throw new ApiError(403, "forbidden", "Your portal access isn’t active.");
  }
  // "isAdmin" here means EzPath staff with access to this client: platform
  // admins, and managers assigned to it.
  let isAdmin = profile.platformRole === "PLATFORM_ADMIN";
  if (profile.platformRole === "MANAGER") {
    const { data } = await getStaffAssignment(dataConnect, { workspaceId, userId: caller.uid });
    if (!profile.staffJoinedAt || !data.staffAssignment) {
      throw new ApiError(404, "not_found", "Workspace not found.");
    }
    isAdmin = true;
  }
  let policy: MemberPolicy | null = null;
  if (!isAdmin) {
    const { data } = await getMembershipForServer(dataConnect, {
      workspaceId,
      userId: caller.uid,
    });
    const membership = data.workspaceMembership;
    // Clients get access only after accepting an invitation, and not to
    // archived clients.
    if (!membership?.isActive || !membership.acceptedAt || membership.workspace.status !== "ACTIVE") {
      throw new ApiError(404, "not_found", "Workspace not found.");
    }
    policy = {
      role: membership.role,
      access: (membership.access ?? "FULL") as MemberAccessLevel,
      scope: normalizeScope(membership.scope),
    };
  }
  return { caller, profile, isAdmin, dataConnect, policy };
}

/** A client administrator with full access (may manage who else has access). */
export function isClientAdministrator(policy: MemberPolicy | null) {
  return policy !== null && policy.role === "WORKSPACE_ADMIN" && policy.access === "FULL";
}

/** Whether a member may see a person or business of the workspace. */
export function canSeeEntity(policy: MemberPolicy | null, kind: "person" | "company", id: string) {
  if (!policy) return true;
  if (policy.access === "UPLOAD_ONLY") return false;
  return policy.scope === null || policy.scope.has(scopeKey(kind, id));
}

/**
 * Whether a member may see a (client-visible) document: their own uploads
 * always; otherwise by access level and scope. Scoped members don't see
 * general client documents.
 */
export function canSeeDocument(
  policy: MemberPolicy | null,
  callerUid: string,
  document: { uploadedBy: { id: string }; person?: { id: string } | null; company?: { id: string } | null },
) {
  if (!policy) return true;
  if (document.uploadedBy.id === callerUid) return true;
  if (policy.access === "UPLOAD_ONLY") return false;
  if (policy.scope === null) return true;
  if (document.company) return policy.scope.has(scopeKey("company", document.company.id));
  if (document.person) return policy.scope.has(scopeKey("person", document.person.id));
  return false;
}
