import { deleteLedgerRule, getLedgerRuleForServer } from "@dataconnect/admin-generated";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; ruleId: string }> },
) {
  try {
    const { workspaceId, ruleId } = await params;
    const url = new URL(request.url);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, url.searchParams.get("book"), { staffOrClientAdmin: true });
    if (!isUuid(ruleId)) throw new ApiError(404, "not_found", "Rule not found.");
    const { data } = await getLedgerRuleForServer(dataConnect, { id: ruleId });
    if (!data.ledgerRule || data.ledgerRule.bookKey !== book.bookKey) throw new ApiError(404, "not_found", "Rule not found.");
    await deleteLedgerRule(dataConnect, { id: ruleId });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
