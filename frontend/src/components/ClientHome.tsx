"use client";

import { listMyWorkspaces, type ListMyWorkspacesData } from "@dataconnect/generated";
import { useEffect, useState } from "react";
import { portalApi } from "@/lib/api";
import { getFirebaseDataConnect } from "@/lib/firebase";
import { DocumentsPanel } from "./DocumentsPanel";
import { type FilingRow, FilingsPanel } from "./FilingsPanel";
import { BUSINESS_TYPE_LABELS, COMPANY_STATUS_LABELS, RELATIONSHIP_LABELS, personName } from "./labels";
import styles from "./portal.module.css";

type Membership = ListMyWorkspacesData["workspaceMemberships"][number];

type ClientWorkspace = {
  people_on_workspace: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName: string | null;
    relationship: string;
    filingObligations_on_person: FilingRow[];
  }[];
  companies_on_workspace: {
    id: string;
    name: string;
    corporationNumber: string | null;
    status: string;
    businessType: string;
    industry: string | null;
    companyRegistrations_on_company: {
      id: string;
      authority: string;
      registrationType: string;
      registrationNumber: string | null;
    }[];
    filingObligations_on_company: FilingRow[];
  }[];
};

function WorkspaceSummary({ workspaceId }: { workspaceId: string }) {
  const [detail, setDetail] = useState<ClientWorkspace | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    portalApi<{ workspace: ClientWorkspace }>(`/api/workspaces/${workspaceId}`)
      .then((result) => {
        if (active) setDetail(result.workspace);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  if (failed) {
    return <p className={styles.error}>We couldn’t load the details for this workspace.</p>;
  }
  if (!detail) {
    return <p className={styles.subtle}>Loading details…</p>;
  }

  const { people_on_workspace: people, companies_on_workspace: companies } = detail;
  if (people.length === 0 && companies.length === 0) {
    return (
      <p className={styles.muted}>
        Your documents, filings and transactions will appear here as EzPath sets them up.
      </p>
    );
  }

  return (
    <>
      {people.length > 0 && (
        <>
          <div className={styles.subsectionHeader}>
            <h3>Personal taxes</h3>
          </div>
          <ul className={styles.plainList}>
            {people.map((person) => (
              <li key={person.id}>
                <strong>{personName(person)}</strong>{" "}
                <span className={styles.subtle}>
                  {RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}
                </span>
              </li>
            ))}
          </ul>
          {people
            .filter((person) => person.filingObligations_on_person.length > 0)
            .map((person) => (
              <div key={person.id}>
                <p className={styles.subtle}>Filings · {personName(person)}</p>
                <FilingsPanel
                  mode="client"
                  filings={person.filingObligations_on_person}
                  target={{ kind: "person", id: person.id }}
                />
              </div>
            ))}
        </>
      )}
      {companies.map((company) => (
        <div key={company.id}>
          <div className={styles.subsectionHeader}>
            <h3>{company.name}</h3>
            <span className={`${styles.badge} ${company.status === "ACTIVE" ? styles.badgeGood : styles.badgeMuted}`}>
              {COMPANY_STATUS_LABELS[company.status] ?? company.status}
            </span>
          </div>
          <p className={styles.subtle}>
            {[
              BUSINESS_TYPE_LABELS[company.businessType],
              company.corporationNumber && `Corp. no. ${company.corporationNumber}`,
              company.industry,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {company.companyRegistrations_on_company.length > 0 && (
            <ul className={styles.plainList}>
              {company.companyRegistrations_on_company.map((registration) => (
                <li key={registration.id}>
                  {registration.authority} · {registration.registrationType}
                  {registration.registrationNumber && (
                    <>
                      {": "}
                      <span className={styles.mono}>{registration.registrationNumber}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {company.filingObligations_on_company.length > 0 && (
            <FilingsPanel
              mode="client"
              filings={company.filingObligations_on_company}
              target={{ kind: "business", id: company.id }}
            />
          )}
        </div>
      ))}
    </>
  );
}

export function ClientHome({ email, uid }: { email: string; uid: string }) {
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
            <p className={styles.subtle}>
              {role === "WORKSPACE_ADMIN" ? "Client administrator" : "Client"}
            </p>
            <WorkspaceSummary workspaceId={workspace.id} />
            <div className={styles.subsectionHeader}>
              <h3>Documents</h3>
            </div>
            <DocumentsPanel workspaceId={workspace.id} mode="client" currentUserId={uid} />
          </div>
        ))
      )}
    </>
  );
}
