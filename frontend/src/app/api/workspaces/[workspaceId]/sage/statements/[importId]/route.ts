import { ApiError, jsonError, readJson } from "@/server/http";
import { parseIds, requireLedgerAccess } from "@/server/ledger";
import { assertUnlocked, detailWrite, loadSageStatement, parseSageChanges, type SageStatement } from "@/server/sage";
import { clearSageDetails, saveSageDetails } from "@/server/statementDb";

type RouteContext = { params: Promise<{ workspaceId: string; importId: string }> };

function toJson({ ledgerImport, kind, rows, files, current, locked }: SageStatement) {
  return Response.json({ ledgerImport, kind, rows, files, current, locked });
}

/** Staff: one statement's transactions with their Sage columns. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, importId } = await params;
    const { book } = await requireLedgerAccess(request, workspaceId, new URL(request.url).searchParams.get("book"), {
      staffOnly: true,
    });
    return toJson(await loadSageStatement(book.bookKey, importId));
  } catch (error) {
    return jsonError(error);
  }
}

/** Staff: change the Sage columns of some transactions. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, importId } = await params;
    const body = await readJson(request);
    const { caller, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const ids = new Set(parseIds(body.ids));
    const changes = parseSageChanges(body.set);
    const statement = await loadSageStatement(book.bookKey, importId);
    assertUnlocked(statement);
    const rows = statement.rows.filter((row) => ids.has(row.id));
    if (rows.length !== ids.size) throw new ApiError(404, "not_found", "Some transactions weren’t found.");
    const context = { workspaceId, bookKey: book.bookKey, actorId: caller.uid, now: new Date().toISOString() };
    await saveSageDetails(
      importId,
      rows.map((row) => detailWrite(row, changes, context)),
    );
    return toJson(await loadSageStatement(book.bookKey, importId));
  } catch (error) {
    return jsonError(error);
  }
}

/** Staff: forget what was typed, so the mapper fills every row again. */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, importId } = await params;
    const { book } = await requireLedgerAccess(request, workspaceId, new URL(request.url).searchParams.get("book"), {
      staffOnly: true,
    });
    assertUnlocked(await loadSageStatement(book.bookKey, importId));
    await clearSageDetails(importId);
    return toJson(await loadSageStatement(book.bookKey, importId));
  } catch (error) {
    return jsonError(error);
  }
}
