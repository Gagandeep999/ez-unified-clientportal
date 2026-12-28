"use client";

import { type FormEvent, useCallback, useEffect, useId, useState } from "react";
import { portalApi, sendInvitationEmail } from "@/lib/api";
import { ACCESS_DESCRIPTIONS, ACCESS_LABELS, personName } from "./labels";
import styles from "./portal.module.css";

type Entity = { key: string; label: string };

export type AccessRequestRow = {
  id: string;
  email: string;
  displayName: string | null;
  access: string;
  scope: string[] | null;
  message?: string | null;
  status?: string;
  decisionNote?: string | null;
  createdAt: string;
  requestedBy: { email: string; displayName?: string };
  workspace?: {
    id: string;
    name: string;
    workspaceCode: string;
    people_on_workspace: { id: string; firstName: string; lastName: string; preferredName: string | null }[];
    companies_on_workspace: { id: string; name: string }[];
  };
};

export type MemberRow = {
  userId: string;
  email: string;
  displayName: string;
  role: string;
  access: string;
  scope: string[];
  isActive: boolean;
  acceptedAt: string | null;
  /**
   * Staff view only: for a login not accepted yet, whether an invitation
   * was actually sent. Creating a client makes the login before any email.
   */
  invite?: InviteState;
};

export type InviteState = "invited" | "expired" | "cancelled" | "none";

/** The latest invitation for this email decides what a not-yet-accepted login shows. */
export function inviteStateFor(
  email: string,
  invitations: { email: string; status: string; expiresAt: string; createdAt: string }[],
): InviteState {
  const latest = invitations
    .filter((row) => row.email.toLowerCase() === email.toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!latest) return "none";
  if (latest.status === "PENDING") {
    return new Date(latest.expiresAt).getTime() > Date.now() ? "invited" : "expired";
  }
  if (latest.status === "EXPIRED") return "expired";
  return "cancelled";
}

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });
const norm = (key: string) => key.replace(/-/g, "").toLowerCase();

export function entitiesFor(
  people: { id: string; firstName: string; lastName: string; preferredName: string | null }[],
  companies: { id: string; name: string }[],
): Entity[] {
  return [
    ...people.map((person) => ({ key: `person:${person.id}`, label: `${personName(person)} (personal)` })),
    ...companies.map((company) => ({ key: `company:${company.id}`, label: company.name })),
  ];
}

/** "Everything" or the names of the people/businesses in a scope. */
export function scopeText(scope: string[] | null | undefined, entities: Entity[]) {
  if (!scope || scope.length === 0) return "All people and businesses";
  return scope
    .map((key) => entities.find((entity) => norm(entity.key) === norm(key))?.label ?? "Removed record")
    .join(", ");
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/** Which people and businesses a limited member sees. Empty = all. */
function ScopePicker({
  entities,
  value,
  onChange,
}: {
  entities: Entity[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  if (entities.length === 0) return null;
  return (
    <fieldset className={`${styles.field} ${styles.fieldWide}`}>
      <span>Only for</span>
      <div className={styles.checkboxGroup}>
        {entities.map((entity) => (
          <label key={entity.key} className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={value.some((key) => norm(key) === norm(entity.key))}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, entity.key]
                    : value.filter((key) => norm(key) !== norm(entity.key)),
                )
              }
            />
            <span>{entity.label}</span>
          </label>
        ))}
      </div>
      <small className={styles.subtle}>Leave all unchecked to give access to everyone listed.</small>
    </fieldset>
  );
}

function AccessSelect({
  value,
  onChange,
  allowFull,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  allowFull: boolean;
  id: string;
}) {
  return (
    <label className={styles.field} htmlFor={id}>
      <span>Can see</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(ACCESS_LABELS)
          .filter(([key]) => allowFull || key !== "FULL")
          .map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
      </select>
      <small className={styles.subtle}>{ACCESS_DESCRIPTIONS[value]}</small>
    </label>
  );
}

function StatusBadge({ member }: { member: MemberRow }) {
  if (!member.isActive) return <span className={`${styles.badge} ${styles.badgeMuted}`}>Removed</span>;
  if (!member.acceptedAt) {
    switch (member.invite) {
      case "none":
        return <span className={styles.badge}>Not invited yet</span>;
      case "expired":
        return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite expired</span>;
      case "cancelled":
        return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite cancelled</span>;
      default:
        return <span className={`${styles.badge} ${styles.badgeInfo}`}>Invited</span>;
    }
  }
  return <span className={`${styles.badge} ${styles.badgeGood}`}>Active</span>;
}

const REQUEST_STATUS: Record<string, string> = {
  PENDING: "Waiting for EzPath",
  APPROVED: "Approved, invitation sent",
  DECLINED: "Declined",
  CANCELLED: "Withdrawn",
};

// ---------------------------------------------------------------------------
// Client administrator: who has access, invite someone (EzPath approves)

export function ClientTeamPanel({
  workspaceId,
  currentUserId,
  entities,
}: {
  workspaceId: string;
  currentUserId: string;
  entities: Entity[];
}) {
  const idPrefix = useId();
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [requests, setRequests] = useState<AccessRequestRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [access, setAccess] = useState("VIEW_UPLOAD");
  const [scope, setScope] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ members: MemberRow[]; requests: AccessRequestRow[] }>(
        `/api/workspaces/${workspaceId}/members`,
      );
      setMembers(result.members);
      setRequests(result.requests);
    } catch (loadError) {
      setError(errorText(loadError, "Couldn’t load who has access."));
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/workspaces/${workspaceId}/access-requests`, {
        method: "POST",
        body: { email, displayName, access, scope, message },
      });
      setShowForm(false);
      setEmail("");
      setDisplayName("");
      setScope([]);
      setMessage("");
      setNotice("Request sent to EzPath. We’ll email them an invitation once it’s approved.");
      await load();
    } catch (submitError) {
      setError(errorText(submitError, "Couldn’t send the request."));
    } finally {
      setBusy(false);
    }
  }

  async function act(path: string, message: string) {
    setBusy(true);
    setError("");
    try {
      await portalApi(path, { method: "DELETE" });
      setRemovingId(null);
      setNotice(message);
      await load();
    } catch (actError) {
      setError(errorText(actError, "Couldn’t update access."));
    } finally {
      setBusy(false);
    }
  }

  const pending = requests.filter((row) => row.status === "PENDING");
  const past = requests.filter((row) => row.status !== "PENDING").slice(0, 5);

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h2>People with access</h2>
        {!showForm && (
          <button className={styles.secondaryButton} type="button" onClick={() => setShowForm(true)}>
            Invite someone
          </button>
        )}
      </div>
      <p className={styles.muted}>
        Give a spouse, family member or bookkeeper their own login. EzPath reviews every request
        before an invitation is sent.
      </p>
      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {showForm && (
        <form onSubmit={submit} autoComplete="off">
          <div className={styles.formGrid}>
            <label className={styles.field} htmlFor={`${idPrefix}-email`}>
              <span>Email *</span>
              <input id={`${idPrefix}-email`} type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className={styles.field} htmlFor={`${idPrefix}-name`}>
              <span>Name</span>
              <input id={`${idPrefix}-name`} maxLength={200} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <AccessSelect id={`${idPrefix}-access`} value={access} onChange={setAccess} allowFull={false} />
            {access !== "UPLOAD_ONLY" && <ScopePicker entities={entities} value={scope} onChange={setScope} />}
            <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-message`}>
              <span>Note for EzPath</span>
              <textarea
                id={`${idPrefix}-message`}
                rows={2}
                maxLength={1000}
                placeholder="e.g. My bookkeeper, for the business only"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          </div>
          <div className={styles.actions}>
            <button className={styles.primaryButton} type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send request to EzPath"}
            </button>
            <button className={styles.secondaryButton} type="button" disabled={busy} onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {members === null ? (
        <p className={styles.subtle}>Loading…</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Person</th>
                <th>Can see</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {members
                .filter((member) => member.isActive)
                .map((member) => (
                  <tr key={member.userId}>
                    <td>
                      <strong>{member.displayName && member.displayName !== member.email ? member.displayName : member.email}</strong>
                      <div className={styles.subtle}>
                        {member.email}
                        {member.role === "WORKSPACE_ADMIN" && " · Administrator"}
                        {member.userId === currentUserId && " · You"}
                      </div>
                    </td>
                    <td>
                      {ACCESS_LABELS[member.access] ?? member.access}
                      {member.access !== "UPLOAD_ONLY" && (
                        <div className={styles.subtle}>{scopeText(member.scope, entities)}</div>
                      )}
                    </td>
                    <td>
                      <StatusBadge member={member} />
                    </td>
                    <td className={styles.rowActions}>
                      {member.userId !== currentUserId && member.role !== "WORKSPACE_ADMIN" && (
                        <button className={styles.dangerLink} type="button" onClick={() => setRemovingId(member.userId)}>
                          Remove
                        </button>
                      )}
                      {removingId === member.userId && (
                        <div className={styles.inlineConfirm}>
                          <span>Remove {member.email}? They lose access right away.</span>
                          <button
                            className={styles.dangerLink}
                            type="button"
                            disabled={busy}
                            onClick={() => act(`/api/workspaces/${workspaceId}/members/${member.userId}`, `${member.email} no longer has access.`)}
                          >
                            Yes, remove
                          </button>
                          <button className={styles.linkButton} type="button" onClick={() => setRemovingId(null)}>
                            Keep
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              {pending.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.displayName ?? row.email}</strong>
                    <div className={styles.subtle}>{row.email}</div>
                  </td>
                  <td>
                    {ACCESS_LABELS[row.access] ?? row.access}
                    {row.access !== "UPLOAD_ONLY" && <div className={styles.subtle}>{scopeText(row.scope, entities)}</div>}
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>{REQUEST_STATUS.PENDING}</span>
                  </td>
                  <td className={styles.rowActions}>
                    <button
                      className={styles.linkButton}
                      type="button"
                      disabled={busy}
                      onClick={() => act(`/api/workspaces/${workspaceId}/access-requests/${row.id}`, "Request withdrawn.")}
                    >
                      Withdraw
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {past.length > 0 && (
        <ul className={styles.historyList}>
          {past.map((row) => (
            <li key={row.id}>
              <span>{row.email}</span>
              <span className={styles.subtle}>
                {REQUEST_STATUS[row.status ?? ""] ?? row.status} · {dateFormat.format(new Date(row.createdAt))}
                {row.decisionNote && ` · ${row.decisionNote}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// EzPath: approve or decline requests

export function AccessRequestsList({
  requests,
  entitiesByWorkspace,
  showClient,
  onChanged,
}: {
  requests: AccessRequestRow[];
  /** For requests without an embedded workspace (client page). */
  entitiesByWorkspace?: Entity[];
  showClient: boolean;
  onChanged: (message: string) => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function decide(row: AccessRequestRow, action: "approve" | "decline") {
    setBusyId(row.id);
    setError("");
    try {
      const result = await portalApi<{ invitationId?: string; email?: string }>(
        `/api/admin/access-requests/${row.id}`,
        { method: "POST", body: action === "approve" ? { action } : { action, note } },
      );
      if (action === "approve" && result.invitationId && result.email) {
        try {
          await sendInvitationEmail(result.invitationId);
        } catch {
          await onChanged(`Approved, but the email to ${row.email} didn’t send. Use Resend on the client’s Portal access.`);
          return;
        }
      }
      setDecliningId(null);
      setNote("");
      await onChanged(action === "approve" ? `Approved. Invitation emailed to ${row.email}.` : "Request declined.");
    } catch (decideError) {
      setError(errorText(decideError, "Couldn’t update the request."));
    } finally {
      setBusyId(null);
    }
  }

  if (requests.length === 0) return null;
  return (
    <>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <ul className={styles.noteList}>
        {requests.map((row) => {
          const entities = row.workspace
            ? entitiesFor(row.workspace.people_on_workspace, row.workspace.companies_on_workspace)
            : (entitiesByWorkspace ?? []);
          return (
            <li key={row.id} className={styles.noteItem}>
              <div className={styles.noteMeta}>
                {showClient && row.workspace && <strong>{row.workspace.name}</strong>}
                <span>
                  Requested by {row.requestedBy.email} · {dateFormat.format(new Date(row.createdAt))}
                </span>
              </div>
              <p className={styles.noteBody}>
                Give <strong>{row.displayName ? `${row.displayName} (${row.email})` : row.email}</strong> access to{" "}
                <strong>{ACCESS_LABELS[row.access] ?? row.access}</strong>
                {row.access !== "UPLOAD_ONLY" && ` · ${scopeText(row.scope, entities)}`}
                {row.message && (
                  <>
                    <br />
                    <span className={styles.subtle}>“{row.message}”</span>
                  </>
                )}
              </p>
              <div className={`${styles.rowButtons} ${styles.noteActions}`}>
                <button className={styles.linkButton} type="button" disabled={busyId === row.id} onClick={() => decide(row, "approve")}>
                  {busyId === row.id ? "Working…" : "Approve and send invitation"}
                </button>
                <button className={styles.dangerLink} type="button" disabled={busyId === row.id} onClick={() => setDecliningId(row.id)}>
                  Decline
                </button>
              </div>
              {decliningId === row.id && (
                <div className={styles.inlineConfirm}>
                  <input
                    className={styles.statusSelect}
                    placeholder="Reason (shown to the client)"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <button className={styles.dangerLink} type="button" disabled={busyId === row.id} onClick={() => decide(row, "decline")}>
                    Decline request
                  </button>
                  <button className={styles.linkButton} type="button" onClick={() => setDecliningId(null)}>
                    Cancel
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ---------------------------------------------------------------------------
// EzPath: everyone with access to one client

export function AdminMembersPanel({
  workspaceId,
  contactEmail,
  members,
  entities,
  readOnly = false,
  onChanged,
}: {
  workspaceId: string;
  contactEmail: string | null;
  members: MemberRow[];
  entities: Entity[];
  /** Managers see who has access but can't change it. */
  readOnly?: boolean;
  onChanged: (message: string) => Promise<void>;
}) {
  const idPrefix = useId();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [role, setRole] = useState("CLIENT");
  const [access, setAccess] = useState("FULL");
  const [scope, setScope] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviting, setInviting] = useState(false);
  const [invite, setInvite] = useState({ email: "", displayName: "", role: "CLIENT", access: "VIEW_UPLOAD", scope: [] as string[] });

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const isAdministrator = invite.role === "WORKSPACE_ADMIN";
      const result = await portalApi<{ invitationId: string; email: string }>(`/api/admin/workspaces/${workspaceId}/members`, {
        method: "POST",
        body: {
          email: invite.email.trim(),
          displayName: invite.displayName.trim() || null,
          role: invite.role,
          access: isAdministrator ? "FULL" : invite.access,
          scope: isAdministrator || invite.access === "UPLOAD_ONLY" ? [] : invite.scope,
        },
      });
      setInviting(false);
      setInvite({ email: "", displayName: "", role: "CLIENT", access: "VIEW_UPLOAD", scope: [] });
      try {
        await sendInvitationEmail(result.invitationId);
        await onChanged(`Invitation emailed to ${result.email}. It’s valid for 7 days.`);
      } catch {
        await onChanged(`${result.email} was invited, but the email didn’t send. Use “Resend invite”.`);
      }
    } catch (inviteError) {
      setError(errorText(inviteError, "Couldn’t send the invitation."));
    } finally {
      setBusy(false);
    }
  }

  async function resend(member: MemberRow) {
    setBusy(true);
    setError("");
    try {
      const result = await portalApi<{ invitationId: string; inviteEmail: string }>(
        `/api/admin/workspaces/${workspaceId}/invitations`,
        { method: "POST", body: { email: member.email } },
      );
      await sendInvitationEmail(result.invitationId);
      await onChanged(`A new invitation was emailed to ${result.inviteEmail}.`);
    } catch (resendError) {
      setError(errorText(resendError, "Couldn’t send the invitation."));
    } finally {
      setBusy(false);
    }
  }

  async function update(member: MemberRow, body: Record<string, unknown>, message: string) {
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/workspaces/${workspaceId}/members/${member.userId}`, { method: "PATCH", body });
      setEditingId(null);
      await onChanged(message);
    } catch (updateError) {
      setError(errorText(updateError, "Couldn’t update access."));
    } finally {
      setBusy(false);
    }
  }

  function startEdit(member: MemberRow) {
    setEditingId(member.userId);
    setRole(member.role);
    setAccess(member.access);
    setScope(member.scope);
    setError("");
  }

  const inviteForm = readOnly ? null : inviting ? (
    <form className={styles.card} onSubmit={sendInvite}>
      <h3 className={styles.panelHeading}>Invite someone to this client</h3>
      <p className={styles.muted}>
        They get the EzPath invitation email and choose their own password. Nothing else needs approving.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-invite-email`}>
          <span>Email *</span>
          <input
            id={`${idPrefix}-invite-email`}
            type="email"
            required
            maxLength={320}
            value={invite.email}
            onChange={(e) => setInvite({ ...invite, email: e.target.value })}
          />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-invite-name`}>
          <span>Name</span>
          <input
            id={`${idPrefix}-invite-name`}
            maxLength={200}
            placeholder="Used to greet them in the email"
            value={invite.displayName}
            onChange={(e) => setInvite({ ...invite, displayName: e.target.value })}
          />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-invite-role`}>
          <span>Role</span>
          <select
            id={`${idPrefix}-invite-role`}
            value={invite.role}
            onChange={(e) => setInvite({ ...invite, role: e.target.value })}
          >
            <option value="CLIENT">Client</option>
            <option value="WORKSPACE_ADMIN">Client administrator (sees everything, manages access)</option>
          </select>
        </label>
        {invite.role !== "WORKSPACE_ADMIN" && (
          <AccessSelect
            id={`${idPrefix}-invite-access`}
            value={invite.access}
            onChange={(value) => setInvite({ ...invite, access: value })}
            allowFull
          />
        )}
        {invite.role !== "WORKSPACE_ADMIN" && invite.access !== "UPLOAD_ONLY" && (
          <ScopePicker entities={entities} value={invite.scope} onChange={(value) => setInvite({ ...invite, scope: value })} />
        )}
      </div>
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send invitation"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={() => setInviting(false)}>
          Cancel
        </button>
      </div>
    </form>
  ) : (
    <div className={styles.sectionActions}>
      <button className={styles.linkButton} type="button" onClick={() => setInviting(true)}>
        + Invite someone
      </button>
    </div>
  );

  if (members.length === 0) {
    return (
      <>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <p className={styles.muted}>Nobody has access yet.</p>
        {inviteForm}
      </>
    );
  }
  return (
    <>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Login</th>
              <th>Can see</th>
              <th>Status</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.userId}>
                <td>
                  <strong>{member.email}</strong>
                  <div className={styles.subtle}>
                    {member.role === "WORKSPACE_ADMIN" ? "Client administrator" : "Client"}
                    {contactEmail && member.email.toLowerCase() === contactEmail.toLowerCase() && " · Main contact"}
                  </div>
                </td>
                <td>
                  {ACCESS_LABELS[member.access] ?? member.access}
                  {member.access !== "UPLOAD_ONLY" && <div className={styles.subtle}>{scopeText(member.scope, entities)}</div>}
                </td>
                <td>
                  <StatusBadge member={member} />
                </td>
                <td className={styles.rowActions}>
                  {!readOnly && (
                  <div className={styles.rowButtons}>
                    {member.isActive && !member.acceptedAt && (
                      <button className={styles.linkButton} type="button" disabled={busy} onClick={() => void resend(member)}>
                        {member.invite === "none" ? "Send invite" : "Resend invite"}
                      </button>
                    )}
                    {member.isActive && (
                      <button className={styles.linkButton} type="button" onClick={() => startEdit(member)}>
                        Change access
                      </button>
                    )}
                    {member.isActive ? (
                      <button
                        className={styles.dangerLink}
                        type="button"
                        disabled={busy}
                        onClick={() => update(member, { isActive: false }, `${member.email} removed from this client.`)}
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        className={styles.linkButton}
                        type="button"
                        disabled={busy}
                        onClick={() => update(member, { isActive: true }, `${member.email} has access again.`)}
                      >
                        Restore
                      </button>
                    )}
                  </div>
                  )}
                  {editingId === member.userId && (
                    <div className={styles.card}>
                      <div className={styles.formGrid}>
                        <label className={styles.field} htmlFor={`${idPrefix}-role`}>
                          <span>Role</span>
                          <select
                            id={`${idPrefix}-role`}
                            value={role}
                            onChange={(e) => {
                              setRole(e.target.value);
                              if (e.target.value === "WORKSPACE_ADMIN") {
                                setAccess("FULL");
                                setScope([]);
                              }
                            }}
                          >
                            <option value="CLIENT">Client</option>
                            <option value="WORKSPACE_ADMIN">Client administrator (can request invites)</option>
                          </select>
                        </label>
                        {role !== "WORKSPACE_ADMIN" && (
                          <AccessSelect id={`${idPrefix}-access`} value={access} onChange={setAccess} allowFull />
                        )}
                        {role !== "WORKSPACE_ADMIN" && access !== "UPLOAD_ONLY" && (
                          <ScopePicker entities={entities} value={scope} onChange={setScope} />
                        )}
                      </div>
                      <div className={styles.actions}>
                        <button
                          className={styles.primaryButton}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            update(
                              member,
                              { role, access: role === "WORKSPACE_ADMIN" ? "FULL" : access, scope: access === "UPLOAD_ONLY" ? [] : scope },
                              "Access updated.",
                            )
                          }
                        >
                          Save access
                        </button>
                        <button className={styles.secondaryButton} type="button" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {inviteForm}
    </>
  );
}
