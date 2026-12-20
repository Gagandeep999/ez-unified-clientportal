import {
  deleteRegistration,
  getRegistrationForServer,
  updateRegistration,
} from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseRegistration } from "@/server/records";

type RouteContext = { params: Promise<{ registrationId: string }> };

async function loadRegistration(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Registration not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getRegistrationForServer(dataConnect, { id });
  if (!data.companyRegistration) throw new ApiError(404, "not_found", "Registration not found.");
  return { dataConnect, workspaceId: data.companyRegistration.company.workspace.id };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { registrationId } = await params;
    const registration = parseRegistration(await readJson(request));
    const { dataConnect, workspaceId } = await loadRegistration(registrationId);
    assertWorkspace(admin, workspaceId);
    await updateRegistration(dataConnect, {
      id: registrationId,
      entityId: registrationId,
      workspaceId,
      ...registration,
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
    const { registrationId } = await params;
    const { dataConnect, workspaceId } = await loadRegistration(registrationId);
    assertWorkspace(admin, workspaceId);
    await deleteRegistration(dataConnect, {
      id: registrationId,
      entityId: registrationId,
      workspaceId,
      adminId: admin.uid,
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
