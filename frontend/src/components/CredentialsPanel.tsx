"use client";

import { type FormEvent, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";
import { PasswordPrompt, SecretValue, useReveal } from "./SecureReveal";

export type CredentialRow = {
  id: string;
  label: string;
  agency: string | null;
  notes: string | null;
  isActive: boolean;
  lastRevealedAt: string | null;
  updatedAt: string;
  company: { id: string } | null;
  person: { id: string } | null;
};

type About = { value: string; label: string };
type Scope = { companyId: string } | { personId: string } | null;

function scopeValue(scope: Scope) {
  if (!scope) return "";
  return "companyId" in scope ? `company:${scope.companyId}` : `person:${scope.personId}`;
}

export const CREDENTIAL_LABELS = [
  "CRA My Business Account",
  "CRA My Account",
  "CRA corporation access code",
  "CRA web access code (WAC)",
  "Revenu Québec Mon dossier",
  "ClicSÉQUR",
  "Registraire des entreprises (REQ)",
  "Corporations Canada online filing key",
  "CNESST",
  "Online banking",
  "Accounting software",
  "Payroll software",
];

export const CREDENTIAL_AGENCIES = [
  "CRA",
  "Revenu Québec",
  "Registraire des entreprises (REQ)",
  "Corporations Canada",
  "CNESST",
  "Bank",
];

const timestamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

function aboutValue(row: Pick<CredentialRow, "company" | "person">) {
  if (row.company) return `company:${row.company.id}`;
  if (row.person) return `person:${row.person.id}`;
  return "";
}

function aboutBody(value: string) {
  if (value.startsWith("company:")) return { companyId: value.slice(8), personId: null };
  if (value.startsWith("person:")) return { companyId: null, personId: value.slice(7) };
  return { companyId: null, personId: null };
}

function CredentialForm({
  workspaceId,
  credential,
  scope,
  about,
  onSaved,
  onCancel,
}: {
  workspaceId: string;
  credential?: CredentialRow;
  scope: Scope;
  about: About[];
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [label, setLabel] = useState(credential?.label ?? "");
  const [agency, setAgency] = useState(credential?.agency ?? "");
  const [target, setTarget] = useState(
    credential ? aboutValue(credential) : scopeValue(scope),
  );
  const [username, setUsername] = useState("");
  const [clearUsername, setClearUsername] = useState(false);
  const [secret, setSecret] = useState("");
  const [notes, setNotes] = useState(credential?.notes ?? "");
  const [isActive, setIsActive] = useState(credential?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    // On edit, blank username/secret keep the stored values.
    const body: Record<string, unknown> = { label, agency, notes, ...aboutBody(target) };
    if (credential) {
      body.isActive = isActive;
      if (clearUsername) body.username = null;
      else if (username) body.username = username;
      if (secret) body.secret = secret;
    } else {
      body.username = username;
      body.secret = secret;
    }
    try {
      if (credential) {
        await portalApi(`/api/admin/credentials/${credential.id}`, { method: "PATCH", body });
      } else {
        await portalApi(`/api/admin/workspaces/${workspaceId}/credentials`, { method: "POST", body });
      }
      await onSaved(credential ? "Credential saved." : "Credential added.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit} autoComplete="off">
      <h2>{credential ? `Edit ${credential.label}` : "Add credential"}</h2>
      <p className={styles.muted}>
        The username and password are encrypted. Only EzPath admins can reveal them, after
        re-entering their password, and every reveal is logged.
      </p>
      <div className={styles.formGrid}>
        <label className={styles.field} htmlFor={`${idPrefix}-label`}>
          <span>What it’s for *</span>
          <input
            id={`${idPrefix}-label`}
            required
            maxLength={160}
            list={`${idPrefix}-labels`}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <datalist id={`${idPrefix}-labels`}>
            {CREDENTIAL_LABELS.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-agency`}>
          <span>Agency</span>
          <input
            id={`${idPrefix}-agency`}
            maxLength={120}
            list={`${idPrefix}-agencies`}
            value={agency}
            onChange={(e) => setAgency(e.target.value)}
          />
          <datalist id={`${idPrefix}-agencies`}>
            {CREDENTIAL_AGENCIES.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </label>
        {!scope && about.length > 1 && (
          <label className={styles.field} htmlFor={`${idPrefix}-about`}>
            <span>For</span>
            <select id={`${idPrefix}-about`} value={target} onChange={(e) => setTarget(e.target.value)}>
              {about.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={styles.field} htmlFor={`${idPrefix}-username`}>
          <span>Username / user code</span>
          <input
            id={`${idPrefix}-username`}
            maxLength={500}
            autoComplete="off"
            placeholder={credential ? "Leave blank to keep" : ""}
            disabled={clearUsername}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          {credential && (
            <label className={styles.checkboxField}>
              <input type="checkbox" checked={clearUsername} onChange={(e) => setClearUsername(e.target.checked)} />
              <span>Remove the username</span>
            </label>
          )}
        </label>
        <label className={styles.field} htmlFor={`${idPrefix}-secret`}>
          <span>Password or access code{credential ? "" : " *"}</span>
          <input
            id={`${idPrefix}-secret`}
            type="password"
            autoComplete="new-password"
            required={!credential}
            maxLength={2000}
            placeholder={credential ? "Leave blank to keep" : ""}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </label>
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-notes`}>
          <span>Notes</span>
          <textarea
            id={`${idPrefix}-notes`}
            rows={2}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <small className={styles.subtle}>
            Not encrypted. Use for hints like security-question topics, never the answers.
          </small>
        </label>
        {credential && (
          <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active (uncheck when it no longer works)</span>
          </label>
        )}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Encrypting…" : credential ? "Save credential" : "Add credential"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function CredentialItem({
  credential,
  aboutLabel,
  canReveal,
  onEdit,
  onChanged,
}: {
  credential: CredentialRow;
  aboutLabel?: string;
  canReveal: boolean;
  onEdit: () => void;
  onChanged: (message: string) => Promise<void>;
}) {
  const revealer = useReveal<{ username: string | null; secret: string }>(
    `/api/admin/credentials/${credential.id}/reveal`,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/credentials/${credential.id}`, { method: "DELETE" });
      await onChanged(`${credential.label} deleted.`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Couldn’t delete.");
      setBusy(false);
    }
  }

  return (
    <li className={styles.noteItem}>
      <div className={styles.noteMeta}>
        <strong>{credential.label}</strong>
        {credential.agency && <span className={`${styles.badge} ${styles.badgeInfo}`}>{credential.agency}</span>}
        {aboutLabel && <span className={styles.badge}>{aboutLabel}</span>}
        {!credential.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
        <span>
          {credential.lastRevealedAt
            ? `Last revealed ${timestamp.format(new Date(credential.lastRevealedAt))}`
            : "Never revealed"}
        </span>
      </div>
      {credential.notes && <p className={styles.noteBody}>{credential.notes}</p>}
      <div className={styles.noteBody}>
        {revealer.value ? (
          <>
            {revealer.value.username && <SecretValue label="Username" value={revealer.value.username} />}
            <SecretValue label="Password" value={revealer.value.secret} />
          </>
        ) : (
          <span className={styles.masked}>•••••••• (encrypted)</span>
        )}
      </div>
      {revealer.needsPassword && <PasswordPrompt onDone={revealer.reveal} onCancel={revealer.cancelPassword} />}
      <div className={`${styles.rowButtons} ${styles.noteActions}`}>
        {!canReveal ? (
          <span className={styles.subtle}>Ask an administrator to reveal</span>
        ) : revealer.value ? (
          <button className={styles.linkButton} type="button" onClick={revealer.hide}>
            Hide
          </button>
        ) : (
          <button className={styles.linkButton} type="button" disabled={revealer.busy} onClick={revealer.reveal}>
            {revealer.busy ? "Decrypting…" : "Reveal"}
          </button>
        )}
        <button className={styles.linkButton} type="button" onClick={onEdit}>
          Edit
        </button>
        <button className={styles.dangerLink} type="button" onClick={() => setConfirmDelete(true)}>
          Delete
        </button>
      </div>
      {revealer.error && <p className={styles.error}>{revealer.error}</p>}
      {confirmDelete && (
        <div className={styles.inlineConfirm}>
          <span>Delete {credential.label}? This can’t be undone.</span>
          <button className={styles.dangerLink} type="button" disabled={busy} onClick={remove}>
            {busy ? "Deleting…" : "Yes, delete"}
          </button>
          <button className={styles.linkButton} type="button" disabled={busy} onClick={() => setConfirmDelete(false)}>
            Keep
          </button>
          {error && <p className={styles.error}>{error}</p>}
        </div>
      )}
    </li>
  );
}

/** Encrypted agency logins for a client, or for one business with a scope. */
export function CredentialsPanel({
  workspaceId,
  credentials,
  scope,
  about,
  canReveal = true,
  onChanged,
}: {
  workspaceId: string;
  credentials: CredentialRow[];
  scope: Scope;
  about: About[];
  canReveal?: boolean;
  onChanged: (message: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const shown = scope ? credentials.filter((row) => aboutValue(row) === scopeValue(scope)) : credentials;
  const sorted = [...shown].sort((a, b) =>
    a.isActive !== b.isActive ? (a.isActive ? -1 : 1) : a.label.localeCompare(b.label),
  );

  async function changed(message: string) {
    setAdding(false);
    setEditingId(null);
    await onChanged(message);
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
          Add credential
        </button>
      </div>
      {adding && (
        <CredentialForm
          workspaceId={workspaceId}
          scope={scope}
          about={about}
          onSaved={changed}
          onCancel={() => setAdding(false)}
        />
      )}
      {sorted.length === 0 ? (
        !adding && <p className={styles.emptyText}>No credentials stored.</p>
      ) : (
        <ul className={styles.noteList}>
          {sorted.map((credential) =>
            editingId === credential.id ? (
              <li key={credential.id}>
                <CredentialForm
                  workspaceId={workspaceId}
                  credential={credential}
                  scope={scope}
                  about={about}
                  onSaved={changed}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            ) : (
              <CredentialItem
                key={credential.id}
                credential={credential}
                aboutLabel={scope ? undefined : about.find((option) => option.value === aboutValue(credential))?.label}
                canReveal={canReveal}
                onEdit={() => {
                  setAdding(false);
                  setEditingId(credential.id);
                }}
                onChanged={changed}
              />
            ),
          )}
        </ul>
      )}
    </>
  );
}
