"use client";

import { FirebaseError } from "firebase/app";
import { isSignInWithEmailLink, signInWithEmailLink, updatePassword } from "firebase/auth";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { type FormEvent, useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { portalApi, requestNewInvitationLink, requestNewStaffLink } from "@/lib/api";
import { getFirebaseAuth } from "@/lib/firebase";
import styles from "../page.module.css";

type Stage =
  | "checking"
  | "invalid-link"
  | "confirm-email"
  | "link-expired"
  | "accept-error"
  | "set-password"
  | "done";

const MIN_PASSWORD_LENGTH = 10;

const STAFF_INVITATION = "staff";

function readInvitationId() {
  const params = new URLSearchParams(window.location.search);
  // Staff invitations aren't tied to a client: "?staff=1".
  return params.get("staff") === "1" ? STAFF_INVITATION : params.get("invitation");
}

function linkErrorStage(error: unknown): Stage | null {
  if (error instanceof FirebaseError) {
    if (error.code === "auth/invalid-action-code" || error.code === "auth/expired-action-code") {
      return "link-expired";
    }
  }
  return null;
}

export default function AcceptInvitePage() {
  const [stage, setStage] = useState<Stage>("checking");
  const [invitationId, setInvitationId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void Promise.resolve().then(() => {
      const id = readInvitationId();
      setInvitationId(id);
      if (!id) {
        setStage("invalid-link");
      } else if (isSignInWithEmailLink(getFirebaseAuth(), window.location.href)) {
        setStage("confirm-email");
      } else {
        // Opened without a valid one-time code (e.g. reused or copied link).
        setStage("link-expired");
      }
    });
  }, []);

  async function acceptInvitation(id: string) {
    try {
      if (id === STAFF_INVITATION) {
        await portalApi("/api/staff/accept", { method: "POST" });
      } else {
        await portalApi("/api/invitations/accept", {
          method: "POST",
          body: { invitationId: id },
        });
      }
      setStage("set-password");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "We couldn’t accept the invitation.");
      setStage("accept-error");
    }
  }

  async function handleConfirmEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitationId) return;
    setErrorMessage("");
    setBusy(true);
    try {
      await signInWithEmailLink(getFirebaseAuth(), email.trim(), window.location.href);
      // Remove the one-time code from the address bar and browser history.
      window.history.replaceState(
        null,
        "",
        invitationId === STAFF_INVITATION
          ? "/accept-invite?staff=1"
          : `/accept-invite?invitation=${encodeURIComponent(invitationId)}`,
      );
      await acceptInvitation(invitationId);
    } catch (error) {
      const expiredStage = linkErrorStage(error);
      if (expiredStage) {
        setStage(expiredStage);
      } else if (error instanceof FirebaseError && error.code === "auth/invalid-email") {
        setErrorMessage("Enter the same email address the invitation was sent to.");
      } else {
        setErrorMessage("We couldn’t confirm your email. Check the address and try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSendNewLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitationId) return;
    setErrorMessage("");
    setMessage("");
    setBusy(true);
    try {
      if (invitationId === STAFF_INVITATION) {
        await requestNewStaffLink(email.trim());
      } else {
        await requestNewInvitationLink(email.trim(), invitationId);
      }
      setMessage(
        `If this invitation was sent to ${email.trim()}, a new link is on its way from EzPath Consulting. ` +
          "Check your inbox. Nothing arriving? The invitation may have expired: ask EzPath to send a new one.",
      );
    } catch {
      setErrorMessage("We couldn’t send a new link. Please try again in a few minutes.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("The passwords don’t match.");
      return;
    }
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      setStage("link-expired");
      return;
    }
    setBusy(true);
    try {
      await updatePassword(user, password);
      setStage("done");
    } catch (error) {
      setErrorMessage(
        error instanceof FirebaseError && error.code === "auth/password-does-not-meet-requirements"
          ? "That password doesn’t meet the requirements. Try a longer one with mixed characters."
          : "We couldn’t save your password. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.signInLayout} aria-labelledby="invite-heading">
        <div className={styles.welcomePanel}>
          <Link className={styles.brand} href="/" aria-label="EzPath Client Portal home">
            <BrandLogo />
            <span>EzPath <strong>Client Portal</strong></span>
          </Link>
          <div>
            <p className={styles.eyebrow}>YOU’RE INVITED</p>
            <h1>Set up your client portal account.</h1>
            <p className={styles.welcomeCopy}>
              A secure place to work with the EzPath team and manage your company
              documents.
            </p>
          </div>
          <p className={styles.footerText}>Secure access for EzPath clients</p>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formCard}>
            {stage === "checking" && (
              <p className={styles.formIntro} role="status">Checking your invitation…</p>
            )}

            {stage === "invalid-link" && (
              <>
                <h2 id="invite-heading">Invitation link not valid</h2>
                <p className={styles.formIntro}>
                  This link is incomplete. Open the link from your invitation email again,
                  or ask your EzPath contact to resend it.
                </p>
              </>
            )}

            {stage === "confirm-email" && (
              <>
                <p className={styles.eyebrow}>STEP 1 OF 2</p>
                <h2 id="invite-heading">Confirm your email</h2>
                <p className={styles.formIntro}>
                  Enter the email address this invitation was sent to.
                </p>
                <form className={styles.form} onSubmit={handleConfirmEmail}>
                  <label htmlFor="email">Email address</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {errorMessage && <p className={styles.error} role="alert">{errorMessage}</p>}
                  <button className={styles.primaryButton} type="submit" disabled={busy}>
                    {busy ? "Confirming…" : "Continue"}
                  </button>
                </form>
              </>
            )}

            {stage === "link-expired" && (
              <>
                <h2 id="invite-heading">This link has expired</h2>
                <p className={styles.formIntro}>
                  Invitation links work once and expire after a while. Enter the email the
                  invitation was sent to and we’ll send you a fresh link.
                </p>
                <form className={styles.form} onSubmit={handleSendNewLink}>
                  <label htmlFor="email">Email address</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {message && <p className={styles.formIntro} role="status">{message}</p>}
                  {errorMessage && <p className={styles.error} role="alert">{errorMessage}</p>}
                  <button className={styles.primaryButton} type="submit" disabled={busy}>
                    {busy ? "Sending…" : "Send me a new link"}
                  </button>
                </form>
              </>
            )}

            {stage === "accept-error" && (
              <>
                <h2 id="invite-heading">We couldn’t finish setting up access</h2>
                <p className={styles.error} role="alert">{errorMessage}</p>
                <p className={styles.formIntro}>
                  Contact your EzPath contact if this keeps happening.
                </p>
              </>
            )}

            {stage === "set-password" && (
              <>
                <p className={styles.eyebrow}>STEP 2 OF 2</p>
                <h2 id="invite-heading">Choose a password</h2>
                <p className={styles.formIntro}>
                  You’ll use this with your email to sign in next time. Use at least{" "}
                  {MIN_PASSWORD_LENGTH} characters.
                </p>
                <form className={styles.form} onSubmit={handleSetPassword}>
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
                <h2 id="invite-heading">You’re all set</h2>
                <p className={styles.formIntro}>
                  Your account is ready. Next time, sign in with your email and password.
                </p>
                <Link className={styles.primaryButton} href="/" style={{ display: "inline-grid", placeItems: "center" }}>
                  Go to my portal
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
