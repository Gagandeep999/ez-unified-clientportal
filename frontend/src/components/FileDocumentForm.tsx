"use client";

import { type FormEvent, useState } from "react";
import { portalApi } from "@/lib/api";
import {
  DocumentLabelFields,
  EMPTY_LABELS,
  type LabelOptions,
  type LabelValues,
  labelsToFields,
} from "./DocumentLabelFields";
import styles from "./portal.module.css";

export type FileableDocument = {
  id: string;
  displayFilename: string;
  category: string | null;
  suggestedCategory: string | null;
  periodYear: number | null;
  suggestedYear: number | null;
  periodMonth?: number | null;
  periodQuarter?: number | null;
  detail?: string | null;
  visibility?: "CLIENT_VISIBLE" | "INTERNAL";
  person?: { id: string } | null;
  company?: { id: string } | null;
};

function initialLabels(document: FileableDocument, defaultBelongsTo: string): LabelValues {
  const year = document.periodYear ?? document.suggestedYear;
  return {
    ...EMPTY_LABELS,
    belongsTo: document.person
      ? `person:${document.person.id}`
      : document.company
        ? `company:${document.company.id}`
        : defaultBelongsTo,
    category: document.category ?? "",
    periodYear: year ? String(year) : "",
    periodPart: document.periodMonth ? "month" : document.periodQuarter ? "quarter" : "year",
    periodMonth: document.periodMonth ? String(document.periodMonth) : "",
    periodQuarter: document.periodQuarter ? String(document.periodQuarter) : "",
    detail: document.detail ?? "",
    visibility: document.visibility ?? "CLIENT_VISIBLE",
  };
}

/** Sets a document's folder and labels and marks it organized (staff only). */
export function FileDocumentForm({
  document,
  options,
  defaultBelongsTo = "",
  workspaceCode,
  accountSuggestions,
  onSaved,
  onCancel,
}: {
  document: FileableDocument;
  options: LabelOptions;
  defaultBelongsTo?: string;
  workspaceCode?: string;
  accountSuggestions?: string[];
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(document.displayFilename);
  const [labels, setLabels] = useState<LabelValues>(() => initialLabels(document, defaultBelongsTo));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await portalApi(`/api/documents/${document.id}`, {
        method: "PATCH",
        body: { displayFilename: name, ...labelsToFields(labels) },
      });
      onSaved(`${name} was organized.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t organize the document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.filingForm} onSubmit={handleSubmit}>
      <label className={`${styles.field} ${styles.fieldWide}`}>
        <span>File name *</span>
        <input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <DocumentLabelFields
        values={labels}
        onChange={setLabels}
        options={options}
        preview={{ filename: name || document.displayFilename, workspaceCode }}
        accountSuggestions={accountSuggestions}
      />
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : document.category ? "Save" : "Organize"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
