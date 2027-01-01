"use client";

import { FirebaseError } from "firebase/app";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getFirebaseAuth } from "@/lib/firebase";
import styles from "../page.module.css";

type Stage = "checking" | "invalid" | "choose" | "done";

const MIN_PASSWORD_LENGTH = 10;

/** Opened from the "Reset your EzPath portal password" email. */
export default function ResetPasswordPage() {
  const [stage, setStage] = useState<Stage>("checking");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("code") ?? "";
    let active = true;
    if (!value) {
      void Promise.resolve().then(() => setStage("invalid"));
      return;
    }
    verifyPasswordResetCode(getFirebaseAuth(), value)
      .then((address) => {
        if (!active) return;
        setCode(value);
        setEmail(address);
        setStage("choose");
        // Keep the one-time code out of the address bar and history.
        window.history.replaceState(null, "", "/reset-password");
      })
      .catch(() => {
        if (active) setStage("invalid");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("The two passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      await confirmPasswordReset(getFirebaseAuth(), code, password);
      setStage("done");
    } catch (error) {
      if (error instanceof FirebaseError && (error.code === "auth/expired-action-code" || error.code === "auth/invalid-action-code")) {
        setStage("invalid");
      } else if (error instanceof FirebaseError && error.code === "auth/weak-password") {
        setErrorMessage("Choose a stronger password.");
      } else {
        setErrorMessage("We couldn’t save the password. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.signInLayout} aria-labelledby="reset-heading">
        <div className={styles.welcomePanel}>
          <Link className={styles.brand} href="/" aria-label="EzPath Client Portal home">
            <BrandLogo />
            <span>EzPath <strong>Client Portal</strong></span>
          </Link>
          <div>
            <p className={styles.eyebrow}>ACCOUNT ACCESS</p>
            <h1>Choose a new password.</h1>
            <p className={styles.welcomeCopy}>Your documents and filings stay exactly as they were.</p>
          </div>
          <p className={styles.footerText}>Secure access for EzPath clients</p>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formCard}>
            {stage === "checking" && <p className={styles.formIntro} role="status">Checking your link…</p>}

            {stage === "invalid" && (
              <>
                <h2 id="reset-heading">This link has expired</h2>
                <p className={styles.formIntro}>
                  Reset links work once and expire after a short time. Go back to the sign-in page, enter your
                  email and choose “Forgot password?” to get a new one.
                </p>
                <Link className={styles.primaryButton} href="/" style={{ display: "inline-grid", placeItems: "center" }}>
                  Back to sign in
                </Link>
              </>
            )}

            {stage === "choose" && (
              <>
                <h2 id="reset-heading">New password</h2>
                <p className={styles.formIntro}>
                  For <strong>{email}</strong>. Use at least {MIN_PASSWORD_LENGTH} characters.
                </p>
                <form className={styles.form} onSubmit={handleSubmit}>
                  <input type="email" autoComplete="username" value={email} readOnly hidden />
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <label htmlFor="confirm-password">Confirm password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  {errorMessage && <p className={styles.error} role="alert">{errorMessage}</p>}
                  <button className={styles.primaryButton} type="submit" disabled={busy}>
                    {busy ? "Saving…" : "Save password"}
                  </button>
                </form>
              </>
            )}

            {stage === "done" && (
              <>
                <h2 id="reset-heading">Password changed</h2>
                <p className={styles.formIntro}>Sign in with your email and your new password.</p>
                <Link className={styles.primaryButton} href="/" style={{ display: "inline-grid", placeItems: "center" }}>
                  Sign in
                </Link>
              </>
            )}
            {stage !== "checking" && (
              <div className={styles.themeRow}>
                <ThemeToggle />
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
