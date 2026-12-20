"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";
import { StatementFormatEditor, type StatementFormatRow } from "./StatementFormatEditor";

type CategorySetRow = { id: string; name: string; description: string | null; items: string[]; isActive: boolean };

function SetForm({
  set,
  onSaved,
  onCancel,
}: {
  set?: CategorySetRow;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [name, setName] = useState(set?.name ?? "");
  const [description, setDescription] = useState(set?.description ?? "");
  const [items, setItems] = useState(set?.items.join("\n") ?? "");
  const [isActive, setIsActive] = useState(set?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portalApi("/api/admin/category-sets", {
        method: "POST",
        body: { id: set?.id, name, description, items: items.split("\n"), isActive },
      });
      await onSaved(`${name} saved.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>{set ? `Edit ${set.name}` : "New category template"}</h2>
      <p className={styles.muted}>
        Copying a template into a business or person gives them their own list; later edits here
        don’t change lists already copied.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-name`}>
          <span>Name *</span>
          <input id={`${idPrefix}-name`} required maxLength={120} placeholder="e.g. Corporation" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-description`}>
          <span>Description</span>
          <input id={`${idPrefix}-description`} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-items`}>
          <span>Categories * (one per line)</span>
          <textarea id={`${idPrefix}-items`} rows={12} required value={items} onChange={(e) => setItems(e.target.value)} />
        </label>
        {set && (
          <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active</span>
          </label>
        )}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save template"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Bank formats and category templates, shared by all clients. */
export function TransactionSettings({ isAdmin }: { isAdmin: boolean }) {
  const [formats, setFormats] = useState<StatementFormatRow[] | null>(null);
  const [sets, setSets] = useState<CategorySetRow[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingFormat, setEditingFormat] = useState<StatementFormatRow | "new" | null>(null);
  const [editingSet, setEditingSet] = useState<CategorySetRow | "new" | null>(null);

  const load = useCallback(async () => {
    try {
      const [formatResult, setResult] = await Promise.all([
        portalApi<{ formats: StatementFormatRow[] }>("/api/admin/statement-formats"),
        portalApi<{ sets: CategorySetRow[] }>("/api/admin/category-sets"),
      ]);
      setFormats(formatResult.formats);
      setSets(setResult.sets);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load the settings.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function saved(message: string) {
    setEditingFormat(null);
    setEditingSet(null);
    setNotice(message);
    await load();
  }

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>EZPATH STAFF</p>
          <h1 id="welcome-heading" className={styles.title}>Transaction settings</h1>
          <p className={styles.muted}>Bank CSV formats and category templates, shared by all clients.</p>
        </div>
      </div>
      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      <section className={styles.section} aria-labelledby="formats-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="formats-heading">Bank formats</h2>
            <p className={styles.subtle}>How to read each bank’s CSV export.</p>
          </div>
          {editingFormat === null && (
            <button className={styles.secondaryButton} type="button" onClick={() => setEditingFormat("new")}>
              New format
            </button>
          )}
        </div>
        {editingFormat !== null && (
          <StatementFormatEditor
            key={editingFormat === "new" ? "new" : editingFormat.id}
            format={editingFormat === "new" ? undefined : editingFormat}
            onSaved={(_, message) => saved(message)}
            onCancel={() => setEditingFormat(null)}
          />
        )}
        <div className={styles.card}>
          {!formats ? (
            <p className={styles.subtle}>Loading…</p>
          ) : formats.length === 0 ? (
            <p className={styles.emptyText}>No formats yet. You can also create one while importing a statement.</p>
          ) : (
            <ul className={styles.plainList}>
              {formats.map((format) => (
                <li key={format.id} className={styles.recentRow}>
                  <span>
                    <strong>{format.name}</strong>{" "}
                    {!format.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
                  </span>
                  <button className={styles.linkButton} type="button" onClick={() => setEditingFormat(format)}>
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="sets-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="sets-heading">Category templates</h2>
            <p className={styles.subtle}>Starting category lists, e.g. Corporation, Sole proprietor, Rental, Personal.</p>
          </div>
          {isAdmin && editingSet === null && (
            <button className={styles.secondaryButton} type="button" onClick={() => setEditingSet("new")}>
              New template
            </button>
          )}
        </div>
        {editingSet !== null && (
          <SetForm
            key={editingSet === "new" ? "new" : editingSet.id}
            set={editingSet === "new" ? undefined : editingSet}
            onSaved={saved}
            onCancel={() => setEditingSet(null)}
          />
        )}
        <div className={styles.card}>
          {!sets ? (
            <p className={styles.subtle}>Loading…</p>
          ) : sets.length === 0 ? (
            <p className={styles.emptyText}>No templates yet.</p>
          ) : (
            <ul className={styles.plainList}>
              {sets.map((set) => (
                <li key={set.id} className={styles.recentRow}>
                  <span>
                    <strong>{set.name}</strong>{" "}
                    <span className={styles.subtle}>
                      {set.items.length} categories{set.description ? ` · ${set.description}` : ""}
                    </span>{" "}
                    {!set.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
                  </span>
                  {isAdmin && (
                    <button className={styles.linkButton} type="button" onClick={() => setEditingSet(set)}>
                      Edit
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
