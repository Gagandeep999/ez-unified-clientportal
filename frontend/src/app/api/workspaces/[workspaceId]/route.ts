import {
  clientGetWorkspaceDetail,
  getMembershipForServer,
  getUserProfileForServer,
} from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";

/**
 * Client-facing workspace detail (people, companies, registrations) with an
 * allowlisted field set. Requires an active profile and active membership.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const caller = await requireVerifiedUser(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Workspace not found.");
    const dataConnect = adminDataConnect();

    const { data: profileData } = await getUserProfileForServer(dataConnect, { id: caller.uid });
    const profile = profileData.userProfile;
    if (!profile || !profile.isActive) {
      throw new ApiError(403, "forbidden", "Your portal access isn’t active.");
    }
    if (profile.platformRole !== "PLATFORM_ADMIN") {
      const { data: membershipData } = await getMembershipForServer(dataConnect, {
        workspaceId,
        userId: caller.uid,
      });
      // Same response for "not a member" and "does not exist".
      if (!membershipData.workspaceMembership?.isActive) {
        throw new ApiError(404, "not_found", "Workspace not found.");
      }
    }

    const { data } = await clientGetWorkspaceDetail(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Workspace not found.");
    return Response.json({ workspace: data.workspace });
  } catch (error) {
    return jsonError(error);
  }
}
