"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useId, useMemo, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";

type Entry = {
  id: string;
  title: string | null;
  topic: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; email: string; displayName: string };
};

const DEFAULT_TOPICS = [
  "GST/HST & QST",
  "Payroll",
  "Corporate tax",
  "Personal tax",
  "Bookkeeping",
  "Government portals",
  "Procedures",
  "Software",
];

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

function EntryForm({
  entry,
  topics,
  onSaved,
  onCancel,
}: {
  entry?: Entry;
  topics: string[];
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [title, setTitle] = useState(entry?.title ?? "");
  const [topic, setTopic] = useState(entry?.topic ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portalApi(entry ? `/api/admin/learning/${entry.id}` : "/api/admin/learning", {
        method: entry ? "PATCH" : "POST",
        body: { title, topic, body },
      });
      await onSaved(entry ? "Note saved." : "Note added.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save the note.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{entry ? "Edit learning note" : "Add learning note"}</h2>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-title`}>
          <span>Title</span>
          <input id={`${idPrefix}-title`} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-topic`}>
          <span>Topic</span>
          <input
            id={`${idPrefix}-topic`}
            maxLength={80}
            list={`${idPrefix}-topics`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <datalist id={`${idPrefix}-topics`}>
            {topics.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-body`}>
          <span>Note *</span>
          <textarea
            id={`${idPrefix}-body`}
            rows={8}
            required
            maxLength={20000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : entry ? "Save note" : "Add note"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** EzPath's knowledge base: how-tos, rules of thumb and lessons learned. */
export function LearningNotes() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [topicFilter, setTopicFilter] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ entries: Entry[] }>("/api/admin/learning");
      setEntries(result.entries);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load learning notes.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function changed(message: string) {
    setAdding(false);
    setEditingId(null);
    setDeletingId(null);
    setNotice(message);
    await load();
  }

  async function remove(entry: Entry) {
    setBusy(true);
    try {
      await portalApi(`/api/admin/learning/${entry.id}`, { method: "DELETE" });
      await changed("Note deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Couldn’t delete the note.");
    } finally {
      setBusy(false);
    }
  }

  const topics = useMemo(() => {
    const used = (entries ?? []).map((entry) => entry.topic).filter((topic): topic is string => Boolean(topic));
    return [...new Set([...used, ...DEFAULT_TOPICS])].sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const usedTopics = useMemo(
    () => [...new Set((entries ?? []).map((entry) => entry.topic).filter((topic): topic is string => Boolean(topic)))].sort(),
    [entries],
  );

  const visible = (entries ?? []).filter((entry) => {
    if (topicFilter && entry.topic !== topicFilter) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [entry.title, entry.topic, entry.body].filter(Boolean).join(" ").toLowerCase().includes(term);
  });

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>PLATFORM ADMIN</p>
          <h1 id="welcome-heading" className={styles.title}>Learning notes</h1>
          <p className={styles.muted}>
            How-tos, rules of thumb and lessons learned, for you and your team. Never shown to clients.
          </p>
        </div>
        {!adding && (
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => {
              setEditingId(null);
              setNotice("");
              setAdding(true);
            }}
          >
            Add note
          </button>
        )}
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {adding && <EntryForm topics={topics} onSaved={changed} onCancel={() => setAdding(false)} />}

      <div className={styles.libraryToolbar}>
        <label className={styles.inlineField}>
          <span>Topic</span>
          <select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)}>
            <option value="">All topics</option>
            {usedTopics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.inlineField}>
          <span>Search</span>
          <input
            className={styles.statusSelect}
            type="search"
            placeholder="Title or text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {!entries ? (
        <p className={styles.muted} role="status">Loading…</p>
      ) : visible.length === 0 ? (
        <p className={styles.emptyText}>
          {entries.length === 0 ? "No learning notes yet." : "No notes match."}
        </p>
      ) : (
        <ul className={styles.noteList}>
          {visible.map((entry) =>
            editingId === entry.id ? (
              <li key={entry.id}>
                <EntryForm entry={entry} topics={topics} onSaved={changed} onCancel={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={entry.id} className={styles.noteItem}>
                <div className={styles.noteMeta}>
                  {entry.title && <strong>{entry.title}</strong>}
                  {entry.topic && <span className={`${styles.badge} ${styles.badgeInfo}`}>{entry.topic}</span>}
                  <span>
                    {entry.author.displayName || entry.author.email} · updated {dateFormat.format(new Date(entry.updatedAt))}
                  </span>
                </div>
                <p className={styles.noteBody}>{entry.body}</p>
                <div className={`${styles.rowButtons} ${styles.noteActions}`}>
                  <button
                    className={styles.linkButton}
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setEditingId(entry.id);
                    }}
                  >
                    Edit
                  </button>
                  <button className={styles.dangerLink} type="button" onClick={() => setDeletingId(entry.id)}>
                    Delete
                  </button>
                </div>
                {deletingId === entry.id && (
                  <div className={styles.inlineConfirm}>
                    <span>Delete this note? This can’t be undone.</span>
                    <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => remove(entry)}>
                      {busy ? "Deleting…" : "Yes, delete"}
                    </button>
                    <button className={styles.linkButton} type="button" disabled={busy} onClick={() => setDeletingId(null)}>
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
