"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";
import { openDocument, portalApi } from "@/lib/api";
import { folderLabel } from "@/lib/documentFolders";
import { canPreview, formatBytes, TEXT_PREVIEW_TYPES } from "./documentCategories";
import { useTextPreview } from "./TextPreview";
import type { LabelOptions } from "./DocumentLabelFields";
import { FileDocumentForm } from "./FileDocumentForm";
import { personName } from "./labels";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";

type InboxDocument = {
  id: string;
  displayFilename: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  visibility: "CLIENT_VISIBLE" | "INTERNAL";
  suggestedCategory: string | null;
  suggestedYear: number | null;
  workspace: { id: string; name: string; workspaceCode: string };
  uploadedBy: { id: string; email: string; platformRole: string };
  /** Set when staff uploaded it from a business's or person's page. */
  company?: { id: string; name: string } | null;
  person?: { id: string; firstName: string; lastName: string; preferredName: string | null } | null;
};

type WorkspaceOptionsResponse = {
  workspace: {
    people_on_workspace: { id: string; firstName: string; lastName: string; preferredName: string | null }[];
    companies_on_workspace: {
      id: string;
      name: string;
      fiscalYearEndMonth: number;
      businessType: string;
      localFolderName: string | null;
    }[];
  };
};

type FormatNeeded = {
  documentId: string;
  fileName: string;
  since: string;
  workspace: { id: string; name: string; workspaceCode: string };
};

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

/** Every unfiled document across all clients, oldest first. */
export function ReviewInbox() {
  const textPreview = useTextPreview();
  const [documents, setDocuments] = useState<InboxDocument[] | null>(null);
  const [formatsNeeded, setFormatsNeeded] = useState<FormatNeeded[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filingId, setFilingId] = useState<string | null>(null);
  const [optionsByWorkspace, setOptionsByWorkspace] = useState<Record<string, LabelOptions>>({});

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ documents: InboxDocument[] }>("/api/admin/documents/to-review");
      setDocuments(result.documents);
      const needed = await portalApi<{ statements: FormatNeeded[] }>("/api/admin/statements/format-needed");
      setFormatsNeeded(needed.statements);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load the inbox.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function startFiling(document: InboxDocument) {
    setNotice("");
    setError("");
    if (!optionsByWorkspace[document.workspace.id]) {
      try {
        const result = await portalApi<WorkspaceOptionsResponse>(
          `/api/admin/workspaces/${document.workspace.id}`,
        );
        setOptionsByWorkspace((current) => ({
          ...current,
          [document.workspace.id]: {
            people: result.workspace.people_on_workspace.map((person) => ({
              id: person.id,
              label: personName(person),
              firstName: person.firstName,
              lastName: person.lastName,
            })),
            companies: result.workspace.companies_on_workspace.map((company) => ({
              id: company.id,
              label: company.name,
              fiscalYearEndMonth: company.fiscalYearEndMonth,
              businessType: company.businessType,
              localFolderName: company.localFolderName,
            })),
          },
        }));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Couldn’t load this client.");
        return;
      }
    }
    setFilingId(document.id);
  }

  async function handleOpen(document: InboxDocument, inline: boolean) {
    setError("");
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

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>DOCUMENTS</p>
          <h1 id="welcome-heading" className={styles.title}>
            To review{documents ? ` (${documents.length})` : ""}
          </h1>
          <p className={styles.muted}>
            Files clients sent, and EzPath uploads not yet organized. Organize each one into a
            company’s or person’s folder.
          </p>
        </div>
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.card}>
        {documents === null ? (
          <Skeleton cards={2} />
        ) : documents.length === 0 ? (
          <p className={styles.muted}>Nothing to review. You’re all caught up.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>File</th>
                  <th>From</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <Fragment key={document.id}>
                    <tr>
                      <td>
                        <Link className={styles.clientLink} href={`/clients/${document.workspace.id}`}>
                          <span className={styles.code}>{document.workspace.workspaceCode}</span>{" "}
                          {document.workspace.name}
                        </Link>
                      </td>
                      <td>
                        <strong className={styles.fileName}>{document.displayFilename}</strong>
                        <div className={styles.subtle}>
                          {dateFormat.format(new Date(document.createdAt))} · {formatBytes(document.sizeBytes)}
                        </div>
                        {(document.suggestedCategory || document.suggestedYear) && (
                          <div className={styles.subtle}>
                            Client says:{" "}
                            {[
                              document.suggestedCategory && folderLabel(document.suggestedCategory),
                              document.suggestedYear,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className={styles.subtle}>
                        {document.uploadedBy.platformRole !== "CLIENT" ? "EzPath" : document.uploadedBy.email}
                      </td>
                      <td className={styles.rowActions}>
                        <div className={styles.rowButtons}>
                          <button
                            className={styles.linkButton}
                            type="button"
                            onClick={() => (filingId === document.id ? setFilingId(null) : startFiling(document))}
                          >
                            Organize
                          </button>
                          {canPreview(document.contentType) && (
                            <button className={styles.linkButton} type="button" onClick={() => handleOpen(document, true)}>
                              View
                            </button>
                          )}
                          <button className={styles.linkButton} type="button" onClick={() => handleOpen(document, false)}>
                            Download
                          </button>
                        </div>
                      </td>
                    </tr>
                    {filingId === document.id && optionsByWorkspace[document.workspace.id] && (
                      <tr>
                        <td colSpan={4}>
                          <FileDocumentForm
                            document={{ ...document, category: null, periodYear: null }}
                            options={optionsByWorkspace[document.workspace.id]}
                            workspaceCode={document.workspace.workspaceCode}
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {formatsNeeded.length > 0 && (
        <div className={styles.card}>
          <h2>Statement formats needed ({formatsNeeded.length})</h2>
          <p className={styles.muted}>
            The portal can’t read these PDFs yet. Once their rules are written, use “Move to Transactions” again.
          </p>
          <ul className={styles.historyList}>
            {formatsNeeded.map((row) => (
              <li key={row.documentId}>
                <Link className={styles.clientLink} href={`/clients/${row.workspace.id}`}>
                  <span className={styles.code}>{row.workspace.workspaceCode}</span> {row.workspace.name}
                </Link>
                <span>{row.fileName}</span>
                <span className={styles.subtle}>{dateFormat.format(new Date(row.since))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {textPreview.element}
    </>
  );
}
