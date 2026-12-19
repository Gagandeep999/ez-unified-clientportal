"use client";

import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { PortalApiError, portalApi } from "@/lib/api";
import { getFirebaseAuth } from "@/lib/firebase";
import styles from "./portal.module.css";

/** Revealed values hide themselves after this long. */
const HIDE_AFTER_MS = 60_000;

/**
 * Reveals a secret through a server route. If the server asks for a recent
 * sign-in, shows a password prompt, re-authenticates and retries.
 */
export function useReveal<T>(path: string) {
  const [value, setValue] = useState<T | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setValue(null);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const reveal = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const result = await portalApi<T>(path, { method: "POST" });
      setNeedsPassword(false);
      setValue(result);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setValue(null), HIDE_AFTER_MS);
    } catch (revealError) {
      if (revealError instanceof PortalApiError && revealError.code === "reauth_required") {
        setNeedsPassword(true);
      } else {
        setError(revealError instanceof Error ? revealError.message : "Couldn’t reveal it.");
      }
    } finally {
      setBusy(false);
    }
  }, [path]);

  return { value, reveal, hide, busy, error, needsPassword, cancelPassword: () => setNeedsPassword(false) };
}

/** Asks for the admin's password again, then calls onDone. */
export function PasswordPrompt({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const user = getFirebaseAuth().currentUser;
    if (!user?.email) return;
    setBusy(true);
    setError("");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      await user.getIdToken(true);
      setPassword("");
      onDone();
    } catch {
      setError("That password didn’t work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.inlineConfirm} onSubmit={submit}>
      <label htmlFor={id}>For security, enter your password to see this.</label>
      <input
        id={id}
        className={styles.statusSelect}
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button className={styles.linkButton} type="submit" disabled={busy}>
        {busy ? "Checking…" : "Continue"}
      </button>
      <button className={styles.linkButton} type="button" disabled={busy} onClick={onCancel}>
        Cancel
      </button>
      {error && <p className={styles.error}>{error}</p>}
    </form>
  );
}

/** A revealed value with a Copy button. */
export function SecretValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className={styles.secretValue}>
      <span className={styles.subtle}>{label}</span>
      <code>{value}</code>
      <button
        className={styles.linkButton}
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}
