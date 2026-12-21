import { randomUUID } from "node:crypto";
import { CompanyRoleType, createCompanyRole, getCompanyForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { assertOwnerInWorkspace, parseCompanyRole } from "@/server/records";

/** Adds an owner, director or officer to a business. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ companyId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { companyId } = await params;
    if (!isUuid(companyId)) throw new ApiError(404, "not_found", "Business not found.");
    const role = parseCompanyRole(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getCompanyForServer(dataConnect, { id: companyId });
    if (!data.company) throw new ApiError(404, "not_found", "Business not found.");
    const workspaceId = data.company.workspace.id;
    assertWorkspace(admin, workspaceId);
    // The person must belong to the same client.
    await assertOwnerInWorkspace(role.personId, workspaceId);

    const id = randomUUID();
    await createCompanyRole(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      companyId,
      ...role,
      role: role.role as CompanyRoleType,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
