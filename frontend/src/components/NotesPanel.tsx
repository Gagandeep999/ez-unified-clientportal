"use client";

import { type FormEvent, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import { dueState, formatDate, todayYmd } from "@/lib/filingCatalog";
import styles from "./portal.module.css";

export type NoteRow = {
  id: string;
  body: string;
  isPinned: boolean;
  followUpOn: string | null;
  isDone: boolean;
  /** Shown to the client on their Home; otherwise EzPath-only. */
  sharedWithClient?: boolean;
  createdAt: string;
  updatedAt: string;
  company: { id: string } | null;
  person: { id: string } | null;
  author: { id: string; email: string; displayName: string };
};

type About = { value: string; label: string };
type Scope = { companyId: string } | { personId: string } | null;

const timestamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

function aboutValue(note: Pick<NoteRow, "company" | "person">) {
  if (note.company) return `company:${note.company.id}`;
  if (note.person) return `person:${note.person.id}`;
  return "";
}

function aboutBody(value: string) {
  if (value.startsWith("company:")) return { companyId: value.slice(8), personId: null };
  if (value.startsWith("person:")) return { companyId: null, personId: value.slice(7) };
  return { companyId: null, personId: null };
}

function scopeValue(scope: Scope) {
  if (!scope) return "";
  return "companyId" in scope ? `company:${scope.companyId}` : `person:${scope.personId}`;
}

function NoteForm({
  workspaceId,
  note,
  scope,
  about,
  onSaved,
  onCancel,
}: {
  workspaceId: string;
  note?: NoteRow;
  scope: Scope;
  about: About[];
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [body, setBody] = useState(note?.body ?? "");
  const [target, setTarget] = useState(note ? aboutValue(note) : scopeValue(scope));
  const [followUpOn, setFollowUpOn] = useState(note?.followUpOn ?? "");
  const [isPinned, setIsPinned] = useState(note?.isPinned ?? false);
  const [sharedWithClient, setSharedWithClient] = useState(note?.sharedWithClient ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const payload = {
      body,
      ...aboutBody(target),
      followUpOn: followUpOn || null,
      isPinned,
      isDone: note?.isDone ?? false,
      sharedWithClient,
    };
    try {
      if (note) {
        await portalApi(`/api/admin/notes/${note.id}`, { method: "PATCH", body: payload });
      } else {
        await portalApi(`/api/admin/workspaces/${workspaceId}/notes`, { method: "POST", body: payload });
      }
      await onSaved(note ? "Note saved." : "Note added.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save the note.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{note ? "Edit note" : "Add note"}</h2>
      <p className={styles.muted}>
        Notes are for EzPath staff unless you tick “Visible to the client”. Clients never see follow-up dates or who
        wrote a note.
      </p>
      <div className={styles.formGrid}>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-body`}>
          <span>Note *</span>
          <textarea
            id={`${idPrefix}-body`}
            rows={4}
            required
            maxLength={10000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        {about.length > 1 && (
          <label className={styles.field} htmlFor={`${idPrefix}-about`}>
            <span>About</span>
            <select id={`${idPrefix}-about`} value={target} onChange={(e) => setTarget(e.target.value)}>
              {about.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={styles.field} htmlFor={`${idPrefix}-follow`}>
          <span>Follow up on</span>
          <input
            id={`${idPrefix}-follow`}
            type="date"
            value={followUpOn}
            onChange={(e) => setFollowUpOn(e.target.value)}
          />
          <small className={styles.subtle}>Optional. Shows on the Deadlines page until marked done.</small>
        </label>
        <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
          <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
          <span>Pin to the top</span>
        </label>
        <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
          <input
            type="checkbox"
            checked={sharedWithClient}
            onChange={(e) => setSharedWithClient(e.target.checked)}
          />
          <span>Visible to the client (shown on their Home{target ? ", to whoever can see who it’s about" : ""})</span>
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : note ? "Save note" : "Add note"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function FollowUpBadge({ followUpOn, isDone }: { followUpOn: string; isDone: boolean }) {
  if (isDone) {
    return <span className={`${styles.badge} ${styles.badgeGood}`}>Follow-up done</span>;
  }
  const state = dueState(followUpOn, todayYmd(), 3);
  const className = state === "overdue" ? styles.badgeDanger : state === "soon" ? styles.badgeWarn : styles.badgeInfo;
  return <span className={`${styles.badge} ${className}`}>Follow up {formatDate(followUpOn)}</span>;
}

/**
 * Staff notes for a client. With a scope, shows and adds notes about that
 * business or person only; without, shows everything with an About label.
 */
export function NotesPanel({
  workspaceId,
  notes,
  scope,
  about,
  onChanged,
}: {
  workspaceId: string;
  notes: NoteRow[];
  scope: Scope;
  /** Choices for "About": general first, then people and businesses. */
  about: About[];
  onChanged: (message: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const scoped = scope ? notes.filter((note) => aboutValue(note) === scopeValue(scope)) : notes;
  const sorted = [...scoped].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
  const labelFor = (note: NoteRow) => about.find((option) => option.value === aboutValue(note))?.label;

  async function changed(message: string) {
    setAdding(false);
    setEditingId(null);
    setDeletingId(null);
    await onChanged(message);
  }

  async function act(note: NoteRow, request: () => Promise<unknown>, message: string) {
    setBusyId(note.id);
    setError("");
    try {
      await request();
      await changed(message);
    } catch (actError) {
      setError(actError instanceof Error ? actError.message : "Couldn’t update the note.");
    } finally {
      setBusyId(null);
    }
  }

  function fullPayload(note: NoteRow, changes: Partial<NoteRow>) {
    const next = { ...note, ...changes };
    return {
      body: next.body,
      ...aboutBody(aboutValue(next)),
      followUpOn: next.followUpOn,
      isPinned: next.isPinned,
      isDone: next.isDone,
      sharedWithClient: next.sharedWithClient ?? false,
    };
  }

  return (
    <>
      <div className={styles.sectionActions}>
        <button
          className={styles.linkButton}
          type="button"
          onClick={() => {
            setEditingId(null);
            setAdding(true);
          }}
        >
          Add note
        </button>
      </div>
      {adding && (
        <NoteForm
          workspaceId={workspaceId}
          scope={scope}
          about={scope ? [] : about}
          onSaved={changed}
          onCancel={() => setAdding(false)}
        />
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {sorted.length === 0 ? (
        !adding && <p className={styles.emptyText}>No notes yet.</p>
      ) : (
        <ul className={styles.noteList}>
          {sorted.map((note) =>
            editingId === note.id ? (
              <li key={note.id}>
                <NoteForm
                  workspaceId={workspaceId}
                  note={note}
                  scope={scope}
                  about={scope ? [] : about}
                  onSaved={changed}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            ) : (
              <li
                key={note.id}
                className={`${styles.noteItem} ${note.isPinned ? styles.notePinned : ""} ${note.isDone ? styles.noteDone : ""}`}
              >
                <div className={styles.noteMeta}>
                  {note.isPinned && <span className={`${styles.badge} ${styles.badgeInfo}`}>Pinned</span>}
                  {note.sharedWithClient && (
                    <span className={`${styles.badge} ${styles.badgeGood}`}>Shared with client</span>
                  )}
                  <strong>{note.author.displayName || note.author.email}</strong>
                  <span>
                    {timestamp.format(new Date(note.createdAt))}
                    {note.updatedAt.slice(0, 16) !== note.createdAt.slice(0, 16) && " (edited)"}
                  </span>
                  {!scope && labelFor(note) && <span className={styles.badge}>{labelFor(note)}</span>}
                  {note.followUpOn && <FollowUpBadge followUpOn={note.followUpOn} isDone={note.isDone} />}
                </div>
                <p className={styles.noteBody}>{note.body}</p>
                <div className={`${styles.rowButtons} ${styles.noteActions}`}>
                  {note.followUpOn && (
                    <button
                      className={styles.linkButton}
                      type="button"
                      disabled={busyId === note.id}
                      onClick={() =>
                        act(
                          note,
                          () => portalApi(`/api/admin/notes/${note.id}`, { method: "PATCH", body: { isDone: !note.isDone } }),
                          note.isDone ? "Follow-up reopened." : "Follow-up done.",
                        )
                      }
                    >
                      {note.isDone ? "Reopen follow-up" : "Mark done"}
                    </button>
                  )}
                  <button
                    className={styles.linkButton}
                    type="button"
                    disabled={busyId === note.id}
                    onClick={() =>
                      act(
                        note,
                        () =>
                          portalApi(`/api/admin/notes/${note.id}`, {
                            method: "PATCH",
                            body: fullPayload(note, { isPinned: !note.isPinned }),
                          }),
                        note.isPinned ? "Note unpinned." : "Note pinned.",
                      )
                    }
                  >
                    {note.isPinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    className={styles.linkButton}
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setEditingId(note.id);
                    }}
                  >
                    Edit
                  </button>
                  <button className={styles.dangerLink} type="button" onClick={() => setDeletingId(note.id)}>
                    Delete
                  </button>
                </div>
                {deletingId === note.id && (
                  <div className={styles.inlineConfirm}>
                    <span>Delete this note? This can’t be undone.</span>
                    <button
                      className={styles.dangerLink}
                      type="button"
                      disabled={busyId === note.id}
                      onClick={() =>
                        act(note, () => portalApi(`/api/admin/notes/${note.id}`, { method: "DELETE" }), "Note deleted.")
                      }
                    >
                      Yes, delete
                    </button>
                    <button className={styles.linkButton} type="button" onClick={() => setDeletingId(null)}>
                      Keep
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </>
  );
}
