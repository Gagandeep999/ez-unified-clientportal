"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { portalApi } from "@/lib/api";
import { daysBetween, formatDate, periodLabel, todayYmd } from "@/lib/filingCatalog";
import { DueBadge, MarkFiledForm, StatusSelect } from "./FilingsPanel";
import { FollowUpBadge } from "./NotesPanel";
import { personName } from "./labels";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";

type OpenFiling = {
  id: string;
  reportCode: string;
  reportName: string;
  authority: string | null;
  frequency: string;
  nextPeriodEnd: string;
  nextDueDate: string;
  status: string;
  notes: string | null;
  workspace: { id: string; name: string; workspaceCode: string };
  company: { id: string; name: string } | null;
  person: { id: string; firstName: string; lastName: string; preferredName: string | null } | null;
};

type FollowUp = {
  id: string;
  body: string;
  followUpOn: string;
  workspace: { id: string; name: string; workspaceCode: string };
  company: { id: string; name: string } | null;
  person: { id: string; firstName: string; lastName: string; preferredName: string | null } | null;
};

type Range = "30" | "90" | "all";

const RANGE_LABELS: Record<Range, string> = { "30": "Next 30 days", "90": "Next 90 days", all: "All open" };

/** Open filings across every client: overdue first, then by due date. */
export function DeadlinesBoard() {
  const [filings, setFilings] = useState<OpenFiling[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [range, setRange] = useState<Range>("30");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [closingId, setClosingId] = useState<string | null>(null);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ filings: OpenFiling[] }>("/api/admin/filings");
      setFilings(result.filings);
      setError("");
      const notes = await portalApi<{ followUps: FollowUp[] }>("/api/admin/follow-ups");
      setFollowUps(notes.followUps);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load deadlines.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function changed(message: string) {
    setClosingId(null);
    setNotice(message);
    await load();
  }

  const today = todayYmd();
  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = (filings ?? []).filter((filing) => {
      if (statusFilter && filing.status !== statusFilter) return false;
      if (term) {
        const haystack = [
          filing.workspace.name,
          filing.workspace.workspaceCode,
          filing.company?.name,
          filing.person && personName(filing.person),
          filing.reportName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
    const overdue = rows.filter((filing) => filing.nextDueDate < today);
    const upcoming = rows.filter(
      (filing) => filing.nextDueDate >= today && (range === "all" || daysBetween(today, filing.nextDueDate) <= Number(range)),
    );
    const later = rows.length - overdue.length - upcoming.length;
    return { overdue, upcoming, later };
  }, [filings, range, search, statusFilter, today]);

  const visibleFollowUps = followUps.filter((note) => {
    const term = search.trim().toLowerCase();
    if (term) {
      const haystack = [note.workspace.name, note.workspace.workspaceCode, note.company?.name, note.person && personName(note.person), note.body]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return range === "all" || daysBetween(today, note.followUpOn) <= Number(range);
  });

  async function markFollowUpDone(note: FollowUp) {
    setBusyNoteId(note.id);
    try {
      await portalApi(`/api/admin/notes/${note.id}`, { method: "PATCH", body: { isDone: true } });
      await changed("Follow-up done.");
    } catch (doneError) {
      setError(doneError instanceof Error ? doneError.message : "Couldn’t update the follow-up.");
    } finally {
      setBusyNoteId(null);
    }
  }

  if (error && !filings) return <p className={styles.error} role="alert">{error}</p>;

  function renderRows(rows: OpenFiling[]) {
    return (
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Client</th>
              <th>Report</th>
              <th>Period</th>
              <th>Due</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows.map((filing) => (
              <Fragment key={filing.id}>
                <tr>
                  <td>
                    <Link href={`/clients/${filing.workspace.id}`}>{filing.workspace.name}</Link>
                    <div className={styles.subtle}>
                      {filing.company?.name ?? (filing.person ? personName(filing.person) : "")}
                    </div>
                  </td>
                  <td>
                    {filing.reportName}
                    {filing.authority && <div className={styles.subtle}>{filing.authority}</div>}
                  </td>
                  <td>{periodLabel(filing.frequency, filing.nextPeriodEnd)}</td>
                  <td>
                    {formatDate(filing.nextDueDate)}
                    <div>
                      <DueBadge dueDate={filing.nextDueDate} />
                    </div>
                  </td>
                  <td>
                    <StatusSelect filing={filing} onChanged={changed} />
                  </td>
                  <td className={styles.rowActions}>
                    <button className={styles.linkButton} type="button" onClick={() => setClosingId(filing.id)}>
                      Mark filed
                    </button>
                  </td>
                </tr>
                {closingId === filing.id && (
                  <tr className={styles.filingSubRow}>
                    <td colSpan={6}>
                      <MarkFiledForm filing={filing} onDone={changed} onCancel={() => setClosingId(null)} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>PLATFORM ADMIN</p>
          <h1 id="welcome-heading" className={styles.title}>Deadlines</h1>
          <p className={styles.muted}>
            Every open filing across clients. Add filings from a client’s page, under a business or
            a personal tax filer.
          </p>
        </div>
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.libraryToolbar}>
        <div className={styles.viewToggle} role="radiogroup" aria-label="Due within">
          {(Object.keys(RANGE_LABELS) as Range[]).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={range === option}
              className={range === option ? styles.viewToggleSelected : undefined}
              onClick={() => setRange(option)}
            >
              {RANGE_LABELS[option]}
            </button>
          ))}
        </div>
        <div className={styles.rowButtons}>
          <label className={styles.inlineField}>
            <span>Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Any</option>
              <option value="NOT_STARTED">Not started</option>
              <option value="WAITING_ON_CLIENT">Waiting on client</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="READY_TO_FILE">Ready to file</option>
            </select>
          </label>
          <label className={styles.inlineField}>
            <span>Search</span>
            <input
              className={styles.statusSelect}
              type="search"
              placeholder="Client or report"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
      </div>

      {!filings ? (
        <Skeleton label="Loading deadlines…" cards={2} />
      ) : filings.length === 0 ? (
        <div className={styles.card}>
          <p className={styles.muted}>
            No filings yet. Open a client, then a business’s Filings section or a filer’s Filings,
            and add the reports EzPath files for them.
          </p>
        </div>
      ) : (
        <>
          <h2 className={styles.filingGroupTitle}>Overdue ({groups.overdue.length})</h2>
          {groups.overdue.length === 0 ? (
            <p className={styles.emptyText}>Nothing overdue.</p>
          ) : (
            renderRows(groups.overdue)
          )}
          <h2 className={styles.filingGroupTitle}>
            {range === "all" ? "Upcoming" : `Due in the ${RANGE_LABELS[range].toLowerCase()}`} ({groups.upcoming.length})
          </h2>
          {groups.upcoming.length === 0 ? (
            <p className={styles.emptyText}>Nothing due in this range.</p>
          ) : (
            renderRows(groups.upcoming)
          )}
          {groups.later > 0 && (
            <p className={styles.subtle}>
              {groups.later} more due later.{" "}
              <button className={styles.linkButton} type="button" onClick={() => setRange("all")}>
                Show all
              </button>
            </p>
          )}
        </>
      )}

      {filings && (
        <>
          <h2 className={styles.filingGroupTitle}>Follow-ups ({visibleFollowUps.length})</h2>
          {visibleFollowUps.length === 0 ? (
            <p className={styles.emptyText}>
              No follow-ups in this range. Add a follow-up date to a note on a client’s page.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Note</th>
                    <th>Follow up</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {visibleFollowUps.map((note) => (
                    <tr key={note.id}>
                      <td>
                        <Link href={`/clients/${note.workspace.id}`}>{note.workspace.name}</Link>
                        <div className={styles.subtle}>
                          {note.company?.name ?? (note.person ? personName(note.person) : "")}
                        </div>
                      </td>
                      <td className={styles.noteBody}>
                        {note.body.length > 200 ? `${note.body.slice(0, 200)}…` : note.body}
                      </td>
                      <td>
                        <FollowUpBadge followUpOn={note.followUpOn} isDone={false} />
                      </td>
                      <td className={styles.rowActions}>
                        <button
                          className={styles.linkButton}
                          type="button"
                          disabled={busyNoteId === note.id}
                          onClick={() => markFollowUpDone(note)}
                        >
                          Mark done
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
