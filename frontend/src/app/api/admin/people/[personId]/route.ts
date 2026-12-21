import { deletePerson, getPersonForServer, updatePerson } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { isForeignKeyViolation, parsePerson } from "@/server/records";

type RouteContext = { params: Promise<{ personId: string }> };

async function loadPerson(personId: string) {
  if (!isUuid(personId)) throw new ApiError(404, "not_found", "Person not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getPersonForServer(dataConnect, { id: personId });
  if (!data.person) throw new ApiError(404, "not_found", "Person not found.");
  return { dataConnect, workspaceId: data.person.workspace.id };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { personId } = await params;
    const person = parsePerson(await readJson(request));
    const { dataConnect, workspaceId } = await loadPerson(personId);
    assertWorkspace(admin, workspaceId);
    await updatePerson(dataConnect, {
      id: personId,
      entityId: personId,
      workspaceId,
      ...person,
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { personId } = await params;
    const { dataConnect, workspaceId } = await loadPerson(personId);
    assertWorkspace(admin, workspaceId);
    try {
      await deletePerson(dataConnect, {
        id: personId,
        entityId: personId,
        workspaceId,
        adminId: admin.uid,
      });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ApiError(
          409,
          "person_has_records",
          "This person has documents, filings, business roles or other records. Mark them inactive instead.",
        );
      }
      throw error;
    }
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
