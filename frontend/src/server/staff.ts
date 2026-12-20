import "server-only";

import {
  addStaffAssignment,
  createStaffUserProfile,
  getUserProfileByEmailForServer,
  getUserProfileForServer,
  listStaffAssignmentsForUser,
  removeStaffAssignment,
} from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid } from "./http";

const normalizeId = (id: string) => id.replace(/-/g, "").toLowerCase();

/**
 * Creates the Firebase account (no password, unverified) and MANAGER profile
 * for a new staff member. Refuses emails that already have a portal profile,
 * so a client login can never become staff by accident.
 */
export async function provisionStaffAccount(
  email: string,
  displayName: string,
  canRevealSecrets: boolean,
  adminId: string,
) {
  const dataConnect = adminDataConnect();
  const { data: byEmail } = await getUserProfileByEmailForServer(dataConnect, { email });
  if (byEmail.userProfiles.length > 0) {
    throw new ApiError(409, "email_in_use", "That email already has a portal login (client or staff).");
  }
  let authUser;
  try {
    authUser = await adminAuth().getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
    authUser = await adminAuth().createUser({ email, emailVerified: false, displayName });
  }
  const { data } = await getUserProfileForServer(dataConnect, { id: authUser.uid });
  if (data.userProfile) {
    throw new ApiError(409, "email_in_use", "That email already has a portal login (client or staff).");
  }
  if (authUser.disabled) {
    await adminAuth().updateUser(authUser.uid, { disabled: false });
  }
  await createStaffUserProfile(dataConnect, {
    id: authUser.uid,
    email,
    displayName,
    canRevealSecrets,
    adminId,
  });
  return authUser.uid;
}

export function parseWorkspaceIds(value: unknown) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || !isUuid(id))) {
    throw new ApiError(400, "invalid_field", "Choose valid clients.");
  }
  return [...new Set((value as string[]).map(normalizeId))];
}

/** Makes a manager's assignments exactly `workspaceIds`. */
export async function syncAssignments(userId: string, workspaceIds: string[], adminId: string) {
  const dataConnect = adminDataConnect();
  const { data } = await listStaffAssignmentsForUser(dataConnect, { userId });
  const current = new Set(data.staffAssignments.map((row) => normalizeId(row.workspace.id)));
  const wanted = new Set(workspaceIds.map(normalizeId));
  for (const workspaceId of wanted) {
    if (!current.has(workspaceId)) await addStaffAssignment(dataConnect, { workspaceId, userId, adminId });
  }
  for (const workspaceId of current) {
    if (!wanted.has(workspaceId)) await removeStaffAssignment(dataConnect, { workspaceId, userId, adminId });
  }
}
