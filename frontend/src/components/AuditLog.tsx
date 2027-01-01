"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";

type AuditEvent = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { id: string; email: string; displayName: string; platformRole: string } | null;
  workspace: { id: string; name: string; workspaceCode: string } | null;
  /** Imported file or document name, when the entry is about one. */
  detail?: string | null;
};

const ACTION_LABELS: Record<string, string> = {
  "workspace.create": "Created client",
  "workspace.update": "Edited client",
  "workspace.delete": "Deleted client",
  "workspace.archive": "Archived client",
  "workspace.reactivate": "Reactivated client",
  "contact.replace": "Changed contact email",
  "invitation.reissue": "Sent invitation",
  "invitation.replace": "Sent invitation to new email",
  "invitation.cancel": "Cancelled invitation",
  "invitation.accept": "Accepted invitation",
  "user.deactivate": "Deactivated login",
  "user.reactivate": "Reactivated login",
  "member.invite": "Invited someone",
  "conversation.create": "Started a conversation",
  "conversation.status": "Changed a conversation’s status",
  "member.update": "Changed someone’s access",
  "member.remove": "Removed someone’s access",
  "member.restore": "Restored someone’s access",
  "access_request.create": "Asked to invite someone",
  "access_request.cancel": "Withdrew an invite request",
  "access_request.approve": "Approved an invite request",
  "access_request.decline": "Declined an invite request",
  "person.create": "Added filer",
  "person.update": "Edited filer",
  "person.delete": "Deleted filer",
  "person.pii.update": "Changed SIN / date of birth",
  "person.pii.reveal": "Revealed SIN / date of birth",
  "company.create": "Added business",
  "company.update": "Edited business",
  "company.delete": "Deleted business",
  "company_role.create": "Added owner or director",
  "company_role.update": "Edited owner or director",
  "company_role.delete": "Removed owner or director",
  "registration.create": "Added registration",
  "registration.update": "Edited registration",
  "registration.delete": "Deleted registration",
  "authorization.create": "Added authorization",
  "authorization.update": "Edited authorization",
  "authorization.delete": "Deleted authorization",
  "credential.create": "Added credential",
  "credential.update": "Edited credential",
  "credential.delete": "Deleted credential",
  "credential.reveal": "Revealed credential",
  "document.upload": "Uploaded document",
  "document.file": "Organized document",
  "document.view": "Viewed document",
  "document.download": "Downloaded document",
  "document.export": "Downloaded ZIP",
  "document.delete": "Removed document",
  "ledger.import": "Imported a statement",
  "ledger.import.delete": "Undid an import",
  "ledger.delete": "Deleted transactions",
  "ledger.export": "Exported transactions",
  "statement.move": "Moved a statement to Transactions",
  "sage.file.create": "Created an IMP file for Sage",
  "sage.file.download": "Downloaded an IMP file",
  "sage.file.imported": "Marked an IMP file as imported into Sage",
  "sage.file.unlocked": "Unlocked a statement that was in Sage",
  "format.create": "Added a bank format",
  "format.update": "Edited a bank format",
  "category_set.save": "Saved a category template",
  "filing.create": "Added filing",
  "filing.update": "Edited filing",
  "filing.status": "Changed filing status",
  "filing.record": "Closed filing period",
  "filing.undo": "Reopened filing period",
  "filing.delete": "Deleted filing",
  "note.create": "Added note",
  "note.update": "Edited note",
  "note.done": "Updated follow-up",
  "note.delete": "Deleted note",
  "learning.create": "Added learning note",
  "learning.update": "Edited learning note",
  "learning.delete": "Deleted learning note",
  "staff.create": "Added manager",
  "staff.update": "Edited manager",
  "staff.join": "Manager accepted invitation",
  "staff.assign": "Assigned manager to client",
  "staff.unassign": "Removed manager from client",
  "staff.deactivate": "Deactivated manager",
  "staff.reactivate": "Reactivated manager",
};

/** Sensitive actions get highlighted. */
const SENSITIVE = new Set([
  "credential.reveal",
  "person.pii.reveal",
  "workspace.delete",
  "workspace.archive",
  "member.remove",
  "user.deactivate",
  "access_request.approve",
  "staff.create",
  "staff.assign",
  "staff.deactivate",
]);

const PAGE = 50;

const timestamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

/** Who did what and when, for one client or everyone. */
export function AuditLog({ workspaceId }: { workspaceId?: string }) {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [who, setWho] = useState("");
  const [onlySensitive, setOnlySensitive] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    try {
      const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : "";
      const result = await portalApi<{ events: AuditEvent[] }>(`/api/admin/audit${query}`);
      setEvents(result.events);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load the activity.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const people = useMemo(
    () => [...new Set((events ?? []).map((event) => event.actor?.email).filter((email): email is string => Boolean(email)))].sort(),
    [events],
  );

  const visible = (events ?? []).filter((event) => {
    if (who && event.actor?.email !== who) return false;
    if (onlySensitive && !SENSITIVE.has(event.action)) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [ACTION_LABELS[event.action] ?? event.action, event.detail, event.workspace?.name, event.workspace?.workspaceCode, event.actor?.email]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(term);
  });

  if (error) return <p className={styles.error} role="alert">{error}</p>;
  return (
    <>
      <div className={styles.libraryToolbar}>
        <label className={styles.inlineField}>
          <span>Who</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Everyone</option>
            {people.map((email) => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.inlineField}>
          <input type="checkbox" checked={onlySensitive} onChange={(e) => setOnlySensitive(e.target.checked)} />
          <span>Sensitive only</span>
        </label>
        <label className={styles.inlineField}>
          <span>Search</span>
          <input className={styles.statusSelect} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>
      {!events ? (
        <p className={styles.muted} role="status">Loading…</p>
      ) : visible.length === 0 ? (
        <p className={styles.emptyText}>No activity matches.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>What</th>
                {!workspaceId && <th>Client</th>}
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, shown).map((event) => (
                <tr key={event.id}>
                  <td className={styles.subtle}>{timestamp.format(new Date(event.createdAt))}</td>
                  <td>
                    {event.actor ? event.actor.email : "System"}
                    {event.actor && (
                      <div className={styles.subtle}>{event.actor.platformRole === "CLIENT" ? "Client" : "EzPath"}</div>
                    )}
                  </td>
                  <td>
                    {SENSITIVE.has(event.action) ? (
                      <span className={`${styles.badge} ${styles.badgeWarn}`}>{ACTION_LABELS[event.action] ?? event.action}</span>
                    ) : (
                      (ACTION_LABELS[event.action] ?? event.action)
                    )}
                    {event.detail && <div className={`${styles.subtle} ${styles.fileName}`}>{event.detail}</div>}
                  </td>
                  {!workspaceId && (
                    <td>
                      {event.workspace ? <Link href={`/clients/${event.workspace.id}`}>{event.workspace.name}</Link> : "—"}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {visible.length > shown && (
        <button className={styles.secondaryButton} type="button" onClick={() => setShown(shown + PAGE)}>
          Show more ({visible.length - shown} left)
        </button>
      )}
      <p className={styles.subtle}>
        Showing {Math.min(shown, visible.length)} of the latest {events?.length ?? 0} events.
      </p>
    </>
  );
}

/** Full-page wrapper for /audit. */
export function AuditPage() {
  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>PLATFORM ADMIN</p>
          <h1 id="welcome-heading" className={styles.title}>Activity log</h1>
          <p className={styles.muted}>Who did what and when, across all clients. Entries can’t be edited or deleted.</p>
        </div>
      </div>
      <AuditLog />
    </>
  );
}
