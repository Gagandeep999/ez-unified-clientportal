"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { PortalApiError, portalApi } from "@/lib/api";
import styles from "./portal.module.css";
import { PasswordPrompt } from "./SecureReveal";

export type CredentialRow = {
  id: string;
  /** The key name, e.g. "ClicSÉQUR business usercode". */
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

export const CREDENTIAL_LABELS = [
  "Corporation key",
  "CRA My Business Account user ID",
  "CRA My Business Account password",
  "CRA My Account user ID",
  "CRA My Account password",
  "CRA web access code (WAC)",
  "ClicSÉQUR business usercode",
  "ClicSÉQUR business password",
  "ClicSÉQUR individual usercode",
  "ClicSÉQUR individual password",
  "Revenu Québec access code",
  "REQ access code",
  "Corporations Canada online filing key",
  "CNESST access code",
];

export const CREDENTIAL_AGENCIES = [
  "Canada Revenue Agency",
  "Revenu Québec",
  "Corporations Canada",
  "Registraire des entreprises (REQ)",
  "CNESST",
  "Bank",
];

/** Revealed values hide themselves after this long. */
const HIDE_AFTER_MS = 60_000;

const timestamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });

function scopeValue(scope: Scope) {
  if (!scope) return "";
  return "companyId" in scope ? `company:${scope.companyId}` : `person:${scope.personId}`;
}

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

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/** Add a key or edit one (a blank value keeps the stored one). */
function KeyForm({
  workspaceId,
  credential,
  scope,
  about,
  onSaved,
  onSavedKeepOpen,
  onCancel,
}: {
  workspaceId: string;
  credential?: CredentialRow;
  scope: Scope;
  about: About[];
  onSaved: (message: string) => Promise<void>;
  /** New keys only: save and leave the form open for the next one. */
  onSavedKeepOpen?: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const idPrefix = useId();
  const [agency, setAgency] = useState(credential?.agency ?? "");
  const [label, setLabel] = useState(credential?.label ?? "");
  const [secret, setSecret] = useState("");
  const [target, setTarget] = useState(credential ? aboutValue(credential) : scopeValue(scope));
  const [notes, setNotes] = useState(credential?.notes ?? "");
  const [isActive, setIsActive] = useState(credential?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Adding several keys for one agency (user ID, password, security
  // answer...) is common: keep the agency and "For", clear the rest.
  const [addAnother, setAddAnother] = useState(false);
  const labelInput = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body: Record<string, unknown> = { label, agency, notes, ...aboutBody(target) };
    if (secret) body.secret = secret;
    if (credential) body.isActive = isActive;
    try {
      if (credential) {
        await portalApi(`/api/admin/credentials/${credential.id}`, { method: "PATCH", body });
      } else {
        await portalApi(`/api/admin/workspaces/${workspaceId}/credentials`, { method: "POST", body });
        if (addAnother && onSavedKeepOpen) {
          await onSavedKeepOpen(`${label} added. Add the next key for ${agency || "this agency"}.`);
          setLabel("");
          setSecret("");
          setNotes("");
          setBusy(false);
          labelInput.current?.focus();
          return;
        }
      }
      await onSaved(credential ? `${label} saved.` : `${label} added.`);
    } catch (saveError) {
      setError(errorText(saveError, "Couldn’t save."));
      setBusy(false);
    }
  }

  return (
    <form className={styles.keyForm} onSubmit={submit} autoComplete="off">
      <div className={styles.keyFormGrid}>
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
        <label className={styles.field} htmlFor={`${idPrefix}-label`}>
          <span>Key name *</span>
          <input
            id={`${idPrefix}-label`}
            ref={labelInput}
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
        <label className={styles.field} htmlFor={`${idPrefix}-secret`}>
          <span>Key value{credential ? "" : " *"}</span>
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
        <label className={`${styles.field} ${styles.fieldWide}`} htmlFor={`${idPrefix}-notes`}>
          <span>Note (not encrypted, optional)</span>
          <input
            id={`${idPrefix}-notes`}
            maxLength={2000}
            placeholder="e.g. renewed March 2026; never put the value here"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {credential && (
          <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active (uncheck when it no longer works)</span>
          </label>
        )}
      </div>
      {!credential && onSavedKeepOpen && (
        <label className={styles.checkboxField}>
          <input type="checkbox" checked={addAnother} onChange={(e) => setAddAnother(e.target.checked)} />
          <span>Add another key for the same agency after this one</span>
        </label>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={`${styles.rowButtons} ${styles.noteActions}`}>
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? "Encrypting…" : credential ? "Save" : "Add"}
        </button>
        <button className={styles.secondaryButton} type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** One row: agency, key name, masked value with Show / Copy. */
function KeyRow({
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
  const [value, setValue] = useState<string | null>(null);
  const [pending, setPending] = useState<"show" | "copy" | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  function hide() {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setValue(null);
  }

  /** Decrypts on the server (audited); shows it or copies it without showing. */
  async function reveal(intent: "show" | "copy") {
    setBusy(true);
    setError("");
    setPending(intent);
    try {
      const result = await portalApi<{ secret: string }>(`/api/admin/credentials/${credential.id}/reveal`, {
        method: "POST",
      });
      setNeedsPassword(false);
      setPending(null);
      if (intent === "copy") {
        await navigator.clipboard.writeText(result.secret);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        setValue(result.secret);
        if (hideTimer.current) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setValue(null), HIDE_AFTER_MS);
      }
    } catch (revealError) {
      if (revealError instanceof PortalApiError && revealError.code === "reauth_required") {
        setNeedsPassword(true);
      } else {
        setPending(null);
        setError(errorText(revealError, "Couldn’t reveal the value."));
      }
    } finally {
      setBusy(false);
    }
  }

  /** Copies the shown value, or fetches it without showing it. */
  async function copy() {
    if (value === null) return reveal("copy");
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await portalApi(`/api/admin/credentials/${credential.id}`, { method: "DELETE" });
      await onChanged(`${credential.label} deleted.`);
    } catch (deleteError) {
      setError(errorText(deleteError, "Couldn’t delete."));
      setBusy(false);
    }
  }

  return (
    <tr className={credential.isActive ? "" : styles.rowMuted}>
      <td>
        {credential.agency ?? "—"}
        {aboutLabel && <div className={styles.subtle}>{aboutLabel}</div>}
      </td>
      <td>
        <strong>{credential.label}</strong>
        {!credential.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}> Inactive</span>}
        {credential.notes && <div className={styles.subtle}>{credential.notes}</div>}
      </td>
      <td>
        <div className={styles.keyValueCell}>
          <code className={value === null ? styles.masked : styles.keyValue}>{value ?? "••••••••"}</code>
          {canReveal ? (
            <>
              {value === null ? (
                <button className={styles.secondaryButton} type="button" disabled={busy} onClick={() => reveal("show")}>
                  {busy && pending === "show" ? "…" : "Show"}
                </button>
              ) : (
                <button className={styles.secondaryButton} type="button" onClick={hide}>
                  Hide
                </button>
              )}
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={busy}
                onClick={() => void copy()}
              >
                {copied ? "Copied" : busy && pending === "copy" ? "…" : "Copy"}
              </button>
            </>
          ) : (
            <span className={styles.subtle}>Ask an administrator</span>
          )}
        </div>
        {needsPassword && (
          <PasswordPrompt
            onDone={() => void reveal(pending ?? "show")}
            onCancel={() => {
              setNeedsPassword(false);
              setPending(null);
            }}
          />
        )}
        {error && <p className={styles.error}>{error}</p>}
        <div className={styles.subtle}>
          {credential.lastRevealedAt ? `Last revealed ${timestamp.format(new Date(credential.lastRevealedAt))}` : "Never revealed"}
        </div>
      </td>
      <td className={styles.rowActions}>
        <div className={styles.rowButtons}>
          <button className={styles.linkButton} type="button" onClick={onEdit}>
            Edit
          </button>
          <button className={styles.dangerLink} type="button" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        </div>
        {confirmDelete && (
          <div className={styles.inlineConfirm}>
            <span>Delete {credential.label}?</span>
            <button className={styles.dangerLink} type="button" disabled={busy} onClick={remove}>
              Yes, delete
            </button>
            <button className={styles.linkButton} type="button" onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

/**
 * Agency keys and access codes (encrypted) for a client, or for one business
 * or person with a scope: Agency | Key name | Key value with Show / Copy.
 */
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
  const sorted = [...shown].sort(
    (a, b) =>
      (a.isActive === b.isActive ? 0 : a.isActive ? -1 : 1) ||
      (a.agency ?? "").localeCompare(b.agency ?? "") ||
      a.label.localeCompare(b.label),
  );

  async function changed(message: string) {
    setAdding(false);
    setEditingId(null);
    await onChanged(message);
  }

  return (
    <>
      <p className={styles.subtle}>
        Values are encrypted. Show and Copy ask for your password if you haven’t entered it in
        the last 15 minutes, and every reveal is logged.
      </p>
      {sorted.length === 0 && !adding ? (
        <p className={styles.emptyText}>No keys stored yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Agency</th>
                <th>Key name</th>
                <th>Key value</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((credential) =>
                editingId === credential.id ? (
                  <tr key={credential.id}>
                    <td colSpan={4}>
                      <KeyForm
                        workspaceId={workspaceId}
                        credential={credential}
                        scope={scope}
                        about={about}
                        onSaved={changed}
                        onCancel={() => setEditingId(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <KeyRow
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
            </tbody>
          </table>
        </div>
      )}
      {adding ? (
        <KeyForm
          workspaceId={workspaceId}
          scope={scope}
          about={about}
          onSaved={changed}
          onSavedKeepOpen={onChanged}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={() => {
            setEditingId(null);
            setAdding(true);
          }}
        >
          Add credential
        </button>
      )}
    </>
  );
}
