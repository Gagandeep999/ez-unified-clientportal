import "server-only";

import {
  createClientUserProfile,
  getUserProfileByEmailForServer,
  getUserProfileForServer,
} from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "./firebaseAdmin";
import { ApiError } from "./http";

/**
 * Returns the UID of an active CLIENT account for this email, creating the
 * Firebase account (no password, unverified) and CLIENT profile if needed.
 * The invitee proves ownership of the email by opening the emailed link.
 */
export async function provisionClientAccount(email: string, displayName: string | null) {
  const dataConnect = adminDataConnect();

  let authUser;
  try {
    authUser = await adminAuth().getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") {
      throw error;
    }
    authUser = await adminAuth().createUser({
      email,
      emailVerified: false,
      ...(displayName ? { displayName } : {}),
    });
  }
  if (authUser.disabled) {
    throw new ApiError(409, "account_disabled", "That email belongs to a disabled account.");
  }

  const { data } = await getUserProfileForServer(dataConnect, { id: authUser.uid });
  const profile = data.userProfile;
  if (profile) {
    if (profile.platformRole !== "CLIENT") {
      throw new ApiError(409, "staff_account", "That email belongs to an EzPath staff account.");
    }
    if (!profile.isActive) {
      throw new ApiError(409, "account_inactive", "That client account is deactivated.");
    }
    return authUser.uid;
  }

  const { data: byEmail } = await getUserProfileByEmailForServer(dataConnect, { email });
  if (byEmail.userProfiles.length > 0) {
    throw new ApiError(409, "email_conflict", "Another portal profile already uses that email.");
  }
  await createClientUserProfile(dataConnect, {
    id: authUser.uid,
    email,
    displayName: displayName ?? authUser.displayName ?? email,
  });
  return authUser.uid;
}
