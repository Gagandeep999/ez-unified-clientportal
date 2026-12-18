import { randomUUID } from "node:crypto";
import { createRegistration, getCompanyForServer } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseRegistration } from "@/server/records";

/** Adds a registration (BN, GST/QST account, NEQ, ...) to a company. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ companyId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { companyId } = await params;
    if (!isUuid(companyId)) throw new ApiError(404, "not_found", "Business not found.");
    const registration = parseRegistration(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getCompanyForServer(dataConnect, { id: companyId });
    if (!data.company) throw new ApiError(404, "not_found", "Business not found.");

    const id = randomUUID();
    await createRegistration(dataConnect, {
      id,
      entityId: id,
      workspaceId: data.company.workspace.id,
      companyId,
      ...registration,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
