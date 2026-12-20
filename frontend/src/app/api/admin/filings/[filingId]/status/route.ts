import { setFilingWorkStatus } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { loadObligation, parseWorkStatus } from "@/server/filings";
import { jsonError, readJson } from "@/server/http";

/** Updates where the work on the open period stands. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ filingId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { filingId } = await params;
    const status = parseWorkStatus((await readJson(request)).status);
    const { dataConnect, obligation } = await loadObligation(filingId);
    assertWorkspace(admin, obligation.workspace.id);
    await setFilingWorkStatus(dataConnect, {
      id: filingId,
      entityId: filingId,
      workspaceId: obligation.workspace.id,
      status,
      metadata: { status },
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
