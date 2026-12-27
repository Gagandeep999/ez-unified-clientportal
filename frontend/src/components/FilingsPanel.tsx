"use client";

import { Fragment, type FormEvent, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import {
  catalogEntry,
  catalogFor,
  CUSTOM_REPORT,
  dueState,
  dueText,
  type FilingFrequency,
  type FilingTarget,
  formatDate,
  FREQUENCY_LABELS,
  OUTCOME_LABELS,
  periodLabel,
  suggestDueDate,
  suggestPeriodEnd,
  todayYmd,
  WORK_STATUS_LABELS,
} from "@/lib/filingCatalog";
import styles from "./portal.module.css";

export type FilingPeriodRow = {
  id: string;
  periodEnd: string;
  dueDate: string;
  outcome: string;
  filedAt: string;
  confirmationNumber?: string | null;
  notes?: string | null;
};

export type FilingRow = {
  id: string;
  reportCode: string;
  reportName: string;
  authority: string | null;
  frequency: string;
  nextPeriodEnd: string;
  nextDueDate: string;
  status: string;
  isActive?: boolean;
  notes?: string | null;
  filingPeriods_on_obligation: FilingPeriodRow[];
};

type Target = { kind: FilingTarget; id: string; yearEndMonth?: number };

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/** Overdue / due soon / due date badge for an open period. */
export function DueBadge({ dueDate }: { dueDate: string }) {
  const state = dueState(dueDate);
  const className =
    state === "overdue" ? styles.badgeDanger : state === "soon" ? styles.badgeWarn : styles.badgeMuted;
  return <span className={`${styles.badge} ${className}`}>{dueText(dueDate)}</span>;
}

/** Quick status change for the open period. */
export function StatusSelect({
  filing,
  onChanged,
}: {
  filing: Pick<FilingRow, "id" | "status" | "reportName">;
  onChanged: (message: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <select
        className={styles.statusSelect}
        aria-label={`Status of ${filing.reportName}`}
        value={filing.status}
        disabled={busy}
        onChange={async (event) => {
          setBusy(true);
          setError("");
          try {
            await portalApi(`/api/admin/filings/${filing.id}/status`, {
              method: "PUT",
              body: { status: event.target.value },
            });
            await onChanged(`${filing.reportName}: ${WORK_STATUS_LABELS[event.target.value]}.`);
          } catch (changeError) {
            setError(errorText(changeError, "Couldn’t update the status."));
          } finally {
            setBusy(false);
          }
        }}
      >
        {Object.entries(WORK_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {error && <p className={styles.error}>{error}</p>}
    </>
  );
}

/** Closes the open period: filed, nil return or not required. */
export function MarkFiledForm({
  filing,
  onDone,
  onCancel,
}: {
  filing: Pick<FilingRow, "id" | "reportName" | "frequency" | "nextPeriodEnd">;
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [outcome, setOutcome] = useState("FILED");
  const [filedAt, setFiledAt] = useState(todayYmd());
  const [confirmationNumber, setConfirmationNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const period = periodLabel(filing.frequency, filing.nextPeriodEnd);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/filings/${filing.id}/periods`, {
        method: "POST",
        body: { outcome, filedAt, confirmationNumber, notes },
      });
      await onDone(`${filing.reportName} for ${period}: ${OUTCOME_LABELS[outcome].toLowerCase()}.`);
    } catch (submitError) {
      setError(errorText(submitError, "Couldn’t save. Try again."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>
        Close {filing.reportName} · {period}
      </h2>
      <p className={styles.muted}>
        The period moves to history and the next period opens with its due date.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-outcome`}>
          <span>What happened *</span>
          <select id={`${idPrefix}-outcome`} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            {Object.entries(OUTCOME_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-date`}>
          <span>Date *</span>
          <input
            id={`${idPrefix}-date`}
            type="date"
            required
            value={filedAt}
            onChange={(e) => setFiledAt(e.target.value)}
          />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-confirmation`}>
          <span>Confirmation number</span>
          <input
            id={`${idPrefix}-confirmation`}
            maxLength={120}
            value={confirmationNumber}
            onChange={(e) => setConfirmationNumber(e.target.value)}
          />
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-notes`}>
          <span>Internal notes</span>
          <textarea
            id={`${idPrefix}-notes`}
            rows={2}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <small className={styles.subtle}>Not shown to the client.</small>
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : "Close period"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Add or edit a filing. The due date follows the report's rule until edited. */
function FilingForm({
  target,
  filing,
  onSaved,
  onCancel,
}: {
  target: Target;
  filing?: FilingRow;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const options = catalogFor(target.kind);
  const initialCode = filing?.reportCode ?? options[0].code;
  const initialFrequency = (filing?.frequency as FilingFrequency) ?? catalogEntry(initialCode)!.defaultFrequency;
  const initialPeriodEnd = filing?.nextPeriodEnd ?? suggestPeriodEnd(initialFrequency, target.yearEndMonth);
  const [reportCode, setReportCode] = useState(initialCode);
  const [reportName, setReportName] = useState(filing?.reportCode === CUSTOM_REPORT ? filing.reportName : "");
  const [authority, setAuthority] = useState(filing?.reportCode === CUSTOM_REPORT ? (filing.authority ?? "") : "");
  const [frequency, setFrequency] = useState<FilingFrequency>(initialFrequency);
  const [periodEnd, setPeriodEnd] = useState(initialPeriodEnd);
  const [dueDate, setDueDate] = useState(
    filing?.nextDueDate ?? suggestDueDate(initialCode, initialFrequency, initialPeriodEnd, target.kind) ?? "",
  );
  const [dueEdited, setDueEdited] = useState(Boolean(filing));
  const [status, setStatus] = useState(filing?.status ?? "NOT_STARTED");
  const [isActive, setIsActive] = useState(filing?.isActive ?? true);
  const [notes, setNotes] = useState(filing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const entry = catalogEntry(reportCode)!;

  // Recompute the suggested due date unless staff typed their own.
  function update(next: { code?: string; frequency?: FilingFrequency; periodEnd?: string }) {
    const code = next.code ?? reportCode;
    const nextEntry = catalogEntry(code)!;
    let nextFrequency = next.frequency ?? frequency;
    if (!nextEntry.frequencies.includes(nextFrequency)) nextFrequency = nextEntry.defaultFrequency;
    let nextPeriodEnd = next.periodEnd ?? periodEnd;
    if (!filing && (next.code || next.frequency) && !next.periodEnd) {
      nextPeriodEnd = suggestPeriodEnd(nextFrequency, target.yearEndMonth);
    }
    setReportCode(code);
    setFrequency(nextFrequency);
    setPeriodEnd(nextPeriodEnd);
    if (!dueEdited || next.code) {
      setDueDate(suggestDueDate(code, nextFrequency, nextPeriodEnd, target.kind) ?? (next.code ? "" : dueDate));
      if (next.code) setDueEdited(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      reportCode,
      reportName: reportCode === CUSTOM_REPORT ? reportName : null,
      authority: reportCode === CUSTOM_REPORT ? authority : null,
      frequency,
      nextPeriodEnd: periodEnd,
      nextDueDate: dueDate,
      status,
      notes,
      ...(filing ? { isActive } : {}),
    };
    try {
      if (filing) {
        await portalApi(`/api/admin/filings/${filing.id}`, { method: "PATCH", body });
      } else {
        const path = target.kind === "business" ? `/api/admin/companies/${target.id}/filings` : `/api/admin/people/${target.id}/filings`;
        await portalApi(path, { method: "POST", body });
      }
      await onSaved(filing ? "Filing saved." : `${reportCode === CUSTOM_REPORT ? reportName : entry.name} added.`);
    } catch (submitError) {
      setError(errorText(submitError, "Couldn’t save. Try again."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{filing ? `Edit ${filing.reportName}` : "Add filing"}</h2>
      <p className={styles.muted}>
        Due dates are suggestions from the usual deadline. Change them when a client’s deadline
        differs.
      </p>
      <div className={styles.formGrid}>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-report`}>
          <span>Report *</span>
          <select
            id={`${idPrefix}-report`}
            value={reportCode}
            onChange={(e) => update({ code: e.target.value })}
          >
            {options.map((option) => (
              <option key={option.code} value={option.code}>
                {option.code === CUSTOM_REPORT ? "Other (type a name)" : `${option.name} · ${option.authority}`}
              </option>
            ))}
          </select>
          {entry.hint && <small className={styles.subtle}>{entry.hint}</small>}
        </label>
        {reportCode === CUSTOM_REPORT && (
          <>
            <label className={styles.field} htmlFor={`${idPrefix}-name`}>
              <span>Report name *</span>
              <input
                id={`${idPrefix}-name`}
                required
                maxLength={160}
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
              />
            </label>
            <label className={styles.field} htmlFor={`${idPrefix}-authority`}>
              <span>Authority</span>
              <input
                id={`${idPrefix}-authority`}
                maxLength={120}
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
              />
            </label>
          </>
        )}
        <label className={styles.field} htmlFor={`${idPrefix}-frequency`}>
          <span>Frequency *</span>
          <select
            id={`${idPrefix}-frequency`}
            value={frequency}
            onChange={(e) => update({ frequency: e.target.value as FilingFrequency })}
          >
            {entry.frequencies.map((value) => (
              <option key={value} value={value}>
                {FREQUENCY_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-status`}>
          <span>Status</span>
          <select id={`${idPrefix}-status`} value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(WORK_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-period`}>
          <span>{filing ? "Open period ends *" : "First period to file ends *"}</span>
          <input
            id={`${idPrefix}-period`}
            type="date"
            required
            value={periodEnd}
            onChange={(e) => update({ periodEnd: e.target.value })}
          />
          {periodEnd && <small className={styles.subtle}>{periodLabel(frequency, periodEnd)}</small>}
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-due`}>
          <span>Due date *</span>
          <input
            id={`${idPrefix}-due`}
            type="date"
            required
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              setDueEdited(true);
            }}
          />
          <small className={styles.subtle}>
            {entry.due.kind === "manual" ? "Enter the date the authority set." : "Later periods keep the same gap after the period end."}
          </small>
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-notes`}>
          <span>Internal notes</span>
          <textarea
            id={`${idPrefix}-notes`}
            rows={2}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <small className={styles.subtle}>Not shown to the client.</small>
        </label>
        {filing && (
          <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active (uncheck when EzPath no longer files this report)</span>
          </label>
        )}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : filing ? "Save filing" : "Add filing"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function History({
  filing,
  mode,
  onChanged,
}: {
  filing: FilingRow;
  mode: "admin" | "client";
  onChanged: (message: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const periods = filing.filingPeriods_on_obligation;
  if (periods.length === 0) return <p className={styles.emptyText}>Nothing closed yet.</p>;

  async function undo(period: FilingPeriodRow) {
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/filing-periods/${period.id}`, { method: "DELETE" });
      await onChanged(`${periodLabel(filing.frequency, period.periodEnd)} reopened.`);
    } catch (undoError) {
      setError(errorText(undoError, "Couldn’t reopen the period."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ul className={styles.historyList}>
        {periods.map((period, index) => (
          <li key={period.id}>
            <strong>{periodLabel(filing.frequency, period.periodEnd)}</strong>
            <span className={`${styles.badge} ${period.outcome === "NOT_REQUIRED" ? styles.badgeMuted : styles.badgeGood}`}>
              {OUTCOME_LABELS[period.outcome] ?? period.outcome}
            </span>
            <span className={styles.subtle}>
              {formatDate(period.filedAt)}
              {period.filedAt > period.dueDate && period.outcome !== "NOT_REQUIRED" && " (after the due date)"}
            </span>
            {period.confirmationNumber && <span className={styles.mono}>#{period.confirmationNumber}</span>}
            {period.notes && <span className={styles.subtle}>{period.notes}</span>}
            {mode === "admin" && index === 0 && (
              <button className={styles.linkButton} type="button" disabled={busy} onClick={() => undo(period)}>
                Undo
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className={styles.error}>{error}</p>}
    </>
  );
}

const CLIENT_STATUS: Record<string, string> = {
  NOT_STARTED: "Upcoming",
  WAITING_ON_CLIENT: "Waiting on your documents",
  IN_PROGRESS: "In progress",
  READY_TO_FILE: "Being finalized",
};

/** Filings of one business or person: open period, due date, history. */
export function FilingsPanel({
  mode,
  filings,
  target,
  onChanged,
}: {
  mode: "admin" | "client";
  filings: FilingRow[];
  target: Target;
  onChanged?: (message: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [historyIds, setHistoryIds] = useState<Set<string>>(() => new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = mode === "admin";

  const changed = async (message: string) => {
    setAdding(false);
    setEditingId(null);
    setClosingId(null);
    setDeletingId(null);
    await onChanged?.(message);
  };

  function toggleHistory(id: string) {
    setHistoryIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function remove(filing: FilingRow) {
    setBusy(true);
    setDeleteError("");
    try {
      await portalApi(`/api/admin/filings/${filing.id}`, { method: "DELETE" });
      await changed(`${filing.reportName} was deleted.`);
    } catch (error) {
      setDeleteError(errorText(error, "Couldn’t delete."));
    } finally {
      setBusy(false);
    }
  }

  // Active first (soonest due), inactive last.
  const sorted = [...filings].sort((a, b) => {
    const activeA = a.isActive !== false;
    const activeB = b.isActive !== false;
    if (activeA !== activeB) return activeA ? -1 : 1;
    return a.nextDueDate.localeCompare(b.nextDueDate);
  });
  const editing = filings.find((filing) => filing.id === editingId);
  const closing = filings.find((filing) => filing.id === closingId);

  return (
    <>
      {isAdmin && (
        <div className={styles.sectionActions}>
          <button
            className={styles.linkButton}
            type="button"
            onClick={() => {
              setEditingId(null);
              setClosingId(null);
              setAdding(true);
            }}
          >
            Add filing
          </button>
        </div>
      )}
      {isAdmin && adding && (
        <FilingForm target={target} onSaved={changed} onCancel={() => setAdding(false)} />
      )}
      {isAdmin && editing && (
        <FilingForm key={editing.id} target={target} filing={editing} onSaved={changed} onCancel={() => setEditingId(null)} />
      )}
      {isAdmin && closing && (
        <MarkFiledForm key={closing.id} filing={closing} onDone={changed} onCancel={() => setClosingId(null)} />
      )}

      {sorted.length === 0 ? (
        <p className={styles.emptyText}>
          {isAdmin ? "No filings yet. Add the reports EzPath files for them." : "No filings set up yet."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Report</th>
                <th>Open period</th>
                <th>Due</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((filing) => {
                const active = filing.isActive !== false;
                const showHistory = historyIds.has(filing.id);
                const lastClosed = filing.filingPeriods_on_obligation[0];
                return (
                  <Fragment key={filing.id}>
                    <tr className={showHistory ? styles.filingRowOpen : undefined}>
                      <td>
                        <strong>{filing.reportName}</strong>
                        <div className={styles.subtle}>
                          {[filing.authority, FREQUENCY_LABELS[filing.frequency as FilingFrequency]].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td>
                        {active ? periodLabel(filing.frequency, filing.nextPeriodEnd) : "—"}
                        {lastClosed && (
                          <div className={styles.subtle}>
                            Last: {periodLabel(filing.frequency, lastClosed.periodEnd)},{" "}
                            {(OUTCOME_LABELS[lastClosed.outcome] ?? lastClosed.outcome).toLowerCase()}
                          </div>
                        )}
                      </td>
                      <td>
                        {active ? (
                          <div className={styles.dueLine}>
                            <div>{formatDate(filing.nextDueDate)}</div>
                            <DueBadge dueDate={filing.nextDueDate} />
                          </div>
                        ) : (
                          <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>
                        )}
                      </td>
                      <td>
                        {!active ? (
                          "—"
                        ) : isAdmin && onChanged ? (
                          <StatusSelect filing={filing} onChanged={changed} />
                        ) : (
                          <span
                            className={`${styles.badge} ${filing.status === "WAITING_ON_CLIENT" ? styles.badgeWarn : styles.badgeInfo}`}
                          >
                            {CLIENT_STATUS[filing.status] ?? filing.status}
                          </span>
                        )}
                      </td>
                      <td className={styles.rowActions}>
                        {/* Clients only get a History link when there is something to show. */}
                        {(isAdmin || filing.filingPeriods_on_obligation.length > 0) && (
                        <div className={styles.rowButtons}>
                          {isAdmin && active && (
                            <button
                              className={styles.linkButton}
                              type="button"
                              onClick={() => {
                                setAdding(false);
                                setEditingId(null);
                                setClosingId(filing.id);
                              }}
                            >
                              Mark filed
                            </button>
                          )}
                          <button
                            className={styles.linkButton}
                            type="button"
                            aria-expanded={showHistory}
                            onClick={() => toggleHistory(filing.id)}
                          >
                            {showHistory ? "Hide history" : `History (${filing.filingPeriods_on_obligation.length})`}
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                className={styles.linkButton}
                                type="button"
                                onClick={() => {
                                  setAdding(false);
                                  setClosingId(null);
                                  setEditingId(filing.id);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                className={styles.dangerLink}
                                type="button"
                                onClick={() => {
                                  setDeleteError("");
                                  setDeletingId(filing.id);
                                }}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                        )}
                        {deletingId === filing.id && (
                          <div className={styles.inlineConfirm}>
                            <span>
                              Delete {filing.reportName} and its history? To stop tracking it but keep
                              the history, edit it and uncheck Active instead.
                            </span>
                            <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => remove(filing)}>
                              {busy ? "Deleting…" : "Yes, delete"}
                            </button>
                            <button className={styles.linkButton} type="button" disabled={busy} onClick={() => setDeletingId(null)}>
                              Keep
                            </button>
                            {deleteError && <p className={styles.error}>{deleteError}</p>}
                          </div>
                        )}
                      </td>
                    </tr>
                    {showHistory && (
                      <tr className={styles.filingSubRow}>
                        <td colSpan={5}>
                          <History filing={filing} mode={mode} onChanged={changed} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
