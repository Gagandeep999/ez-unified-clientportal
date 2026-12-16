"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { PortalApiError, portalApi, sendInvitationEmail } from "@/lib/api";
import styles from "./portal.module.css";
import { suggestWorkspaceCode } from "./workspaceCode";

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
};

type WorkspaceRow = {
  id: string;
  name: string;
  workspaceCode: string;
  status: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  workspaceMemberships_on_workspace: {
    role: string;
    acceptedAt: string | null;
    user: { id: string; email: string; displayName: string };
  }[];
  workspaceInvitations_on_workspace: Invitation[];
};

type AccessState =
  | { kind: "active"; email: string }
  | { kind: "invited"; email: string; expiresAt: string }
  | { kind: "expired"; email: string }
  | { kind: "cancelled"; email: string }
  | { kind: "none"; email: string | null };

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

function accessState(workspace: WorkspaceRow): AccessState {
  const accepted = workspace.workspaceMemberships_on_workspace.find((m) => m.acceptedAt);
  if (accepted) {
    return { kind: "active", email: accepted.user.email };
  }
  const latest = workspace.workspaceInvitations_on_workspace[0];
  if (!latest) {
    return { kind: "none", email: workspace.contactEmail };
  }
  if (latest.status === "PENDING") {
    return new Date(latest.expiresAt).getTime() > Date.now()
      ? { kind: "invited", email: latest.email, expiresAt: latest.expiresAt }
      : { kind: "expired", email: latest.email };
  }
  if (latest.status === "ACCEPTED") {
    return { kind: "active", email: latest.email };
  }
  return latest.status === "EXPIRED"
    ? { kind: "expired", email: latest.email }
    : { kind: "cancelled", email: latest.email };
}

function AccessBadge({ state }: { state: AccessState }) {
  switch (state.kind) {
    case "active":
      return <span className={`${styles.badge} ${styles.badgeGood}`}>Active</span>;
    case "invited":
      return (
        <span className={`${styles.badge} ${styles.badgeInfo}`}>
          Invited · expires {dateFormat.format(new Date(state.expiresAt))}
        </span>
      );
    case "expired":
      return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite expired</span>;
    case "cancelled":
      return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite cancelled</span>;
    default:
      return <span className={styles.badge}>Not invited</span>;
  }
}

const emptyForm = {
  name: "",
  workspaceCode: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
  role: "CLIENT",
};

export function AdminDashboard({ email }: { email: string }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [codeEdited, setCodeEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendingId, setResendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const result = await portalApi<{ workspaces: WorkspaceRow[] }>("/api/admin/workspaces");
      setWorkspaces(result.workspaces);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t load clients.");
    }
  }, []);

  useEffect(() => {
    // Defer the initial load so state updates happen after the effect runs.
    void Promise.resolve().then(load);
  }, [load]);

  const takenCodes = useMemo(
    () => new Set((workspaces ?? []).map((w) => w.workspaceCode.toUpperCase())),
    [workspaces],
  );

  function updateName(name: string) {
    setForm((current) => ({
      ...current,
      name,
      workspaceCode: codeEdited ? current.workspaceCode : suggestWorkspaceCode(name, takenCodes),
    }));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    const code = form.workspaceCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}$/.test(code)) {
      setFormError("Client code must be exactly 3 letters or digits.");
      return;
    }
    if (takenCodes.has(code)) {
      setFormError(`The client code ${code} is already in use.`);
      return;
    }

    setBusy(true);
    try {
      const created = await portalApi<{ invitationId: string; inviteEmail: string }>(
        "/api/admin/workspaces",
        { method: "POST", body: { ...form, workspaceCode: code } },
      );
      try {
        await sendInvitationEmail(created.inviteEmail, created.invitationId);
        setNotice(`${form.name} was created and an invitation was emailed to ${created.inviteEmail}.`);
      } catch {
        setNotice(
          `${form.name} was created, but the invitation email couldn’t be sent. Use “Resend invite”.`,
        );
      }
      setForm(emptyForm);
      setCodeEdited(false);
      setShowForm(false);
      await load();
    } catch (error) {
      setFormError(
        error instanceof PortalApiError || error instanceof Error
          ? error.message
          : "Couldn’t create the client.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResend(workspace: WorkspaceRow, inviteEmail: string) {
    setNotice("");
    setLoadError("");
    setResendingId(workspace.id);
    try {
      const result = await portalApi<{ invitationId: string; inviteEmail: string }>(
        `/api/admin/workspaces/${workspace.id}/invitations`,
        { method: "POST", body: { email: inviteEmail } },
      );
      await sendInvitationEmail(result.inviteEmail, result.invitationId);
      setNotice(`A new invitation was emailed to ${result.inviteEmail}.`);
      await load();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t resend the invitation.");
    } finally {
      setResendingId(null);
    }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>PLATFORM ADMIN</p>
          <h1 id="welcome-heading" className={styles.title}>Clients</h1>
          <p className={styles.muted}>
            Signed in as <strong>{email}</strong>
          </p>
        </div>
        {!showForm && (
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => {
              setShowForm(true);
              setNotice("");
            }}
          >
            Add client
          </button>
        )}
      </div>

      {notice && (
        <p className={styles.success} role="status">
          {notice}
        </p>
      )}
      {loadError && (
        <p className={styles.error} role="alert">
          {loadError}
        </p>
      )}

      {showForm && (
        <form className={styles.card} onSubmit={handleCreate}>
          <h2>Add a client</h2>
          <p className={styles.muted}>
            Creates the client’s workspace and emails their contact a one-time link to
            set up their account. The link is valid for 7 days.
          </p>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Client name *</span>
              <input
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => updateName(e.target.value)}
                placeholder="Acme Holdings Inc."
              />
            </label>
            <label className={styles.field}>
              <span>Client code * (3 characters)</span>
              <input
                required
                maxLength={3}
                value={form.workspaceCode}
                onChange={(e) => {
                  setCodeEdited(true);
                  setForm({ ...form, workspaceCode: e.target.value.toUpperCase() });
                }}
                className={styles.codeInput}
              />
            </label>
            <label className={styles.field}>
              <span>Contact name</span>
              <input
                maxLength={200}
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Contact email * (receives the invitation)</span>
              <input
                required
                type="email"
                maxLength={254}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Phone</span>
              <input
                type="tel"
                maxLength={40}
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Contact’s portal role</span>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="CLIENT">Client</option>
                <option value="WORKSPACE_ADMIN">Client administrator</option>
              </select>
            </label>
            <label className={`${styles.field} ${styles.fieldWide}`}>
              <span>Address</span>
              <textarea
                rows={2}
                maxLength={500}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </label>
          </div>

          {formError && (
            <p className={styles.error} role="alert">
              {formError}
            </p>
          )}

          <div className={styles.actions}>
            <button className={styles.primaryButton} type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create client and send invite"}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={busy}
              onClick={() => {
                setShowForm(false);
                setFormError("");
                setForm(emptyForm);
                setCodeEdited(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className={styles.card}>
        {workspaces === null && !loadError ? (
          <p className={styles.muted} role="status">Loading clients…</p>
        ) : workspaces && workspaces.length === 0 ? (
          <p className={styles.muted}>No clients yet. Use “Add client” to create the first one.</p>
        ) : workspaces ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Client</th>
                  <th>Contact</th>
                  <th>Portal access</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {workspaces.map((workspace) => {
                  const state = accessState(workspace);
                  const canResend = state.kind !== "active" && state.email;
                  return (
                    <tr key={workspace.id}>
                      <td>
                        <span className={styles.code}>{workspace.workspaceCode}</span>
                      </td>
                      <td>
                        <strong>{workspace.name}</strong>
                        <div className={styles.subtle}>
                          Added {dateFormat.format(new Date(workspace.createdAt))}
                        </div>
                      </td>
                      <td>
                        {state.email ?? "—"}
                        {workspace.contactPhone && (
                          <div className={styles.subtle}>{workspace.contactPhone}</div>
                        )}
                      </td>
                      <td>
                        <AccessBadge state={state} />
                      </td>
                      <td className={styles.rowActions}>
                        {canResend && (
                          <button
                            className={styles.linkButton}
                            type="button"
                            disabled={resendingId !== null}
                            onClick={() => handleResend(workspace, state.email as string)}
                          >
                            {resendingId === workspace.id ? "Sending…" : "Resend invite"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </>
  );
}
