import "server-only";

import { getUserProfileForServer, listStaffAssignmentsForUser } from "@dataconnect/admin-generated";
import { isReadRequest } from "./demo";
import { adminAuth, adminDataConnect } from "./firebaseAdmin";
import { ApiError } from "./http";

export type VerifiedCaller = {
  uid: string;
  email: string;
  /** When the user last entered their password (seconds since epoch). */
  authTime: number;
  /** The shared demo login: read-only everywhere. */
  isDemo: boolean;
};

/** Verifies the Firebase ID token in the Authorization header. */
export async function requireVerifiedUser(request: Request): Promise<VerifiedCaller> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  }

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(match[1], true);
  } catch {
    throw new ApiError(401, "unauthenticated", "Your session has expired. Sign in again.");
  }

  if (!decoded.email || decoded.email_verified !== true) {
    throw new ApiError(403, "email_not_verified", "Verify your email before continuing.");
  }

  // The shared marketing demo can look but never change anything. Checked
  // here so every route is covered, including ones added later.
  const isDemo = decoded.demo === true;
  if (isDemo && !isReadRequest(request)) {
    throw new ApiError(403, "demo_read_only", "This is a demo account, so uploads and changes are turned off.");
  }

  return { uid: decoded.uid, email: decoded.email.toLowerCase(), authTime: decoded.auth_time, isDemo };
}

/** Verified caller whose database profile is an active PLATFORM_ADMIN. */
export async function requirePlatformAdmin(request: Request) {
  const caller = await requireVerifiedUser(request);
  const { data } = await getUserProfileForServer(adminDataConnect(), { id: caller.uid });
  const profile = data.userProfile;

  // The database role is authoritative; token claims and browser input are not.
  if (!profile || !profile.isActive || profile.platformRole !== "PLATFORM_ADMIN") {
    throw new ApiError(403, "forbidden", "You don't have permission to do that.");
  }

  return { ...caller, profile };
}

/** Re-entering the password is required this often to reveal secrets. */
export const RECENT_SIGN_IN_SECONDS = 15 * 60;

/**
 * A platform admin who entered their password recently. Used before
 * revealing credentials, SINs or dates of birth.
 */
export async function requireRecentPlatformAdmin(request: Request) {
  const admin = await requirePlatformAdmin(request);
  if (Date.now() / 1000 - admin.authTime > RECENT_SIGN_IN_SECONDS) {
    throw new ApiError(401, "reauth_required", "Enter your password again to see this.");
  }
  return admin;
}

// ---------------------------------------------------------------------------
// EzPath staff: platform admins (everything) and managers (assigned clients)

const normalizeId = (id: string) => id.replace(/-/g, "").toLowerCase();

export type StaffCaller = Awaited<ReturnType<typeof requirePlatformAdmin>> & {
  isAdmin: boolean;
  /** Normalized workspace IDs a manager is assigned to; null for admins. */
  assigned: Set<string> | null;
};

/**
 * A verified caller who is EzPath staff: an active platform admin, or an
 * active manager who accepted their staff invitation. Managers only reach
 * the clients they're assigned to (see assertWorkspace).
 */
export async function requireStaff(request: Request): Promise<StaffCaller> {
  const caller = await requireVerifiedUser(request);
  const dataConnect = adminDataConnect();
  const { data } = await getUserProfileForServer(dataConnect, { id: caller.uid });
  const profile = data.userProfile;
  if (!profile || !profile.isActive) {
    throw new ApiError(403, "forbidden", "You don't have permission to do that.");
  }
  if (profile.platformRole === "PLATFORM_ADMIN") {
    return { ...caller, profile, isAdmin: true, assigned: null };
  }
  if (profile.platformRole !== "MANAGER" || !profile.staffJoinedAt) {
    throw new ApiError(403, "forbidden", "You don't have permission to do that.");
  }
  const { data: assignments } = await listStaffAssignmentsForUser(dataConnect, { userId: caller.uid });
  return {
    ...caller,
    profile,
    isAdmin: false,
    assigned: new Set(assignments.staffAssignments.map((row) => normalizeId(row.workspace.id))),
  };
}

export function canAccessWorkspace(staff: StaffCaller, workspaceId: string) {
  return staff.assigned === null || staff.assigned.has(normalizeId(workspaceId));
}

/** Managers get the same 404 for unassigned clients as for missing ones. */
export function assertWorkspace(staff: StaffCaller, workspaceId: string) {
  if (!canAccessWorkspace(staff, workspaceId)) {
    throw new ApiError(404, "not_found", "Not found.");
  }
}

/**
 * Staff who may reveal credentials and SIN/DOB for this client: admins, or
 * managers assigned to it with "can reveal secrets", who signed in recently.
 */
export async function requireSecretViewer(request: Request) {
  const staff = await requireStaff(request);
  if (!staff.isAdmin && !staff.profile.canRevealSecrets) {
    throw new ApiError(403, "forbidden", "Ask an EzPath administrator to reveal this.");
  }
  if (Date.now() / 1000 - staff.authTime > RECENT_SIGN_IN_SECONDS) {
    throw new ApiError(401, "reauth_required", "Enter your password again to see this.");
  }
  return staff;
}
