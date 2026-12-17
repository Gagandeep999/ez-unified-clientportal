import { randomUUID } from "node:crypto";
import { createCompany, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseCompany } from "@/server/records";

/** Adds a company to a client. Companies never move between clients. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    const company = parseCompany(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");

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
