"use client";

import { listMyWorkspaces, type ListMyWorkspacesData } from "@dataconnect/generated";
import { useEffect, useState } from "react";
import { getFirebaseDataConnect } from "@/lib/firebase";
import styles from "./portal.module.css";

type Membership = ListMyWorkspacesData["workspaceMemberships"][number];

export function ClientHome({ email }: { email: string }) {
  const [memberships, setMemberships] = useState<Membership[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    listMyWorkspaces(getFirebaseDataConnect())
      .then(({ data }) => {
        if (active) setMemberships(data.workspaceMemberships);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <p className={styles.eyebrow}>CLIENT PORTAL</p>
      <h1 id="welcome-heading" className={styles.title}>Welcome</h1>
      <p className={styles.muted}>
        Signed in as <strong>{email}</strong>
      </p>

      {failed ? (
        <p className={styles.error} role="alert">
          We couldn’t load your workspace. Refresh the page to try again.
        </p>
      ) : memberships === null ? (
        <p className={styles.muted} role="status">Loading your workspace…</p>
      ) : memberships.length === 0 ? (
        <div className={styles.card}>
          <h2>No workspace yet</h2>
          <p className={styles.muted}>
            Your EzPath team hasn’t connected your account to a workspace yet.
          </p>
        </div>
      ) : (
        memberships.map(({ workspace, role }) => (
          <div className={styles.card} key={workspace.id}>
            <div className={styles.cardHeader}>
              <h2>{workspace.name}</h2>
              <span className={styles.code}>{workspace.workspaceCode}</span>
            </div>
            <p className={styles.muted}>
              {role === "WORKSPACE_ADMIN" ? "Client administrator" : "Client"} · Your
              documents, filings and transactions will appear here as EzPath sets
              them up.
            </p>
          </div>
        ))
      )}
    </>
  );
}
