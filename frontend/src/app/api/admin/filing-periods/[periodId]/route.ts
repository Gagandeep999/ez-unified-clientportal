import { getFilingPeriodForServer, undoFilingPeriod } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { sameId } from "@/server/records";

/**
 * Undoes the most recent closed period: it becomes the open period again.
 * Older periods can't be undone, so the filing's dates stay consistent.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ periodId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { periodId } = await params;
    if (!isUuid(periodId)) throw new ApiError(404, "not_found", "Period not found.");
    const dataConnect = adminDataConnect();
    const { data } = await getFilingPeriodForServer(dataConnect, { id: periodId });
    const period = data.filingPeriod;
    if (!period) throw new ApiError(404, "not_found", "Period not found.");
    assertWorkspace(admin, period.workspace.id);
    const latest = period.obligation.filingPeriods_on_obligation[0];
    if (!latest || !sameId(latest.id, period.id)) {
      throw new ApiError(409, "not_latest", "Only the most recent period can be undone.");
    }

    await undoFilingPeriod(dataConnect, {
      periodId,
      entityId: periodId,
      obligationId: period.obligation.id,
      workspaceId: period.workspace.id,
      periodEnd: period.periodEnd,
      dueDate: period.dueDate,
      adminId: admin.uid,
    });
    return Response.json({ status: "reopened" });
  } catch (error) {
    return jsonError(error);
  }
}
