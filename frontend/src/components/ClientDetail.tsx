"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@/lib/api";
import {
  AUTHORIZATION_AUTHORITIES,
  AUTHORIZATION_TYPES,
  COMPANY_STATUS_LABELS,
  REGISTRATION_AUTHORITIES,
  REGISTRATION_TYPES,
  RELATIONSHIP_LABELS,
  personName,
} from "./labels";
import styles from "./portal.module.css";
import { type FieldDef, type FormValues, RecordForm } from "./RecordForm";

type Registration = {
  id: string;
  authority: string;
  registrationType: string;
  jurisdiction: string | null;
  registrationNumber: string | null;
  status: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  notes: string | null;
};

type Authorization = {
  id: string;
  authorityName: string;
  registryType: string;
  isAuthorized: boolean;
  status: string | null;
  notes: string | null;
};

type Company = {
  id: string;
  name: string;
  corporationNumber: string | null;
  status: string;
  industry: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  companyRegistrations_on_company: Registration[];
  companyAuthorizations_on_company: Authorization[];
};

type Person = {
  id: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  relationship: string;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean;
};

type WorkspaceDetail = {
  id: string;
  name: string;
  workspaceCode: string;
  status: string;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  people_on_workspace: Person[];
  companies_on_workspace: Company[];
  workspaceMemberships_on_workspace: {
    role: string;
    isActive: boolean;
    acceptedAt: string | null;
    user: { id: string; email: string; displayName: string; isActive: boolean };
  }[];
};

type Editing =
  | { kind: "profile" }
  | { kind: "person"; person?: Person; prefill?: FormValues }
  | { kind: "company"; company?: Company }
  | { kind: "registration"; companyId: string; registration?: Registration }
  | { kind: "authorization"; companyId: string; authorization?: Authorization };

type Deleting = { path: string; label: string; key: string };

const personFields: FieldDef[] = [
  { name: "firstName", label: "First name", required: true, maxLength: 100 },
  { name: "lastName", label: "Last name", required: true, maxLength: 100 },
  { name: "preferredName", label: "Preferred name", maxLength: 100 },
  {
    name: "relationship",
    label: "Relationship",
    type: "select",
    options: Object.entries(RELATIONSHIP_LABELS).map(([value, label]) => ({ value, label })),
  },
  { name: "contactEmail", label: "Email", type: "email", maxLength: 254 },
  { name: "contactPhone", label: "Phone", type: "tel", maxLength: 40 },
];

const companyFields: FieldDef[] = [
  { name: "name", label: "Legal name", required: true, maxLength: 200 },
  { name: "corporationNumber", label: "Corporation number", maxLength: 50 },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: Object.entries(COMPANY_STATUS_LABELS).map(([value, label]) => ({ value, label })),
  },
  { name: "industry", label: "Industry", maxLength: 120 },
  { name: "contactEmail", label: "Email", type: "email", maxLength: 254 },
  { name: "contactPhone", label: "Phone", type: "tel", maxLength: 40 },
  { name: "address", label: "Address", type: "textarea", maxLength: 500, wide: true },
];

const registrationFields: FieldDef[] = [
  { name: "authority", label: "Authority", required: true, maxLength: 120, suggestions: REGISTRATION_AUTHORITIES },
  { name: "registrationType", label: "Type", required: true, maxLength: 120, suggestions: REGISTRATION_TYPES },
  { name: "registrationNumber", label: "Number", maxLength: 60 },
  { name: "jurisdiction", label: "Jurisdiction", maxLength: 60, suggestions: ["Federal", "Québec"] },
  { name: "status", label: "Status", maxLength: 60, suggestions: ["Active", "Closed"] },
  { name: "registeredAt", label: "Effective date", type: "date" },
  { name: "expiresAt", label: "End date", type: "date" },
  { name: "notes", label: "Internal notes", type: "textarea", maxLength: 1000, wide: true, hint: "Not shown to the client." },
];

const authorizationFields: FieldDef[] = [
  { name: "authorityName", label: "Authority", required: true, maxLength: 120, suggestions: AUTHORIZATION_AUTHORITIES },
  { name: "registryType", label: "Authorization type", required: true, maxLength: 120, suggestions: AUTHORIZATION_TYPES },
  { name: "isAuthorized", label: "EzPath is authorized", type: "checkbox" },
  { name: "status", label: "Status", maxLength: 60, suggestions: ["Pending", "Approved", "Expired"] },
  { name: "notes", label: "Internal notes", type: "textarea", maxLength: 1000, wide: true },
];

function text(value: string | null | undefined) {
  return value ?? "";
}

function blankToNull(values: FormValues) {
  const result: Record<string, string | boolean | null> = {};
  for (const [key, value] of Object.entries(values)) {
    result[key] = typeof value === "string" && value.trim() === "" ? null : value;
  }
  return result;
}

export function ClientDetail({ workspaceId }: { workspaceId: string }) {
  const [workspace, setWorkspace] = useState<WorkspaceDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{ workspace: WorkspaceDetail }>(
        `/api/admin/workspaces/${workspaceId}`,
      );
      setWorkspace(result.workspace);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t load this client.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function save(path: string, method: "POST" | "PATCH", values: FormValues, message: string) {
    await portalApi(path, { method, body: blankToNull(values) });
    setEditing(null);
    setNotice(message);
    await load();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError("");
    try {
      await portalApi(deleting.path, { method: "DELETE" });
      setNotice(`${deleting.label} was deleted.`);
      setDeleting(null);
      await load();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Couldn’t delete.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(next: Editing) {
    setNotice("");
    setDeleting(null);
    setEditing(next);
  }

  function startDelete(next: Deleting) {
    setNotice("");
    setEditing(null);
    setDeleteError("");
    setDeleting(next);
  }

  function renderDeleteConfirm(itemKey: string) {
    if (deleting?.key !== itemKey) return null;
    return (
      <div className={styles.inlineConfirm}>
        <span>Delete {deleting.label}? This can’t be undone.</span>
        <button className={styles.dangerLink} type="button" disabled={busy} onClick={confirmDelete}>
          {busy ? "Deleting…" : "Yes, delete"}
        </button>
        <button className={styles.linkButton} type="button" disabled={busy} onClick={() => setDeleting(null)}>
          Keep
        </button>
        {deleteError && <p className={styles.error}>{deleteError}</p>}
      </div>
    );
  }

  if (loadError && !workspace) {
    return (
      <>
        <Link className={styles.backLink} href="/">← All clients</Link>
        <p className={styles.error} role="alert">{loadError}</p>
      </>
    );
  }
  if (!workspace) {
    return <p className={styles.muted} role="status">Loading client…</p>;
  }

  const people = workspace.people_on_workspace;
  const companies = workspace.companies_on_workspace;

  // Suggest the client's contact as the primary filer when there are no people.
  const contact = workspace.workspaceMemberships_on_workspace.find((m) => m.isActive)?.user;
  const contactName =
    contact && contact.displayName && contact.displayName !== contact.email
      ? contact.displayName.trim()
      : "";
  const [suggestedFirst, ...suggestedRest] = contactName.split(/\s+/);
  const primaryPrefill: FormValues = {
    firstName: suggestedFirst ?? "",
    lastName: suggestedRest.join(" "),
    relationship: "PRIMARY",
    contactEmail: text(workspace.contactEmail),
    contactPhone: text(workspace.contactPhone),
  };
  const primaryLabel = contactName || workspace.name;

  return (
    <>
      <Link className={styles.backLink} href="/">← All clients</Link>

      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>CLIENT</p>
          <h1 id="welcome-heading" className={styles.title}>
            {workspace.name} <span className={styles.code}>{workspace.workspaceCode}</span>
          </h1>
          <p className={styles.muted}>
            {[workspace.contactEmail, workspace.contactPhone].filter(Boolean).join(" · ") || "No contact details"}
          </p>
          {workspace.address && <p className={styles.subtle}>{workspace.address}</p>}
        </div>
        <button className={styles.secondaryButton} type="button" onClick={() => startEdit({ kind: "profile" })}>
          Edit client
        </button>
      </div>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {loadError && <p className={styles.error} role="alert">{loadError}</p>}

      {editing?.kind === "profile" && (
        <RecordForm
          title="Edit client"
          description="The client code can’t change. To change the contact email, use Change email on the Clients page."
          fields={[
            { name: "name", label: "Client name", required: true, maxLength: 200 },
            { name: "contactPhone", label: "Phone", type: "tel", maxLength: 40 },
            { name: "address", label: "Address", type: "textarea", maxLength: 500, wide: true },
          ]}
          initial={{
            name: workspace.name,
            contactPhone: text(workspace.contactPhone),
            address: text(workspace.address),
          }}
          submitLabel="Save client"
          onCancel={() => setEditing(null)}
          onSubmit={(values) =>
            save(`/api/admin/workspaces/${workspace.id}`, "PATCH", values, "Client details saved.")
          }
        />
      )}

      {/* People */}
      <section className={styles.section} aria-labelledby="people-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="people-heading">Personal tax filers</h2>
            <p className={styles.subtle}>
              Each person EzPath files a personal return for. Add a spouse or dependants here.
            </p>
          </div>
          <button className={styles.secondaryButton} type="button" onClick={() => startEdit({ kind: "person" })}>
            Add filer
          </button>
        </div>

        {editing?.kind === "person" && (
          <RecordForm
            title={editing.person ? `Edit ${personName(editing.person)}` : "Add personal tax filer"}
            fields={
              editing.person
                ? [...personFields, { name: "isActive", label: "Active (uncheck if EzPath no longer does their taxes)", type: "checkbox", wide: true }]
                : personFields
            }
            initial={
              editing.person
                ? {
                    firstName: editing.person.firstName,
                    lastName: editing.person.lastName,
                    preferredName: text(editing.person.preferredName),
                    relationship: editing.person.relationship,
                    contactEmail: text(editing.person.contactEmail),
                    contactPhone: text(editing.person.contactPhone),
                    isActive: editing.person.isActive,
                  }
                : (editing.prefill ?? { relationship: people.length === 0 ? "PRIMARY" : "SPOUSE" })
            }
            submitLabel={editing.person ? "Save filer" : "Add filer"}
            onCancel={() => setEditing(null)}
            onSubmit={(values) =>
              editing.person
                ? save(`/api/admin/people/${editing.person.id}`, "PATCH", values, "Person saved.")
                : save(`/api/admin/workspaces/${workspace.id}/people`, "POST", values, "Person added.")
            }
          />
        )}

        {people.length === 0 ? (
          editing?.kind !== "person" && (
            <div className={styles.emptyCallout}>
              <p className={styles.muted}>
                No personal tax filers yet. If EzPath does {primaryLabel}’s personal taxes, add
                them as the primary filer.
              </p>
              <button
                className={styles.primaryButton}
                type="button"
                onClick={() => startEdit({ kind: "person", prefill: primaryPrefill })}
              >
                Add {primaryLabel} as the primary filer
              </button>
            </div>
          )
        ) : (
          <div className={styles.card}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Relationship</th>
                  <th>Contact</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{personName(person)}</strong>
                      {person.preferredName && (
                        <div className={styles.subtle}>{person.firstName} {person.lastName}</div>
                      )}
                      {!person.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
                    </td>
                    <td>{RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}</td>
                    <td>
                      {person.contactEmail ?? "—"}
                      {person.contactPhone && <div className={styles.subtle}>{person.contactPhone}</div>}
                    </td>
                    <td className={styles.rowActions}>
                      <div className={styles.rowButtons}>
                        <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "person", person })}>
                          Edit
                        </button>
                        <button
                          className={styles.dangerLink}
                          type="button"
                          onClick={() =>
                            startDelete({ key: `person-${person.id}`, path: `/api/admin/people/${person.id}`, label: personName(person) })
                          }
                        >
                          Delete
                        </button>
                      </div>
                      {renderDeleteConfirm(`person-${person.id}`)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Companies */}
      <section className={styles.section} aria-labelledby="companies-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="companies-heading">Companies</h2>
            <p className={styles.subtle}>Businesses EzPath keeps the books or filings for.</p>
          </div>
          <button className={styles.secondaryButton} type="button" onClick={() => startEdit({ kind: "company" })}>
            Add company
          </button>
        </div>

        {editing?.kind === "company" && (
          <RecordForm
            title={editing.company ? `Edit ${editing.company.name}` : "Add company"}
            fields={companyFields}
            initial={
              editing.company
                ? {
                    name: editing.company.name,
                    corporationNumber: text(editing.company.corporationNumber),
                    status: editing.company.status,
                    industry: text(editing.company.industry),
                    contactEmail: text(editing.company.contactEmail),
                    contactPhone: text(editing.company.contactPhone),
                    address: text(editing.company.address),
                  }
                : { status: "ACTIVE" }
            }
            submitLabel={editing.company ? "Save company" : "Add company"}
            onCancel={() => setEditing(null)}
            onSubmit={(values) =>
              editing.company
                ? save(`/api/admin/companies/${editing.company.id}`, "PATCH", values, "Company saved.")
                : save(`/api/admin/workspaces/${workspace.id}/companies`, "POST", values, "Company added.")
            }
          />
        )}

        {companies.length === 0 && (
          <p className={styles.emptyText}>No companies yet. Personal-tax-only clients don’t need one.</p>
        )}

        {companies.map((company) => (
          <article key={company.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2>{company.name}</h2>
                <p className={styles.subtle}>
                  {[
                    company.corporationNumber && `Corp. no. ${company.corporationNumber}`,
                    company.industry,
                    company.contactEmail,
                    company.contactPhone,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No details yet"}
                </p>
                {company.address && <p className={styles.subtle}>{company.address}</p>}
              </div>
              <div className={styles.rowButtons}>
                <span className={`${styles.badge} ${company.status === "ACTIVE" ? styles.badgeGood : styles.badgeMuted}`}>
                  {COMPANY_STATUS_LABELS[company.status] ?? company.status}
                </span>
                <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "company", company })}>
                  Edit
                </button>
                <button
                  className={styles.dangerLink}
                  type="button"
                  onClick={() =>
                    startDelete({ key: `company-${company.id}`, path: `/api/admin/companies/${company.id}`, label: company.name })
                  }
                >
                  Delete
                </button>
              </div>
            </div>
            {renderDeleteConfirm(`company-${company.id}`)}

            {/* Registrations */}
            <div className={styles.subsectionHeader}>
              <h3>Registrations</h3>
              <button
                className={styles.linkButton}
                type="button"
                onClick={() => startEdit({ kind: "registration", companyId: company.id })}
              >
                Add registration
              </button>
            </div>
            {editing?.kind === "registration" && editing.companyId === company.id && (
              <RecordForm
                title={editing.registration ? "Edit registration" : "Add registration"}
                description="Account numbers and identifiers. Numbers and dates are visible to the client; notes are not."
                fields={registrationFields}
                initial={
                  editing.registration
                    ? {
                        authority: editing.registration.authority,
                        registrationType: editing.registration.registrationType,
                        registrationNumber: text(editing.registration.registrationNumber),
                        jurisdiction: text(editing.registration.jurisdiction),
                        status: text(editing.registration.status),
                        registeredAt: text(editing.registration.registeredAt),
                        expiresAt: text(editing.registration.expiresAt),
                        notes: text(editing.registration.notes),
                      }
                    : {}
                }
                submitLabel="Save registration"
                onCancel={() => setEditing(null)}
                onSubmit={(values) =>
                  editing.registration
                    ? save(`/api/admin/registrations/${editing.registration.id}`, "PATCH", values, "Registration saved.")
                    : save(`/api/admin/companies/${company.id}/registrations`, "POST", values, "Registration added.")
                }
              />
            )}
            {company.companyRegistrations_on_company.length === 0 ? (
              <p className={styles.emptyText}>No registrations yet.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Authority</th>
                    <th>Type</th>
                    <th>Number</th>
                    <th>Dates</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {company.companyRegistrations_on_company.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        {registration.authority}
                        {registration.jurisdiction && <div className={styles.subtle}>{registration.jurisdiction}</div>}
                      </td>
                      <td>
                        {registration.registrationType}
                        {registration.status && <div className={styles.subtle}>{registration.status}</div>}
                      </td>
                      <td className={styles.mono}>{registration.registrationNumber ?? "—"}</td>
                      <td className={styles.subtle}>
                        {registration.registeredAt ?? "—"}
                        {registration.expiresAt && ` → ${registration.expiresAt}`}
                      </td>
                      <td className={styles.rowActions}>
                        <div className={styles.rowButtons}>
                          <button
                            className={styles.linkButton}
                            type="button"
                            onClick={() => startEdit({ kind: "registration", companyId: company.id, registration })}
                          >
                            Edit
                          </button>
                          <button
                            className={styles.dangerLink}
                            type="button"
                            onClick={() =>
                              startDelete({
                                key: `registration-${registration.id}`,
                                path: `/api/admin/registrations/${registration.id}`,
                                label: `${registration.authority} ${registration.registrationType}`,
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                        {renderDeleteConfirm(`registration-${registration.id}`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* Authorizations */}
            <div className={styles.subsectionHeader}>
              <h3>Representative authorizations</h3>
              <button
                className={styles.linkButton}
                type="button"
                onClick={() => startEdit({ kind: "authorization", companyId: company.id })}
              >
                Add authorization
              </button>
            </div>
            {editing?.kind === "authorization" && editing.companyId === company.id && (
              <RecordForm
                title={editing.authorization ? "Edit authorization" : "Add authorization"}
                description="Whether EzPath is authorized to act for this company. Not shown to the client."
                fields={authorizationFields}
                initial={
                  editing.authorization
                    ? {
                        authorityName: editing.authorization.authorityName,
                        registryType: editing.authorization.registryType,
                        isAuthorized: editing.authorization.isAuthorized,
                        status: text(editing.authorization.status),
                        notes: text(editing.authorization.notes),
                      }
                    : { isAuthorized: false }
                }
                submitLabel="Save authorization"
                onCancel={() => setEditing(null)}
                onSubmit={(values) =>
                  editing.authorization
                    ? save(`/api/admin/authorizations/${editing.authorization.id}`, "PATCH", values, "Authorization saved.")
                    : save(`/api/admin/companies/${company.id}/authorizations`, "POST", values, "Authorization added.")
                }
              />
            )}
            {company.companyAuthorizations_on_company.length === 0 ? (
              <p className={styles.emptyText}>No authorizations recorded.</p>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Authority</th>
                    <th>Type</th>
                    <th>Authorized</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {company.companyAuthorizations_on_company.map((authorization) => (
                    <tr key={authorization.id}>
                      <td>{authorization.authorityName}</td>
                      <td>
                        {authorization.registryType}
                        {authorization.status && <div className={styles.subtle}>{authorization.status}</div>}
                      </td>
                      <td>
                        <span className={`${styles.badge} ${authorization.isAuthorized ? styles.badgeGood : styles.badgeWarn}`}>
                          {authorization.isAuthorized ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className={styles.rowActions}>
                        <div className={styles.rowButtons}>
                          <button
                            className={styles.linkButton}
                            type="button"
                            onClick={() => startEdit({ kind: "authorization", companyId: company.id, authorization })}
                          >
                            Edit
                          </button>
                          <button
                            className={styles.dangerLink}
                            type="button"
                            onClick={() =>
                              startDelete({
                                key: `authorization-${authorization.id}`,
                                path: `/api/admin/authorizations/${authorization.id}`,
                                label: `${authorization.authorityName} authorization`,
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                        {renderDeleteConfirm(`authorization-${authorization.id}`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </article>
        ))}
      </section>

      {/* Portal access */}
      <section className={styles.section} aria-labelledby="access-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="access-heading">Portal access</h2>
            <p className={styles.subtle}>Invitations and deactivation are managed on the Clients page.</p>
          </div>
        </div>
        <div className={styles.card}>
          {workspace.workspaceMemberships_on_workspace.length === 0 ? (
            <p className={styles.muted}>Nobody has access yet.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Login</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {workspace.workspaceMemberships_on_workspace.map((member) => (
                  <tr key={member.user.id}>
                    <td>{member.user.email}</td>
                    <td>{member.role === "WORKSPACE_ADMIN" ? "Client administrator" : "Client"}</td>
                    <td>
                      {!member.isActive ? (
                        <span className={`${styles.badge} ${styles.badgeMuted}`}>Removed</span>
                      ) : !member.user.isActive ? (
                        <span className={`${styles.badge} ${styles.badgeMuted}`}>Deactivated</span>
                      ) : member.acceptedAt ? (
                        <span className={`${styles.badge} ${styles.badgeGood}`}>Active</span>
                      ) : (
                        <span className={`${styles.badge} ${styles.badgeInfo}`}>Invited</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
