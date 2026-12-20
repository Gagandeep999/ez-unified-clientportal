"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useId, useState } from "react";
import { portalApi, sendStaffInvitationEmail } from "@/lib/api";
import styles from "./portal.module.css";

type StaffRow = {
  id: string;
  email: string;
  displayName: string;
  platformRole: "PLATFORM_ADMIN" | "MANAGER";
  isActive: boolean;
  canRevealSecrets: boolean;
  staffJoinedAt: string | null;
  staffAssignments_on_user: { workspace: { id: string; name: string; workspaceCode: string } }[];
};

type ClientOption = { id: string; name: string; workspaceCode: string };

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function ClientPicker({
  clients,
  value,
  onChange,
}: {
  clients: ClientOption[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [filter, setFilter] = useState("");
  const shown = clients.filter((client) =>
    `${client.name} ${client.workspaceCode}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <fieldset className={`${styles.field} ${styles.fieldWide}`}>
      <span>Clients they work on ({value.length})</span>
      {clients.length > 8 && (
        <input placeholder="Filter clients" value={filter} onChange={(e) => setFilter(e.target.value)} />
      )}
      <div className={styles.checkboxGroup}>
        {shown.map((client) => (
          <label key={client.id} className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={value.includes(client.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, client.id] : value.filter((id) => id !== client.id))
              }
            />
            <span>
              {client.name} <span className={styles.code}>{client.workspaceCode}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function StaffForm({
  clients,
  staff,
  onSaved,
  onCancel,
}: {
  clients: ClientOption[];
  staff?: StaffRow;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState(staff?.displayName ?? "");
  const [canRevealSecrets, setCanRevealSecrets] = useState(staff?.canRevealSecrets ?? false);
  const [workspaceIds, setWorkspaceIds] = useState<string[]>(
    staff?.staffAssignments_on_user.map((row) => row.workspace.id) ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (staff) {
        await portalApi(`/api/admin/staff/${staff.id}`, {
          method: "PATCH",
          body: { displayName, canRevealSecrets, workspaceIds },
        });
        await onSaved(`${displayName} updated.`);
      } else {
        const result = await portalApi<{ email: string }>("/api/admin/staff", {
          method: "POST",
          body: { email, displayName, canRevealSecrets, workspaceIds },
        });
        try {
          await sendStaffInvitationEmail(result.email);
          await onSaved(`${displayName} added. Their sign-in link is on its way to ${result.email}.`);
        } catch {
          await onSaved(`${displayName} added, but the email didn’t send. Use “Resend invite”.`);
        }
      }
    } catch (saveError) {
      setError(errorText(saveError, "Couldn’t save."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit} autoComplete="off">
      <h2>{staff ? `Edit ${staff.displayName}` : "Add a manager"}</h2>
      <p className={styles.muted}>
        Managers work on the clients you choose: people, businesses, filings, notes and documents.
        They can’t add or delete clients, manage client logins or staff.
      </p>
      <div className={styles.formGrid}>
        {!staff && (
          <label className={styles.field} htmlFor={`${idPrefix}-email`}>
            <span>Email *</span>
            <input id={`${idPrefix}-email`} type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        <label className={styles.field} htmlFor={`${idPrefix}-name`}>
          <span>Name *</span>
          <input id={`${idPrefix}-name`} required maxLength={200} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
          <input type="checkbox" checked={canRevealSecrets} onChange={(e) => setCanRevealSecrets(e.target.checked)} />
          <span>Can reveal credentials and SIN / date of birth (for their clients, logged every time)</span>
        </label>
        <ClientPicker clients={clients} value={workspaceIds} onChange={setWorkspaceIds} />
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : staff ? "Save" : "Add and send invite"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Platform admins manage EzPath staff and which clients managers work on. */
export function StaffManager({ currentUserId }: { currentUserId: string }) {
  const [staff, setStaff] = useState<StaffRow[] | null>(null);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [staffResult, clientResult] = await Promise.all([
        portalApi<{ staff: StaffRow[] }>("/api/admin/staff"),
        portalApi<{ workspaces: ClientOption[] }>("/api/admin/workspaces"),
      ]);
      setStaff(staffResult.staff);
      setClients(clientResult.workspaces);
      setError("");
    } catch (loadError) {
      setError(errorText(loadError, "Couldn’t load staff."));
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function changed(message: string) {
    setAdding(false);
    setEditingId(null);
    setConfirmId(null);
    setNotice(message);
    await load();
  }

  async function setActive(row: StaffRow, isActive: boolean) {
    setBusyId(row.id);
    setError("");
    try {
      await portalApi(`/api/admin/staff/${row.id}`, { method: "PATCH", body: { isActive } });
      await changed(isActive ? `${row.displayName} can sign in again.` : `${row.displayName} was deactivated and signed out.`);
    } catch (actError) {
      setError(errorText(actError, "Couldn’t update."));
    } finally {
      setBusyId(null);
    }
  }

  async function resend(row: StaffRow) {
    setBusyId(row.id);
    setError("");
    try {
      await sendStaffInvitationEmail(row.email);
      setNotice(`A new sign-in link is on its way to ${row.email}.`);
    } catch {
      setError("Couldn’t send the email. Try again in a few minutes.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>PLATFORM ADMIN</p>
          <h1 id="welcome-heading" className={styles.title}>Staff</h1>
          <p className={styles.muted}>Your team and the clients each manager works on.</p>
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
            Add a manager
          </button>
        )}
      </div>
      {notice && <p className={styles.success} role="status">{notice}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {adding && <StaffForm clients={clients} onSaved={changed} onCancel={() => setAdding(false)} />}

      {!staff ? (
        <p className={styles.muted} role="status">Loading…</p>
      ) : (
        <div className={styles.card}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Clients</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {staff.map((row) => {
                  const isManager = row.platformRole === "MANAGER";
                  if (editingId === row.id) {
                    return (
                      <tr key={row.id}>
                        <td colSpan={5}>
                          <StaffForm clients={clients} staff={row} onSaved={changed} onCancel={() => setEditingId(null)} />
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.displayName}</strong>
                        <div className={styles.subtle}>
                          {row.email}
                          {row.id === currentUserId && " · You"}
                        </div>
                      </td>
                      <td>
                        {isManager ? "Manager" : "Administrator"}
                        {isManager && row.canRevealSecrets && <div className={styles.subtle}>Can reveal secrets</div>}
                      </td>
                      <td>
                        {!isManager
                          ? "All clients"
                          : row.staffAssignments_on_user.length === 0
                            ? "None yet"
                            : row.staffAssignments_on_user.map((assignment) => assignment.workspace.name).join(", ")}
                      </td>
                      <td>
                        {!row.isActive ? (
                          <span className={`${styles.badge} ${styles.badgeMuted}`}>Deactivated</span>
                        ) : isManager && !row.staffJoinedAt ? (
                          <span className={`${styles.badge} ${styles.badgeInfo}`}>Invited</span>
                        ) : (
                          <span className={`${styles.badge} ${styles.badgeGood}`}>Active</span>
                        )}
                      </td>
                      <td className={styles.rowActions}>
                        {isManager && (
                          <div className={styles.rowButtons}>
                            <button
                              className={styles.linkButton}
                              type="button"
                              onClick={() => {
                                setAdding(false);
                                setEditingId(row.id);
                              }}
                            >
                              Edit
                            </button>
                            {row.isActive && !row.staffJoinedAt && (
                              <button className={styles.linkButton} type="button" disabled={busyId === row.id} onClick={() => resend(row)}>
                                Resend invite
                              </button>
                            )}
                            {row.isActive ? (
                              <button className={styles.dangerLink} type="button" onClick={() => setConfirmId(row.id)}>
                                Deactivate
                              </button>
                            ) : (
                              <button className={styles.linkButton} type="button" disabled={busyId === row.id} onClick={() => setActive(row, true)}>
                                Reactivate
                              </button>
                            )}
                          </div>
                        )}
                        {confirmId === row.id && (
                          <div className={styles.inlineConfirm}>
                            <span>Deactivate {row.displayName}? They’re signed out and can’t log in.</span>
                            <button className={styles.dangerLink} type="button" disabled={busyId === row.id} onClick={() => setActive(row, false)}>
                              Yes, deactivate
                            </button>
                            <button className={styles.linkButton} type="button" onClick={() => setConfirmId(null)}>
                              Keep
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
