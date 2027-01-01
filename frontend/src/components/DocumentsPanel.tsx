"use client";

import { type ChangeEvent, Fragment, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadExport, openDocument, portalApi, uploadDocument } from "@/lib/api";
import {
  businessFolder,
  CLIENT_FROM_EZPATH_FOLDER,
  CLIENT_SENT_FOLDER,
  CLIENT_SHARED_FOLDER,
  clientDocumentFolders,
  detailLabel,
  documentFolders,
  FOLDER_BY_CATEGORY,
  type FolderContext,
  folderLabel,
  FOLDERS,
  periodText,
  personFolder,
} from "@/lib/documentFolders";
import { canPreview, formatBytes, TEXT_PREVIEW_TYPES, UPLOAD_ACCEPT, yearOptions } from "./documentCategories";
import { useTextPreview } from "./TextPreview";
import {
  defaultPart,
  DocumentLabelFields,
  EMPTY_LABELS,
  type LabelOptions,
  type LabelValues,
  labelsToFields,
} from "./DocumentLabelFields";
import { FileDocumentForm } from "./FileDocumentForm";
import { personName } from "./labels";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";
import { canMoveStatement, StatementMove } from "./StatementMove";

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

type FolderNode = {
  name: string;
  path: string[];
  context: FolderContext;
  children: Map<string, FolderNode>;
  files: DocumentRow[];
  total: number;
};

function newNode(name: string, path: string[], context: FolderContext): FolderNode {
  return { name, path, context, children: new Map(), files: [], total: 0 };
}

const FIRST_FOLDERS = ["_ToReview", CLIENT_SENT_FOLDER, CLIENT_FROM_EZPATH_FOLDER];
const LAST_FOLDERS = [CLIENT_SHARED_FOLDER];

/** Years newest first; everything else A–Z, with inbox-style folders on top. */
function sortedChildren(node: FolderNode) {
  const children = [...node.children.values()];
  const allYears =
    children.length > 0 && children.every((child) => /^(FY)?\d{4}$/.test(child.name));
  const rank = (name: string) =>
    FIRST_FOLDERS.includes(name) ? -1 : LAST_FOLDERS.includes(name) ? 1 : 0;
  return children.sort((a, b) => {
    const byRank = rank(a.name) - rank(b.name);
    if (byRank !== 0) return byRank;
    return allYears ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
  });
}
const CATEGORY_ORDER = FOLDERS.map((folder) => folder.category);

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 20h14" />
    </svg>
  );
}

function uploadedByEzPath(document: DocumentRow) {
  return document.uploadedBy.platformRole === "PLATFORM_ADMIN" || document.uploadedBy.platformRole === "MANAGER";
}

/** Status from the viewer's point of view. */
function statusBadge(document: DocumentRow, mode: "client" | "admin") {
  if (mode === "client") {
    if (uploadedByEzPath(document)) return { label: "From EzPath", tone: styles.badgeInfo };
    // Clients see that a file arrived, so they don't send it again.
    return document.state === "FILED"
      ? { label: "Received · organized", tone: styles.badgeGood }
      : { label: "Received · in review", tone: styles.badgeInfo };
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
  personId,
  showExport = false,
  workspaceCode,
  uploadFor = null,
  onClearUploadFor,
  readOnly = false,
}: {
  workspaceId: string;
  mode: "client" | "admin";
  currentUserId: string;
  options?: LabelOptions;
  companyId?: string;
  personId?: string;
  showExport?: boolean;
  workspaceCode?: string;
  /** Client mode: what EzPath asked for, so the upload carries its year. */
  uploadFor?: { label: string; year: number } | null;
  onClearUploadFor?: () => void;
  /** Demo account: browse and open only. */
  readOnly?: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const textPreview = useTextPreview();
  // A business's or person's own Documents tab shows and uploads only theirs.
  const scope = companyId ? `company:${companyId}` : personId ? `person:${personId}` : "";
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  // Files chosen but not uploaded yet: uploading needs a second, explicit click.
  const [staged, setStaged] = useState<File[]>([]);
  const [uploadedNames, setUploadedNames] = useState<string[] | null>(null);
  const successBox = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState("all");
  const [uploadLabels, setUploadLabels] = useState<LabelValues>({
    ...EMPTY_LABELS,
    belongsTo: scope,
  });
  const [filingId, setFilingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // Staff: which statements are in Transactions ("MOVED") or wait for a format.
  const [moves, setMoves] = useState<Map<string, string>>(new Map());
  const [movingId, setMovingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exportYear, setExportYear] = useState(String(new Date().getFullYear()));
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState<"folders" | "list">("folders");
  const [cwd, setCwd] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const uploadBox = useRef<HTMLDivElement>(null);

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

  const loadMoves = useCallback(async () => {
    if (mode !== "admin") return;
    try {
      const result = await portalApi<{ moves: { documentId: string; status: string }[] }>(
        `/api/workspaces/${workspaceId}/statements`,
      );
      setMoves(new Map(result.moves.map((move) => [move.documentId, move.status])));
    } catch {
      setError("Couldn’t check which statements are already in Transactions.");
    }
  }, [mode, workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(loadMoves);
  }, [loadMoves]);

  const formatNeeded = useCallback(() => void loadMoves(), [loadMoves]);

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
      if (personId) return document.person?.id === personId;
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
  }, [documents, filter, companyId, personId, mode]);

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

  // Folder tree: staff see the local Sage folders; clients see friendly names.
  const tree = useMemo(() => {
    const root = newNode("", [], {});
    const code = workspaceCode ?? "CLIENT";
    if (mode === "client") {
      for (const document of documents ?? []) {
        let node = root;
        node.total += 1;
        const segments = clientDocumentFolders({
          ...document,
          uploadedByStaff: uploadedByEzPath(document),
        });
        for (const name of segments) {
          let child = node.children.get(name);
          if (!child) {
            child = newNode(name, [...node.path, name], {});
            node.children.set(name, child);
          }
          node = child;
          node.total += 1;
        }
        node.files.push(document);
      }
      return root;
    }
    const ensure = (parent: FolderNode, name: string, context: FolderContext) => {
      let child = parent.children.get(name);
      if (!child) {
        child = newNode(name, [...parent.path, name], context);
        parent.children.set(name, child);
      }
      return child;
    };
    // Show every business and filer, even before they have documents.
    for (const option of options.companies) {
      ensure(root, businessFolder({ name: option.label, localFolderName: option.localFolderName }), {
        belongsTo: `company:${option.id}`,
      });
    }
    for (const option of options.people) {
      ensure(root, personFolder({ firstName: option.firstName ?? option.label, lastName: option.lastName ?? "" }), {
        belongsTo: `person:${option.id}`,
      });
    }
    for (const document of documents ?? []) {
      let node = root;
      node.total += 1;
      // A To-review file that already says whose it is sits in that
      // business's or person's folder, so it shows on their page too.
      const segments = documentFolders(document, code);
      if (document.state !== "FILED" && (document.company || document.person)) {
        const company = document.company
          ? options.companies.find((option) => option.id === document.company?.id)
          : undefined;
        const ownerFolder = document.company
          ? businessFolder({ name: document.company.name, localFolderName: company?.localFolderName })
          : personFolder({ firstName: document.person!.firstName, lastName: document.person!.lastName });
        segments.unshift({
          name: ownerFolder,
          context: { belongsTo: document.company ? `company:${document.company.id}` : `person:${document.person!.id}` },
        });
      }
      for (const segment of segments) {
        node = ensure(node, segment.name, segment.context);
        node.total += 1;
      }
      node.files.push(document);
    }
    return root;
  }, [documents, options, workspaceCode, mode]);

  // In a business's own Documents section, the explorer starts at that business.
  const rootPath = useMemo(() => {
    if (personId) {
      const person = options.people.find((option) => option.id === personId);
      return person ? [personFolder({ firstName: person.firstName ?? person.label, lastName: person.lastName ?? "" })] : [];
    }
    if (!companyId) return [];
    const company = options.companies.find((option) => option.id === companyId);
    return company ? [businessFolder({ name: company.label, localFolderName: company.localFolderName })] : [];
  }, [companyId, personId, options]);

  function nodeAt(path: string[]) {
    let node: FolderNode | undefined = tree;
    for (const part of path) node = node?.children.get(part);
    return node;
  }

  const currentPath = cwd ?? rootPath;
  const currentNode = nodeAt(currentPath) ?? nodeAt(rootPath) ?? tree;

  function openFolder(path: string[]) {
    setCwd(path);
    setFilingId(null);
    setExpanded((current) => {
      const next = new Set(current);
      for (let depth = 1; depth <= path.length; depth += 1) next.add(path.slice(0, depth).join("/"));
      return next;
    });
  }

  function toggleExpanded(path: string[]) {
    const key = path.join("/");
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function uploadHere(node: FolderNode) {
    const context = node.context;
    const rule = context.category ? FOLDER_BY_CATEGORY[context.category]?.period : undefined;
    setUploadLabels({
      ...EMPTY_LABELS,
      visibility: uploadLabels.visibility,
      belongsTo: context.belongsTo ?? "",
      category: context.category ?? "",
      detail: context.detail ?? "",
      periodYear: context.periodYear ? String(context.periodYear) : "",
      periodPart: context.periodMonth ? "month" : defaultPart(rule),
      periodMonth: context.periodMonth ? String(context.periodMonth) : "",
    });
    setNotice(
      `The upload form is set for ${node.path.join(" / ")}. Fill in anything still missing, then choose files.`,
    );
    uploadBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function downloadFolder(path: string[]) {
    setError("");
    setExporting(true);
    try {
      await downloadExport(workspaceId, "", path);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Couldn’t build the ZIP.");
    } finally {
      setExporting(false);
    }
  }

  function renderTree(node: FolderNode): ReactNode {
    return sortedChildren(node).map((child) => {
      const key = child.path.join("/");
      const isOpen = expanded.has(key);
      const isCurrent = key === currentPath.join("/");
      return (
        <li key={key}>
          <div className={`${styles.treeRow} ${isCurrent ? styles.treeRowCurrent : ""}`}>
            {child.children.size > 0 ? (
              <button
                type="button"
                className={styles.treeToggle}
                aria-label={isOpen ? `Collapse ${child.name}` : `Expand ${child.name}`}
                aria-expanded={isOpen}
                onClick={() => toggleExpanded(child.path)}
              >
                {isOpen ? "▾" : "▸"}
              </button>
            ) : (
              <span className={styles.treeToggle} />
            )}
            <button
              type="button"
              className={styles.treeName}
              aria-current={isCurrent ? "true" : undefined}
              onClick={() => openFolder(child.path)}
            >
              📁 {child.name}
            </button>
            <span className={styles.treeCount}>{child.total || ""}</span>
          </div>
          {isOpen && child.children.size > 0 && <ul>{renderTree(child)}</ul>}
        </li>
      );
    });
  }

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

  /** Choosing files only stages them; nothing is sent yet. */
  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setError("");
    setNotice("");
    setUploadedNames(null);
    setStaged((current) => {
      const key = (file: File) => `${file.name}|${file.size}`;
      const seen = new Set(current.map(key));
      return [...current, ...files.filter((file) => !seen.has(key(file)))];
    });
  }

  /** An earlier upload with the same name and size, if any. */
  function alreadyUploaded(file: File) {
    const name = file.name.toLowerCase();
    return (documents ?? []).find(
      (document) => document.sizeBytes === file.size && document.displayFilename.toLowerCase() === name,
    );
  }

  async function uploadStaged() {
    const files = staged;
    if (files.length === 0) return;
    setError("");
    setNotice("");
    const fields: Record<string, string> =
      mode === "admin"
        ? uploadLabels.category
          ? labelsToFields(uploadLabels)
          : { visibility: uploadLabels.visibility, belongsTo: uploadLabels.belongsTo }
        : uploadFor
          ? { suggestedYear: String(uploadFor.year) }
          : {};
    const failures: string[] = [];
    const done: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${files.length}: ${file.name}`);
      try {
        await uploadDocument(workspaceId, file, fields);
        done.push(file.name);
      } catch (uploadError) {
        failures.push(uploadError instanceof Error ? uploadError.message : `${file.name} failed.`);
      }
    }
    setProgress("");
    setStaged([]);
    if (done.length > 0) {
      setUploadedNames(done);
      window.setTimeout(() => successBox.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    }
    if (failures.length > 0) setError(failures.join(" "));
    await load();
  }

  async function handleOpen(document: DocumentRow, inline: boolean) {
    setError("");
    // CSV and .txt open in the portal's own preview; browsers would download them.
    if (inline && TEXT_PREVIEW_TYPES.has(document.contentType)) {
      textPreview.show(document);
      return;
    }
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

  // File · status · actions, so rows fit beside the folder list without scrolling.
  const columns = 3;
  const tableTone = mode === "client" ? styles.clientDocs : "";
  const rootLabel = mode === "admin" ? "All folders" : "My documents";
  const recentDocuments = [...(documents ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  function renderDocument(document: DocumentRow) {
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
      !readOnly &&
      (mode === "admin" || (document.uploadedBy.id === currentUserId && document.state === "TO_REVIEW"));
    return (
      <Fragment key={document.id}>
        <tr>
          <td className={styles.fileCell}>
            {/* The name opens it: a preview when the portal can show it, otherwise a download. */}
            <button
              className={`${styles.fileName} ${styles.fileLink}`}
              type="button"
              title={canPreview(document.contentType) ? "View" : "Download"}
              onClick={() => handleOpen(document, canPreview(document.contentType))}
            >
              {document.displayFilename}
            </button>
            <div className={styles.subtle}>
              {[
                dateFormat.format(new Date(document.createdAt)),
                formatBytes(document.sizeBytes),
                period,
                mode === "admin" && !scope && (document.company || document.person) ? belongsToLabel(document) : "",
                mode === "admin" ? (uploadedByEzPath(document) ? "by EzPath" : `by ${document.uploadedBy.email}`) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {mode === "admin" && hintCategoryLabel && (
              <div className={styles.subtle}>Client says: {hintCategoryLabel}</div>
            )}
          </td>
          <td>
            <span className={`${styles.badge} ${badge.tone}`}>{badge.label}</span>
            {mode === "admin" && document.visibility === "INTERNAL" && (
              <div>
                <span className={`${styles.badge} ${styles.badgeMuted}`}>EzPath only</span>
              </div>
            )}
            {moves.has(document.id) && (
              <div>
                <span className={`${styles.badge} ${moves.get(document.id) === "MOVED" ? styles.badgeGood : styles.badgeWarn}`}>
                  {moves.get(document.id) === "MOVED" ? "In Transactions" : "Format needed"}
                </span>
              </div>
            )}
          </td>
          <td className={`${styles.rowActions} ${styles.docActions} ${confirmDeleteId === document.id ? styles.docConfirmCell : ""}`}>
            {confirmDeleteId === document.id ? (
              <div className={`${styles.confirmBox} ${styles.docConfirm}`}>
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
                {mode === "admin" && canMoveStatement(document) && moves.get(document.id) !== "MOVED" && (
                  <button
                    className={styles.linkButton}
                    type="button"
                    onClick={() => setMovingId(movingId === document.id ? null : document.id)}
                  >
                    Move to Transactions
                  </button>
                )}
                {mode === "admin" && (
                  <button
                    className={styles.linkButton}
                    type="button"
                    onClick={() => setFilingId(filingId === document.id ? null : document.id)}
                  >
                    {document.state === "FILED" ? "Edit" : "Organize"}
                  </button>
                )}
                {canDelete && (
                  <button className={styles.dangerLink} type="button" onClick={() => setConfirmDeleteId(document.id)}>
                    Remove
                  </button>
                )}
                <button
                  className={styles.iconButton}
                  type="button"
                  title="Download"
                  aria-label={`Download ${document.displayFilename}`}
                  onClick={() => handleOpen(document, false)}
                >
                  <DownloadIcon />
                </button>
              </div>
            )}
          </td>
        </tr>
        {mode === "admin" && movingId === document.id && (
          <tr>
            <td colSpan={columns}>
              <StatementMove
                workspaceId={workspaceId}
                document={document}
                onFormatNeeded={formatNeeded}
                onCancel={() => setMovingId(null)}
                onMoved={async (message) => {
                  setMovingId(null);
                  setNotice(message);
                  await loadMoves();
                }}
              />
            </td>
          </tr>
        )}
        {filingId === document.id && (
          <tr>
            <td colSpan={columns}>
              <FileDocumentForm
                document={document}
                options={options}
                defaultBelongsTo={scope}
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
  }

  return (
    <div>
      {readOnly ? (
        <div className={styles.uploadFor}>
          <span>
            This is a demo account, so uploading is turned off. In a real account, this is where you
            send EzPath your statements, slips and receipts.
          </span>
        </div>
      ) : (
      <div className={styles.uploadBox} ref={uploadBox}>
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
        {mode === "client" && uploadFor && (
          <div className={styles.uploadFor}>
            <span>
              Uploading for <strong>{uploadFor.label}</strong>
            </span>
            {onClearUploadFor && (
              <button className={styles.linkButton} type="button" onClick={onClearUploadFor}>
                Upload something else
              </button>
            )}
          </div>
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
            className={staged.length > 0 ? styles.secondaryButton : styles.primaryButton}
            type="button"
            disabled={progress !== ""}
            onClick={() => fileInput.current?.click()}
          >
            {staged.length > 0 ? "Add more files" : mode === "client" ? "Choose documents" : "Choose files"}
          </button>
          <span className={styles.subtle}>
            PDF, photos, Excel/CSV, Word or text · up to 25 MB each
            {mode === "admin" && !uploadLabels.category && " · goes to To review until filed"}
          </span>
        </div>
        {staged.length > 0 && (
          <div className={styles.stagedBox}>
            <strong>
              Ready to upload {staged.length} file{staged.length === 1 ? "" : "s"}
            </strong>
            <span className={styles.subtle}>
              {mode === "client"
                ? " · nothing is sent until you click Upload"
                : uploadLabels.category
                  ? " · they’ll be filed with the labels above"
                  : " · they’ll go to To review"}
            </span>
            <ul className={styles.stagedList}>
              {staged.map((file) => {
                const earlier = alreadyUploaded(file);
                return (
                  <li key={`${file.name}|${file.size}`}>
                    <span>
                      {file.name} <span className={styles.subtle}>· {formatBytes(file.size)}</span>
                      {earlier && (
                        <span className={`${styles.badge} ${styles.badgeWarn}`}>
                          Already uploaded {dateFormat.format(new Date(earlier.createdAt))}
                        </span>
                      )}
                    </span>
                    <button
                      className={styles.linkButton}
                      type="button"
                      disabled={progress !== ""}
                      onClick={() => setStaged((current) => current.filter((item) => item !== file))}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className={`${styles.rowButtons} ${styles.noteActions}`}>
              <button className={styles.primaryButton} type="button" disabled={progress !== ""} onClick={uploadStaged}>
                {progress ? "Uploading…" : `Upload ${staged.length} file${staged.length === 1 ? "" : "s"}`}
              </button>
              <button className={styles.secondaryButton} type="button" disabled={progress !== ""} onClick={() => setStaged([])}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {progress && <p className={styles.muted} role="status">{progress}</p>}
      </div>
      )}

      {uploadedNames && (
        <div className={styles.uploadSuccess} ref={successBox} role="status">
          <span className={styles.uploadSuccessIcon} aria-hidden="true">✓</span>
          <div>
            <strong>
              {uploadedNames.length === 1 ? "The file has been uploaded" : `${uploadedNames.length} files have been uploaded`}
              {mode === "client" ? " and sent to EzPath." : mode === "admin" && !uploadLabels.category ? " to To review." : "."}
            </strong>
            <ul className={styles.stagedList}>
              {uploadedNames.map((name, index) => (
                <li key={`${name}-${index}`}>{name}</li>
              ))}
            </ul>
          </div>
          <button className={styles.linkButton} type="button" onClick={() => setUploadedNames(null)}>
            Dismiss
          </button>
        </div>
      )}

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {(mode === "admin" || (documents?.length ?? 0) > 0) && (
        <div className={styles.libraryToolbar}>
          <div className={styles.viewToggle} role="radiogroup" aria-label="View">
            {(["folders", "list"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={view === option}
                className={view === option ? styles.viewToggleSelected : undefined}
                onClick={() => setView(option)}
              >
                {option === "folders" ? "Folders" : "List"}
              </button>
            ))}
          </div>
          {mode === "admin" && !scope && view === "list" && (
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

      {view === "folders" && documents !== null && (mode === "admin" || documents.length > 0) ? (
        <div className={styles.explorer}>
          <nav className={styles.folderTree} aria-label="Folders">
            <ul>
              {rootPath.length > 0 ? (
                nodeAt(rootPath) ? (
                  <li>
                    <div
                      className={`${styles.treeRow} ${currentPath.join("/") === rootPath.join("/") ? styles.treeRowCurrent : ""}`}
                    >
                      <span className={styles.treeToggle} />
                      <button type="button" className={styles.treeName} onClick={() => openFolder(rootPath)}>
                        📁 {rootPath[rootPath.length - 1]}
                      </button>
                    </div>
                    <ul>{renderTree(nodeAt(rootPath)!)}</ul>
                  </li>
                ) : null
              ) : (
                <>
                  <li>
                    <div className={`${styles.treeRow} ${currentPath.length === 0 ? styles.treeRowCurrent : ""}`}>
                      <span className={styles.treeToggle} />
                      <button type="button" className={styles.treeName} onClick={() => openFolder([])}>
                        {rootLabel}
                      </button>
                      <span className={styles.treeCount}>{tree.total || ""}</span>
                    </div>
                  </li>
                  {renderTree(tree)}
                </>
              )}
            </ul>
          </nav>

          <div className={styles.folderPane}>
            {/* Clients see where they are in the folder list; the path is for staff. */}
            {mode === "admin" && (
            <div className={styles.folderHeader}>
              <nav className={styles.breadcrumb} aria-label="Current folder">
                {rootPath.length === 0 && (
                  <button type="button" onClick={() => openFolder([])}>
                    {rootLabel}
                  </button>
                )}
                {currentPath.map((part, index) =>
                  index < rootPath.length - 1 ? null : (
                    <span key={currentPath.slice(0, index + 1).join("/")}>
                      {(rootPath.length === 0 || index >= rootPath.length) && <span aria-hidden="true"> / </span>}
                      <button type="button" onClick={() => openFolder(currentPath.slice(0, index + 1))}>
                        {part}
                      </button>
                    </span>
                  ),
                )}
              </nav>
              {currentPath.length > 0 && (
                <div className={styles.rowButtons}>
                  {currentNode.name !== "_ToReview" && (
                    <button className={styles.linkButton} type="button" onClick={() => uploadHere(currentNode)}>
                      Upload here
                    </button>
                  )}
                  {currentNode.total > 0 && (
                    <button
                      className={styles.linkButton}
                      type="button"
                      disabled={exporting}
                      onClick={() => downloadFolder(currentNode.path)}
                    >
                      {exporting ? "Preparing…" : "Download this folder (ZIP)"}
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

            {mode === "client" && currentPath.length === 0 && recentDocuments.length > 0 && (
              <div className={styles.recentBlock}>
                <h3 className={styles.recentTitle}>Recent</h3>
                <div className={styles.tableWrap}>
                  <table className={`${styles.table} ${tableTone}`}>
                    <tbody>{recentDocuments.map(renderDocument)}</tbody>
                  </table>
                </div>
                <h3 className={styles.recentTitle}>Folders</h3>
              </div>
            )}

            {currentNode.children.size > 0 && (
              <ul className={styles.folderList}>
                {sortedChildren(currentNode).map((child) => (
                  <li key={child.name}>
                    <button type="button" onClick={() => openFolder(child.path)}>
                      <span>📁 {child.name}</span>
                      <span className={styles.subtle}>
                        {child.total} file{child.total === 1 ? "" : "s"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {currentNode.files.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={`${styles.table} ${tableTone}`}>
                  <tbody>{[...currentNode.files].sort((a, b) => a.displayFilename.localeCompare(b.displayFilename)).map(renderDocument)}</tbody>
                </table>
              </div>
            ) : currentNode.children.size === 0 ? (
              <p className={styles.emptyText}>
                {mode === "admin"
                  ? "This folder is empty. Use “Upload here” to add documents to it."
                  : "This folder is empty."}
              </p>
            ) : null}
          </div>
        </div>
      ) : documents === null ? (
        <Skeleton label="Loading documents…" cards={1} />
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
          <table className={`${styles.table} ${tableTone}`}>
            <tbody>
              {visible.map((group) => (
                <Fragment key={group.key}>
                  <tr className={styles.groupRow}>
                    <th colSpan={columns}>
                      {group.title} <span className={styles.subtle}>({group.items.length})</span>
                    </th>
                  </tr>
                  {group.items.map(renderDocument)}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {textPreview.element}
    </div>
  );
}
