import { randomUUID } from "node:crypto";
import { createPerson, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parsePerson } from "@/server/records";

/** Adds a person (personal-tax individual) to a client. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    assertWorkspace(admin, workspaceId);
    const person = parsePerson(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");

    const id = randomUUID();
    await createPerson(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      firstName: person.firstName,
      lastName: person.lastName,
      preferredName: person.preferredName,
      relationship: person.relationship,
      contactEmail: person.contactEmail,
      contactPhone: person.contactPhone,
      filesPersonalTaxes: person.filesPersonalTaxes,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
