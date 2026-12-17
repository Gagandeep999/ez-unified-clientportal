"use client";

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { openDocument, portalApi, uploadDocument } from "@/lib/api";
import {
  DOCUMENT_CATEGORY_GROUPS,
  DOCUMENT_CATEGORY_LABELS,
  formatBytes,
  INLINE_PREVIEW_TYPES,
  UPLOAD_ACCEPT,
} from "./documentCategories";
import styles from "./portal.module.css";

type DocumentRow = {
  id: string;
  displayFilename: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  state: "TO_REVIEW" | "FILED";
  visibility?: "CLIENT_VISIBLE" | "INTERNAL";
  category: string | null;
  periodYear: number | null;
  suggestedCategory: string | null;
  suggestedYear: number | null;
  uploadedBy: { id: string; email?: string; platformRole?: string };
};

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

/**
 * Upload and list documents for one workspace.
 * mode "client": the client's own view (client-visible files only).
 * mode "admin": every file, with uploader and visibility.
 */
export function DocumentsPanel({
  workspaceId,
  mode,
  currentUserId,
}: {
  workspaceId: string;
  mode: "client" | "admin";
  currentUserId: string;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [hintCategory, setHintCategory] = useState("");
  const [hintYear, setHintYear] = useState("");
  const [internal, setInternal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ documents: DocumentRow[] }>(
        `/api/workspaces/${workspaceId}/documents`,
      );
      setDocuments(result.documents);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load documents.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setError("");
    setNotice("");
    const failures: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${files.length}: ${file.name}`);
      try {
        await uploadDocument(workspaceId, file, {
          suggestedCategory: hintCategory,
          suggestedYear: hintYear,
          visibility: mode === "admin" && internal ? "INTERNAL" : "",
        });
      } catch (uploadError) {
        failures.push(uploadError instanceof Error ? uploadError.message : `${file.name} failed.`);
      }
    }
    setProgress("");
    const uploaded = files.length - failures.length;
    if (uploaded > 0) {
      setNotice(
        mode === "client"
          ? `${uploaded} file${uploaded === 1 ? "" : "s"} sent to EzPath.`
          : `${uploaded} file${uploaded === 1 ? "" : "s"} uploaded.`,
      );
    }
    if (failures.length > 0) setError(failures.join(" "));
    await load();
  }

  async function handleOpen(document: DocumentRow, inline: boolean) {
    setError("");
    try {
      await openDocument(document.id, document.displayFilename, inline);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : "Couldn’t open the document.");
    }
  }

  async function handleDelete(document: DocumentRow) {
    setBusyId(document.id);
    setError("");
    try {
      await portalApi(`/api/documents/${document.id}`, { method: "DELETE" });
      setNotice(`${document.displayFilename} was removed.`);
      setConfirmDeleteId(null);
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Couldn’t remove the file.");
    } finally {
      setBusyId(null);
    }
  }

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 8 }, (_, index) => String(currentYear - index));

  return (
    <div>
      <div className={styles.uploadBox}>
        <div className={styles.uploadHints}>
          <label className={styles.field}>
            <span>What is it? (optional)</span>
            <select value={hintCategory} onChange={(e) => setHintCategory(e.target.value)}>
              <option value="">Not sure</option>
              {DOCUMENT_CATEGORY_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.values.map((value) => (
                    <option key={value} value={value}>
                      {DOCUMENT_CATEGORY_LABELS[value]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Year (optional)</span>
            <select value={hintYear} onChange={(e) => setHintYear(e.target.value)}>
              <option value="">Not sure</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
          {mode === "admin" && (
            <label className={styles.checkboxField}>
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
              <span>EzPath only (client can’t see it)</span>
            </label>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={UPLOAD_ACCEPT}
          hidden
          onChange={handleFiles}
        />
        <div className={styles.uploadAction}>
          <button
            className={styles.primaryButton}
            type="button"
            disabled={progress !== ""}
            onClick={() => fileInput.current?.click()}
          >
            {progress ? "Uploading…" : mode === "client" ? "Upload documents" : "Upload files"}
          </button>
          <span className={styles.subtle}>
            PDF, photos, Excel/CSV, Word or text · up to 25 MB each
          </span>
        </div>
        {progress && <p className={styles.muted} role="status">{progress}</p>}
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {documents === null ? (
        <p className={styles.emptyText} role="status">Loading documents…</p>
      ) : documents.length === 0 ? (
        <p className={styles.emptyText}>
          {mode === "client"
            ? "No documents yet. Upload statements, slips, receipts or anything EzPath asked for."
            : "No documents yet."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>File</th>
                <th>Type</th>
                <th>Status</th>
                {mode === "admin" && <th>Uploaded by</th>}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => {
                const category = document.category ?? document.suggestedCategory;
                const year = document.periodYear ?? document.suggestedYear;
                const canDelete =
                  mode === "admin" ||
                  (document.uploadedBy.id === currentUserId && document.state === "TO_REVIEW");
                return (
                  <tr key={document.id}>
                    <td>
                      <strong className={styles.fileName}>{document.displayFilename}</strong>
                      <div className={styles.subtle}>
                        {dateFormat.format(new Date(document.createdAt))} · {formatBytes(document.sizeBytes)}
                      </div>
                    </td>
                    <td>
                      {category ? DOCUMENT_CATEGORY_LABELS[category] ?? category : "—"}
                      {year && <span className={styles.subtle}> · {year}</span>}
                      {!document.category && category && (
                        <div className={styles.subtle}>suggested</div>
                      )}
                    </td>
                    <td>
                      {document.state === "FILED" ? (
                        <span className={`${styles.badge} ${styles.badgeGood}`}>Filed</span>
                      ) : (
                        <span className={`${styles.badge} ${styles.badgeInfo}`}>
                          {mode === "client" ? "Received" : "To review"}
                        </span>
                      )}
                      {mode === "admin" && document.visibility === "INTERNAL" && (
                        <div>
                          <span className={`${styles.badge} ${styles.badgeMuted}`}>EzPath only</span>
                        </div>
                      )}
                    </td>
                    {mode === "admin" && (
                      <td className={styles.subtle}>
                        {document.uploadedBy.platformRole === "PLATFORM_ADMIN"
                          ? "EzPath"
                          : document.uploadedBy.email}
                      </td>
                    )}
                    <td className={styles.rowActions}>
                      {confirmDeleteId === document.id ? (
                        <div className={styles.confirmBox}>
                          <span>Remove this file?</span>
                          <button
                            className={styles.dangerLink}
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => handleDelete(document)}
                          >
                            {busyId === document.id ? "Removing…" : "Yes, remove"}
                          </button>
                          <button className={styles.linkButton} type="button" onClick={() => setConfirmDeleteId(null)}>
                            Keep
                          </button>
                        </div>
                      ) : (
                        <div className={styles.rowButtons}>
                          {INLINE_PREVIEW_TYPES.has(document.contentType) && (
                            <button className={styles.linkButton} type="button" onClick={() => handleOpen(document, true)}>
                              View
                            </button>
                          )}
                          <button className={styles.linkButton} type="button" onClick={() => handleOpen(document, false)}>
                            Download
                          </button>
                          {canDelete && (
                            <button className={styles.dangerLink} type="button" onClick={() => setConfirmDeleteId(document.id)}>
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
