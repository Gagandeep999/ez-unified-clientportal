import { MONTH_SHORT } from "@/lib/fiscal";

export const INLINE_PREVIEW_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

/** Shown inside the portal (a table for CSV, plain text for .txt). */
export const TEXT_PREVIEW_TYPES = new Set(["text/csv", "text/plain"]);

/** Whether the portal can show this file without downloading it. */
export function canPreview(contentType: string) {
  return INLINE_PREVIEW_TYPES.has(contentType) || TEXT_PREVIEW_TYPES.has(contentType);
}

export const UPLOAD_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.tif,.tiff,.csv,.txt,.xls,.xlsx,.doc,.docx";

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MONTH_OPTIONS = MONTH_SHORT.map((name, index) => ({ value: String(index + 1), label: name }));

export function yearOptions() {
  const current = new Date().getFullYear();
  return Array.from({ length: 12 }, (_, index) => String(current + 1 - index));
}
