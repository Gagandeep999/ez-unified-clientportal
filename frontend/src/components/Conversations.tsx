"use client";

import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";

export type ConversationSummary = {
  id: string;
  subject: string;
  status: "OPEN" | "WAITING_ON_CLIENT" | "CLOSED";
  lastMessageAt: string;
  about: { kind: "company" | "person"; id: string; name: string } | null;
  unread: boolean;
  lastFromClient: boolean;
  workspace?: { id: string; name: string; workspaceCode: string };
};

type Message = {
  id: string;
  kind: "MESSAGE" | "INTERNAL_NOTE";
  body: string;
  createdAt: string;
  author: { name: string; fromStaff: boolean; isMe: boolean; email?: string };
};

type AboutOption = { value: string; label: string };

const POLL_MS = 30_000;
const when = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

export function statusLabel(status: ConversationSummary["status"], forStaff: boolean) {
  if (status === "WAITING_ON_CLIENT") return forStaff ? "Waiting on client" : "Waiting for your reply";
  return status === "CLOSED" ? "Closed" : "Open";
}

export function StatusBadge({ status, forStaff }: { status: ConversationSummary["status"]; forStaff: boolean }) {
  const tone =
    status === "WAITING_ON_CLIENT" ? styles.badgeWarn : status === "CLOSED" ? styles.badgeMuted : styles.badgeInfo;
  return <span className={`${styles.badge} ${tone}`}>{statusLabel(status, forStaff)}</span>;
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function aboutBody(value: string) {
  if (value.startsWith("company:")) return { companyId: value.slice(8), personId: null };
  if (value.startsWith("person:")) return { companyId: null, personId: value.slice(7) };
  return { companyId: null, personId: null };
}

function readHashConversation() {
  return new URLSearchParams(window.location.hash.slice(1)).get("conversation");
}

function writeHashConversation(id: string | null) {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (id) params.set("conversation", id);
  else params.delete("conversation");
  const hash = params.toString();
  window.history.replaceState(null, "", hash ? `#${hash}` : window.location.pathname + window.location.search);
}

/** One list row: subject, who it's about, status, when, unread dot. */
export function ConversationRow({
  conversation,
  forStaff,
  onOpen,
  showClient = false,
}: {
  conversation: ConversationSummary;
  forStaff: boolean;
  onOpen: () => void;
  showClient?: boolean;
}) {
  return (
    <li>
      <button type="button" className={`${styles.threadRow} ${conversation.unread ? styles.threadUnread : ""}`} onClick={onOpen}>
        <span className={styles.threadDot} aria-hidden="true" />
        <span className={styles.threadText}>
          <strong>{conversation.subject}</strong>
          <span className={styles.subtle}>
            {[showClient ? conversation.workspace?.name : "", conversation.about?.name, when.format(new Date(conversation.lastMessageAt))]
              .filter(Boolean)
              .join(" · ")}
            {conversation.unread && <span className={styles.srOnly}> · unread</span>}
          </span>
        </span>
        <StatusBadge status={conversation.status} forStaff={forStaff} />
      </button>
    </li>
  );
}

/** A conversation's messages, reply box and (for EzPath) status. Refreshes every 30 seconds. */
export function ConversationThread({
  workspaceId,
  conversationId,
  onBack,
  onChanged,
  backLabel = "All conversations",
}: {
  workspaceId: string;
  conversationId: string;
  onBack: () => void;
  onChanged?: () => void;
  backLabel?: string;
}) {
  const idPrefix = useId();
  const [data, setData] = useState<{
    conversation: { id: string; subject: string; status: ConversationSummary["status"] };
    messages: Message[];
    isStaff: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const base = `/api/workspaces/${workspaceId}/conversations/${conversationId}`;

  const load = useCallback(async () => {
    try {
      const result = await portalApi<NonNullable<typeof data>>(base);
      setData(result);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Couldn’t load the conversation."));
    }
  }, [base]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const count = data?.messages.length ?? 0;
  useEffect(() => {
    if (count > 0) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await portalApi(base, { method: "POST", body: { body: text, internal } });
      setText("");
      setInternal(false);
      await load();
      onChanged?.();
    } catch (sendError) {
      setError(errorText(sendError, "Couldn’t send the message."));
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: string) {
    setBusy(true);
    setError("");
    try {
      await portalApi(base, { method: "PATCH", body: { status } });
      await load();
      onChanged?.();
    } catch (statusError) {
      setError(errorText(statusError, "Couldn’t change the status."));
    } finally {
      setBusy(false);
    }
  }

  const isStaff = data?.isStaff ?? false;
  return (
    <div className={styles.thread}>
      <button className={styles.backLink} type="button" onClick={onBack}>
        ← {backLabel}
      </button>
      {!data ? (
        error ? <p className={styles.error} role="alert">{error}</p> : <p className={styles.muted} role="status">Loading…</p>
      ) : (
        <>
          <div className={styles.threadHeader}>
            <h2>{data.conversation.subject}</h2>
            {isStaff ? (
              <label className={styles.inlineField} htmlFor={`${idPrefix}-status`}>
                <span>Status</span>
                <select
                  id={`${idPrefix}-status`}
                  value={data.conversation.status}
                  disabled={busy}
                  onChange={(e) => void changeStatus(e.target.value)}
                >
                  <option value="OPEN">Open</option>
                  <option value="WAITING_ON_CLIENT">Waiting on client</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </label>
            ) : (
              <StatusBadge status={data.conversation.status} forStaff={false} />
            )}
          </div>
          <ol className={styles.messageList}>
            {data.messages.map((message) => (
              <li
                key={message.id}
                className={`${styles.message} ${message.author.isMe ? styles.messageMine : ""} ${
                  message.kind === "INTERNAL_NOTE" ? styles.messageInternal : ""
                }`}
              >
                <div className={styles.messageMeta}>
                  <strong>{message.author.isMe ? "You" : message.author.name}</strong>
                  {message.author.fromStaff && !message.author.isMe && !isStaff && <span> · EzPath</span>}
                  {isStaff && !message.author.fromStaff && <span> · Client</span>}
                  <span> · {when.format(new Date(message.createdAt))}</span>
                  {message.kind === "INTERNAL_NOTE" && (
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>EzPath only</span>
                  )}
                </div>
                <p className={styles.messageBody}>{message.body}</p>
              </li>
            ))}
          </ol>
          <div ref={bottom} />
          {error && <p className={styles.error} role="alert">{error}</p>}
          {data.conversation.status === "CLOSED" && (
            <p className={styles.muted} role="note">
              {isStaff
                ? "This conversation is closed. Sending a message reopens it; an internal note keeps it closed."
                : "This conversation is closed. Sending a message reopens it and lets EzPath know."}
            </p>
          )}
          <form className={styles.replyBox} onSubmit={send}>
            <label className={styles.srOnly} htmlFor={`${idPrefix}-reply`}>
              Your message
            </label>
            <textarea
              id={`${idPrefix}-reply`}
              rows={3}
              maxLength={10000}
              placeholder={internal ? "Internal note: only EzPath sees this" : "Write a message…"}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className={styles.replyActions}>
              {isStaff && (
                <label className={styles.checkboxField}>
                  <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                  <span>Internal note (EzPath only)</span>
                </label>
              )}
              <button className={`${styles.primaryButton} ${styles.compactButton}`} type="submit" disabled={busy || !text.trim()}>
                {busy ? "Sending…" : internal ? "Add note" : "Send"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

function NewConversationForm({
  workspaceId,
  about,
  isStaff,
  onCreated,
  onCancel,
}: {
  workspaceId: string;
  about: AboutOption[];
  isStaff: boolean;
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [subject, setSubject] = useState("");
  const [target, setTarget] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await portalApi<{ id: string }>(`/api/workspaces/${workspaceId}/conversations`, {
        method: "POST",
        body: { subject, body, ...aboutBody(target) },
      });
      onCreated(result.id);
    } catch (createError) {
      setError(errorText(createError, "Couldn’t start the conversation."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>New conversation</h2>
      <p className={styles.muted}>
        {isStaff
          ? "The client sees it on their Messages tab. It starts as “Waiting on client”."
          : "Ask EzPath anything. We’ll reply here."}
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-subject`}>
          <span>Subject *</span>
          <input
            id={`${idPrefix}-subject`}
            required
            maxLength={200}
            placeholder="e.g. 2026 taxes: missing slips"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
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
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-body`}>
          <span>Message *</span>
          <textarea id={`${idPrefix}-body`} rows={4} required maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * One client's conversations: the list (with a New conversation button) or
 * one open thread. Used on the client's Messages tab and EzPath's client page.
 */
export function ConversationsPanel({
  workspaceId,
  about,
  readOnly = false,
  onUnreadChange,
}: {
  workspaceId: string;
  /** "About" choices for a new conversation; first is "the client in general". */
  about: AboutOption[];
  /** Demo login: can read but not start conversations. */
  readOnly?: boolean;
  onUnreadChange?: (count: number) => void;
}) {
  const [list, setList] = useState<{ conversations: ConversationSummary[]; isStaff: boolean } | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [filter, setFilter] = useState<"active" | "all">("active");
  // Kept in a ref so a new callback each render doesn't restart loading.
  const unreadCallback = useRef(onUnreadChange);
  useEffect(() => {
    unreadCallback.current = onUnreadChange;
  }, [onUnreadChange]);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ conversations: ConversationSummary[]; isStaff: boolean }>(
        `/api/workspaces/${workspaceId}/conversations`,
      );
      setList(result);
      unreadCallback.current?.(result.conversations.filter((row) => row.unread).length);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Couldn’t load conversations."));
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setOpenId(readHashConversation());
      return load();
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS * 2);
    return () => window.clearInterval(timer);
  }, [load]);

  function open(id: string | null) {
    setOpenId(id);
    setStarting(false);
    writeHashConversation(id);
  }

  if (openId) {
    return (
      <ConversationThread
        workspaceId={workspaceId}
        conversationId={openId}
        onBack={() => {
          open(null);
          void load();
        }}
        onChanged={() => void load()}
      />
    );
  }

  const isStaff = list?.isStaff ?? false;
  const rows = (list?.conversations ?? []).filter((row) => filter === "all" || row.status !== "CLOSED");
  const closedCount = (list?.conversations ?? []).filter((row) => row.status === "CLOSED").length;
  return (
    <div>
      {starting ? (
        <NewConversationForm
          workspaceId={workspaceId}
          about={about}
          isStaff={isStaff}
          onCreated={(id) => {
            void load();
            open(id);
          }}
          onCancel={() => setStarting(false)}
        />
      ) : (
        <div className={styles.sectionActions}>
          {!readOnly && (
            <button className={styles.linkButton} type="button" onClick={() => setStarting(true)}>
              + New conversation
            </button>
          )}
          {closedCount > 0 && (
            <button className={styles.linkButton} type="button" onClick={() => setFilter(filter === "all" ? "active" : "all")}>
              {filter === "all" ? "Hide closed" : `Show closed (${closedCount})`}
            </button>
          )}
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!list ? (
        !error && <p className={styles.muted} role="status">Loading…</p>
      ) : rows.length === 0 ? (
        <p className={styles.emptyText}>
          {isStaff
            ? "No conversations yet. Start one to ask the client something or keep a thread on a topic."
            : "No messages yet. Start a conversation to ask EzPath a question."}
        </p>
      ) : (
        <ul className={styles.threadList}>
          {rows.map((row) => (
            <ConversationRow key={row.id} conversation={row} forStaff={isStaff} onOpen={() => open(row.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
