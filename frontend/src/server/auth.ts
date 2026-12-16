import "server-only";

import { getUserProfileForServer } from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "./firebaseAdmin";
import { ApiError } from "./http";

export type VerifiedCaller = {
  uid: string;
  email: string;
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

  return { uid: decoded.uid, email: decoded.email.toLowerCase() };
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
