"use client";

import { type FormEvent, useId, useMemo, useState } from "react";
import { portalApi } from "@/lib/api";
import {
  DATE_FORMATS,
  DEFAULT_FORMAT,
  formatMoney,
  guessDelimiter,
  normalizeRows,
  parseCsv,
  type StatementFormatConfig,
} from "@/lib/statementCsv";
import styles from "./portal.module.css";

export type StatementFormatRow = {
  id: string;
  name: string;
  configuration: StatementFormatConfig;
  isActive: boolean;
};

const DELIMITERS: { value: StatementFormatConfig["delimiter"]; label: string }[] = [
  { value: ",", label: "Comma (,)" },
  { value: ";", label: "Semicolon (;)" },
  { value: "\t", label: "Tab" },
];

/**
 * Create or edit how a bank's CSV is read, with a live preview from a sample
 * file (read in the browser only, never uploaded).
 */
export function StatementFormatEditor({
  format,
  initialSample,
  onSaved,
  onCancel,
}: {
  format?: StatementFormatRow;
  initialSample?: string;
  onSaved: (id: string, message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [name, setName] = useState(format?.name ?? "");
  const [sample, setSample] = useState(initialSample ?? "");
  const [config, setConfig] = useState<StatementFormatConfig>(() => ({
    ...DEFAULT_FORMAT,
    ...(format?.configuration ?? {}),
    ...(!format && initialSample ? { delimiter: guessDelimiter(initialSample) } : {}),
  }));
  const [isActive, setIsActive] = useState(format?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const raw = useMemo(() => (sample ? parseCsv(sample, config.delimiter).slice(0, 200) : []), [sample, config.delimiter]);
  const columnCount = Math.max(0, ...raw.slice(0, 20).map((row) => row.length));
  const header = config.skipRows > 0 ? raw[config.skipRows - 1] : undefined;
  const columns = Array.from({ length: Math.max(columnCount, 6) }, (_, index) => ({
    value: index + 1,
    label: `Column ${index + 1}${header?.[index] ? ` · ${header[index]}` : raw[config.skipRows]?.[index] ? ` · e.g. ${raw[config.skipRows][index].slice(0, 24)}` : ""}`,
  }));
  const preview = useMemo(() => (raw.length ? normalizeRows(raw, config).slice(0, 6) : []), [raw, config]);
  const set = (changes: Partial<StatementFormatConfig>) => setConfig((current) => ({ ...current, ...changes }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name, configuration: config, isActive };
      if (format) {
        await portalApi(`/api/admin/statement-formats/${format.id}`, { method: "PATCH", body });
        await onSaved(format.id, `${name} saved.`);
      } else {
        const result = await portalApi<{ id: string }>("/api/admin/statement-formats", { method: "POST", body });
        await onSaved(result.id, `${name} added.`);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save the format.");
      setBusy(false);
    }
  }

  const columnSelect = (key: "dateColumn" | "amountColumn" | "debitColumn" | "creditColumn", label: string) => (
    <label className={styles.field} htmlFor={`${idPrefix}-${key}`}>
      <span>{label}</span>
      <select id={`${idPrefix}-${key}`} value={config[key] ?? ""} onChange={(e) => set({ [key]: Number(e.target.value) })}>
        <option value="">Choose…</option>
        {columns.map((column) => (
          <option key={column.value} value={column.value}>
            {column.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{format ? `Edit ${format.name}` : "New bank format"}</h2>
      <p className={styles.muted}>
        Describe one bank’s CSV export once (e.g. “Desjardins chequing”, “RBC Visa”) and reuse it
        for every client. Money in should come out positive and money out negative.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-name`}>
          <span>Name *</span>
          <input id={`${idPrefix}-name`} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-sample`}>
          <span>Sample file (for the preview)</span>
          <input
            id={`${idPrefix}-sample`}
            type="file"
            accept=".csv,.txt,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              setSample(text);
              if (!format) set({ delimiter: guessDelimiter(text) });
            }}
          />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-delimiter`}>
          <span>Separator</span>
          <select id={`${idPrefix}-delimiter`} value={config.delimiter} onChange={(e) => set({ delimiter: e.target.value as StatementFormatConfig["delimiter"] })}>
            {DELIMITERS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-skip`}>
          <span>Lines before the first transaction</span>
          <input
            id={`${idPrefix}-skip`}
            type="number"
            min={0}
            max={50}
            value={config.skipRows}
            onChange={(e) => set({ skipRows: Math.max(0, Number(e.target.value) || 0) })}
          />
          <small className={styles.subtle}>Usually 1 (the header). 0 if the file has no header.</small>
        </label>
        {columnSelect("dateColumn", "Date column")}
        <label className={styles.field} htmlFor={`${idPrefix}-dateformat`}>
          <span>Date format</span>
          <select id={`${idPrefix}-dateformat`} value={config.dateFormat} onChange={(e) => set({ dateFormat: e.target.value as StatementFormatConfig["dateFormat"] })}>
            {DATE_FORMATS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <fieldset className={`${styles.field} ${styles.fieldWide}`}>
          <span>Description column(s)</span>
          <div className={styles.checkboxGroup}>
            {columns.map((column) => (
              <label key={column.value} className={styles.checkboxField}>
                <input
                  type="checkbox"
                  checked={config.descriptionColumns.includes(column.value)}
                  onChange={(e) =>
                    set({
                      descriptionColumns: e.target.checked
                        ? [...config.descriptionColumns, column.value].sort((a, b) => a - b)
                        : config.descriptionColumns.filter((value) => value !== column.value),
                    })
                  }
                />
                <span>{column.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className={styles.field} htmlFor={`${idPrefix}-mode`}>
          <span>Amounts are in</span>
          <select id={`${idPrefix}-mode`} value={config.amountMode} onChange={(e) => set({ amountMode: e.target.value as StatementFormatConfig["amountMode"] })}>
            <option value="single">One column (negative = money out)</option>
            <option value="debitCredit">Two columns (withdrawals / deposits)</option>
          </select>
        </label>
        {config.amountMode === "single" ? columnSelect("amountColumn", "Amount column") : (
          <>
            {columnSelect("debitColumn", "Withdrawals (money out) column")}
            {columnSelect("creditColumn", "Deposits (money in) column")}
          </>
        )}
        <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
          <input type="checkbox" checked={config.invertSign} onChange={(e) => set({ invertSign: e.target.checked })} />
          <span>Flip the sign (credit cards that show purchases as positive)</span>
        </label>
        <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
          <input type="checkbox" checked={config.decimalComma} onChange={(e) => set({ decimalComma: e.target.checked })} />
          <span>Amounts use a decimal comma (1 234,56)</span>
        </label>
        {format && (
          <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active (uncheck to hide it from imports)</span>
          </label>
        )}
      </div>

      {preview.length > 0 && (
        <>
          <h3 className={styles.panelHeading}>Preview</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <tr key={row.rowNumber}>
                    <td className={styles.subtle}>{row.rowNumber}</td>
                    <td>{row.date ?? <span className={styles.error}>?</span>}</td>
                    <td>
                      {row.description}
                      {row.errors.length > 0 && <div className={styles.error}>{row.errors.join(" · ")}</div>}
                    </td>
                    <td className={styles.amountCell}>{row.amount === null ? "?" : formatMoney(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save format"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
