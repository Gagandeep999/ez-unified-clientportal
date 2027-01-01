"use client";

import { listMyWorkspaces, type ListMyWorkspacesData } from "@dataconnect/generated";
import { useEffect, useState } from "react";
import { openDocument, portalApi } from "@/lib/api";
import { formatDate, periodLabel } from "@/lib/filingCatalog";
import { MONTH_LONG } from "@/lib/fiscal";
import { useIsDemoAccount } from "@/lib/demo";
import { getFirebaseDataConnect } from "@/lib/firebase";
import { INLINE_PREVIEW_TYPES, TEXT_PREVIEW_TYPES } from "./documentCategories";
import { DocumentsPanel } from "./DocumentsPanel";
import { LedgerPanel } from "./LedgerPanel";
import { DueBadge, type FilingRow, FilingsPanel } from "./FilingsPanel";
import {
  BUSINESS_TYPE_LABELS,
  COMPANY_ROLE_LABELS,
  COMPANY_STATUS_LABELS,
  RELATIONSHIP_LABELS,
  personName,
} from "./labels";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";
import { TabIcon } from "./TabIcons";
import { useTextPreview } from "./TextPreview";
import { type ConversationSummary, ConversationsPanel } from "./Conversations";
import { ClientTeamPanel, entitiesFor } from "./TeamAccess";

type Membership = ListMyWorkspacesData["workspaceMemberships"][number];

type ClientWorkspace = {
  id: string;
  name: string;
  people_on_workspace: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName: string | null;
    relationship: string;
    filesPersonalTaxes: boolean;
    filingObligations_on_person: FilingRow[];
  }[];
  companies_on_workspace: {
    id: string;
    name: string;
    corporationNumber: string | null;
    status: string;
    fiscalYearEndMonth: number;
    businessType: string;
    industry: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    address: string | null;
    companyRegistrations_on_company: {
      id: string;
      authority: string;
      registrationType: string;
      jurisdiction: string | null;
      registrationNumber: string | null;
    }[];
    filingObligations_on_company: FilingRow[];
    companyRoles_on_company: {
      id: string;
      role: string;
      title: string | null;
      ownershipPercent: number | null;
      person: { id: string };
    }[];
  }[];
};

type Me = { access: string; isClientAdministrator: boolean; scoped: boolean };

/** A note EzPath chose to share (no author or follow-up details). */
type SharedNote = {
  id: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  company: { id: string; name: string } | null;
  person: { id: string; firstName: string; lastName: string; preferredName: string | null } | null;
};

type RecentDocument = {
  id: string;
  displayFilename: string;
  contentType: string;
  createdAt: string;
  uploadedBy: { platformRole?: string };
};

type Tab = "home" | "documents" | "messages" | "filings" | "transactions" | "info";
const TABS: { key: Tab; label: string }[] = [
  { key: "home", label: "Home" },
  { key: "documents", label: "Documents" },
  { key: "messages", label: "Messages" },
  { key: "filings", label: "Filings" },
  { key: "transactions", label: "Transactions" },
  { key: "info", label: "My info" },
];

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

function WorkspaceView({ workspaceId, uid }: { workspaceId: string; uid: string }) {
  const [detail, setDetail] = useState<ClientWorkspace | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [sharedNotes, setSharedNotes] = useState<SharedNote[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [recent, setRecent] = useState<RecentDocument[]>([]);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [bookKey, setBookKey] = useState("");
  const [uploadFor, setUploadFor] = useState<{ label: string; year: number } | null>(null);
  const isDemo = useIsDemoAccount();
  const textPreview = useTextPreview();

  // Links in "new message" emails: /#workspace=…&conversation=…
  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).get("conversation")) {
      void Promise.resolve().then(() => setTab("messages"));
    }
  }, []);

  useEffect(() => {
    let active = true;
    portalApi<{ workspace: ClientWorkspace; me: Me; notes?: SharedNote[] }>(`/api/workspaces/${workspaceId}`)
      .then((result) => {
        if (!active) return;
        setDetail(result.workspace);
        setMe(result.me);
        setSharedNotes(result.notes ?? []);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    portalApi<{ documents: RecentDocument[] }>(`/api/workspaces/${workspaceId}/documents`)
      .then((result) => {
        if (!active) return;
        setRecent(
          result.documents
            .filter((document) => (document.uploadedBy.platformRole === "PLATFORM_ADMIN" || document.uploadedBy.platformRole === "MANAGER"))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 5),
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [workspaceId]);

  // Back on Home after replying: refresh what's waiting on the client.
  useEffect(() => {
    if (tab !== "home") return;
    let active = true;
    portalApi<{ conversations: ConversationSummary[] }>(`/api/workspaces/${workspaceId}/conversations`)
      .then((result) => {
        if (!active) return;
        setConversations(result.conversations);
        setUnreadMessages(result.conversations.filter((row) => row.unread).length);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [tab, workspaceId]);

  if (failed) {
    return <p className={styles.error}>We couldn’t load your workspace. Refresh the page to try again.</p>;
  }
  if (!detail) {
    return <Skeleton label="Loading your workspace…" cards={3} />;
  }

  const { people_on_workspace: people, companies_on_workspace: companies } = detail;
  const filings = [
    ...people.flatMap((person) =>
      person.filingObligations_on_person.map((filing) => ({ filing, who: personName(person) })),
    ),
    ...companies.flatMap((company) =>
      company.filingObligations_on_company.map((filing) => ({ filing, who: company.name })),
    ),
  ].sort((a, b) => a.filing.nextDueDate.localeCompare(b.filing.nextDueDate));
  const needed = filings.filter(({ filing }) => filing.status === "WAITING_ON_CLIENT");
  const books = [
    ...companies.map((company) => ({ key: `company:${company.id}`, label: company.name })),
    ...people
      .filter((person) => person.filesPersonalTaxes)
      .map((person) => ({ key: `person:${person.id}`, label: `${personName(person)} (personal)` })),
  ];
  const currentBook = books.some((option) => option.key === bookKey) ? bookKey : (books[0]?.key ?? "");
  // Conversations EzPath marked "Waiting on client" show under "We need from you".
  const waitingOnMe = conversations.filter((row) => row.status === "WAITING_ON_CLIENT");
  const conversationAbout = [
    { value: "", label: "General" },
    ...people.map((person) => ({ value: `person:${person.id}`, label: personName(person) })),
    ...companies.map((company) => ({ value: `company:${company.id}`, label: company.name })),
  ];
  // Upload-only logins just send files.
  const uploadOnly = me?.access === "UPLOAD_ONLY";
  const tabs = uploadOnly ? TABS.filter((option) => option.key === "home" || option.key === "documents") : TABS;

  return (
    <>
      {isDemo && (
        <div className={styles.demoBanner} role="note">
          <strong>You’re exploring a demo.</strong> Everything here is sample data. Look around
          freely; uploads and changes are turned off.
        </div>
      )}

      {/* On phones this becomes an app-style tab bar fixed to the bottom. */}
      <div className={`${styles.tabBar} ${styles.clientTabs}`} role="tablist">
        {tabs.map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={tab === option.key}
            className={`${styles.tab} ${tab === option.key ? styles.tabActive : ""}`}
            onClick={() => {
              setTab(option.key);
              setUploadFor(null);
              window.scrollTo({ top: 0 });
            }}
          >
            <span className={styles.tabIcon}>
              <TabIcon name={option.key} />
            </span>
            <span className={styles.tabLabel}>{option.label}</span>
            {option.key === "home" && needed.length + waitingOnMe.length > 0 && (
              <span className={`${styles.badge} ${styles.badgeWarn} ${styles.tabBadge}`}>{needed.length + waitingOnMe.length}</span>
            )}
            {option.key === "messages" && unreadMessages > 0 && (
              <span className={`${styles.badge} ${styles.badgeInfo} ${styles.tabBadge}`}>{unreadMessages}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "home" && (
        <>
          <div className={`${styles.card} ${needed.length + waitingOnMe.length ? styles.attentionCard : ""}`}>
            <h2>We need from you</h2>
            {needed.length + waitingOnMe.length === 0 ? (
              <p className={styles.muted}>Nothing right now. We’ll let you know here when we need something.</p>
            ) : (
              <ul className={styles.neededList}>
                {waitingOnMe.map((conversation) => (
                  <li key={conversation.id}>
                    <span className={styles.neededIcon} aria-hidden="true">
                      <TabIcon name="messages" />
                    </span>
                    <span className={styles.neededText}>
                      <strong>{conversation.subject}</strong>
                      <span className={styles.subtle}>
                        {[conversation.about?.name, "EzPath is waiting for your reply"].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <button
                      className={`${styles.primaryButton} ${styles.compactButton}`}
                      type="button"
                      onClick={() => {
                        window.history.replaceState(null, "", `#conversation=${encodeURIComponent(conversation.id)}`);
                        setTab("messages");
                      }}
                    >
                      Reply
                    </button>
                  </li>
                ))}
                {needed.map(({ filing, who }) => {
                  const period = periodLabel(filing.frequency, filing.nextPeriodEnd);
                  return (
                    <li key={filing.id}>
                      <span className={styles.neededIcon} aria-hidden="true">
                        <TabIcon name="documents" />
                      </span>
                      <span className={styles.neededText}>
                        <strong>
                          {filing.reportName} · {period}
                        </strong>
                        <span className={styles.subtle}>
                          {who} · please send your documents · filing due {formatDate(filing.nextDueDate)}
                        </span>
                        <DueBadge dueDate={filing.nextDueDate} />
                      </span>
                      <button
                        className={`${styles.primaryButton} ${styles.compactButton}`}
                        type="button"
                        onClick={() => {
                          setUploadFor({
                            label: `${who} · ${filing.reportName} for ${period}`,
                            year: Number(filing.nextPeriodEnd.slice(0, 4)),
                          });
                          setTab("documents");
                        }}
                      >
                        Upload
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className={styles.actions}>
              <button
                className={needed.length ? styles.secondaryButton : styles.primaryButton}
                type="button"
                onClick={() => {
                  setUploadFor(null);
                  setTab("documents");
                }}
              >
                {needed.length ? "Upload something else" : "Upload documents"}
              </button>
            </div>
          </div>

          {!uploadOnly && (
          <div className={styles.card}>
            <h2>Coming up</h2>
            {filings.length === 0 ? (
              <p className={styles.muted}>Your filings and their due dates will appear here.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Filing</th>
                      <th>For</th>
                      <th>Period</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filings.slice(0, 6).map(({ filing, who }) => (
                      <tr key={filing.id}>
                        <td>{filing.reportName}</td>
                        <td>{who}</td>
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
            {filings.length > 6 && (
              <button className={styles.linkButton} type="button" onClick={() => setTab("filings")}>
                See all filings
              </button>
            )}
          </div>
          )}

          {sharedNotes.length > 0 && (
            <div className={styles.card}>
              <h2>Notes from EzPath</h2>
              <ul className={styles.noteList}>
                {sharedNotes.map((note) => (
                  <li key={note.id} className={`${styles.noteItem} ${note.isPinned ? styles.notePinned : ""}`}>
                    <div className={styles.noteMeta}>
                      {note.isPinned && <span className={`${styles.badge} ${styles.badgeInfo}`}>Important</span>}
                      <span>{dateFormat.format(new Date(note.createdAt))}</span>
                      {(note.company || note.person) && (
                        <span className={styles.badge}>
                          {note.company ? note.company.name : personName(note.person!)}
                        </span>
                      )}
                    </div>
                    <p className={styles.noteBody}>{note.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={styles.card}>
            <h2>Recent from EzPath</h2>
            {recent.length === 0 ? (
              <p className={styles.muted}>Documents we share with you will appear here.</p>
            ) : (
              <ul className={styles.plainList}>
                {recent.map((document) => (
                  <li key={document.id} className={styles.recentRow}>
                    <span>
                      <button
                        className={`${styles.fileName} ${styles.fileLink}`}
                        type="button"
                        onClick={() =>
                          TEXT_PREVIEW_TYPES.has(document.contentType)
                            ? textPreview.show(document)
                            : void openDocument(
                                document.id,
                                document.displayFilename,
                                INLINE_PREVIEW_TYPES.has(document.contentType),
                              )
                        }
                      >
                        {document.displayFilename}
                      </button>{" "}
                      <span className={styles.subtle}>{dateFormat.format(new Date(document.createdAt))}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <button className={styles.linkButton} type="button" onClick={() => setTab("documents")}>
              All documents
            </button>
          </div>
        </>
      )}

      {tab === "messages" && (
        <div className={styles.card}>
          <h2>Messages</h2>
          <p className={styles.muted}>Secure conversations with EzPath. Only you and EzPath can read them.</p>
          <ConversationsPanel
            workspaceId={workspaceId}
            about={conversationAbout}
            readOnly={isDemo}
            onUnreadChange={setUnreadMessages}
          />
        </div>
      )}

      {tab === "documents" && (
        <div className={styles.card}>
          <DocumentsPanel
            workspaceId={workspaceId}
            mode="client"
            currentUserId={uid}
            uploadFor={uploadFor}
            onClearUploadFor={() => setUploadFor(null)}
            readOnly={isDemo}
          />
        </div>
      )}

      {tab === "filings" && (
        <>
          {filings.length === 0 && (
            <div className={styles.card}>
              <p className={styles.muted}>Your filings will appear here once EzPath sets them up.</p>
            </div>
          )}
          {people
            .filter((person) => person.filingObligations_on_person.length > 0)
            .map((person) => (
              <div className={styles.card} key={person.id}>
                <h2>{personName(person)}</h2>
                <p className={styles.subtle}>Personal taxes</p>
                <FilingsPanel
                  mode="client"
                  filings={person.filingObligations_on_person}
                  target={{ kind: "person", id: person.id }}
                />
              </div>
            ))}
          {companies
            .filter((company) => company.filingObligations_on_company.length > 0)
            .map((company) => (
              <div className={styles.card} key={company.id}>
                <h2>{company.name}</h2>
                <p className={styles.subtle}>{BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}</p>
                <FilingsPanel
                  mode="client"
                  filings={company.filingObligations_on_company}
                  target={{ kind: "business", id: company.id }}
                />
              </div>
            ))}
        </>
      )}

      {tab === "transactions" && (
        <div className={styles.card}>
          {books.length === 0 ? (
            <p className={styles.muted}>Transactions will appear here once EzPath imports your statements.</p>
          ) : (
            <>
              <div className={`${styles.cardHeader} ${styles.bookHeader}`}>
                <h2>Transactions</h2>
                {books.length > 1 && (
                  <label className={styles.inlineField}>
                    <span>For</span>
                    <select value={currentBook} onChange={(e) => setBookKey(e.target.value)}>
                      {books.map((option) => (
                        <option key={option.key} value={option.key}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <p className={styles.muted}>
                Choose a category for each transaction. Add a note when something needs explaining.
              </p>
              <LedgerPanel
                key={currentBook}
                workspaceId={workspaceId}
                book={currentBook}
                mode="client"
                canManageCategories={Boolean(me?.isClientAdministrator)}
              />
            </>
          )}
        </div>
      )}

      {tab === "info" && (
        <>
          <EmailNoticesCard disabled={isDemo} />
          <div className={styles.card}>
            <h2>People</h2>
            {people.length === 0 ? (
              <p className={styles.muted}>No one is listed yet.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Relationship</th>
                      <th>Personal taxes with EzPath</th>
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((person) => (
                      <tr key={person.id}>
                        <td>{personName(person)}</td>
                        <td>{RELATIONSHIP_LABELS[person.relationship] ?? person.relationship}</td>
                        <td>{person.filesPersonalTaxes ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {companies.map((company) => (
            <div className={styles.card} key={company.id}>
              <div className={styles.cardHeader}>
                <h2>{company.name}</h2>
                <span className={`${styles.badge} ${company.status === "ACTIVE" ? styles.badgeGood : styles.badgeMuted}`}>
                  {COMPANY_STATUS_LABELS[company.status] ?? company.status}
                </span>
              </div>
              <dl className={styles.detailList}>
                <dt>Type</dt>
                <dd>{BUSINESS_TYPE_LABELS[company.businessType] ?? company.businessType}</dd>
                {company.corporationNumber && (
                  <>
                    <dt>Corporation number</dt>
                    <dd className={styles.mono}>{company.corporationNumber}</dd>
                  </>
                )}
                <dt>Fiscal year end</dt>
                <dd>{MONTH_LONG[(company.fiscalYearEndMonth ?? 12) - 1]}</dd>
                {company.industry && (
                  <>
                    <dt>Industry</dt>
                    <dd>{company.industry}</dd>
                  </>
                )}
                {(company.contactEmail || company.contactPhone) && (
                  <>
                    <dt>Contact</dt>
                    <dd>{[company.contactEmail, company.contactPhone].filter(Boolean).join(" · ")}</dd>
                  </>
                )}
                {company.address && (
                  <>
                    <dt>Address</dt>
                    <dd>{company.address}</dd>
                  </>
                )}
              </dl>
              {company.companyRoles_on_company.some((role) => people.some((person) => person.id === role.person.id)) && (
                <>
                  <h3 className={styles.panelHeading}>Owners & directors</h3>
                  <ul className={styles.plainList}>
                    {company.companyRoles_on_company.map((role) => {
                      const person = people.find((row) => row.id === role.person.id);
                      if (!person) return null;
                      return (
                        <li key={role.id}>
                          <strong>{personName(person)}</strong> · {COMPANY_ROLE_LABELS[role.role] ?? role.role}
                          {role.title ? ` (${role.title})` : ""}
                          {role.ownershipPercent !== null ? ` · ${role.ownershipPercent}%` : ""}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              {company.companyRegistrations_on_company.length > 0 && (
                <>
                  <h3 className={styles.panelHeading}>Registrations</h3>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Authority</th>
                          <th>Type</th>
                          <th>Number</th>
                        </tr>
                      </thead>
                      <tbody>
                        {company.companyRegistrations_on_company.map((registration) => (
                          <tr key={registration.id}>
                            <td>
                              {registration.authority}
                              {registration.jurisdiction && (
                                <div className={styles.subtle}>{registration.jurisdiction}</div>
                              )}
                            </td>
                            <td>{registration.registrationType}</td>
                            <td className={styles.mono}>{registration.registrationNumber ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ))}
          <p className={styles.subtle}>Something out of date? Let EzPath know and we’ll update it.</p>
          {me?.isClientAdministrator && (
            <ClientTeamPanel
              workspaceId={workspaceId}
              currentUserId={uid}
              entities={entitiesFor(people, companies)}
            />
          )}
        </>
      )}
      {textPreview.element}
      <div className={styles.tabBarSpacer} aria-hidden="true" />
    </>
  );
}

/** My info: "Email me when EzPath sends a message". */
function EmailNoticesCard({ disabled }: { disabled: boolean }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    portalApi<{ conversationEmails: boolean }>("/api/me/notices")
      .then((result) => {
        if (active) setEnabled(result.conversationEmails);
      })
      .catch(() => {
        if (active) setEnabled(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggle(value: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await portalApi<{ conversationEmails: boolean }>("/api/me/notices", {
        method: "PATCH",
        body: { conversationEmails: value },
      });
      setEnabled(result.conversationEmails);
    } catch {
      setError("We couldn’t save that. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.card}>
      <h2>Email notices</h2>
      <label className={styles.checkboxField}>
        <input
          type="checkbox"
          checked={enabled ?? true}
          disabled={disabled || busy || enabled === null}
          onChange={(e) => void toggle(e.target.checked)}
        />
        <span>Email me when EzPath sends me a message</span>
      </label>
      <p className={styles.muted}>
        At most one email per conversation per day. The email doesn’t include the message itself.
      </p>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}

export function ClientHome({ email, uid }: { email: string; uid: string }) {
  const [memberships, setMemberships] = useState<Membership[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.hash.slice(1)).get("workspace");
    if (fromLink) void Promise.resolve().then(() => setSelectedId(fromLink));
  }, []);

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

  const current =
    memberships?.find(({ workspace }) => workspace.id === selectedId) ?? memberships?.[0] ?? null;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>CLIENT PORTAL</p>
          <h1 id="welcome-heading" className={styles.title}>
            {current ? current.workspace.name : "Welcome"}
          </h1>
          <p className={styles.muted}>
            Signed in as <strong>{email}</strong>
          </p>
        </div>
        {memberships && memberships.length > 1 && (
          <label className={styles.inlineField}>
            <span>Workspace</span>
            <select value={current?.workspace.id ?? ""} onChange={(e) => setSelectedId(e.target.value)}>
              {memberships.map(({ workspace }) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {failed ? (
        <p className={styles.error} role="alert">
          We couldn’t load your workspace. Refresh the page to try again.
        </p>
      ) : memberships === null ? (
        <Skeleton label="Loading your workspace…" cards={3} />
      ) : !current ? (
        <div className={styles.card}>
          <h2>No workspace yet</h2>
          <p className={styles.muted}>Your EzPath team hasn’t connected your account to a workspace yet.</p>
        </div>
      ) : (
        <WorkspaceView key={current.workspace.id} workspaceId={current.workspace.id} uid={uid} />
      )}
    </>
  );
}
