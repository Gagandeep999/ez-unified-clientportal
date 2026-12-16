import { randomUUID } from "node:crypto";
import {
  adminListWorkspaces,
  createClientUserProfile,
  createClientWorkspace,
  getUserProfileByEmailForServer,
  getUserProfileForServer,
  getWorkspaceByCodeForServer,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import {
  ApiError,
  isUniqueViolation,
  jsonError,
  optionalString,
  readJson,
  requiredEmail,
  requiredString,
} from "@/server/http";
import { invitationExpiry, parseInvitableRole } from "@/server/invitations";

const WORKSPACE_CODE_PATTERN = /^[A-Z0-9]{3}$/;

/** Lists every client workspace with its members and recent invitations. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListWorkspaces(adminDataConnect());
    return Response.json({ workspaces: data.workspaces });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Creates a client workspace, provisions (or reuses) the client's Firebase
 * account and CLIENT profile, and issues a pending invitation. The admin's
 * browser then asks Firebase to email the one-time sign-in link.
 */
export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await readJson(request);

    const name = requiredString(body.name, "Client name", 200);
    const workspaceCode = requiredString(body.workspaceCode, "Client code", 3).toUpperCase();
    if (!WORKSPACE_CODE_PATTERN.test(workspaceCode)) {
      throw new ApiError(400, "invalid_code", "Client code must be exactly 3 letters or digits.");
    }
    const inviteEmail = requiredEmail(body.contactEmail, "Contact email");
    const contactName = optionalString(body.contactName, "Contact name", 200);
    const contactPhone = optionalString(body.contactPhone, "Phone", 40);
    const address = optionalString(body.address, "Address", 500);
    const role = parseInvitableRole(body.role ?? "CLIENT");
    if (!role) {
      throw new ApiError(400, "invalid_role", "Choose a valid client role.");
    }

    const dataConnect = adminDataConnect();

    const existingCode = await getWorkspaceByCodeForServer(dataConnect, { workspaceCode });
    if (existingCode.data.workspaces.length > 0) {
      throw new ApiError(409, "code_taken", `The client code ${workspaceCode} is already in use.`);
    }

    // Reuse an existing Firebase account for this email, or create one with no
    // password. The invitee proves ownership of the email by opening the link.
    let authUser;
    try {
      authUser = await adminAuth().getUserByEmail(inviteEmail);
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found") {
        throw error;
      }
      authUser = await adminAuth().createUser({
        email: inviteEmail,
        emailVerified: false,
        ...(contactName ? { displayName: contactName } : {}),
      });
    }
    if (authUser.disabled) {
      throw new ApiError(409, "account_disabled", "That email belongs to a disabled account.");
    }

    const { data: profileData } = await getUserProfileForServer(dataConnect, { id: authUser.uid });
    const profile = profileData.userProfile;
    if (profile) {
      if (profile.platformRole !== "CLIENT") {
        throw new ApiError(409, "staff_account", "That email belongs to an EzPath staff account.");
      }
      if (!profile.isActive) {
        throw new ApiError(409, "account_inactive", "That client account is deactivated.");
      }
    } else {
      const { data: byEmail } = await getUserProfileByEmailForServer(dataConnect, {
        email: inviteEmail,
      });
      if (byEmail.userProfiles.length > 0) {
        throw new ApiError(409, "email_conflict", "Another portal profile already uses that email.");
      }
      await createClientUserProfile(dataConnect, {
        id: authUser.uid,
        email: inviteEmail,
        displayName: contactName ?? authUser.displayName ?? inviteEmail,
      });
    }

    const workspaceId = randomUUID();
    const invitationId = randomUUID();
    try {
      await createClientWorkspace(dataConnect, {
        workspaceId,
        workspaceEntityId: workspaceId,
        name,
        workspaceCode,
        contactEmail: inviteEmail,
        contactPhone,
        address,
        userId: authUser.uid,
        role,
        adminId: admin.uid,
        invitationId,
        inviteEmail,
        expiresAt: invitationExpiry(),
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(409, "code_taken", `The client code ${workspaceCode} is already in use.`);
      }
      throw error;
    }

    return Response.json({ workspaceId, invitationId, inviteEmail }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
