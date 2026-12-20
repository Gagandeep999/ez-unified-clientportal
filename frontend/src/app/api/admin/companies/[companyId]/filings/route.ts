import { randomUUID } from "node:crypto";
import { createFilingObligation, getCompanyForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { parseObligation } from "@/server/filings";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";

/** Adds a recurring filing (GST/QST, T2, T4...) to a business. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ companyId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { companyId } = await params;
    if (!isUuid(companyId)) throw new ApiError(404, "not_found", "Business not found.");
    const obligation = parseObligation(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getCompanyForServer(dataConnect, { id: companyId });
    if (!data.company) throw new ApiError(404, "not_found", "Business not found.");
    assertWorkspace(admin, data.company.workspace.id);

    const id = randomUUID();
    await createFilingObligation(dataConnect, {
      id,
      entityId: id,
      workspaceId: data.company.workspace.id,
      companyId,
      personId: null,
      ...obligation,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
