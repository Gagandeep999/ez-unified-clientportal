import { canAccessWorkspace, requireStaff } from "@/server/auth";
import { isDemoWorkspace } from "@/server/demo";
import { jsonError } from "@/server/http";
import { listFormatsNeeded } from "@/server/statementDb";

/** Cross-client list of PDF statements whose format has no rules yet. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const moves = await listFormatsNeeded();
    return Response.json({
      statements: moves
        .filter(
          (move) =>
            move.document.isActive &&
            move.workspace.status === "ACTIVE" &&
            !isDemoWorkspace(move.workspace) &&
            canAccessWorkspace(staff, move.workspace.id),
        )
        .map((move) => ({
          documentId: move.document.id,
          fileName: move.document.displayFilename,
          since: move.createdAt,
          workspace: { id: move.workspace.id, name: move.workspace.name, workspaceCode: move.workspace.workspaceCode },
        })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
