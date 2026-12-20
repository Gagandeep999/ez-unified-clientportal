import { randomUUID } from "node:crypto";
import { createCompany, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { assertOwnerInWorkspace, parseCompany } from "@/server/records";

/** Adds a business to a client. Businesses never move between clients. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    assertWorkspace(admin, workspaceId);
    const company = parseCompany(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");
    await assertOwnerInWorkspace(company.ownerId, workspaceId);

    const id = randomUUID();
    await createCompany(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      ...company,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
