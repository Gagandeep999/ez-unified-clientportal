import { recordAuditEvent } from "@dataconnect/admin-generated";
import { contentDisposition } from "@/server/documents";
import { adminBucket } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson, requiredString } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { sameId } from "@/server/records";
import { getSageFile, setSageFileImported } from "@/server/statementDb";

type RouteContext = { params: Promise<{ workspaceId: string; fileId: string }> };

async function loadFile(workspaceId: string, bookKey: string, fileId: string) {
  const file = isUuid(fileId) ? await getSageFile(fileId) : null;
  if (!file || file.bookKey !== bookKey || !sameId(file.workspace.id, workspaceId)) {
    throw new ApiError(404, "not_found", "File not found.");
  }
  return file;
}

/** Staff: download an IMP file. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, fileId } = await params;
    const { caller, dataConnect, book } = await requireLedgerAccess(
      request,
      workspaceId,
      new URL(request.url).searchParams.get("book"),
      { staffOnly: true },
    );
    const file = await loadFile(workspaceId, book.bookKey, fileId);
    if (file.replacedAt) {
      throw new ApiError(409, "replaced", "Something changed after this file was created. Create the IMP file again.");
    }
    const [data] = await adminBucket().file(file.storagePath).download();
    await recordAuditEvent(dataConnect, {
      actorId: caller.uid,
      workspaceId,
      action: "sage.file.download",
      entityType: "SageFile",
      entityId: file.id,
    });
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": contentDisposition(file.fileName, false),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * imported true: staff imported the file into Sage, so its statement is
 * locked. false: a platform administrator unlocks it, with a reason.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, fileId } = await params;
    const body = await readJson(request);
    const { caller, profile, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    if (typeof body.imported !== "boolean") throw new ApiError(400, "invalid_field", "Say whether it was imported.");
    const file = await loadFile(workspaceId, book.bookKey, fileId);
    const common = { id: file.id, entityId: file.id, workspaceId, actorId: caller.uid };
    if (body.imported) {
      if (file.replacedAt) {
        throw new ApiError(409, "replaced", "Something changed after this file was created. Create the IMP file again.");
      }
      if (!file.importedAt) await setSageFileImported(true, { ...common, metadata: { fileName: file.fileName } });
    } else {
      if (profile.platformRole !== "PLATFORM_ADMIN") {
        throw new ApiError(403, "forbidden", "Only an EzPath administrator can unlock a statement.");
      }
      const reason = requiredString(body.reason, "Reason", 500);
      if (file.importedAt) await setSageFileImported(false, { ...common, metadata: { fileName: file.fileName, reason } });
    }
    return Response.json({ status: "saved" });
  } catch (error) {
    return jsonError(error);
  }
}
