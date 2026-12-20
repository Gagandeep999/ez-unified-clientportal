import { listStaff } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError, readJson, requiredEmail, requiredString } from "@/server/http";
import { parseWorkspaceIds, provisionStaffAccount, syncAssignments } from "@/server/staff";

/** EzPath staff: platform admins and managers with their assigned clients. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await listStaff(adminDataConnect());
    return Response.json({ staff: data.userProfiles });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Adds a manager: creates their login and assignments. The admin's browser
 * then emails the one-time sign-in link.
 */
export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");
    const displayName = requiredString(body.displayName, "Name", 200);
    const canRevealSecrets = body.canRevealSecrets === true;
    const workspaceIds = parseWorkspaceIds(body.workspaceIds) ?? [];
    const userId = await provisionStaffAccount(email, displayName, canRevealSecrets, admin.uid);
    await syncAssignments(userId, workspaceIds, admin.uid);
    return Response.json({ userId, email }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
