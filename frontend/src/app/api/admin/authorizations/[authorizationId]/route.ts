import {
  deleteAuthorization,
  getAuthorizationForServer,
  updateAuthorization,
} from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseAuthorization } from "@/server/records";

type RouteContext = { params: Promise<{ authorizationId: string }> };

async function loadAuthorization(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Authorization not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getAuthorizationForServer(dataConnect, { id });
  if (!data.companyAuthorization) {
    throw new ApiError(404, "not_found", "Authorization not found.");
  }
  return { dataConnect, workspaceId: data.companyAuthorization.company.workspace.id };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { authorizationId } = await params;
    const authorization = parseAuthorization(await readJson(request));
    const { dataConnect, workspaceId } = await loadAuthorization(authorizationId);
    assertWorkspace(admin, workspaceId);
    await updateAuthorization(dataConnect, {
      id: authorizationId,
      entityId: authorizationId,
      workspaceId,
      ...authorization,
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
    const { authorizationId } = await params;
    const { dataConnect, workspaceId } = await loadAuthorization(authorizationId);
    assertWorkspace(admin, workspaceId);
    await deleteAuthorization(dataConnect, {
      id: authorizationId,
      entityId: authorizationId,
      workspaceId,
      adminId: admin.uid,
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
