import { randomUUID } from "node:crypto";
import { createFilingObligation, getPersonForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { parseObligation } from "@/server/filings";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";

/** Adds a recurring filing (T1, TP-1, T1135...) to a personal tax filer. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ personId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { personId } = await params;
    if (!isUuid(personId)) throw new ApiError(404, "not_found", "Person not found.");
    const obligation = parseObligation(await readJson(request));
    const dataConnect = adminDataConnect();
    const { data } = await getPersonForServer(dataConnect, { id: personId });
    if (!data.person) throw new ApiError(404, "not_found", "Person not found.");
    assertWorkspace(admin, data.person.workspace.id);

    const id = randomUUID();
    await createFilingObligation(dataConnect, {
      id,
      entityId: id,
      workspaceId: data.person.workspace.id,
      companyId: null,
      personId,
      ...obligation,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
