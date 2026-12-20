import { randomUUID } from "node:crypto";
import { type FilingFrequency, recordFilingPeriod } from "@dataconnect/admin-generated";
import { nextPeriod } from "@/lib/filingCatalog";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { loadObligation, parseFilingRecord } from "@/server/filings";
import { ApiError, isUniqueViolation, jsonError, readJson } from "@/server/http";

/**
 * Closes the open period (filed, nil return or not required) and moves the
 * filing to the next period. One-time filings become inactive.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ filingId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { filingId } = await params;
    const record = parseFilingRecord(await readJson(request));
    const { dataConnect, obligation } = await loadObligation(filingId);
    assertWorkspace(admin, obligation.workspace.id);
    if (!obligation.isActive) {
      throw new ApiError(409, "filing_inactive", "This filing is inactive. Reactivate it first.");
    }

    const next = nextPeriod(
      obligation.frequency as FilingFrequency,
      obligation.nextPeriodEnd,
      obligation.nextDueDate,
    );
    const periodId = randomUUID();
    try {
      await recordFilingPeriod(dataConnect, {
        periodId,
        entityId: periodId,
        obligationId: filingId,
        workspaceId: obligation.workspace.id,
        periodEnd: obligation.nextPeriodEnd,
        dueDate: obligation.nextDueDate,
        ...record,
        // One-time filings keep their dates and close.
        nextPeriodEnd: next?.periodEnd ?? obligation.nextPeriodEnd,
        nextDueDate: next?.dueDate ?? obligation.nextDueDate,
        stillActive: next !== null,
        metadata: { outcome: record.outcome, periodEnd: obligation.nextPeriodEnd },
        adminId: admin.uid,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(409, "period_exists", "This period is already closed. Refresh the page.");
      }
      throw error;
    }
    return Response.json({ id: periodId, next: next ?? null }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
