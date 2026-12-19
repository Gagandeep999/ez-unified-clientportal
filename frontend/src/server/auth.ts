import "server-only";

import { getUserProfileForServer } from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "./firebaseAdmin";
import { ApiError } from "./http";

export type VerifiedCaller = {
  uid: string;
  email: string;
  /** When the user last entered their password (seconds since epoch). */
  authTime: number;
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

  return { uid: decoded.uid, email: decoded.email.toLowerCase(), authTime: decoded.auth_time };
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
