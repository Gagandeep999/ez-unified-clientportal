"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { daysBetween, dueText, periodLabel, todayYmd, WORK_STATUS_LABELS } from "@/lib/filingCatalog";
import type { ConversationSummary } from "./Conversations";
import { personName } from "./labels";
import styles from "./portal.module.css";

type NamedPerson = { id: string; firstName: string; lastName: string; preferredName: string | null };

export type OpenFiling = {
  id: string;
  reportName: string;
  frequency: string;
  nextPeriodEnd: string;
  nextDueDate: string;
  status: string;
  workspace: { id: string; name: string; status?: string };
  company: { id: string; name: string } | null;
  person: NamedPerson | null;
};

export type DocumentToReview = {
  id: string;
  createdAt: string;
  workspace: { id: string; name: string };
};

export type OpenFollowUp = {
  id: string;
  body: string;
  followUpOn: string;
  workspace: { id: string; name: string };
  company: { id: string; name: string } | null;
  person: NamedPerson | null;
};

type Tone = "danger" | "warn" | "info";

type Item = {
  key: string;
  tone: Tone;
  sortDate: string;
  badge: string;
  client: string;
  about?: string;
  problem: ReactNode;
  action: ReactNode;
};

const TONE_ORDER: Record<Tone, number> = { danger: 0, warn: 1, info: 2 };
const TONE_CLASS: Record<Tone, string> = {
  danger: styles.badgeDanger,
  warn: styles.badgeWarn,
  info: styles.badgeInfo,
};

/** Filings due within this many days show up when nobody has started them. */
const SOON_DAYS = 7;
const SHOWN = 6;

function aboutLabel(row: { company: { name: string } | null; person: NamedPerson | null }) {
  return row.company?.name ?? (row.person ? personName(row.person) : undefined);
}

function filingHref(filing: OpenFiling) {
  const view = filing.company ? `company=${filing.company.id}` : filing.person ? `person=${filing.person.id}` : "";
  return `/clients/${filing.workspace.id}#${view ? `${view}&` : ""}tab=filings`;
}

/**
 * Everything that needs a decision now, across clients, in one list with an
 * action on each row (instead of counts on buttons that are easy to ignore).
 */
export function AttentionCard({
  filings,
  documents,
  followUps,
  accessRequestCount,
  messages = [],
  onFollowUpDone,
}: {
  filings: OpenFiling[];
  documents: DocumentToReview[];
  followUps: OpenFollowUp[];
  accessRequestCount: number;
  /** Staff inbox rows; client replies not yet read show here. */
  messages?: ConversationSummary[];
  onFollowUpDone: (note: OpenFollowUp) => Promise<void>;
}) {
  const [showAll, setShowAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const today = todayYmd();
  const items: Item[] = [];

  for (const filing of filings) {
    if (filing.status === "DEFERRED") continue;
    const days = daysBetween(today, filing.nextDueDate);
    const overdue = days < 0;
    const unstarted = filing.status === "NOT_STARTED" || filing.status === "WAITING_ON_CLIENT";
    if (!overdue && !(days <= SOON_DAYS && unstarted)) continue;
    items.push({
      key: `filing:${filing.id}`,
      tone: overdue ? "danger" : "warn",
      sortDate: filing.nextDueDate,
      badge: dueText(filing.nextDueDate, today),
      client: filing.workspace.name,
      about: aboutLabel(filing),
      problem: (
        <>
          {filing.reportName} · {periodLabel(filing.frequency, filing.nextPeriodEnd)}
          {WORK_STATUS_LABELS[filing.status] && (
            <span className={styles.subtle}> · {WORK_STATUS_LABELS[filing.status]}</span>
          )}
        </>
      ),
      action: (
        <Link className={styles.linkButton} href={filingHref(filing)}>
          Open filing
        </Link>
      ),
    });
  }

  for (const note of followUps) {
    if (note.followUpOn > today) continue;
    const late = note.followUpOn < today;
    items.push({
      key: `note:${note.id}`,
      tone: late ? "danger" : "warn",
      sortDate: note.followUpOn,
      badge: late ? `Follow-up ${-daysBetween(today, note.followUpOn)}d late` : "Follow up today",
      client: note.workspace.name,
      about: aboutLabel(note),
      problem: note.body.length > 110 ? `${note.body.slice(0, 110)}…` : note.body,
      action: (
        <span className={styles.attentionActions}>
          <button
            className={styles.linkButton}
            type="button"
            disabled={busyId !== null}
            onClick={async () => {
              setBusyId(note.id);
              try {
                await onFollowUpDone(note);
              } finally {
                setBusyId(null);
              }
            }}
          >
            {busyId === note.id ? "Saving…" : "Mark done"}
          </button>
          <Link className={styles.linkButton} href={`/clients/${note.workspace.id}#tab=notes`}>
            Open
          </Link>
        </span>
      ),
    });
  }

  const byClient = new Map<string, { name: string; count: number; oldest: string }>();
  for (const document of documents) {
    const current = byClient.get(document.workspace.id);
    const day = document.createdAt.slice(0, 10);
    byClient.set(document.workspace.id, {
      name: document.workspace.name,
      count: (current?.count ?? 0) + 1,
      oldest: current && current.oldest < day ? current.oldest : day,
    });
  }
  for (const [workspaceId, group] of byClient) {
    const waited = daysBetween(group.oldest, today);
    items.push({
      key: `docs:${workspaceId}`,
      // Files waiting over a week stop being routine.
      tone: waited > 7 ? "warn" : "info",
      sortDate: group.oldest,
      badge: `${group.count} to label`,
      client: group.name,
      problem: (
        <>
          {group.count} new document{group.count === 1 ? "" : "s"} to label
          <span className={styles.subtle}>
            {" "}· oldest {waited === 0 ? "today" : waited === 1 ? "yesterday" : `${waited} days ago`}
          </span>
        </>
      ),
      action: (
        <Link className={styles.linkButton} href="/inbox">
          Label
        </Link>
      ),
    });
  }

  for (const conversation of messages) {
    if (!conversation.unread || !conversation.lastFromClient || !conversation.workspace) continue;
    items.push({
      key: `message:${conversation.id}`,
      tone: "warn",
      sortDate: conversation.lastMessageAt.slice(0, 10),
      badge: "New message",
      client: conversation.workspace.name,
      about: conversation.about?.name,
      problem: conversation.subject,
      action: (
        <Link
          className={styles.linkButton}
          href={`/clients/${conversation.workspace.id}#tab=conversations&conversation=${conversation.id}`}
        >
          Reply
        </Link>
      ),
    });
  }

  if (accessRequestCount > 0) {
    items.push({
      key: "access-requests",
      tone: "warn",
      sortDate: today,
      badge: "Approval",
      client: `${accessRequestCount} access request${accessRequestCount === 1 ? "" : "s"}`,
      problem: "Clients asking to give someone else a login.",
      action: (
        <a className={styles.linkButton} href="#access-requests">
          Review
        </a>
      ),
    });
  }

  items.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone] || a.sortDate.localeCompare(b.sortDate));
  const shown = showAll ? items : items.slice(0, SHOWN);

  return (
    <div className={`${styles.card} ${items.some((item) => item.tone === "danger") ? styles.attentionCard : ""}`}>
      <div className={styles.attentionHeader}>
        <h2>Needs attention{items.length > 0 ? ` (${items.length})` : ""}</h2>
        <span className={styles.rowButtons}>
          <Link className={styles.linkButton} href="/deadlines">All deadlines</Link>
          <Link className={styles.linkButton} href="/inbox">To review</Link>
        </span>
      </div>
      {items.length === 0 ? (
        <p className={styles.muted}>All caught up: nothing overdue, no follow-ups due and nothing to label.</p>
      ) : (
        <>
          <ul className={styles.attentionList}>
            {shown.map((item) => (
              <li key={item.key}>
                <span className={`${styles.badge} ${TONE_CLASS[item.tone]}`}>{item.badge}</span>
                <span className={styles.attentionText}>
                  <strong>{item.client}</strong>
                  {item.about && item.about !== item.client && (
                    <span className={styles.subtle}> · {item.about}</span>
                  )}
                  <span className={styles.attentionProblem}>{item.problem}</span>
                </span>
                <span className={styles.attentionAction}>{item.action}</span>
              </li>
            ))}
          </ul>
          {items.length > SHOWN && (
            <button className={styles.linkButton} type="button" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
