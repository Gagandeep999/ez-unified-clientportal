"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { portalApi } from "@/lib/api";
import { formatMoney, MAX_IMPORT_ROWS, normalizeRows, parseCsv, type ParsedRow } from "@/lib/statementCsv";
import styles from "./portal.module.css";
import { StatementFormatEditor, type StatementFormatRow } from "./StatementFormatEditor";

type PreviewInfo = { rowNumber: number; duplicate: "existing" | "file" | null; categoryId: string | null };

/**
 * Staff import of one CSV statement into a book: pick the bank format and
 * account, read the file in the browser, preview duplicates and rule
 * categories, then import the chosen rows. The file itself isn't uploaded.
 */
export function LedgerImportWizard({
  workspaceId,
  book,
  accountSuggestions,
  categoryNames,
  onDone,
  onCancel,
}: {
  workspaceId: string;
  book: string;
  accountSuggestions: string[];
  categoryNames: Map<string, string>;
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [formats, setFormats] = useState<StatementFormatRow[]>([]);
  const [formatId, setFormatId] = useState("");
  const [accountName, setAccountName] = useState("");
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Map<number, PreviewInfo> | null>(null);
  const [included, setIncluded] = useState<Set<number>>(new Set());
  const [editingFormat, setEditingFormat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadFormats = useCallback(async (select?: string) => {
    const result = await portalApi<{ formats: StatementFormatRow[] }>("/api/admin/statement-formats");
    const active = result.formats.filter((format) => format.isActive);
    setFormats(active);
    if (select) setFormatId(select);
    else if (active.length > 0) setFormatId((current) => current || active[0].id);
  }, []);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadFormats())
      .catch(() => setError("Couldn’t load bank formats."));
  }, [loadFormats]);

  const format = formats.find((row) => row.id === formatId);
  const rows: ParsedRow[] = useMemo(
    () => (format && text ? normalizeRows(parseCsv(text, format.configuration.delimiter), format.configuration) : []),
    [format, text],
  );
  const valid = rows.filter((row) => row.errors.length === 0);
  const invalid = rows.length - valid.length;

  async function runPreview() {
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      if (valid.length === 0) throw new Error("No valid transactions found. Check the format.");
      if (valid.length > MAX_IMPORT_ROWS) throw new Error(`Split the file: at most ${MAX_IMPORT_ROWS} transactions per import.`);
      const result = await portalApi<{ rows: PreviewInfo[] }>(`/api/workspaces/${workspaceId}/ledger/preview`, {
        method: "POST",
        body: { book, accountName, rows: valid.map(({ rowNumber, date, description, amount }) => ({ rowNumber, date, description, amount })) },
      });
      const map = new Map(result.rows.map((row) => [row.rowNumber, row]));
      setPreview(map);
      // Duplicates start unticked; staff decide explicitly.
      setIncluded(new Set(result.rows.filter((row) => !row.duplicate).map((row) => row.rowNumber)));
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Couldn’t preview.");
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    setBusy(true);
    setError("");
    try {
      const chosen = valid.filter((row) => included.has(row.rowNumber));
      if (chosen.length === 0) throw new Error("Tick at least one transaction to import.");
      const result = await portalApi<{ imported: number }>(`/api/workspaces/${workspaceId}/ledger/imports`, {
        method: "POST",
        body: {
          book,
          formatId,
          accountName,
          fileName,
          skippedCount: rows.length - chosen.length,
          rows: chosen.map(({ rowNumber, date, description, amount }) => ({ rowNumber, date, description, amount })),
        },
      });
      await onDone(`Imported ${result.imported} transactions from ${fileName || "the file"}.`);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Couldn’t import.");
      setBusy(false);
    }
  }

  if (editingFormat) {
    return (
      <StatementFormatEditor
        initialSample={text}
        onSaved={async (id) => {
          await loadFormats(id);
          setEditingFormat(false);
          setPreview(null);
        }}
        onCancel={() => setEditingFormat(false)}
      />
    );
  }

  const duplicates = preview ? [...preview.values()].filter((row) => row.duplicate).length : 0;

  return (
    <div className={styles.card}>
      <h2>Import a statement</h2>
      <p className={styles.muted}>
        Use the CSV export from the bank or card website. The file is read in your browser; only
        the transactions are saved.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-format`}>
          <span>Bank format</span>
          <select
            id={`${idPrefix}-format`}
            value={formatId}
            onChange={(e) => {
              setFormatId(e.target.value);
              setPreview(null);
            }}
          >
            {formats.length === 0 && <option value="">No formats yet</option>}
            {formats.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
          <button className={styles.linkButton} type="button" onClick={() => setEditingFormat(true)}>
            + New format{text ? " from this file" : ""}
          </button>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-account`}>
          <span>Account *</span>
          <input
            id={`${idPrefix}-account`}
            required
            maxLength={120}
            list={`${idPrefix}-accounts`}
            placeholder="e.g. Desjardins chequing 1234"
            value={accountName}
            onChange={(e) => {
              setAccountName(e.target.value);
              setPreview(null);
            }}
          />
          <datalist id={`${idPrefix}-accounts`}>
            {accountSuggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-file`}>
          <span>CSV file *</span>
          <input
            id={`${idPrefix}-file`}
            type="file"
            accept=".csv,.txt,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              setPreview(null);
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                setError("That file is over 5 MB. Export a shorter period.");
                return;
              }
              setError("");
              setFileName(file.name);
              setText(await file.text());
            }}
          />
          {text && format && (
            <small className={styles.subtle}>
              {valid.length} transactions read{invalid > 0 ? `, ${invalid} lines skipped (not transactions or wrong format)` : ""}.
            </small>
          )}
        </label>
      </div>

      {!preview && (
        <div className={styles.actions}>
          <button
            className={styles.primaryButton}
            type="button"
            disabled={busy || !format || !text || !accountName.trim()}
            onClick={runPreview}
          >
            {busy ? "Checking…" : "Preview"}
          </button>
          <button className={styles.secondaryButton} type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      )}

      {preview && (
        <>
          <p className={styles.muted}>
            {valid.length} transactions · {duplicates} look like duplicates (unticked) · {included.size} will be imported.
          </p>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Import all"
                      checked={included.size === valid.length}
                      onChange={(e) => setIncluded(e.target.checked ? new Set(valid.map((row) => row.rowNumber)) : new Set())}
                    />
                  </th>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {valid.slice(0, 500).map((row) => {
                  const info = preview.get(row.rowNumber);
                  return (
                    <tr key={row.rowNumber} className={included.has(row.rowNumber) ? "" : styles.rowMuted}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Import line ${row.rowNumber}`}
                          checked={included.has(row.rowNumber)}
                          onChange={(e) =>
                            setIncluded((current) => {
                              const next = new Set(current);
                              if (e.target.checked) next.add(row.rowNumber);
                              else next.delete(row.rowNumber);
                              return next;
                            })
                          }
                        />
                      </td>
                      <td>{row.date}</td>
                      <td>{row.description}</td>
                      <td className={`${styles.amountCell} ${(row.amount ?? 0) < 0 ? styles.amountOut : ""}`}>
                        {formatMoney(row.amount ?? 0)}
                      </td>
                      <td className={styles.subtle}>
                        {info?.duplicate === "existing" && <span className={`${styles.badge} ${styles.badgeWarn}`}>Already imported</span>}
                        {info?.duplicate === "file" && <span className={`${styles.badge} ${styles.badgeWarn}`}>Twice in file</span>}
                        {info?.categoryId && ` → ${categoryNames.get(info.categoryId) ?? "category"}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {valid.length > 500 && <p className={styles.subtle}>Showing the first 500; all ticked rows are imported.</p>}
          <div className={styles.actions}>
            <button className={styles.primaryButton} type="button" disabled={busy || included.size === 0} onClick={runImport}>
              {busy ? "Importing…" : `Import ${included.size} transactions`}
            </button>
            <button className={styles.secondaryButton} type="button" disabled={busy} onClick={() => setPreview(null)}>
              Back
            </button>
          </div>
        </>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
