"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { portalApi } from "@/lib/api";
import { businessFolder } from "@/lib/documentFolders";
import { dueState } from "@/lib/filingCatalog";
import { MONTH_LONG } from "@/lib/fiscal";
import {
  AUTHORIZATION_AUTHORITIES,
  AUTHORIZATION_TYPES,
  BUSINESS_TYPE_LABELS,
  COMPANY_STATUS_LABELS,
  REGISTRATION_AUTHORITIES,
  REGISTRATION_TYPES,
  RELATIONSHIP_LABELS,
  personName,
} from "./labels";
import styles from "./portal.module.css";
import { DocumentsPanel } from "./DocumentsPanel";
import { type FilingRow, FilingsPanel } from "./FilingsPanel";
import { type CredentialRow, CredentialsPanel } from "./CredentialsPanel";
import { type NoteRow, NotesPanel } from "./NotesPanel";
import { PersonPii } from "./PersonPii";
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
  fiscalYearEndMonth: number;
  businessType: string;
  localFolderName: string | null;
  owner: { id: string } | null;
  industry: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  companyRegistrations_on_company: Registration[];
  companyAuthorizations_on_company: Authorization[];
  filingObligations_on_company: FilingRow[];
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
  sinLast3: string | null;
  hasDateOfBirth: boolean;
  filingObligations_on_person: FilingRow[];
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
  clientNotes_on_workspace: NoteRow[];
  credentials_on_workspace: CredentialRow[];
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

function businessFields(people: Person[]): FieldDef[] {
  return [
    { name: "name", label: "Name (legal name)", required: true, maxLength: 200, wide: true },
    {
      name: "businessType",
      label: "Type",
      type: "select",
      options: Object.entries(BUSINESS_TYPE_LABELS).map(([value, label]) => ({ value, label })),
    },
    {
      name: "ownerId",
      label: "Owner",
      type: "select",
      options: [
        { value: "", label: "No owner on file" },
        ...people.map((person) => ({ value: person.id, label: personName(person) })),
      ],
      hint: "For sole proprietorships and rentals: the filer whose personal return includes it.",
    },
    {
      name: "corporationNumber",
      label: "Corporation number",
      maxLength: 50,
      hint: "Corporations only.",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: Object.entries(COMPANY_STATUS_LABELS).map(([value, label]) => ({ value, label })),
    },
    {
      name: "fiscalYearEndMonth",
      label: "Fiscal year end",
      type: "select",
      options: MONTH_LONG.map((month, index) => ({ value: String(index + 1), label: month })),
      hint: "Quarters and fiscal years follow this month. Usually December except corporations.",
    },
    {
      name: "localFolderName",
      label: "Local folder name",
      maxLength: 100,
      hint: "Its folder on your computer, e.g. 14268644CanadaInc. Blank = the name without spaces.",
    },
    { name: "industry", label: "Industry", maxLength: 120 },
    { name: "contactEmail", label: "Email", type: "email", maxLength: 254 },
    { name: "contactPhone", label: "Phone", type: "tel", maxLength: 40 },
    { name: "address", label: "Address", type: "textarea", maxLength: 500, wide: true },
  ];
}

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

function CompanySection({
  sectionId,
  title,
  description,
  open,
  onToggle,
  meta,
  children,
}: {
  sectionId: string;
  title: string;
  description: string;
  open: boolean;
  onToggle: () => void;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.accordionItem}>
      <button
        type="button"
        className={styles.accordionHeader}
        aria-expanded={open}
        aria-controls={sectionId}
        onClick={onToggle}
      >
        <span className={styles.accordionTitle}>
          <strong>{title}</strong>
          <span>{description}</span>
        </span>
        <span className={styles.accordionMeta}>
          {meta}
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} aria-hidden="true">
            ⌄
          </span>
        </span>
      </button>
      {open && (
        <div id={sectionId} className={styles.accordionBody}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Active filings, flagged when any is overdue. */
function FilingsMeta({ filings }: { filings: FilingRow[] }) {
  const active = filings.filter((filing) => filing.isActive !== false);
  const overdue = active.filter((filing) => dueState(filing.nextDueDate) === "overdue").length;
  return (
    <>
      {overdue > 0 && <span className={`${styles.badge} ${styles.badgeDanger}`}>{overdue} overdue</span>}
      <span className={styles.badge}>{active.length}</span>
    </>
  );
}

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
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());

  function toggleSection(key: string) {
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  function openSection(key: string) {
    setOpenSections((current) => (current.has(key) ? current : new Set(current).add(key)));
  }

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

  async function recordChanged(message: string) {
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
    if (next.kind === "company" && next.company) openSection(`${next.company.id}:profile`);
    if (next.kind === "registration") openSection(`${next.companyId}:registrations`);
    if (next.kind === "authorization") openSection(`${next.companyId}:authorizations`);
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
  const notes = workspace.clientNotes_on_workspace;
  const credentials = workspace.credentials_on_workspace;
  const noteAbout = [
    { value: "", label: "Client in general" },
    ...people.map((person) => ({ value: `person:${person.id}`, label: personName(person) })),
    ...companies.map((company) => ({ value: `company:${company.id}`, label: company.name })),
  ];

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
  const documentOptions = {
    people: people.map((person) => ({
      id: person.id,
      label: personName(person),
      firstName: person.firstName,
      lastName: person.lastName,
    })),
    companies: companies.map((company) => ({
      id: company.id,
      label: company.name,
      fiscalYearEndMonth: company.fiscalYearEndMonth,
      businessType: company.businessType,
      localFolderName: company.localFolderName,
    })),
  };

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
                  <th>SIN / date of birth</th>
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
                    <td>
                      <PersonPii
                        personId={person.id}
                        sinLast3={person.sinLast3}
                        hasDateOfBirth={person.hasDateOfBirth}
                        onChanged={recordChanged}
                      />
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

        {people.length > 0 && (
          <div className={styles.accordion}>
            {people.map((person) => (
              <CompanySection
                key={person.id}
                sectionId={`${person.id}:filings`}
                title={`Filings · ${personName(person)}`}
                description="Personal returns (T1, TP-1) and other filings, due dates and history"
                open={openSections.has(`${person.id}:filings`)}
                onToggle={() => toggleSection(`${person.id}:filings`)}
                meta={<FilingsMeta filings={person.filingObligations_on_person} />}
              >
                <FilingsPanel
                  mode="admin"
                  filings={person.filingObligations_on_person}
                  target={{ kind: "person", id: person.id }}
                  onChanged={recordChanged}
                />
              </CompanySection>
            ))}
          </div>
        )}
      </section>

      {/* Companies */}
      <section className={styles.section} aria-labelledby="companies-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="companies-heading">Businesses</h2>
            <p className={styles.subtle}>
              Corporations, sole proprietorships (e.g. a self-employed driver), partnerships and
              rental properties.
            </p>
          </div>
          <button className={styles.secondaryButton} type="button" onClick={() => startEdit({ kind: "company" })}>
            Add business
          </button>
        </div>

        {editing?.kind === "company" && !editing.company && (
          <RecordForm
            title="Add business"
            fields={businessFields(people)}
            initial={{ status: "ACTIVE", fiscalYearEndMonth: "12", businessType: "CORPORATION", ownerId: "" }}
            submitLabel="Add business"
            onCancel={() => setEditing(null)}
            onSubmit={(values) =>
              save(`/api/admin/workspaces/${workspace.id}/companies`, "POST", values, "Business added.")
            }
          />
        )}

        {companies.length === 0 && (
          <p className={styles.emptyText}>
            No businesses yet. Personal-tax-only clients without self-employment or rental income
            don’t need one.
          </p>
        )}

        {companies.map((company) => {
          const key = (section: string) => `${company.id}:${section}`;
          const isEditingCompany = editing?.kind === "company" && editing.company?.id === company.id;
          return (
          <article key={company.id} className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>{company.name}</h2>
              <div className={styles.rowButtons}>
                <span className={`${styles.badge} ${styles.badgeInfo}`}>
                  {BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}
                </span>
                <span className={`${styles.badge} ${company.status === "ACTIVE" ? styles.badgeGood : styles.badgeMuted}`}>
                  {COMPANY_STATUS_LABELS[company.status] ?? company.status}
                </span>
              </div>
            </div>

            <div className={styles.accordion}>
              <CompanySection
                sectionId={key("profile")}
                title="Profile"
                description="Identity, type, owner and contact info"
                open={openSections.has(key("profile"))}
                onToggle={() => toggleSection(key("profile"))}
              >
                {isEditingCompany && editing.company ? (
                  <RecordForm
                    title={`Edit ${editing.company.name}`}
                    fields={businessFields(people)}
                    initial={{
                      name: editing.company.name,
                      businessType: editing.company.businessType ?? "CORPORATION",
                      ownerId: editing.company.owner?.id ?? "",
                      localFolderName: text(editing.company.localFolderName),
                      corporationNumber: text(editing.company.corporationNumber),
                      status: editing.company.status,
                      fiscalYearEndMonth: String(editing.company.fiscalYearEndMonth ?? 12),
                      industry: text(editing.company.industry),
                      contactEmail: text(editing.company.contactEmail),
                      contactPhone: text(editing.company.contactPhone),
                      address: text(editing.company.address),
                    }}
                    submitLabel="Save business"
                    onCancel={() => setEditing(null)}
                    onSubmit={(values) =>
                      save(`/api/admin/companies/${company.id}`, "PATCH", values, "Business saved.")
                    }
                  />
                ) : (
                  <>
                    <dl className={styles.detailList}>
                      <dt>Legal name</dt>
                      <dd>{company.name}</dd>
                      <dt>Type</dt>
                      <dd>{BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}</dd>
                      {company.owner && (
                        <>
                          <dt>Owner</dt>
                          <dd>
                            {(() => {
                              const owner = people.find((person) => person.id === company.owner?.id);
                              return owner ? personName(owner) : "—";
                            })()}
                          </dd>
                        </>
                      )}
                      {company.businessType === "CORPORATION" && (
                        <>
                          <dt>Corporation number</dt>
                          <dd className={styles.mono}>{company.corporationNumber ?? "—"}</dd>
                        </>
                      )}
                      <dt>Local folder</dt>
                      <dd className={styles.mono}>{businessFolder(company)}</dd>
                      <dt>Status</dt>
                      <dd>{COMPANY_STATUS_LABELS[company.status] ?? company.status}</dd>
                      <dt>Fiscal year end</dt>
                      <dd>{MONTH_LONG[(company.fiscalYearEndMonth ?? 12) - 1]}</dd>
                      <dt>Industry</dt>
                      <dd>{company.industry ?? "—"}</dd>
                      <dt>Email</dt>
                      <dd>{company.contactEmail ?? "—"}</dd>
                      <dt>Phone</dt>
                      <dd>{company.contactPhone ?? "—"}</dd>
                      <dt>Address</dt>
                      <dd>{company.address ?? "—"}</dd>
                    </dl>
                    <div className={styles.sectionActions}>
                      <span />
                      <div className={styles.rowButtons}>
                        <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "company", company })}>
                          Edit profile
                        </button>
                        <button
                          className={styles.dangerLink}
                          type="button"
                          onClick={() =>
                            startDelete({ key: `company-${company.id}`, path: `/api/admin/companies/${company.id}`, label: company.name })
                          }
                        >
                          Delete business
                        </button>
                      </div>
                    </div>
                    {renderDeleteConfirm(`company-${company.id}`)}
                  </>
                )}
              </CompanySection>

              <CompanySection
                sectionId={key("registrations")}
                title="Registrations"
                description="Federal, provincial, territorial and other registry numbers"
                open={openSections.has(key("registrations"))}
                onToggle={() => toggleSection(key("registrations"))}
                meta={<span className={styles.badge}>{company.companyRegistrations_on_company.length}</span>}
              >
                <div className={styles.sectionActions}>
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
              </CompanySection>

              <CompanySection
                sectionId={key("credentials")}
                title="Credentials"
                description="Agency access codes and passwords (encrypted, admin only)"
                open={openSections.has(key("credentials"))}
                onToggle={() => toggleSection(key("credentials"))}
                meta={
                  <span className={styles.badge}>
                    {credentials.filter((row) => row.company?.id === company.id).length}
                  </span>
                }
              >
                <CredentialsPanel
                  workspaceId={workspace.id}
                  credentials={credentials}
                  scope={{ companyId: company.id }}
                  about={noteAbout}
                  onChanged={recordChanged}
                />
              </CompanySection>

              <CompanySection
                sectionId={key("authorizations")}
                title="Authorizations"
                description="Whether EzPath is authorized to represent the business at each agency"
                open={openSections.has(key("authorizations"))}
                onToggle={() => toggleSection(key("authorizations"))}
                meta={<span className={styles.badge}>{company.companyAuthorizations_on_company.length}</span>}
              >
                <div className={styles.sectionActions}>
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
              </CompanySection>

              <CompanySection
                sectionId={key("filings")}
                title="Filings"
                description="Required reports, due dates and filing history"
                open={openSections.has(key("filings"))}
                onToggle={() => toggleSection(key("filings"))}
                meta={<FilingsMeta filings={company.filingObligations_on_company} />}
              >
                <FilingsPanel
                  mode="admin"
                  filings={company.filingObligations_on_company}
                  target={{ kind: "business", id: company.id, yearEndMonth: company.fiscalYearEndMonth }}
                  onChanged={recordChanged}
                />
              </CompanySection>

              <CompanySection
                sectionId={key("notes")}
                title="Notes"
                description="Conversation notes, follow-ups and work items"
                open={openSections.has(key("notes"))}
                onToggle={() => toggleSection(key("notes"))}
                meta={
                  <span className={styles.badge}>
                    {notes.filter((note) => note.company?.id === company.id).length}
                  </span>
                }
              >
                <NotesPanel
                  workspaceId={workspace.id}
                  notes={notes}
                  scope={{ companyId: company.id }}
                  about={noteAbout}
                  onChanged={recordChanged}
                />
              </CompanySection>

              <CompanySection
                sectionId={key("documents")}
                title="Documents"
                description="Statements, returns, receipts and signed documents"
                open={openSections.has(key("documents"))}
                onToggle={() => toggleSection(key("documents"))}
              >
                <DocumentsPanel
                  workspaceId={workspace.id}
                  mode="admin"
                  currentUserId=""
                  options={documentOptions}
                  companyId={company.id}
                  workspaceCode={workspace.workspaceCode}
                />
              </CompanySection>
            </div>
          </article>
          );
        })}
      </section>

      {/* Credentials */}
      <section className={styles.section} aria-labelledby="credentials-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="credentials-heading">Credentials</h2>
            <p className={styles.subtle}>
              Agency logins and access codes for this client, encrypted. Revealing one asks for
              your password and is logged.
            </p>
          </div>
        </div>
        <div className={styles.card}>
          <CredentialsPanel
            workspaceId={workspace.id}
            credentials={credentials}
            scope={null}
            about={noteAbout}
            onChanged={recordChanged}
          />
        </div>
      </section>

      {/* Notes */}
      <section className={styles.section} aria-labelledby="notes-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="notes-heading">Notes</h2>
            <p className={styles.subtle}>
              Every note for this client: calls, decisions and follow-ups. Staff only.
            </p>
          </div>
        </div>
        <div className={styles.card}>
          <NotesPanel
            workspaceId={workspace.id}
            notes={notes}
            scope={null}
            about={noteAbout}
            onChanged={recordChanged}
          />
        </div>
      </section>

      {/* Documents */}
      <section className={styles.section} aria-labelledby="documents-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="documents-heading">Documents</h2>
            <p className={styles.subtle}>
              Everything for this client, grouped by folder. Organize uploads into a business’s
              or person’s folder, or download a year as a ZIP in your folder layout.
            </p>
          </div>
        </div>
        <div className={styles.card}>
          <DocumentsPanel
            workspaceId={workspace.id}
            mode="admin"
            currentUserId=""
            options={documentOptions}
            showExport
            workspaceCode={workspace.workspaceCode}
          />
        </div>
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
