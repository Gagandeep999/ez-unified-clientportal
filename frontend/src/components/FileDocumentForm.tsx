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
    category: document.category ?? document.suggestedCategory ?? "",
    periodYear: year ? String(year) : "",
    periodKind: document.periodMonth ? "month" : document.periodQuarter ? "quarter" : "year",
    periodMonth: document.periodMonth ? String(document.periodMonth) : "",
    periodQuarter: document.periodQuarter ? String(document.periodQuarter) : "",
    visibility: document.visibility ?? "CLIENT_VISIBLE",
  };
}

/** Sets a document's labels and marks it filed (staff only). */
export function FileDocumentForm({
  document,
  options,
  defaultBelongsTo = "",
  onSaved,
  onCancel,
}: {
  document: FileableDocument;
  options: LabelOptions;
  defaultBelongsTo?: string;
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
      onSaved(`${name} was filed.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t file the document.");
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
      <DocumentLabelFields values={labels} onChange={setLabels} options={options} />
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : document.category ? "Save labels" : "File document"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
