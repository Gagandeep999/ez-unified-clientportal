import { getUserProfileForServer, markStaffJoined } from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError } from "@/server/http";

/**
 * A new manager accepts their staff invitation after opening the emailed
 * link (which verified their email). Until then they can't use staff pages.
 */
export async function POST(request: Request) {
  try {
    const caller = await requireVerifiedUser(request);
    const dataConnect = adminDataConnect();
    const { data } = await getUserProfileForServer(dataConnect, { id: caller.uid });
    const profile = data.userProfile;
    if (!profile || profile.platformRole !== "MANAGER" || !profile.isActive) {
      throw new ApiError(404, "invitation_not_found", "This staff invitation isn’t valid for your account.");
    }
    if (!profile.staffJoinedAt) await markStaffJoined(dataConnect, { id: caller.uid });
    return Response.json({ status: "accepted" });
  } catch (error) {
    return jsonError(error);
  }
}
