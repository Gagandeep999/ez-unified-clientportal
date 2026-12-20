"use client";

import { type FormEvent, useId, useState } from "react";
import { portalApi } from "@/lib/api";
import styles from "./portal.module.css";
import { PasswordPrompt, SecretValue, useReveal } from "./SecureReveal";

function formatSin(digits: string) {
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

/** SIN and date of birth for one person: masked, reveal, edit. */
export function PersonPii({
  personId,
  sinLast3,
  hasDateOfBirth,
  canReveal = true,
  onChanged,
}: {
  personId: string;
  sinLast3: string | null;
  hasDateOfBirth: boolean;
  /** Managers without "can reveal secrets" see the masked value only. */
  canReveal?: boolean;
  onChanged: (message: string) => Promise<void>;
}) {
  const idPrefix = useId();
  const revealer = useReveal<{ sin: string | null; dateOfBirth: string | null }>(
    `/api/admin/people/${personId}/pii/reveal`,
  );
  const [editing, setEditing] = useState(false);
  const [sin, setSin] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [removeSin, setRemoveSin] = useState(false);
  const [removeDob, setRemoveDob] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasAny = Boolean(sinLast3) || hasDateOfBirth;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body: Record<string, unknown> = {};
    if (removeSin) body.sin = null;
    else if (sin) body.sin = sin;
    if (removeDob) body.dateOfBirth = null;
    else if (dateOfBirth) body.dateOfBirth = dateOfBirth;
    try {
      await portalApi(`/api/admin/people/${personId}/pii`, { method: "PUT", body });
      revealer.hide();
      setEditing(false);
      setSin("");
      setDateOfBirth("");
      setRemoveSin(false);
      setRemoveDob(false);
      await onChanged("SIN and date of birth saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn’t save.");
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={submit} autoComplete="off">
        <div className={styles.formGrid}>
          <label className={styles.field} htmlFor={`${idPrefix}-sin`}>
            <span>SIN</span>
            <input
              id={`${idPrefix}-sin`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={11}
              placeholder={sinLast3 ? "Leave blank to keep" : "123 456 789"}
              disabled={removeSin}
              value={sin}
              onChange={(e) => setSin(e.target.value)}
            />
            {sinLast3 && (
              <label className={styles.checkboxField}>
                <input type="checkbox" checked={removeSin} onChange={(e) => setRemoveSin(e.target.checked)} />
                <span>Remove SIN</span>
              </label>
            )}
          </label>
          <label className={styles.field} htmlFor={`${idPrefix}-dob`}>
            <span>Date of birth</span>
            <input
              id={`${idPrefix}-dob`}
              type="date"
              disabled={removeDob}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
            {hasDateOfBirth && (
              <>
                <small className={styles.subtle}>Leave blank to keep.</small>
                <label className={styles.checkboxField}>
                  <input type="checkbox" checked={removeDob} onChange={(e) => setRemoveDob(e.target.checked)} />
                  <span>Remove date of birth</span>
                </label>
              </>
            )}
          </label>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={`${styles.rowButtons} ${styles.noteActions}`}>
          <button className={styles.linkButton} type="submit" disabled={busy}>
            {busy ? "Encrypting…" : "Save"}
          </button>
          <button className={styles.linkButton} type="button" disabled={busy} onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <>
      {revealer.value ? (
        <div>
          {revealer.value.sin && <SecretValue label="SIN" value={formatSin(revealer.value.sin)} />}
          {revealer.value.dateOfBirth && <SecretValue label="DOB" value={revealer.value.dateOfBirth} />}
        </div>
      ) : (
        <div>
          <span className={styles.masked}>{sinLast3 ? `SIN ••• ••• ${sinLast3}` : "No SIN"}</span>
          <div className={styles.subtle}>{hasDateOfBirth ? "Date of birth on file" : "No date of birth"}</div>
        </div>
      )}
      {revealer.needsPassword && <PasswordPrompt onDone={revealer.reveal} onCancel={revealer.cancelPassword} />}
      <div className={`${styles.rowButtons} ${styles.noteActions}`}>
        {hasAny &&
          canReveal &&
          (revealer.value ? (
            <button className={styles.linkButton} type="button" onClick={revealer.hide}>
              Hide
            </button>
          ) : (
            <button className={styles.linkButton} type="button" disabled={revealer.busy} onClick={revealer.reveal}>
              {revealer.busy ? "Decrypting…" : "Reveal"}
            </button>
          ))}
        <button className={styles.linkButton} type="button" onClick={() => setEditing(true)}>
          {hasAny ? "Change" : "Add"}
        </button>
      </div>
      {revealer.error && <p className={styles.error}>{revealer.error}</p>}
    </>
  );
}
