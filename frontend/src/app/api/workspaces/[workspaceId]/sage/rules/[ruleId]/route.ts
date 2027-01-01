import { ApiError, isUuid, jsonError } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { deleteMapperRule } from "@/server/statementDb";

/** Staff: remove a text from the mapper. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; ruleId: string }> },
) {
  try {
    const { workspaceId, ruleId } = await params;
    const { book } = await requireLedgerAccess(request, workspaceId, new URL(request.url).searchParams.get("book"), {
      staffOnly: true,
    });
    if (!isUuid(ruleId)) throw new ApiError(404, "not_found", "Not found.");
    await deleteMapperRule(book.bookKey, ruleId);
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
