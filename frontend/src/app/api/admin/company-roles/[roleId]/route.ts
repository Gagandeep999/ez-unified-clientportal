import {
  CompanyRoleType,
  deleteCompanyRole,
  getCompanyRoleForServer,
  updateCompanyRole,
} from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { assertOwnerInWorkspace, parseCompanyRole } from "@/server/records";

type RouteContext = { params: Promise<{ roleId: string }> };

async function loadRole(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Role not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getCompanyRoleForServer(dataConnect, { id });
  if (!data.companyRole) throw new ApiError(404, "not_found", "Role not found.");
  return { dataConnect, workspaceId: data.companyRole.workspace.id };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { roleId } = await params;
    const role = parseCompanyRole(await readJson(request));
    const { dataConnect, workspaceId } = await loadRole(roleId);
    assertWorkspace(admin, workspaceId);
    await assertOwnerInWorkspace(role.personId, workspaceId);
    await updateCompanyRole(dataConnect, {
      id: roleId,
      entityId: roleId,
      workspaceId,
      ...role,
      role: role.role as CompanyRoleType,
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
    const { roleId } = await params;
    const { dataConnect, workspaceId } = await loadRole(roleId);
    assertWorkspace(admin, workspaceId);
    await deleteCompanyRole(dataConnect, { id: roleId, entityId: roleId, workspaceId, adminId: admin.uid });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
