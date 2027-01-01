"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@/lib/api";
import { type ConversationSummary, ConversationRow, ConversationThread } from "./Conversations";
import styles from "./portal.module.css";

type Filter = "unread" | "waiting" | "open";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "unread", label: "New from clients" },
  { value: "open", label: "All open" },
  { value: "waiting", label: "Waiting on client" },
];

/** EzPath's conversations across clients (open and waiting). */
export function ConversationInbox() {
  const [rows, setRows] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("open");
  const [open, setOpen] = useState<ConversationSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ conversations: ConversationSummary[] }>("/api/admin/conversations");
      setRows(result.conversations);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn’t load conversations.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const unreadCount = (rows ?? []).filter((row) => row.unread && row.lastFromClient).length;
  const shown = (rows ?? []).filter((row) =>
    filter === "unread" ? row.unread && row.lastFromClient : filter === "waiting" ? row.status === "WAITING_ON_CLIENT" : true,
  );

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>EZPATH STAFF</p>
          <h1 id="welcome-heading" className={styles.title}>Messages</h1>
          <p className={styles.muted}>Open conversations with every client. Start one from a client’s page, under Conversations.</p>
        </div>
      </div>
      {open?.workspace ? (
        <div className={styles.card}>
          <p className={styles.subtle}>
            <Link href={`/clients/${open.workspace.id}#tab=conversations&conversation=${open.id}`}>{open.workspace.name}</Link>
          </p>
          <ConversationThread
            workspaceId={open.workspace.id}
            conversationId={open.id}
            backLabel="All messages"
            onBack={() => {
              setOpen(null);
              void load();
            }}
            onChanged={() => void load()}
          />
        </div>
      ) : (
        <div className={styles.card}>
          <div className={styles.rowButtons} role="tablist" aria-label="Show">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={filter === option.value}
                className={`${styles.filterChip} ${filter === option.value ? styles.filterChipActive : ""}`}
                onClick={() => setFilter(option.value)}
              >
                {option.label}
                {option.value === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
              </button>
            ))}
          </div>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {!rows ? (
            !error && <p className={styles.muted} role="status">Loading…</p>
          ) : shown.length === 0 ? (
            <p className={styles.emptyText}>
              {filter === "unread" ? "No new messages from clients." : "Nothing here."}
            </p>
          ) : (
            <ul className={styles.threadList}>
              {shown.map((row) => (
                <ConversationRow key={row.id} conversation={row} forStaff showClient onOpen={() => setOpen(row)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
