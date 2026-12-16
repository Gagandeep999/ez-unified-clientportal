import { getUserProfileForServer, setClientAccountActive } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, readJson } from "@/server/http";

type RouteContext = { params: Promise<{ userId: string }> };

const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Deactivates or reactivates a client's portal account.
 * Deactivating marks the profile inactive (the database role check is
 * authoritative), disables the Firebase sign-in and revokes existing
 * sessions. Reactivating reverses the first two; the user signs in again.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { userId } = await params;
    if (!UID_PATTERN.test(userId)) {
      throw new ApiError(404, "not_found", "Account not found.");
    }
    const body = await readJson(request);
    if (typeof body.active !== "boolean") {
      throw new ApiError(400, "invalid_body", "Specify whether the account should be active.");
    }
    const active = body.active;

    if (userId === admin.uid) {
      throw new ApiError(400, "self_change", "You can’t deactivate your own account.");
    }

    const dataConnect = adminDataConnect();
    const { data } = await getUserProfileForServer(dataConnect, { id: userId });
    const profile = data.userProfile;
    if (!profile) {
      throw new ApiError(404, "not_found", "Account not found.");
    }
    if (profile.platformRole !== "CLIENT") {
      throw new ApiError(409, "not_client", "Only client accounts can be changed here.");
    }

    if (profile.isActive !== active) {
      await setClientAccountActive(dataConnect, {
        id: userId,
        isActive: active,
        adminId: admin.uid,
        action: active ? "user.reactivate" : "user.deactivate",
      });
    }

    // Keep Firebase sign-in in step with the profile, even on retries.
    try {
      await adminAuth().updateUser(userId, { disabled: !active });
      if (!active) {
        await adminAuth().revokeRefreshTokens(userId);
      }
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found") {
        throw error;
      }
    }

    return Response.json({ status: active ? "active" : "deactivated" });
  } catch (error) {
    return jsonError(error);
  }
}
