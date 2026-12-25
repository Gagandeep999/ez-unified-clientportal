import { randomUUID } from "node:crypto";
import {
  adminListWorkspaceDocuments,
  clientListWorkspaceDocuments,
  DocumentVisibility,
  getWorkspaceForServer,
  insertFiledWorkspaceDocument,
  insertWorkspaceDocument,
} from "@dataconnect/admin-generated";
import { assertLabelsInWorkspace, visibilityEnum } from "@/server/documentLabels";
import { adminBucket } from "@/server/firebaseAdmin";
import { ApiError, jsonError } from "@/server/http";
import {
  contentTypeFor,
  documentStoragePath,
  MAX_DOCUMENT_BYTES,
  optionalCategory,
  optionalYear,
  parseDocumentLabels,
  sanitizeFilename,
} from "@/server/documents";
import { canSeeDocument, requireWorkspaceAccess } from "@/server/workspaceAccess";

/** "company:<id>" or "person:<id>" from the upload form; anything else means general. */
function parseBelongsTo(value: FormDataEntryValue | null): { personId: string | null; companyId: string | null } {
  const text = typeof value === "string" ? value : "";
  if (text.startsWith("company:")) return { personId: null, companyId: text.slice(8) };
  if (text.startsWith("person:")) return { personId: text.slice(7), companyId: null };
  return { personId: null, companyId: null };
}

type RouteContext = { params: Promise<{ workspaceId: string }> };

/** Lists documents: everything for staff, client-visible only for clients. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId } = await params;
    const { caller, isAdmin, dataConnect, policy } = await requireWorkspaceAccess(request, workspaceId);
    if (isAdmin) {
      const { data } = await adminListWorkspaceDocuments(dataConnect, { workspaceId });
      return Response.json({ documents: data.workspaceDocuments });
    }
    const { data } = await clientListWorkspaceDocuments(dataConnect, { workspaceId });
    // Limited members see only their scope (and always their own uploads).
    const documents = data.workspaceDocuments.filter((document) =>
      canSeeDocument(policy, caller.uid, document),
    );
    return Response.json({ documents });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Uploads one file (multipart field "file") into the workspace. Every upload
 * starts as To review; staff file it later. Optional hints: suggestedCategory,
 * suggestedYear. Staff may also mark it EzPath-only (visibility=INTERNAL).
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId } = await params;
    const { caller, isAdmin, dataConnect } = await requireWorkspaceAccess(request, workspaceId);

    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_DOCUMENT_BYTES + 1024 * 1024) {
      throw new ApiError(413, "too_large", "Files can be up to 25 MB.");
    }

    const { data: workspaceData } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    // Staff can still file documents for an archived client.
    if (!workspaceData.workspace || (!isAdmin && workspaceData.workspace.status !== "ACTIVE")) {
      throw new ApiError(404, "not_found", "Workspace not found.");
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "invalid_body", "Upload the file as form data.");
    }
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new ApiError(400, "missing_file", "Choose a file to upload.");
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      throw new ApiError(413, "too_large", "Files can be up to 25 MB.");
    }

    const originalFilename = sanitizeFilename(file.name);
    const contentType = contentTypeFor(originalFilename);
    const suggestedCategory = optionalCategory(form.get("suggestedCategory"));
    const suggestedYear = optionalYear(form.get("suggestedYear"));
    const visibility =
      isAdmin && form.get("visibility") === "INTERNAL"
        ? DocumentVisibility.INTERNAL
        : DocumentVisibility.CLIENT_VISIBLE;
    // Staff uploads that include a category are filed immediately.
    const labels =
      isAdmin && form.get("category") ? parseDocumentLabels((name) => form.get(name)) : null;
    if (labels) {
      await assertLabelsInWorkspace(labels, workspaceId);
    }
    // Staff uploads left in To review can still say whose they are
    // ("company:<id>" / "person:<id>"), so they show on that page.
    const owner = !labels && isAdmin ? parseBelongsTo(form.get("belongsTo")) : { personId: null, companyId: null };
    if (owner.personId || owner.companyId) {
      await assertLabelsInWorkspace({ ...owner } as Parameters<typeof assertLabelsInWorkspace>[0], workspaceId);
    }

    const documentId = randomUUID();
    const storagePath = documentStoragePath(workspaceId, documentId);
    const object = adminBucket().file(storagePath);
    await object.save(Buffer.from(await file.arrayBuffer()), {
      resumable: false,
      contentType,
      metadata: { cacheControl: "private, no-store" },
    });

    try {
      if (labels) {
        await insertFiledWorkspaceDocument(dataConnect, {
          id: documentId,
          entityId: documentId,
          workspaceId,
          storagePath,
          displayFilename: originalFilename,
          originalFilename,
          contentType,
          sizeBytes: file.size,
          uploadedById: caller.uid,
          visibility: visibilityEnum(labels),
          personId: labels.personId,
          companyId: labels.companyId,
          category: labels.category,
          periodYear: labels.periodYear,
          periodMonth: labels.periodMonth,
          periodQuarter: labels.periodQuarter,
          detail: labels.detail,
        });
      } else {
        await insertWorkspaceDocument(dataConnect, {
          id: documentId,
          entityId: documentId,
          workspaceId,
          storagePath,
          displayFilename: originalFilename,
          originalFilename,
          contentType,
          sizeBytes: file.size,
          uploadedById: caller.uid,
          visibility,
          suggestedCategory,
          suggestedYear,
          personId: owner.personId,
          companyId: owner.companyId,
        });
      }
    } catch (error) {
      // Don't leave an orphaned file if the record couldn't be saved.
      await object.delete({ ignoreNotFound: true }).catch(() => undefined);
      throw error;
    }

    return Response.json({ id: documentId, displayFilename: originalFilename }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
