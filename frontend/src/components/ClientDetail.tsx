"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { portalApi } from "@/lib/api";
import { getFirebaseAuth } from "@/lib/firebase";
import { recordRecentClient } from "@/lib/recentClients";
import { businessFolder } from "@/lib/documentFolders";
import { dueState, formatDate, periodLabel, todayYmd } from "@/lib/filingCatalog";
import { MONTH_LONG } from "@/lib/fiscal";
import {
  AUTHORIZATION_AUTHORITIES,
  AUTHORIZATION_TYPES,
  BUSINESS_TYPE_LABELS,
  COMPANY_ROLE_LABELS,
  COMPANY_STATUS_LABELS,
  REGISTRATION_AUTHORITIES,
  REGISTRATION_TYPES,
  RELATIONSHIP_LABELS,
  personName,
} from "./labels";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";
import { ConversationsPanel } from "./Conversations";
import { DocumentsPanel } from "./DocumentsPanel";
import { DueBadge, type FilingRow, FilingsPanel } from "./FilingsPanel";
import { type CredentialRow, CredentialsPanel } from "./CredentialsPanel";
import { FollowUpBadge, type NoteRow, NotesPanel } from "./NotesPanel";
import { LedgerPanel } from "./LedgerPanel";
import { PersonPii } from "./PersonPii";
import { type CompanyRoleRow, CompanyRolesPanel } from "./CompanyRolesPanel";
import { AuditLog } from "./AuditLog";
import { type AccessRequestRow, AccessRequestsList, AdminMembersPanel, entitiesFor, inviteStateFor } from "./TeamAccess";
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
  companyRoles_on_company: CompanyRoleRow[];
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
  filesPersonalTaxes: boolean;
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
    access: string;
    scope: string[] | null;
    user: { id: string; email: string; displayName: string; isActive: boolean };
  }[];
  workspaceInvitations_on_workspace: { id: string; email: string; status: string; expiresAt: string; createdAt: string }[];
  workspaceAccessRequests_on_workspace: AccessRequestRow[];
  staffAssignments_on_workspace: { user: { id: string; email: string; displayName: string; isActive: boolean } }[];
};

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
  {
    name: "filesPersonalTaxes",
    label: "EzPath does their personal taxes (untick for an owner or director who is only a contact)",
    type: "checkbox",
    wide: true,
  },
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
      hint: "Sole proprietorships and rentals: whose personal return includes it. For corporations, use Owners & directors.",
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


// What the main panel shows. Each person and business has the same kind of
// page: a header and tabs.
type View =
  | { kind: "overview" }
  | { kind: "person"; id: string }
  | { kind: "company"; id: string }
  | { kind: "access" }
  | { kind: "add-person" }
  | { kind: "add-company" };

type Editing =
  | { kind: "profile" }
  | { kind: "person" }
  | { kind: "company" }
  | { kind: "registration"; registration?: Registration }
  | { kind: "authorization"; authorization?: Authorization };

type Deleting = { path: string; label: string; key: string; after?: View };

const OVERVIEW_TABS = ["summary", "conversations", "notes", "credentials", "documents", "activity"] as const;
const PERSON_TABS = ["profile", "filings", "transactions", "credentials", "notes", "documents"] as const;
const COMPANY_TABS = [
  "profile",
  "owners",
  "registrations",
  "filings",
  "transactions",
  "credentials",
  "authorizations",
  "notes",
  "documents",
] as const;

const TAB_LABELS: Record<string, string> = {
  summary: "Summary",
  conversations: "Conversations",
  profile: "Profile",
  owners: "Owners & directors",
  registrations: "Registrations",
  filings: "Filings",
  transactions: "Transactions",
  credentials: "Credentials",
  authorizations: "Authorizations",
  notes: "Notes",
  documents: "Documents",
  activity: "Activity",
};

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

function activeFilings(filings: FilingRow[]) {
  return filings.filter((filing) => filing.isActive !== false);
}

function overdueCount(filings: FilingRow[]) {
  return activeFilings(filings).filter((filing) => dueState(filing.nextDueDate) === "overdue").length;
}

/** "#company=<id>&tab=filings" ↔ view and tab, so refresh and links keep the place. */
function readHash(): { view: View; tab: string } {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const tab = params.get("tab") ?? "";
  if (params.get("person")) return { view: { kind: "person", id: params.get("person")! }, tab };
  if (params.get("company")) return { view: { kind: "company", id: params.get("company")! }, tab };
  if (params.has("access")) return { view: { kind: "access" }, tab };
  return { view: { kind: "overview" }, tab };
}

function writeHash(view: View, tab: string) {
  const params = new URLSearchParams();
  if (view.kind === "person") params.set("person", view.id);
  if (view.kind === "company") params.set("company", view.id);
  if (view.kind === "access") params.set("access", "");
  if (tab && view.kind !== "access") params.set("tab", tab);
  const hash = params.toString();
  window.history.replaceState(null, "", hash ? `#${hash}` : window.location.pathname + window.location.search);
}

function Tabs({
  tabs,
  current,
  onChange,
  counts = {},
  alerts = {},
}: {
  tabs: readonly string[];
  current: string;
  onChange: (tab: string) => void;
  counts?: Record<string, number>;
  alerts?: Record<string, number>;
}) {
  return (
    <div className={styles.tabBar} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={current === tab}
          className={`${styles.tab} ${current === tab ? styles.tabActive : ""}`}
          onClick={() => onChange(tab)}
        >
          {TAB_LABELS[tab]}
          {alerts[tab] ? (
            <span className={`${styles.badge} ${styles.badgeDanger}`}>{alerts[tab]}</span>
          ) : counts[tab] ? (
            <span className={styles.tabCount}>{counts[tab]}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function ClientDetail({ workspaceId }: { workspaceId: string }) {
  const [workspace, setWorkspace] = useState<WorkspaceDetail | null>(null);
  // Managers can't reveal secrets (unless allowed) or manage client logins.
  const [viewer, setViewer] = useState({ isAdmin: false, canRevealSecrets: false });
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<View>({ kind: "overview" });
  const [tab, setTab] = useState("summary");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmArchive, setConfirmArchive] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await portalApi<{
        workspace: WorkspaceDetail;
        viewer: { isAdmin: boolean; canRevealSecrets: boolean };
      }>(`/api/admin/workspaces/${workspaceId}`);
      setWorkspace(result.workspace);
      setViewer(result.viewer);
      const uid = getFirebaseAuth().currentUser?.uid;
      if (uid) recordRecentClient(uid, workspaceId);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t load this client.");
    }
  }, [workspaceId]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      const fromHash = readHash();
      setView(fromHash.view);
      if (fromHash.tab) setTab(fromHash.tab);
      return load();
    });
  }, [load]);

  function go(next: View, nextTab?: string) {
    const tabs =
      next.kind === "person" ? PERSON_TABS : next.kind === "company" ? COMPANY_TABS : OVERVIEW_TABS;
    const chosen = nextTab && (tabs as readonly string[]).includes(nextTab) ? nextTab : tabs[0];
    setView(next);
    setTab(chosen);
    setEditing(null);
    setDeleting(null);
    setNotice("");
    writeHash(next, chosen);
  }

  function changeTab(next: string) {
    setTab(next);
    setEditing(null);
    setDeleting(null);
    writeHash(view, next);
  }

  async function setArchived(archive: boolean) {
    setBusy(true);
    setNotice("");
    try {
      await portalApi(`/api/admin/workspaces/${workspaceId}/status`, {
        method: "POST",
        body: { status: archive ? "ARCHIVED" : "ACTIVE" },
      });
      setConfirmArchive(false);
      setNotice(archive ? "Client archived." : "Client reactivated.");
      await load();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t change the client’s status.");
    } finally {
      setBusy(false);
    }
  }

  async function recordChanged(message: string) {
    setNotice(message);
    await load();
  }

  async function save(path: string, method: "POST" | "PATCH", values: FormValues, message: string) {
    const result = await portalApi<{ id?: string }>(path, { method, body: blankToNull(values) });
    setEditing(null);
    setNotice(message);
    await load();
    return result;
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError("");
    try {
      await portalApi(deleting.path, { method: "DELETE" });
      const message = `${deleting.label} was deleted.`;
      if (deleting.after) go(deleting.after);
      setDeleting(null);
      setNotice(message);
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
    return <Skeleton label="Loading client…" cards={3} />;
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
  const contactEmail = workspace.contactEmail?.toLowerCase();
  const activeMembership =
    workspace.workspaceMemberships_on_workspace.find(
      (m) => m.isActive && (!contactEmail || m.user.email.toLowerCase() === contactEmail),
    ) ?? workspace.workspaceMemberships_on_workspace.find((m) => m.isActive);
  const pendingRequests = workspace.workspaceAccessRequests_on_workspace.filter((row) => row.status === "PENDING");
  const entities = entitiesFor(people, companies);

  // Suggest the client's contact as the primary filer when there are no people.
  const contact = activeMembership?.user;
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

  const countFor = (rows: { company: { id: string } | null; person: { id: string } | null }[], key: "company" | "person", id: string) =>
    rows.filter((row) => row[key]?.id === id).length;

  // ---------------------------------------------------------------------
  // Panels

  function renderOverview() {
    const allFilings = [
      ...people.flatMap((person) =>
        activeFilings(person.filingObligations_on_person).map((filing) => ({
          filing,
          who: personName(person),
          view: { kind: "person", id: person.id } as View,
        })),
      ),
      ...companies.flatMap((company) =>
        activeFilings(company.filingObligations_on_company).map((filing) => ({
          filing,
          who: company.name,
          view: { kind: "company", id: company.id } as View,
        })),
      ),
    ].sort((a, b) => a.filing.nextDueDate.localeCompare(b.filing.nextDueDate));
    const overdue = allFilings.filter(({ filing }) => dueState(filing.nextDueDate) === "overdue");
    const waiting = allFilings.filter(({ filing }) => filing.status === "WAITING_ON_CLIENT");
    const today = todayYmd();
    const followUps = notes
      .filter((note) => note.followUpOn && !note.isDone)
      .sort((a, b) => (a.followUpOn ?? "").localeCompare(b.followUpOn ?? ""));
    const dueFollowUps = followUps.filter((note) => (note.followUpOn ?? "") <= today);
    const pinned = notes.filter((note) => note.isPinned);

    return (
      <>
        <Tabs
          tabs={OVERVIEW_TABS}
          current={tab}
          onChange={changeTab}
          counts={{ notes: notes.length, credentials: credentials.length }}
        />
        {tab === "summary" && (
          <>
            <div className={styles.alertRow}>
              <div className={`${styles.alertTile} ${overdue.length ? styles.alertTileDanger : ""}`}>
                <strong>{overdue.length}</strong>
                <span>Overdue filings</span>
              </div>
              <div className={`${styles.alertTile} ${waiting.length ? styles.alertTileWarn : ""}`}>
                <strong>{waiting.length}</strong>
                <span>Waiting on client</span>
              </div>
              <div className={`${styles.alertTile} ${dueFollowUps.length ? styles.alertTileWarn : ""}`}>
                <strong>{dueFollowUps.length}</strong>
                <span>Follow-ups due</span>
              </div>
            </div>

            <h3 className={styles.panelHeading}>Coming up</h3>
            {allFilings.length === 0 ? (
              <p className={styles.emptyText}>
                No filings yet. Open a person or business on the left and add them under Filings.
              </p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>For</th>
                      <th>Report</th>
                      <th>Period</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allFilings.slice(0, 8).map(({ filing, who, view: target }) => (
                      <tr key={filing.id}>
                        <td>
                          <button className={styles.linkButton} type="button" onClick={() => go(target, "filings")}>
                            {who}
                          </button>
                        </td>
                        <td>{filing.reportName}</td>
                        <td>{periodLabel(filing.frequency, filing.nextPeriodEnd)}</td>
                        <td>
                          {formatDate(filing.nextDueDate)} <DueBadge dueDate={filing.nextDueDate} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(pinned.length > 0 || followUps.length > 0) && (
              <>
                <h3 className={styles.panelHeading}>Pinned notes and follow-ups</h3>
                <ul className={styles.noteList}>
                  {[...pinned, ...followUps.filter((note) => !note.isPinned)].map((note) => (
                    <li key={note.id} className={styles.noteItem}>
                      <div className={styles.noteMeta}>
                        {note.isPinned && <span className={`${styles.badge} ${styles.badgeInfo}`}>Pinned</span>}
                        <span>{noteAbout.find((option) => option.value === (note.company ? `company:${note.company.id}` : note.person ? `person:${note.person.id}` : ""))?.label}</span>
                        {note.followUpOn && <FollowUpBadge followUpOn={note.followUpOn} isDone={note.isDone} />}
                      </div>
                      <p className={styles.noteBody}>{note.body}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h3 className={styles.panelHeading}>People and businesses</h3>
            <div className={styles.entityGrid}>
              {people.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className={styles.entityCard}
                  onClick={() => go({ kind: "person", id: person.id })}
                >
                  <strong>{personName(person)}</strong>
                  <span className={styles.subtle}>
                    {person.filesPersonalTaxes ? "Personal taxes" : "Contact"} ·{" "}
                    {RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}
                    {!person.isActive && " · Inactive"}
                  </span>
                  <NextFiling filings={person.filingObligations_on_person} />
                </button>
              ))}
              {companies.map((company) => (
                <button
                  key={company.id}
                  type="button"
                  className={styles.entityCard}
                  onClick={() => go({ kind: "company", id: company.id })}
                >
                  <strong>{company.name}</strong>
                  <span className={styles.subtle}>
                    {BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType} ·{" "}
                    {COMPANY_STATUS_LABELS[company.status] ?? company.status}
                  </span>
                  <NextFiling filings={company.filingObligations_on_company} />
                </button>
              ))}
              {people.length === 0 && companies.length === 0 && (
                <p className={styles.emptyText}>
                  Nobody yet. Add a person or a business from the list on the left.
                </p>
              )}
            </div>
          </>
        )}
        {tab === "conversations" && <ConversationsPanel workspaceId={workspace!.id} about={noteAbout} />}
        {tab === "notes" && (
          <NotesPanel workspaceId={workspace!.id} notes={notes} scope={null} about={noteAbout} onChanged={recordChanged} />
        )}
        {tab === "credentials" && (
          <CredentialsPanel
            workspaceId={workspace!.id}
            credentials={credentials}
            scope={null}
            about={noteAbout}
            canReveal={viewer.canRevealSecrets}
            onChanged={recordChanged}
          />
        )}
        {tab === "documents" && (
          <DocumentsPanel
            workspaceId={workspace!.id}
            mode="admin"
            currentUserId=""
            options={documentOptions}
            showExport
            workspaceCode={workspace!.workspaceCode}
          />
        )}
        {tab === "activity" && <AuditLog workspaceId={workspace!.id} />}
      </>
    );
  }

  function renderPerson(person: Person) {
    const filingAlerts = overdueCount(person.filingObligations_on_person);
    return (
      <>
        <div className={styles.panelHeader}>
          <div>
            <h2>{personName(person)}</h2>
            <p className={styles.subtle}>
              {person.filesPersonalTaxes ? "Personal tax client" : "Contact (no personal taxes)"} ·{" "}
              {RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}
            </p>
          </div>
          {!person.isActive && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
        </div>
        <Tabs
          tabs={
            person.filesPersonalTaxes || person.filingObligations_on_person.length > 0
              ? PERSON_TABS
              : PERSON_TABS.filter((name) => name !== "filings" && name !== "transactions")
          }
          current={tab}
          onChange={changeTab}
          alerts={{ filings: filingAlerts }}
          counts={{
            filings: activeFilings(person.filingObligations_on_person).length,
            credentials: countFor(credentials, "person", person.id),
            notes: countFor(notes, "person", person.id),
          }}
        />
        {tab === "profile" &&
          (editing?.kind === "person" ? (
            <RecordForm
              title={`Edit ${personName(person)}`}
              fields={[...personFields, { name: "isActive", label: "Active (uncheck when they’re no longer part of this client)", type: "checkbox", wide: true }]}
              initial={{
                firstName: person.firstName,
                lastName: person.lastName,
                preferredName: text(person.preferredName),
                relationship: person.relationship,
                contactEmail: text(person.contactEmail),
                contactPhone: text(person.contactPhone),
                isActive: person.isActive,
                filesPersonalTaxes: person.filesPersonalTaxes,
              }}
              submitLabel="Save person"
              onCancel={() => setEditing(null)}
              onSubmit={async (values) => {
                await save(`/api/admin/people/${person.id}`, "PATCH", values, "Person saved.");
              }}
            />
          ) : (
            <>
              <dl className={styles.detailList}>
                <dt>Name</dt>
                <dd>{person.firstName} {person.lastName}</dd>
                <dt>Preferred name</dt>
                <dd>{person.preferredName ?? "—"}</dd>
                <dt>Personal taxes</dt>
                <dd>{person.filesPersonalTaxes ? "Done by EzPath" : "Not done by EzPath (contact only)"}</dd>
                <dt>Relationship</dt>
                <dd>{RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}</dd>
                <dt>Roles in businesses</dt>
                <dd>
                  {(() => {
                    const held = companies.flatMap((company) =>
                      company.companyRoles_on_company
                        .filter((role) => role.person.id === person.id && !role.endDate)
                        .map((role) => ({ company, role })),
                    );
                    if (held.length === 0) return "—";
                    return held.map(({ company, role }) => (
                      <div key={role.id}>
                        <button className={styles.linkButton} type="button" onClick={() => go({ kind: "company", id: company.id }, "owners")}>
                          {company.name}
                        </button>{" "}
                        {COMPANY_ROLE_LABELS[role.role] ?? role.role}
                        {role.title ? ` (${role.title})` : ""}
                        {role.ownershipPercent !== null ? ` · ${role.ownershipPercent}%` : ""}
                      </div>
                    ));
                  })()}
                </dd>
                <dt>Email</dt>
                <dd>{person.contactEmail ?? "—"}</dd>
                <dt>Phone</dt>
                <dd>{person.contactPhone ?? "—"}</dd>
                <dt>SIN / date of birth</dt>
                <dd>
                  <PersonPii
                    personId={person.id}
                    sinLast3={person.sinLast3}
                    hasDateOfBirth={person.hasDateOfBirth}
                    canReveal={viewer.canRevealSecrets}
                    onChanged={recordChanged}
                  />
                </dd>
              </dl>
              <div className={styles.sectionActions}>
                <span />
                <div className={styles.rowButtons}>
                  <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "person" })}>
                    Edit profile
                  </button>
                  <button
                    className={styles.dangerLink}
                    type="button"
                    onClick={() =>
                      startDelete({
                        key: `person-${person.id}`,
                        path: `/api/admin/people/${person.id}`,
                        label: personName(person),
                        after: { kind: "overview" },
                      })
                    }
                  >
                    Delete filer
                  </button>
                </div>
              </div>
              {renderDeleteConfirm(`person-${person.id}`)}
            </>
          ))}
        {tab === "filings" && (
          <FilingsPanel
            mode="admin"
            filings={person.filingObligations_on_person}
            target={{ kind: "person", id: person.id }}
            onChanged={recordChanged}
          />
        )}
        {tab === "transactions" && (
          <LedgerPanel key={person.id} workspaceId={workspace!.id} book={`person:${person.id}`} mode="admin" />
        )}
        {tab === "credentials" && (
          <CredentialsPanel
            workspaceId={workspace!.id}
            credentials={credentials}
            scope={{ personId: person.id }}
            about={noteAbout}
            canReveal={viewer.canRevealSecrets}
            onChanged={recordChanged}
          />
        )}
        {tab === "notes" && (
          <NotesPanel
            workspaceId={workspace!.id}
            notes={notes}
            scope={{ personId: person.id }}
            about={noteAbout}
            onChanged={recordChanged}
          />
        )}
        {tab === "documents" && (
          <DocumentsPanel
            key={person.id}
            workspaceId={workspace!.id}
            mode="admin"
            currentUserId=""
            options={documentOptions}
            personId={person.id}
            workspaceCode={workspace!.workspaceCode}
          />
        )}
      </>
    );
  }

  function renderCompany(company: Company) {
    const owner = company.owner ? people.find((person) => person.id === company.owner?.id) : undefined;
    return (
      <>
        <div className={styles.panelHeader}>
          <div>
            <h2>{company.name}</h2>
            <p className={styles.subtle}>
              {BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}
              {owner && ` · Owner: ${personName(owner)}`}
            </p>
          </div>
          <span className={`${styles.badge} ${company.status === "ACTIVE" ? styles.badgeGood : styles.badgeMuted}`}>
            {COMPANY_STATUS_LABELS[company.status] ?? company.status}
          </span>
        </div>
        <Tabs
          tabs={COMPANY_TABS}
          current={tab}
          onChange={changeTab}
          alerts={{ filings: overdueCount(company.filingObligations_on_company) }}
          counts={{
            owners: company.companyRoles_on_company.filter((role) => !role.endDate).length,
            registrations: company.companyRegistrations_on_company.length,
            filings: activeFilings(company.filingObligations_on_company).length,
            credentials: countFor(credentials, "company", company.id),
            authorizations: company.companyAuthorizations_on_company.length,
            notes: countFor(notes, "company", company.id),
          }}
        />
        {tab === "profile" &&
          (editing?.kind === "company" ? (
            <RecordForm
              title={`Edit ${company.name}`}
              fields={businessFields(people)}
              initial={{
                name: company.name,
                businessType: company.businessType ?? "CORPORATION",
                ownerId: company.owner?.id ?? "",
                localFolderName: text(company.localFolderName),
                corporationNumber: text(company.corporationNumber),
                status: company.status,
                fiscalYearEndMonth: String(company.fiscalYearEndMonth ?? 12),
                industry: text(company.industry),
                contactEmail: text(company.contactEmail),
                contactPhone: text(company.contactPhone),
                address: text(company.address),
              }}
              submitLabel="Save business"
              onCancel={() => setEditing(null)}
              onSubmit={async (values) => {
                await save(`/api/admin/companies/${company.id}`, "PATCH", values, "Business saved.");
              }}
            />
          ) : (
            <>
              <dl className={styles.detailList}>
                <dt>Legal name</dt>
                <dd>{company.name}</dd>
                <dt>Type</dt>
                <dd>{BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}</dd>
                {owner && (
                  <>
                    <dt>Owner</dt>
                    <dd>{personName(owner)}</dd>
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
                  <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "company" })}>
                    Edit profile
                  </button>
                  <button
                    className={styles.dangerLink}
                    type="button"
                    onClick={() =>
                      startDelete({
                        key: `company-${company.id}`,
                        path: `/api/admin/companies/${company.id}`,
                        label: company.name,
                        after: { kind: "overview" },
                      })
                    }
                  >
                    Delete business
                  </button>
                </div>
              </div>
              {renderDeleteConfirm(`company-${company.id}`)}
            </>
          ))}

        {tab === "registrations" && (
          <>
            <div className={styles.sectionActions}>
              <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "registration" })}>
                Add registration
              </button>
            </div>
            {editing?.kind === "registration" && (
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
                onSubmit={async (values) => {
                  await (editing.registration
                    ? save(`/api/admin/registrations/${editing.registration.id}`, "PATCH", values, "Registration saved.")
                    : save(`/api/admin/companies/${company.id}/registrations`, "POST", values, "Registration added."));
                }}
              />
            )}
            {company.companyRegistrations_on_company.length === 0 ? (
              <p className={styles.emptyText}>No registrations yet.</p>
            ) : (
              <div className={styles.tableWrap}>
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
                              onClick={() => startEdit({ kind: "registration", registration })}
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
              </div>
            )}
          </>
        )}

        {tab === "filings" && (
          <FilingsPanel
            mode="admin"
            filings={company.filingObligations_on_company}
            target={{ kind: "business", id: company.id, yearEndMonth: company.fiscalYearEndMonth }}
            onChanged={recordChanged}
          />
        )}

        {tab === "transactions" && (
          <LedgerPanel key={company.id} workspaceId={workspace!.id} book={`company:${company.id}`} mode="admin" />
        )}
        {tab === "credentials" && (
          <CredentialsPanel
            workspaceId={workspace!.id}
            credentials={credentials}
            scope={{ companyId: company.id }}
            about={noteAbout}
            canReveal={viewer.canRevealSecrets}
            onChanged={recordChanged}
          />
        )}

        {tab === "owners" && (
          <CompanyRolesPanel
            companyId={company.id}
            roles={company.companyRoles_on_company}
            people={people}
            legacyOwnerId={company.owner?.id ?? null}
            onChanged={recordChanged}
            onAddPerson={() => go({ kind: "add-person" })}
          />
        )}
        {tab === "authorizations" && (
          <>
            <div className={styles.sectionActions}>
              <button className={styles.linkButton} type="button" onClick={() => startEdit({ kind: "authorization" })}>
                Add authorization
              </button>
            </div>
            {editing?.kind === "authorization" && (
              <RecordForm
                title={editing.authorization ? "Edit authorization" : "Add authorization"}
                description="Whether EzPath is authorized to act for this business. Not shown to the client."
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
                onSubmit={async (values) => {
                  await (editing.authorization
                    ? save(`/api/admin/authorizations/${editing.authorization.id}`, "PATCH", values, "Authorization saved.")
                    : save(`/api/admin/companies/${company.id}/authorizations`, "POST", values, "Authorization added."));
                }}
              />
            )}
            {company.companyAuthorizations_on_company.length === 0 ? (
              <p className={styles.emptyText}>No authorizations recorded.</p>
            ) : (
              <div className={styles.tableWrap}>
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
                              onClick={() => startEdit({ kind: "authorization", authorization })}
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
              </div>
            )}
          </>
        )}

        {tab === "notes" && (
          <NotesPanel
            workspaceId={workspace!.id}
            notes={notes}
            scope={{ companyId: company.id }}
            about={noteAbout}
            onChanged={recordChanged}
          />
        )}

        {tab === "documents" && (
          <DocumentsPanel
            key={company.id}
            workspaceId={workspace!.id}
            mode="admin"
            currentUserId=""
            options={documentOptions}
            companyId={company.id}
            workspaceCode={workspace!.workspaceCode}
          />
        )}
      </>
    );
  }

  function renderAccess() {
    const members = workspace!.workspaceMemberships_on_workspace.map((member) => ({
      userId: member.user.id,
      email: member.user.email,
      displayName: member.user.displayName,
      role: member.role,
      access: member.access ?? "FULL",
      scope: member.scope ?? [],
      isActive: member.isActive && member.user.isActive,
      acceptedAt: member.acceptedAt,
      invite: member.acceptedAt
        ? undefined
        : inviteStateFor(member.user.email, workspace!.workspaceInvitations_on_workspace ?? []),
    }));
    return (
      <>
        <div className={styles.panelHeader}>
          <div>
            <h2>Portal access</h2>
            <p className={styles.subtle}>
              Who can log in to this client and what they see. Removing someone here only affects
              this client. Invite, resend and deactivate the main contact from the Clients page.
            </p>
          </div>
        </div>
        {viewer.isAdmin && pendingRequests.length > 0 && (
          <>
            <h3 className={styles.panelHeading}>Waiting for your approval</h3>
            <AccessRequestsList
              requests={pendingRequests}
              entitiesByWorkspace={entities}
              showClient={false}
              onChanged={recordChanged}
            />
          </>
        )}
        <h3 className={styles.panelHeading}>Logins</h3>
        <AdminMembersPanel
          workspaceId={workspace!.id}
          contactEmail={workspace!.contactEmail}
          members={members}
          entities={entities}
          readOnly={!viewer.isAdmin}
          onChanged={recordChanged}
        />
        <h3 className={styles.panelHeading}>EzPath staff on this client</h3>
        <p className={styles.subtle}>
          Administrators see every client.
          {workspace!.staffAssignments_on_workspace.length > 0
            ? ` Managers: ${workspace!.staffAssignments_on_workspace
                .map((row) => `${row.user.displayName}${row.user.isActive ? "" : " (deactivated)"}`)
                .join(", ")}.`
            : " No managers assigned."}
          {viewer.isAdmin && " Change assignments on the Staff page."}
        </p>
      </>
    );
  }

  let panel: ReactNode;
  if (view.kind === "person") {
    const person = people.find((row) => row.id === view.id);
    panel = person ? renderPerson(person) : <p className={styles.emptyText}>This person no longer exists.</p>;
  } else if (view.kind === "company") {
    const company = companies.find((row) => row.id === view.id);
    panel = company ? renderCompany(company) : <p className={styles.emptyText}>This business no longer exists.</p>;
  } else if (view.kind === "access") {
    panel = renderAccess();
  } else if (view.kind === "add-person") {
    panel = (
      <RecordForm
        title="Add person"
        description="Someone EzPath does personal taxes for (the client, a spouse, a dependant), or a contact such as a corporation’s owner or director. Untick “personal taxes” for contacts."
        fields={personFields}
        initial={
          people.length === 0
            ? { ...primaryPrefill, filesPersonalTaxes: true }
            : { relationship: "SPOUSE", filesPersonalTaxes: true }
        }
        submitLabel="Add person"
        onCancel={() => go({ kind: "overview" })}
        onSubmit={async (values) => {
          const result = await save(`/api/admin/workspaces/${workspace!.id}/people`, "POST", values, "Person added.");
          if (result.id) go({ kind: "person", id: result.id.replace(/-/g, "") });
        }}
      />
    );
  } else if (view.kind === "add-company") {
    panel = (
      <RecordForm
        title="Add business"
        description="A corporation, sole proprietorship (e.g. a self-employed driver), partnership or rental property."
        fields={businessFields(people)}
        initial={{ status: "ACTIVE", fiscalYearEndMonth: "12", businessType: "CORPORATION", ownerId: "" }}
        submitLabel="Add business"
        onCancel={() => go({ kind: "overview" })}
        onSubmit={async (values) => {
          const result = await save(`/api/admin/workspaces/${workspace!.id}/companies`, "POST", values, "Business added.");
          if (result.id) go({ kind: "company", id: result.id.replace(/-/g, "") });
        }}
      />
    );
  } else {
    panel = renderOverview();
  }

  const isSelected = (kind: View["kind"], id?: string) =>
    view.kind === kind && (!id || ("id" in view && view.id === id));
  const INVITE_LABELS = { invited: "Invited", expired: "Invite expired", cancelled: "Invite cancelled", none: "Not invited" };
  const accessLabel = !activeMembership
    ? "Not invited"
    : !activeMembership.user.isActive
      ? "Deactivated"
      : activeMembership.acceptedAt
        ? "Active"
        : INVITE_LABELS[
            inviteStateFor(activeMembership.user.email, workspace.workspaceInvitations_on_workspace ?? [])
          ];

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
            {" · "}Portal: {accessLabel}
          </p>
          {workspace.address && <p className={styles.subtle}>{workspace.address}</p>}
        </div>
        <div className={styles.rowButtons}>
          <button className={styles.secondaryButton} type="button" onClick={() => startEdit({ kind: "profile" })}>
            Edit client
          </button>
          {viewer.isAdmin && workspace.status === "ACTIVE" && (
            <button className={styles.secondaryButton} type="button" onClick={() => setConfirmArchive(true)}>
              Archive client
            </button>
          )}
        </div>
      </div>

      {workspace.status === "ARCHIVED" && (
        <div className={styles.archivedBanner} role="status">
          <span>
            <strong>Archived.</strong> Hidden from your lists, Deadlines and To review; the client’s
            logins can’t open it. All records are kept.
          </span>
          {viewer.isAdmin && (
            <button className={styles.linkButton} type="button" disabled={busy} onClick={() => void setArchived(false)}>
              Reactivate
            </button>
          )}
        </div>
      )}
      {confirmArchive && (
        <div className={styles.inlineConfirm}>
          <span>
            Archive {workspace.name}? It disappears from lists, Deadlines and To review, and their
            logins lose access. Nothing is deleted and you can reactivate it anytime.
          </span>
          <button className={styles.dangerLink} type="button" disabled={busy} onClick={() => void setArchived(true)}>
            {busy ? "Archiving…" : "Yes, archive"}
          </button>
          <button className={styles.linkButton} type="button" onClick={() => setConfirmArchive(false)}>
            Keep active
          </button>
        </div>
      )}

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
          onSubmit={async (values) => {
            await save(`/api/admin/workspaces/${workspace.id}`, "PATCH", values, "Client details saved.");
          }}
        />
      )}

      <div className={styles.clientLayout}>
        {/* Phones: a picker instead of the side list. */}
        <label className={styles.sideNavSelect}>
          <span>Viewing</span>
          <select
            value={"id" in view ? `${view.kind}:${view.id}` : view.kind}
            onChange={(event) => {
              const [kind, id] = event.target.value.split(":");
              if (kind === "person" || kind === "company") go({ kind, id });
              else go({ kind } as View);
            }}
          >
            <option value="overview">Overview</option>
            {people.length > 0 && (
              <optgroup label="People">
                {people.map((person) => (
                  <option key={person.id} value={`person:${person.id}`}>
                    {personName(person)}
                    {overdueCount(person.filingObligations_on_person) > 0 ? " ⚠" : ""}
                  </option>
                ))}
              </optgroup>
            )}
            {companies.length > 0 && (
              <optgroup label="Businesses">
                {companies.map((company) => (
                  <option key={company.id} value={`company:${company.id}`}>
                    {company.name}
                    {overdueCount(company.filingObligations_on_company) > 0 ? " ⚠" : ""}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="More">
              <option value="add-person">+ Add person</option>
              <option value="add-company">+ Add business</option>
              <option value="access">Portal access</option>
            </optgroup>
          </select>
        </label>

        <nav className={styles.sideNav} aria-label="Client sections">
          <button
            type="button"
            className={`${styles.sideNavItem} ${isSelected("overview") ? styles.sideNavItemActive : ""}`}
            onClick={() => go({ kind: "overview" })}
          >
            Overview
          </button>

          <p className={styles.sideNavGroup}>People</p>
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              className={`${styles.sideNavItem} ${isSelected("person", person.id) ? styles.sideNavItemActive : ""} ${person.isActive ? "" : styles.sideNavItemMuted}`}
              onClick={() => go({ kind: "person", id: person.id })}
            >
              <span>{personName(person)}</span>
              {overdueCount(person.filingObligations_on_person) > 0 && (
                <span className={`${styles.badge} ${styles.badgeDanger}`}>
                  {overdueCount(person.filingObligations_on_person)}
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            className={`${styles.sideNavAdd} ${isSelected("add-person") ? styles.sideNavItemActive : ""}`}
            onClick={() => go({ kind: "add-person" })}
          >
            + Add person
          </button>

          <p className={styles.sideNavGroup}>Businesses</p>
          {companies.map((company) => (
            <button
              key={company.id}
              type="button"
              className={`${styles.sideNavItem} ${isSelected("company", company.id) ? styles.sideNavItemActive : ""} ${company.status === "ACTIVE" ? "" : styles.sideNavItemMuted}`}
              onClick={() => go({ kind: "company", id: company.id })}
            >
              <span>{company.name}</span>
              {overdueCount(company.filingObligations_on_company) > 0 && (
                <span className={`${styles.badge} ${styles.badgeDanger}`}>
                  {overdueCount(company.filingObligations_on_company)}
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            className={`${styles.sideNavAdd} ${isSelected("add-company") ? styles.sideNavItemActive : ""}`}
            onClick={() => go({ kind: "add-company" })}
          >
            + Add business
          </button>

          <p className={styles.sideNavGroup}>Account</p>
          <button
            type="button"
            className={`${styles.sideNavItem} ${isSelected("access") ? styles.sideNavItemActive : ""}`}
            onClick={() => go({ kind: "access" })}
          >
            <span>Portal access</span>
            {pendingRequests.length > 0 && (
              <span className={`${styles.badge} ${styles.badgeWarn}`}>{pendingRequests.length}</span>
            )}
          </button>
        </nav>

        <div className={styles.clientPanel}>
          {notice && <p className={styles.success} role="status">{notice}</p>}
          {loadError && <p className={styles.error} role="alert">{loadError}</p>}
          {panel}
        </div>
      </div>
    </>
  );
}

/** The soonest open filing, for overview cards. */
function NextFiling({ filings }: { filings: FilingRow[] }) {
  const next = [...activeFilings(filings)].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  if (!next) return <span className={styles.subtle}>No filings yet</span>;
  return (
    <span className={styles.entityCardNext}>
      Next: {next.reportName} · {formatDate(next.nextDueDate)} <DueBadge dueDate={next.nextDueDate} />
    </span>
  );
}
