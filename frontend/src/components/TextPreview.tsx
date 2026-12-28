"use client";

import { useEffect, useRef, useState } from "react";
import { fetchDocumentText, openDocument } from "@/lib/api";
import { guessDelimiter, parseCsv } from "@/lib/statementCsv";
import styles from "./portal.module.css";

export type PreviewDocument = { id: string; displayFilename: string; contentType: string };

const MAX_ROWS = 500;
const MAX_CHARS = 2_000_000;

/**
 * Shows a CSV as a table (or a .txt as text) inside the portal, since
 * browsers download these instead of showing them. Read-only.
 */
function TextPreview({ document, onClose }: { document: PreviewDocument; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");
  const isCsv = document.contentType === "text/csv";

  useEffect(() => {
    dialog.current?.showModal();
    let active = true;
    fetchDocumentText(document.id)
      .then((value) => {
        if (active) setText(value);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Couldn’t open the document.");
      });
    return () => {
      active = false;
    };
  }, [document.id]);

  const clipped = text !== null && text.length > MAX_CHARS;
  const body = text === null ? "" : text.slice(0, MAX_CHARS).replace(/^\uFEFF/, "");
  const rows = isCsv && text !== null ? parseCsv(body, guessDelimiter(body)).filter((row) => row.some((cell) => cell.trim() !== "")) : [];
  const shownRows = rows.slice(0, MAX_ROWS);
  const columns = shownRows.reduce((most, row) => Math.max(most, row.length), 0);

  return (
    <dialog
      ref={dialog}
      className={styles.previewDialog}
      aria-label={`Preview of ${document.displayFilename}`}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dimmed backdrop closes it.
        if (event.target === dialog.current) dialog.current?.close();
      }}
    >
      <div className={styles.previewHeader}>
        <strong className={styles.fileName}>{document.displayFilename}</strong>
        <div className={styles.rowButtons}>
          <button
            className={styles.linkButton}
            type="button"
            onClick={() => void openDocument(document.id, document.displayFilename, false).catch(() => undefined)}
          >
            Download
          </button>
          <button className={styles.linkButton} type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
      </div>
      <div className={styles.previewBody}>
        {error ? (
          <p className={styles.error} role="alert">{error}</p>
        ) : text === null ? (
          <p className={styles.muted} role="status">Loading…</p>
        ) : isCsv ? (
          rows.length === 0 ? (
            <p className={styles.emptyText}>This file is empty.</p>
          ) : (
            <table className={styles.previewTable}>
              <thead>
                <tr>
                  {Array.from({ length: columns }, (_, index) => (
                    <th key={index}>{shownRows[0][index] ?? ""}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownRows.slice(1).map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {Array.from({ length: columns }, (_, index) => (
                      <td key={index}>{row[index] ?? ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <pre className={styles.previewText}>{body}</pre>
        )}
      </div>
      {(rows.length > MAX_ROWS || clipped) && (
        <p className={styles.subtle}>
          Showing the first {isCsv ? `${MAX_ROWS} rows` : "part"} only. Download the file to see all of it.
        </p>
      )}
    </dialog>
  );
}

/** One preview at a time: `show(document)` opens it, `element` goes in the page. */
export function useTextPreview() {
  const [document, setDocument] = useState<PreviewDocument | null>(null);
  const element = document ? <TextPreview key={document.id} document={document} onClose={() => setDocument(null)} /> : null;
  return { show: setDocument, element };
}
