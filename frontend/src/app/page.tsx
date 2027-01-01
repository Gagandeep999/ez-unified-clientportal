"use client";

import { FirebaseError } from "firebase/app";
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { getMyProfile, type GetMyProfileData } from "@dataconnect/generated";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { type FormEvent, useEffect, useState } from "react";
import { AdminDashboard } from "@/components/AdminDashboard";
import { ClientHome } from "@/components/ClientHome";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getFirebaseAuth, getFirebaseDataConnect } from "@/lib/firebase";
import styles from "./page.module.css";

type UserProfile = GetMyProfileData["userProfiles"][number];
type ProfileLookup =
  | { uid: string; profile: UserProfile | null }
  | { uid: string; error: true };

function getAuthErrorMessage(error: unknown) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/user-not-found":
      case "auth/wrong-password":
        return "The email or password is incorrect.";
      case "auth/user-disabled":
        return "This account has been deactivated. Contact EzPath if you need access.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      case "auth/network-request-failed":
        return "Unable to connect. Check your internet connection and try again.";
      default:
        return `Sign-in failed (${error.code}). Please try again.`;
    }
  }

  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLookup, setProfileLookup] = useState<ProfileLookup | null>(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void Promise.resolve()
      .then(() => {
        if (!active) {
          return;
        }

        unsubscribe = onAuthStateChanged(
          getFirebaseAuth(),
          (currentUser) => {
            setUser(currentUser);
            setEmailVerified(currentUser?.emailVerified ?? false);
            setVerificationMessage("");
            setAuthLoading(false);
          },
          (error) => {
            setErrorMessage(getAuthErrorMessage(error));
            setAuthLoading(false);
          },
        );
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(getAuthErrorMessage(error));
          setAuthLoading(false);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    // Profile queries require a verified email; skip until it is verified.
    if (!user || !emailVerified) {
      return;
    }

    let active = true;
    void getMyProfile(getFirebaseDataConnect())
      .then(({ data }) => {
        if (active) {
          setProfileLookup({
            uid: user.uid,
            profile:
              data.userProfiles.find((profile) => profile.id === user.uid) ?? null,
          });
        }
      })
      .catch(() => {
        if (active) {
          setProfileLookup({ uid: user.uid, error: true });
        }
      });

    return () => {
      active = false;
    };
  }, [user, emailVerified, profileRetry]);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setErrorMessage("");
    setVerificationMessage("");
    const address = email.trim();
    if (!address) {
      setErrorMessage("Enter your email address first, then choose “Forgot password?”.");
      return;
    }
    setIsSubmitting(true);
    try {
      // The server sends EzPath's own email (English and French) with a link to /reset-password.
      await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
    } catch {
      // Same message either way so the form doesn't reveal which emails exist.
    } finally {
      setVerificationMessage(
        `If an account exists for ${address}, we’ve emailed a link to reset the password.`,
      );
      setIsSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!user) {
      return;
    }
    setErrorMessage("");
    setVerificationMessage("");
    setIsSubmitting(true);

    try {
      await sendEmailVerification(user);
      setVerificationMessage(
        `We sent a new verification link to ${user.email}. Check your inbox and spam folder.`,
      );
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCheckVerification() {
    if (!user) {
      return;
    }
    setErrorMessage("");
    setVerificationMessage("");
    setIsSubmitting(true);

    try {
      await user.reload();
      if (user.emailVerified) {
        // Refresh the ID token so the backend sees the verified email.
        await user.getIdToken(true);
        setEmailVerified(true);
      } else {
        setVerificationMessage(
          "Your email isn’t verified yet. Open the link in the email we sent, then try again.",
        );
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignOut() {
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await signOut(getFirebaseAuth());
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <main className={styles.page}>
        <p className={styles.accessLoading} role="status">
          Checking your session…
        </p>
      </main>
    );
  }

  if (user) {
    const lookup =
      profileLookup?.uid === user.uid ? profileLookup : null;

    return (
      <main className={styles.page}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/" aria-label="EzPath Client Portal home">
            <BrandLogo />
            <span>EzPath <strong>Client Portal</strong></span>
          </Link>
          <div className={styles.topbarActions}>
            <ThemeToggle />
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={handleSignOut}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <section className={`${styles.content} ${styles.contentWide}`} aria-labelledby="welcome-heading">
          {!emailVerified ? (
            <>
              <p className={styles.eyebrow}>SECURE CLIENT PORTAL</p>
              <h1 id="welcome-heading">Verify your email</h1>
              <p className={styles.intro} role="status">
                Before you can open the portal, confirm that{" "}
                <strong>{user.email}</strong> belongs to you using the link we
                emailed you.
              </p>
              {verificationMessage && (
                <p className={styles.intro} role="status">
                  {verificationMessage}
                </p>
              )}
              {errorMessage && (
                <p className={styles.error} role="alert">
                  {errorMessage}
                </p>
              )}
              <button
                className={styles.primaryButton}
                type="button"
                onClick={handleCheckVerification}
                disabled={isSubmitting}
              >
                I’ve verified my email
              </button>
              <button
                className={`${styles.secondaryButton} ${styles.resendButton}`}
                type="button"
                onClick={handleResendVerification}
                disabled={isSubmitting}
              >
                Resend verification email
              </button>
            </>
          ) : lookup === null ? (
            <p className={styles.loading} role="status">
              Checking your portal access…
            </p>
          ) : "error" in lookup ? (
            <>
              <p className={styles.eyebrow}>SECURE CLIENT PORTAL</p>
              <h1 id="welcome-heading">Access check unavailable</h1>
              <p className={styles.intro} role="alert">
                We couldn’t verify your portal access. Please try again.
              </p>
              <button
                className={styles.primaryButton}
                type="button"
                onClick={() => setProfileRetry((attempt) => attempt + 1)}
              >
                Try again
              </button>
            </>
          ) : !lookup.profile || !lookup.profile.isActive ? (
            <>
              <p className={styles.eyebrow}>SECURE CLIENT PORTAL</p>
              <h1 id="welcome-heading">Portal access isn’t set up</h1>
              <p className={styles.intro} role="status">
                This Firebase account has no active portal profile. Contact your
                EzPath administrator to request access.
              </p>
            </>
          ) : lookup.profile.platformRole === "PLATFORM_ADMIN" || lookup.profile.platformRole === "MANAGER" ? (
            <AdminDashboard email={user.email ?? ""} role={lookup.profile.platformRole} />
          ) : lookup.profile.platformRole === "CLIENT" ? (
            <ClientHome email={user.email ?? ""} uid={user.uid} />
          ) : (
            <>
              <p className={styles.eyebrow}>{lookup.profile.platformRole}</p>
              <h1 id="welcome-heading">You’re signed in.</h1>
              <p className={styles.intro}>
                Signed in as <strong>{user.email}</strong>
              </p>
              <div className={styles.notice} role="status">
                <h2>Your account isn’t set up for the portal</h2>
                <p>Contact your EzPath administrator.</p>
              </div>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <section className={styles.signInLayout} aria-labelledby="sign-in-heading">
        <div className={styles.welcomePanel}>
          <Link className={styles.brand} href="/" aria-label="EzPath Client Portal home">
            <BrandLogo />
            <span>EzPath <strong>Client Portal</strong></span>
          </Link>
          <div>
            <p className={styles.eyebrow}>YOUR BUSINESS, IN ONE PLACE</p>
            <h1>Welcome to your client portal.</h1>
            <p className={styles.welcomeCopy}>
              A secure place to work with the EzPath team and manage your
              company documents.
            </p>
          </div>
          <p className={styles.footerText}>Secure access for EzPath clients</p>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formCard}>
            <p className={styles.eyebrow}>ACCOUNT ACCESS</p>
            <h2 id="sign-in-heading">Sign in</h2>
            <p className={styles.formIntro}>
              Use the email address and password associated with your account.
            </p>

            <form className={styles.form} onSubmit={handleSignIn}>
              <label htmlFor="email">Email address</label>
              <input
                autoComplete="username"
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />

              <label htmlFor="password">Password</label>
              <input
                autoComplete="current-password"
                id="password"
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />

              {errorMessage && (
                <p className={styles.error} role="alert">
                  {errorMessage}
                </p>
              )}
              {verificationMessage && (
                <p className={styles.formIntro} role="status">
                  {verificationMessage}
                </p>
              )}

              <button
                className={styles.primaryButton}
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <button
              className={styles.forgotButton}
              type="button"
              onClick={handleForgotPassword}
              disabled={isSubmitting}
            >
              Forgot password?
            </button>

            <div className={styles.themeRow}>
              <ThemeToggle />
            </div>

            <p className={styles.invitation}>
              Access is invitation-only. Contact your EzPath administrator if
              you need an account.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
