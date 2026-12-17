import "server-only";

import { getMembershipForServer, getUserProfileForServer } from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "./auth";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid } from "./http";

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
  const isAdmin = profile.platformRole === "PLATFORM_ADMIN";
  if (!isAdmin) {
    const { data } = await getMembershipForServer(dataConnect, {
      workspaceId,
      userId: caller.uid,
    });
    // Clients get access only after accepting an invitation.
    if (!data.workspaceMembership?.isActive || !data.workspaceMembership.acceptedAt) {
      throw new ApiError(404, "not_found", "Workspace not found.");
    }
  }
  return { caller, profile, isAdmin, dataConnect };
}
