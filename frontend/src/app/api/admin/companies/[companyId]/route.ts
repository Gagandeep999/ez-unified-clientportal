import { deleteCompany, getCompanyForServer, updateCompany } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { assertOwnerInWorkspace, isForeignKeyViolation, parseCompany } from "@/server/records";

type RouteContext = { params: Promise<{ companyId: string }> };

async function loadCompany(companyId: string) {
  if (!isUuid(companyId)) throw new ApiError(404, "not_found", "Business not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getCompanyForServer(dataConnect, { id: companyId });
  if (!data.company) throw new ApiError(404, "not_found", "Business not found.");
  return { dataConnect, workspaceId: data.company.workspace.id };
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { companyId } = await params;
    const company = parseCompany(await readJson(request));
    const { dataConnect, workspaceId } = await loadCompany(companyId);
    assertWorkspace(admin, workspaceId);
    await assertOwnerInWorkspace(company.ownerId, workspaceId);
    await updateCompany(dataConnect, {
      id: companyId,
      entityId: companyId,
      workspaceId,
      ...company,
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
    const { companyId } = await params;
    const { dataConnect, workspaceId } = await loadCompany(companyId);
    assertWorkspace(admin, workspaceId);
    try {
      await deleteCompany(dataConnect, {
        id: companyId,
        entityId: companyId,
        workspaceId,
        adminId: admin.uid,
      });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ApiError(
          409,
          "company_has_records",
          "This business has filings, notes, documents or credentials. Set its status to Former instead.",
        );
      }
      throw error;
    }
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
