"use client";

import { type FormEvent, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import { COMPANY_ROLE_LABELS, personName } from "./labels";
import styles from "./portal.module.css";

export type CompanyRoleRow = {
  id: string;
  role: string;
  title: string | null;
  ownershipPercent: number | null;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
  person: { id: string };
};

type PersonOption = { id: string; firstName: string; lastName: string; preferredName: string | null };

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function RoleForm({
  companyId,
  people,
  role,
  presetPersonId,
  onSaved,
  onCancel,
  onAddPerson,
}: {
  companyId: string;
  people: PersonOption[];
  role?: CompanyRoleRow;
  presetPersonId?: string;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
  onAddPerson: () => void;
}) {
  const idPrefix = useId();
  const [personId, setPersonId] = useState(role?.person.id ?? presetPersonId ?? "");
  const [kind, setKind] = useState(role?.role ?? "SHAREHOLDER");
  const [title, setTitle] = useState(role?.title ?? "");
  const [ownershipPercent, setOwnershipPercent] = useState(role?.ownershipPercent?.toString() ?? "");
  const [startDate, setStartDate] = useState(role?.startDate ?? "");
  const [endDate, setEndDate] = useState(role?.endDate ?? "");
  const [notes, setNotes] = useState(role?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      personId,
      role: kind,
      title: title || null,
      ownershipPercent: kind === "SHAREHOLDER" || kind === "PARTNER" ? ownershipPercent || null : null,
      startDate: startDate || null,
      endDate: endDate || null,
      notes: notes || null,
    };
    try {
      if (role) await portalApi(`/api/admin/company-roles/${role.id}`, { method: "PATCH", body });
      else await portalApi(`/api/admin/companies/${companyId}/roles`, { method: "POST", body });
      await onSaved(role ? "Role saved." : "Role added.");
    } catch (saveError) {
      setError(errorText(saveError, "Couldn’t save."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.keyForm} onSubmit={submit}>
      <div className={styles.keyFormGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-person`}>
          <span>Person *</span>
          <select id={`${idPrefix}-person`} required value={personId} onChange={(e) => setPersonId(e.target.value)}>
            <option value="">Choose…</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {personName(person)}
              </option>
            ))}
          </select>
          <button className={styles.linkButton} type="button" onClick={onAddPerson}>
            + Add someone new
          </button>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-role`}>
          <span>Role *</span>
          <select id={`${idPrefix}-role`} value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(COMPANY_ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {(kind === "SHAREHOLDER" || kind === "PARTNER") && (
          <label className={styles.field} htmlFor={`${idPrefix}-percent`}>
            <span>Ownership %</span>
            <input
              id={`${idPrefix}-percent`}
              type="number"
              min={0.01}
              max={100}
              step={0.01}
              value={ownershipPercent}
              onChange={(e) => setOwnershipPercent(e.target.value)}
            />
          </label>
        )}
        <label className={styles.field} htmlFor={`${idPrefix}-title`}>
          <span>Title</span>
          <input
            id={`${idPrefix}-title`}
            maxLength={80}
            list={`${idPrefix}-titles`}
            placeholder="e.g. President"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <datalist id={`${idPrefix}-titles`}>
            {["President", "Vice-President", "Secretary", "Treasurer", "CEO", "Chair"].map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-start`}>
          <span>Since</span>
          <input id={`${idPrefix}-start`} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-end`}>
          <span>Until</span>
          <input id={`${idPrefix}-end`} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <small className={styles.subtle}>Leave blank while they still hold the role.</small>
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-notes`}>
          <span>Notes</span>
          <input id={`${idPrefix}-notes`} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={`${styles.rowButtons} ${styles.noteActions}`}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Saving…" : role ? "Save" : "Add"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Owners & directors of one business. */
export function CompanyRolesPanel({
  companyId,
  roles,
  people,
  legacyOwnerId,
  onChanged,
  onAddPerson,
}: {
  companyId: string;
  roles: CompanyRoleRow[];
  people: PersonOption[];
  /** The business's older single "Owner", offered as a shareholder. */
  legacyOwnerId: string | null;
  onChanged: (message: string) => Promise<void>;
  onAddPerson: () => void;
}) {
  const [adding, setAdding] = useState<{ personId?: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameOf = (id: string) => {
    const person = people.find((row) => row.id === id);
    return person ? personName(person) : "Removed person";
  };
  const current = roles.filter((role) => !role.endDate);
  const past = roles.filter((role) => role.endDate);
  const totalOwnership = current.reduce((sum, role) => sum + (role.ownershipPercent ?? 0), 0);
  const suggestOwner = legacyOwnerId && !roles.some((role) => role.person.id === legacyOwnerId);

  async function changed(message: string) {
    setAdding(null);
    setEditingId(null);
    setConfirmId(null);
    await onChanged(message);
  }

  async function remove(role: CompanyRoleRow) {
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/company-roles/${role.id}`, { method: "DELETE" });
      await changed("Role removed.");
    } catch (removeError) {
      setError(errorText(removeError, "Couldn’t remove."));
    } finally {
      setBusy(false);
    }
  }

  const renderRows = (rows: CompanyRoleRow[]) =>
    rows.map((role) =>
      editingId === role.id ? (
        <tr key={role.id}>
          <td colSpan={5}>
            <RoleForm
              companyId={companyId}
              people={people}
              role={role}
              onSaved={changed}
              onCancel={() => setEditingId(null)}
              onAddPerson={onAddPerson}
            />
          </td>
        </tr>
      ) : (
        <tr key={role.id} className={role.endDate ? styles.rowMuted : ""}>
          <td>
            <strong>{nameOf(role.person.id)}</strong>
            {role.notes && <div className={styles.subtle}>{role.notes}</div>}
          </td>
          <td>
            {COMPANY_ROLE_LABELS[role.role] ?? role.role}
            {role.title && <div className={styles.subtle}>{role.title}</div>}
          </td>
          <td>{role.ownershipPercent !== null ? `${role.ownershipPercent}%` : "—"}</td>
          <td className={styles.subtle}>
            {role.startDate ?? "—"}
            {role.endDate && ` → ${role.endDate}`}
          </td>
          <td className={styles.rowActions}>
            <div className={styles.rowButtons}>
              <button
                className={styles.linkButton}
                type="button"
                onClick={() => {
                  setAdding(null);
                  setEditingId(role.id);
                }}
              >
                Edit
              </button>
              <button className={styles.dangerLink} type="button" onClick={() => setConfirmId(role.id)}>
                Remove
              </button>
            </div>
            {confirmId === role.id && (
              <div className={styles.inlineConfirm}>
                <span>Remove this role? To keep the history, edit it and set “Until” instead.</span>
                <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => remove(role)}>
                  Yes, remove
                </button>
                <button className={styles.linkButton} type="button" onClick={() => setConfirmId(null)}>
                  Keep
                </button>
              </div>
            )}
          </td>
        </tr>
      ),
    );

  return (
    <>
      <p className={styles.subtle}>
        Shareholders, directors, officers and signing authorities. Add the person under People
        first; they don’t need to be a personal tax client.
      </p>
      {suggestOwner && (
        <div className={styles.archivedBanner}>
          <span>{nameOf(legacyOwnerId!)} is set as this business’s owner. Add them as a shareholder?</span>
          <button className={styles.linkButton} type="button" onClick={() => setAdding({ personId: legacyOwnerId! })}>
            Add as shareholder
          </button>
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {roles.length === 0 && !adding ? (
        <p className={styles.emptyText}>No owners or directors recorded yet.</p>
      ) : (
        roles.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Ownership</th>
                  <th>Since</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {renderRows(current)}
                {renderRows(past)}
              </tbody>
            </table>
          </div>
        )
      )}
      {current.some((role) => role.ownershipPercent !== null) && (
        <p className={totalOwnership > 100.001 ? styles.error : styles.subtle}>
          Total current ownership: {Math.round(totalOwnership * 100) / 100}%
          {totalOwnership > 100.001 && " — more than 100%, check the percentages."}
        </p>
      )}
      {adding ? (
        <RoleForm
          companyId={companyId}
          people={people}
          presetPersonId={adding.personId}
          onSaved={changed}
          onCancel={() => setAdding(null)}
          onAddPerson={onAddPerson}
        />
      ) : (
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={() => {
            setEditingId(null);
            setAdding({});
          }}
        >
          Add owner or director
        </button>
      )}
    </>
  );
}
