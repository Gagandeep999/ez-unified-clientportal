"use client";

import { signOut } from "firebase/auth";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { useParams } from "next/navigation";
import { ClientDetail } from "@/components/ClientDetail";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getFirebaseAuth } from "@/lib/firebase";
import { usePortalSession } from "@/lib/usePortalSession";
import styles from "../../page.module.css";

export function ClientDetailScreen() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const session = usePortalSession();

  let body;
  if (session.status === "loading") {
    body = <p className={styles.accessLoading} role="status">Checking your session…</p>;
  } else if (session.status === "ready" && (session.profile.platformRole === "PLATFORM_ADMIN" || session.profile.platformRole === "MANAGER")) {
    body = <ClientDetail workspaceId={workspaceId} />;
  } else {
    body = (
      <>
        <h1 id="welcome-heading">This page is for EzPath staff</h1>
        <p className={styles.intro}>
          <Link href="/">Go to your portal home</Link> to continue.
        </p>
      </>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link className={styles.brand} href="/" aria-label="EzPath Client Portal home">
          <BrandLogo />
          <span>EzPath <strong>Client Portal</strong></span>
        </Link>
        <div className={styles.topbarActions}>
          <ThemeToggle />
          {session.status !== "loading" && session.status !== "signed-out" && (
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={() => void signOut(getFirebaseAuth())}
            >
              Sign out
            </button>
          )}
        </div>
      </header>
      <section className={`${styles.content} ${styles.contentWide}`} aria-labelledby="welcome-heading">
        {body}
      </section>
    </main>
  );
}
