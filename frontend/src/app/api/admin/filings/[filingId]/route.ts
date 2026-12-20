import { deleteFilingObligation, updateFilingObligation } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { loadObligation, parseObligation } from "@/server/filings";
import { jsonError, readJson } from "@/server/http";

type RouteContext = { params: Promise<{ filingId: string }> };

/** Edits a filing: report, frequency, the open period and its due date. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { filingId } = await params;
    const body = await readJson(request);
    const fields = parseObligation(body);
    const { dataConnect, obligation } = await loadObligation(filingId);
    assertWorkspace(admin, obligation.workspace.id);
    await updateFilingObligation(dataConnect, {
      id: filingId,
      entityId: filingId,
      workspaceId: obligation.workspace.id,
      ...fields,
      isActive: body.isActive === undefined ? obligation.isActive : body.isActive === true,
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

/** Deletes a filing and its history. */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { filingId } = await params;
    const { dataConnect, obligation } = await loadObligation(filingId);
    assertWorkspace(admin, obligation.workspace.id);
    await deleteFilingObligation(dataConnect, {
      id: filingId,
      entityId: filingId,
      workspaceId: obligation.workspace.id,
      adminId: admin.uid,
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
