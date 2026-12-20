import { randomUUID } from "node:crypto";
import {
  adminListWorkspaces,
  createClientWorkspace,
  createPerson,
  PersonRelationship,
  getWorkspaceByCodeForServer,
} from "@dataconnect/admin-generated";
import { canAccessWorkspace, requirePlatformAdmin, requireStaff } from "@/server/auth";
import { provisionClientAccount } from "@/server/clientAccounts";
import { adminDataConnect } from "@/server/firebaseAdmin";
import {
  ApiError,
  isUniqueViolation,
  jsonError,
  optionalString,
  readJson,
  requiredEmail,
  requiredString,
} from "@/server/http";
import { parseInvitableRole } from "@/server/invitations";

const WORKSPACE_CODE_PATTERN = /^[A-Z0-9]{3}$/;

/** Lists every client workspace with its members and recent invitations. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const { data } = await adminListWorkspaces(adminDataConnect());
    // Managers see only the clients they're assigned to.
    const workspaces = data.workspaces.filter((workspace) => canAccessWorkspace(staff, workspace.id));
    return Response.json({ workspaces });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Creates a client workspace and provisions (or reuses) the contact's
 * Firebase account and CLIENT profile, without inviting them. Staff send the
 * invitation later from the Clients page when the workspace is ready.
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
    const contactFirstName = optionalString(body.contactFirstName, "Contact first name", 100);
    const contactLastName = optionalString(body.contactLastName, "Contact last name", 100);
    const contactName = [contactFirstName, contactLastName].filter(Boolean).join(" ") || null;
    const personalTaxes = body.personalTaxes === true;
    if (personalTaxes && (!contactFirstName || !contactLastName)) {
      throw new ApiError(
        400,
        "missing_field",
        "Enter the contact’s first and last name to add them as a personal tax filer.",
      );
    }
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

    const userId = await provisionClientAccount(inviteEmail, contactName);

    const workspaceId = randomUUID();
    try {
      await createClientWorkspace(dataConnect, {
        workspaceId,
        workspaceEntityId: workspaceId,
        name,
        workspaceCode,
        contactEmail: inviteEmail,
        contactPhone,
        address,
        userId,
        role,
        adminId: admin.uid,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(409, "code_taken", `The client code ${workspaceCode} is already in use.`);
      }
      throw error;
    }

    // Optionally add the contact as the primary personal tax filer. Done after
    // the workspace exists; if it fails, the admin can add them on the client
    // page, so the client creation itself still succeeds.
    let personCreated = false;
    if (personalTaxes && contactFirstName && contactLastName) {
      const personId = randomUUID();
      try {
        await createPerson(dataConnect, {
          id: personId,
          entityId: personId,
          workspaceId,
          firstName: contactFirstName,
          lastName: contactLastName,
          preferredName: null,
          relationship: PersonRelationship.PRIMARY,
          contactEmail: inviteEmail,
          contactPhone,
          adminId: admin.uid,
        });
        personCreated = true;
      } catch (error) {
        console.error("Primary person not created", error instanceof Error ? error.message : "");
      }
    }

    return Response.json(
      { workspaceId, inviteEmail, personCreated },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
