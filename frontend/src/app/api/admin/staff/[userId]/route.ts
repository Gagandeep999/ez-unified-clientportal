import { getUserProfileForServer, setClientAccountActive, updateStaffProfile } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, optionalString, readJson } from "@/server/http";
import { parseWorkspaceIds, syncAssignments } from "@/server/staff";

const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Edits a manager: name, "can reveal secrets", assigned clients, or
 * deactivates / reactivates them (also disables Firebase sign-in and ends
 * their sessions).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { userId } = await params;
    if (!UID_PATTERN.test(userId)) throw new ApiError(404, "not_found", "Staff member not found.");
    if (userId === admin.uid) throw new ApiError(400, "self_change", "You can’t change your own access here.");
    const dataConnect = adminDataConnect();
    const { data } = await getUserProfileForServer(dataConnect, { id: userId });
    const profile = data.userProfile;
    if (!profile || profile.platformRole !== "MANAGER") {
      throw new ApiError(404, "not_found", "Staff member not found.");
    }

    const body = await readJson(request);
    const displayName = optionalString(body.displayName, "Name", 200) ?? profile.displayName;
    const canRevealSecrets =
      typeof body.canRevealSecrets === "boolean" ? body.canRevealSecrets : profile.canRevealSecrets;
    if (displayName !== profile.displayName || canRevealSecrets !== profile.canRevealSecrets) {
      await updateStaffProfile(dataConnect, { id: userId, displayName, canRevealSecrets, adminId: admin.uid });
    }
    const workspaceIds = parseWorkspaceIds(body.workspaceIds);
    if (workspaceIds) await syncAssignments(userId, workspaceIds, admin.uid);

    if (typeof body.isActive === "boolean" && body.isActive !== profile.isActive) {
      await setClientAccountActive(dataConnect, {
        id: userId,
        isActive: body.isActive,
        adminId: admin.uid,
        action: body.isActive ? "staff.reactivate" : "staff.deactivate",
      });
      await adminAuth().updateUser(userId, { disabled: !body.isActive });
      if (!body.isActive) await adminAuth().revokeRefreshTokens(userId);
    }
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
