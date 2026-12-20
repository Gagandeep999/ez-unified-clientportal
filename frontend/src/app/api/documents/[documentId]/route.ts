import { Readable } from "node:stream";
import {
  deactivateWorkspaceDocument,
  fileWorkspaceDocument,
  getDocumentForServer,
  recordAuditEvent,
} from "@dataconnect/admin-generated";
import { adminBucket, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson, requiredString } from "@/server/http";
import {
  canDisplayInline,
  contentDisposition,
  parseDocumentLabels,
  sanitizeFilename,
} from "@/server/documents";
import { assertLabelsInWorkspace, visibilityEnum } from "@/server/documentLabels";
import { canSeeDocument, requireWorkspaceAccess } from "@/server/workspaceAccess";

type RouteContext = { params: Promise<{ documentId: string }> };

async function loadDocument(request: Request, documentId: string) {
  if (!isUuid(documentId)) throw new ApiError(404, "not_found", "Document not found.");
  const { data } = await getDocumentForServer(adminDataConnect(), { id: documentId });
  const document = data.workspaceDocument;
  if (!document || !document.isActive) {
    throw new ApiError(404, "not_found", "Document not found.");
  }
  const access = await requireWorkspaceAccess(request, document.workspace.id);
  // Clients never see EzPath-only documents; same 404 as "doesn't exist".
  if (!access.isAdmin && document.visibility !== "CLIENT_VISIBLE") {
    throw new ApiError(404, "not_found", "Document not found.");
  }
  if (!canSeeDocument(access.policy, access.caller.uid, document)) {
    throw new ApiError(404, "not_found", "Document not found.");
  }
  return { document, ...access };
}

/** Streams the file. ?inline=1 previews PDFs and common images in the browser. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { documentId } = await params;
    const { document, caller, dataConnect } = await loadDocument(request, documentId);
    const inline =
      new URL(request.url).searchParams.get("inline") === "1" &&
      canDisplayInline(document.contentType);

    const object = adminBucket().file(document.storagePath);
    const [exists] = await object.exists();
    if (!exists) throw new ApiError(404, "not_found", "The file is no longer available.");

    await recordAuditEvent(dataConnect, {
      actorId: caller.uid,
      workspaceId: document.workspace.id,
      action: inline ? "document.view" : "document.download",
      entityType: "WorkspaceDocument",
      entityId: document.id,
    });

    const body = Readable.toWeb(object.createReadStream()) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "Content-Type": document.contentType,
        "Content-Length": String(document.sizeBytes),
        "Content-Disposition": contentDisposition(document.displayFilename, inline),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Removes a document. Staff can remove any document; a client can remove a
 * file they uploaded while it is still To review.
 */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const { documentId } = await params;
    const { document, caller, isAdmin, dataConnect } = await loadDocument(request, documentId);
    if (!isAdmin) {
      if (document.uploadedBy.id !== caller.uid) {
        throw new ApiError(403, "forbidden", "You can only remove files you uploaded.");
      }
      if (document.state !== "TO_REVIEW") {
        throw new ApiError(
          409,
          "already_filed",
          "EzPath has already filed this document. Contact EzPath to remove it.",
        );
      }
    }

    await deactivateWorkspaceDocument(dataConnect, {
      id: document.id,
      entityId: document.id,
      workspaceId: document.workspace.id,
      actorId: caller.uid,
    });
    await adminBucket()
      .file(document.storagePath)
      .delete({ ignoreNotFound: true })
      .catch((error: unknown) => {
        console.error("Stored file not removed", error instanceof Error ? error.message : "");
      });

    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}

/** Staff only: set or change a document's labels and mark it organized. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { documentId } = await params;
    const { document, caller, isAdmin, dataConnect } = await loadDocument(request, documentId);
    if (!isAdmin) {
      throw new ApiError(403, "forbidden", "Only EzPath can organize documents.");
    }
    const body = await readJson(request);
    const labels = parseDocumentLabels((name) => body[name]);
    const displayFilename = sanitizeFilename(
      requiredString(body.displayFilename, "File name", 200),
    );
    await assertLabelsInWorkspace(labels, document.workspace.id);

    await fileWorkspaceDocument(dataConnect, {
      id: document.id,
      entityId: document.id,
      workspaceId: document.workspace.id,
      displayFilename,
      personId: labels.personId,
      companyId: labels.companyId,
      category: labels.category,
      periodYear: labels.periodYear,
      periodMonth: labels.periodMonth,
      periodQuarter: labels.periodQuarter,
      detail: labels.detail,
      visibility: visibilityEnum(labels),
      reviewerId: caller.uid,
    });
    return Response.json({ status: "filed" });
  } catch (error) {
    return jsonError(error);
  }
}
