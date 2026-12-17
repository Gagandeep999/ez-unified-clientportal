import "server-only";

import { DocumentCategory } from "@dataconnect/admin-generated";
import { ApiError } from "./http";

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;

/** Allowed extensions and the content type we store and serve for each. */
const ALLOWED_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  tif: "image/tiff",
  tiff: "image/tiff",
  csv: "text/csv",
  txt: "text/plain",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED_TYPES);

/** Content types that are safe to show inline in the browser. */
const INLINE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export function canDisplayInline(contentType: string) {
  return INLINE_TYPES.has(contentType);
}

/** Removes path parts and control characters; keeps a readable name. */
export function sanitizeFilename(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, "").trim();
  return (cleaned || "document").slice(0, 200);
}

/** The stored content type, decided by extension (never the browser). */
export function contentTypeFor(filename: string) {
  const extension = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "";
  const contentType = ALLOWED_TYPES[extension];
  if (!contentType) {
    throw new ApiError(
      415,
      "unsupported_type",
      "That file type isn’t accepted. Upload a PDF, image, Excel/CSV, Word or text file.",
    );
  }
  return contentType;
}

const CATEGORIES = Object.values(DocumentCategory) as string[];

export function optionalCategory(value: unknown): DocumentCategory | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !CATEGORIES.includes(value)) {
    throw new ApiError(400, "invalid_field", "Choose a valid document type.");
  }
  return value as DocumentCategory;
}

export function optionalYear(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  const year = Number(value);
  if (!Number.isInteger(year) || year < 1990 || year > 2100) {
    throw new ApiError(400, "invalid_field", "Enter a valid year.");
  }
  return year;
}

export function documentStoragePath(workspaceId: string, documentId: string) {
  // Opaque path: no file names or personal data in object names.
  return `workspaces/${workspaceId}/documents/${documentId}`;
}

/** RFC 6266 Content-Disposition with a UTF-8 file name. */
export function contentDisposition(filename: string, inline: boolean) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
