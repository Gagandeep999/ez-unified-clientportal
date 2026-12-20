import {
  adminGetWorkspaceDetail,
  deleteUnactivatedWorkspace,
  deleteUnusedClientProfile,
  getUserProfileForServer,
  getWorkspaceForServer,
  getWorkspaceMembersForServer,
  listUserMembershipsForServer,
  updateWorkspaceProfile,
} from "@dataconnect/admin-generated";
import { assertWorkspace, requirePlatformAdmin, requireStaff } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import {
  ApiError,
  isUuid,
  jsonError,
  optionalString,
  readJson,
  requiredString,
} from "@/server/http";

type RouteContext = { params: Promise<{ workspaceId: string }> };

function isForeignKeyViolation(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return /foreign key|violates|still referenced/i.test(message);
}

/**
 * Removes an invited-only account: the CLIENT profile and the Firebase user,
 * but only if it never signed in and belongs to no other workspace.
 * Best effort: failures leave a harmless account with no access.
 */
async function cleanUpInvitedOnlyAccount(userId: string) {
  const dataConnect = adminDataConnect();
  try {
    const { data: memberships } = await listUserMembershipsForServer(dataConnect, { userId });
    if (memberships.workspaceMemberships.length > 0) return;

    const { data: profileData } = await getUserProfileForServer(dataConnect, { id: userId });
    if (profileData.userProfile && profileData.userProfile.platformRole !== "CLIENT") return;

    const authUser = await adminAuth().getUser(userId).catch(() => null);
    if (authUser?.metadata.lastSignInTime) return;

    if (profileData.userProfile) {
      await deleteUnusedClientProfile(dataConnect, { id: userId });
    }
    if (authUser) {
      await adminAuth().deleteUser(userId);
    }
  } catch (error) {
    console.error("Invited account clean-up skipped", error instanceof Error ? error.message : "");
  }
}

/** Full client detail for staff: profile, people, companies, access. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const staff = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    assertWorkspace(staff, workspaceId);
    const { data } = await adminGetWorkspaceDetail(adminDataConnect(), { id: workspaceId });
    if (!data.workspace) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    const viewer = {
      isAdmin: staff.isAdmin,
      canRevealSecrets: staff.isAdmin || staff.profile.canRevealSecrets,
    };
    return Response.json({ workspace: data.workspace, viewer });
  } catch (error) {
    return jsonError(error);
  }
}

/** Updates the client's name, phone and address. The code never changes. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    assertWorkspace(admin, workspaceId);
    const body = await readJson(request);
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    await updateWorkspaceProfile(dataConnect, {
      id: workspaceId,
      entityId: workspaceId,
      name: requiredString(body.name, "Client name", 200),
      contactPhone: optionalString(body.contactPhone, "Phone", 40),
      address: optionalString(body.address, "Address", 500),
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

/** Permanently deletes a client that no one has activated. */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    const body = await readJson(request);
    const confirmCode = requiredString(body.confirmCode, "Confirmation code", 3).toUpperCase();
    const dataConnect = adminDataConnect();

    const { data: workspaceData } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    const workspace = workspaceData.workspace;
    if (!workspace) {
      throw new ApiError(404, "not_found", "Client not found.");
    }
    if (confirmCode !== workspace.workspaceCode.toUpperCase()) {
      throw new ApiError(400, "confirmation_mismatch", "The code you typed doesn’t match this client.");
    }

    const { data: memberData } = await getWorkspaceMembersForServer(dataConnect, { workspaceId });
    if (memberData.workspaceMemberships.some((member) => member.acceptedAt)) {
      throw new ApiError(
        409,
        "client_activated",
        "This client has already activated their account, so it can’t be deleted.",
      );
    }

    try {
      await deleteUnactivatedWorkspace(dataConnect, {
        workspaceId,
        workspaceEntityId: workspaceId,
        adminId: admin.uid,
        metadata: { workspaceCode: workspace.workspaceCode },
      });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ApiError(
          409,
          "client_has_data",
          "This client already has records (such as companies or documents) and can’t be deleted.",
        );
      }
      throw error;
    }

    const userIds = new Set(memberData.workspaceMemberships.map((member) => member.user.id));
    for (const userId of userIds) {
      await cleanUpInvitedOnlyAccount(userId);
    }

    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
