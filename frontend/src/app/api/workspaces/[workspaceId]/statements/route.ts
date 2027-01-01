import { ApiError, jsonError } from "@/server/http";
import { listStatementMoves } from "@/server/statementDb";
import { requireWorkspaceAccess } from "@/server/workspaceAccess";

/** Staff: which documents are in Transactions, or wait for a PDF format. */
export async function GET(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const { isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    if (!isAdmin) throw new ApiError(403, "forbidden", "Only EzPath can do that.");
    const moves = await listStatementMoves(workspaceId);
    return Response.json({ moves: moves.map((move) => ({ documentId: move.document.id, status: move.status })) });
  } catch (error) {
    return jsonError(error);
  }
}
