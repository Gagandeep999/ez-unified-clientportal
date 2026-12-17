"use client";

import { type ChangeEvent, Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadExport, openDocument, portalApi, uploadDocument } from "@/lib/api";
import { detailLabel, folderLabel, FOLDERS, periodText } from "@/lib/documentFolders";
import { formatBytes, INLINE_PREVIEW_TYPES, UPLOAD_ACCEPT, yearOptions } from "./documentCategories";
import {
  DocumentLabelFields,
  EMPTY_LABELS,
  type LabelOptions,
  type LabelValues,
  labelsToFields,
} from "./DocumentLabelFields";
import { FileDocumentForm } from "./FileDocumentForm";
import { personName } from "./labels";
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
  periodMonth: number | null;
  periodQuarter: number | null;
  detail?: string | null;
  suggestedCategory: string | null;
  suggestedYear: number | null;
  person: { id: string; firstName: string; lastName: string; preferredName: string | null } | null;
  company: { id: string; name: string; fiscalYearEndMonth?: number | null } | null;
  uploadedBy: { id: string; email?: string; platformRole?: string };
};

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });
const CATEGORY_ORDER = FOLDERS.map((folder) => folder.category);

function uploadedByEzPath(document: DocumentRow) {
  return document.uploadedBy.platformRole === "PLATFORM_ADMIN";
}

/** Status from the viewer's point of view. */
function statusBadge(document: DocumentRow, mode: "client" | "admin") {
  if (mode === "client") {
    if (uploadedByEzPath(document)) return { label: "From EzPath", tone: styles.badgeInfo };
    return document.state === "FILED"
      ? { label: "Received", tone: styles.badgeGood }
      : { label: "Sent", tone: styles.badgeInfo };
  }
  if (document.state === "FILED") return { label: "Organized", tone: styles.badgeGood };
  return { label: "To review", tone: styles.badgeWarn };
}

function belongsToLabel(document: DocumentRow) {
  if (document.company) return document.company.name;
  if (document.person) return personName(document.person);
  return "General";
}

function periodSortKey(document: DocumentRow) {
  const year = document.periodYear ?? 0;
  const sub = document.periodMonth ?? (document.periodQuarter ? document.periodQuarter * 3 : 13);
  return year * 100 + sub;
}

/**
 * Upload and browse documents for one workspace.
 * mode "client": the client's own view (client-visible files only).
 * mode "admin": every file, with filing, labels at upload and ZIP export.
 * companyId: show only that company's files and upload into it.
 */
export function DocumentsPanel({
  workspaceId,
  mode,
  currentUserId,
  options = { people: [], companies: [] },
  companyId,
  showExport = false,
  workspaceCode,
}: {
  workspaceId: string;
  mode: "client" | "admin";
  currentUserId: string;
  options?: LabelOptions;
  companyId?: string;
  showExport?: boolean;
  workspaceCode?: string;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [filter, setFilter] = useState("all");
  const [uploadLabels, setUploadLabels] = useState<LabelValues>({
    ...EMPTY_LABELS,
    belongsTo: companyId ? `company:${companyId}` : "",
  });
  const [filingId, setFilingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exportYear, setExportYear] = useState(String(new Date().getFullYear()));
  const [exporting, setExporting] = useState(false);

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

  const visible = useMemo(() => {
    if (mode === "client") {
      const rows = documents ?? [];
      const fromEzPath = rows.filter(uploadedByEzPath);
      const yours = rows.filter((document) => !uploadedByEzPath(document));
      const newestFirst = (a: DocumentRow, b: DocumentRow) => b.createdAt.localeCompare(a.createdAt);
      return [
        { key: "ezpath", title: "From EzPath", items: [...fromEzPath].sort(newestFirst) },
        { key: "yours", title: "Your uploads", items: [...yours].sort(newestFirst) },
      ].filter((group) => group.items.length > 0);
    }
    const rows = (documents ?? []).filter((document) => {
      if (companyId) return document.company?.id === companyId;
      if (filter === "all") return true;
      if (filter === "review") return document.state === "TO_REVIEW";
      if (filter === "general") return !document.company && !document.person;
      if (filter.startsWith("person:")) return document.person?.id === filter.slice(7);
      if (filter.startsWith("company:")) return document.company?.id === filter.slice(8);
      return true;
    });
    // Group: unfiled first, then by category in the standard order.
    const groups = new Map<string, DocumentRow[]>();
    for (const document of rows) {
      const key = document.state === "TO_REVIEW" ? "_review" : document.category ?? "OTHER";
      groups.set(key, [...(groups.get(key) ?? []), document]);
    }
    const order = ["_review", ...CATEGORY_ORDER];
    return [...groups.entries()]
      .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
      .map(([key, items]) => ({
        key,
        title: key === "_review" ? "To review" : folderLabel(key),
        items: [...items].sort(
          (a, b) => periodSortKey(b) - periodSortKey(a) || b.createdAt.localeCompare(a.createdAt),
        ),
      }));
  }, [documents, filter, companyId, mode]);

  const accountSuggestions = useMemo(
    () => [
      ...new Set(
        (documents ?? [])
          .filter((document) => document.category === "BANK_STATEMENT" && document.detail)
          .map((document) => document.detail as string),
      ),
    ],
    [documents],
  );

  // Filter choices: people/companies that actually have documents (client),
  // or everything known (staff).
  const filterOptions = useMemo(() => {
    const people = new Map<string, string>();
    const companies = new Map<string, string>();
    for (const option of options.people) people.set(option.id, option.label);
    for (const option of options.companies) companies.set(option.id, option.label);
    for (const document of documents ?? []) {
      if (document.person) people.set(document.person.id, personName(document.person));
      if (document.company) companies.set(document.company.id, document.company.name);
    }
    return { people: [...people.entries()], companies: [...companies.entries()] };
  }, [documents, options]);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setError("");
    setNotice("");
    const fields: Record<string, string> =
      mode === "admin"
        ? uploadLabels.category
          ? labelsToFields(uploadLabels)
          : { visibility: uploadLabels.visibility }
        : {};
    const failures: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${files.length}: ${file.name}`);
      try {
        await uploadDocument(workspaceId, file, fields);
      } catch (uploadError) {
        failures.push(uploadError instanceof Error ? uploadError.message : `${file.name} failed.`);
      }
    }
    setProgress("");
    const uploaded = files.length - failures.length;
    if (uploaded > 0) {
      const plural = uploaded === 1 ? "" : "s";
      setNotice(
        mode === "client"
          ? `${uploaded} file${plural} sent to EzPath.`
          : uploadLabels.category
            ? `${uploaded} file${plural} uploaded and organized.`
            : `${uploaded} file${plural} uploaded to To review.`,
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

  async function handleExport() {
    setError("");
    setExporting(true);
    try {
      await downloadExport(workspaceId, exportYear);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Couldn’t build the ZIP.");
    } finally {
      setExporting(false);
    }
  }

  const columns = mode === "admin" ? 5 : 3;

  return (
    <div>
      <div className={styles.uploadBox}>
        {mode === "admin" && (
          <DocumentLabelFields
            values={uploadLabels}
            onChange={setUploadLabels}
            options={options}
            categoryOptional
            accountSuggestions={accountSuggestions}
            preview={
              uploadLabels.category ? { filename: "<file name>", workspaceCode } : undefined
            }
          />
        )}
        {mode === "client" && (
          <p className={styles.muted}>
            Send EzPath statements, slips, receipts or anything we asked for. We’ll take care of
            organizing them.
          </p>
        )}
        <input ref={fileInput} type="file" multiple accept={UPLOAD_ACCEPT} hidden onChange={handleFiles} />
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
            {mode === "admin" && !uploadLabels.category && " · goes to To review until filed"}
          </span>
        </div>
        {progress && <p className={styles.muted} role="status">{progress}</p>}
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {mode === "admin" && (!companyId || showExport) && (
        <div className={styles.libraryToolbar}>
          {!companyId && (
            <label className={styles.inlineField}>
              <span>Show</span>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All documents</option>
                {mode === "admin" && <option value="review">To review</option>}
                <option value="general">General</option>
                {filterOptions.people.map(([id, label]) => (
                  <option key={id} value={`person:${id}`}>
                    {label}
                  </option>
                ))}
                {filterOptions.companies.map(([id, label]) => (
                  <option key={id} value={`company:${id}`}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showExport && mode === "admin" && (
            <div className={styles.inlineField}>
              <span>Download ZIP</span>
              <select value={exportYear} onChange={(e) => setExportYear(e.target.value)}>
                {yearOptions().map((year) => (
                  <option key={year} value={year}>
                    {year} (organized)
                  </option>
                ))}
                <option value="">All documents</option>
              </select>
              <button className={styles.secondaryButton} type="button" disabled={exporting} onClick={handleExport}>
                {exporting ? "Preparing…" : "Download"}
              </button>
            </div>
          )}
        </div>
      )}

      {documents === null ? (
        <p className={styles.emptyText} role="status">Loading documents…</p>
      ) : visible.length === 0 ? (
        <p className={styles.emptyText}>
          {documents.length > 0
            ? "No documents match this view."
            : mode === "client"
              ? "No documents yet. Upload statements, slips, receipts or anything EzPath asked for."
              : "No documents yet."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <tbody>
              {visible.map((group) => (
                <Fragment key={group.key}>
                  <tr className={styles.groupRow}>
                    <th colSpan={columns}>
                      {group.title} <span className={styles.subtle}>({group.items.length})</span>
                    </th>
                  </tr>
                  {group.items.map((document) => {
                    const badge = statusBadge(document, mode);
                    const hintCategoryLabel =
                      document.state === "TO_REVIEW" && document.suggestedCategory
                        ? folderLabel(document.suggestedCategory)
                        : null;
                    const period =
                      [
                        periodText(
                          document.category,
                          document.periodYear,
                          document.periodMonth,
                          document.periodQuarter,
                          document.company?.fiscalYearEndMonth,
                        ),
                        detailLabel(document.category, document.detail),
                      ]
                        .filter(Boolean)
                        .join(" · ") ||
                      (document.state === "TO_REVIEW" && document.suggestedYear
                        ? String(document.suggestedYear)
                        : "");
                    const canDelete =
                      mode === "admin" ||
                      (document.uploadedBy.id === currentUserId && document.state === "TO_REVIEW");
                    return (
                      <Fragment key={document.id}>
                        <tr>
                          <td>
                            <strong className={styles.fileName}>{document.displayFilename}</strong>
                            <div className={styles.subtle}>
                              {dateFormat.format(new Date(document.createdAt))} ·{" "}
                              {formatBytes(document.sizeBytes)}
                              {mode === "admin" &&
                                !companyId &&
                                document.state === "FILED" &&
                                ` · ${belongsToLabel(document)}`}
                            </div>
                            {mode === "admin" && hintCategoryLabel && (
                              <div className={styles.subtle}>Client says: {hintCategoryLabel}</div>
                            )}
                          </td>
                          {mode === "admin" && <td className={styles.subtle}>{period || "—"}</td>}
                          <td>
                            <span className={`${styles.badge} ${badge.tone}`}>{badge.label}</span>
                            {mode === "admin" && document.visibility === "INTERNAL" && (
                              <div>
                                <span className={`${styles.badge} ${styles.badgeMuted}`}>EzPath only</span>
                              </div>
                            )}
                          </td>
                          {mode === "admin" && (
                            <td className={styles.subtle}>
                              {uploadedByEzPath(document) ? "EzPath" : document.uploadedBy.email}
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
                                {mode === "admin" && (
                                  <button
                                    className={styles.linkButton}
                                    type="button"
                                    onClick={() => setFilingId(filingId === document.id ? null : document.id)}
                                  >
                                    {document.state === "FILED" ? "Edit" : "Organize"}
                                  </button>
                                )}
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
                        {filingId === document.id && (
                          <tr>
                            <td colSpan={columns}>
                              <FileDocumentForm
                                document={document}
                                options={options}
                                defaultBelongsTo={companyId ? `company:${companyId}` : ""}
                                workspaceCode={workspaceCode}
                                accountSuggestions={accountSuggestions}
                                onCancel={() => setFilingId(null)}
                                onSaved={async (message) => {
                                  setFilingId(null);
                                  setNotice(message);
                                  await load();
                                }}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
