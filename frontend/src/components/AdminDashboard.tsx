"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PortalApiError, portalApi, sendInvitationEmail } from "@/lib/api";
import { formatDate, todayYmd } from "@/lib/filingCatalog";
import { getFirebaseAuth } from "@/lib/firebase";
import { readPreference, readRecentClients, type RecentClient, writePreference } from "@/lib/recentClients";
import { AttentionCard, type DocumentToReview, type OpenFiling, type OpenFollowUp } from "./AttentionCard";
import type { ConversationSummary } from "./Conversations";
import { DueBadge } from "./FilingsPanel";
import { MoreMenu } from "./MoreMenu";
import { type AccessRequestRow, AccessRequestsList } from "./TeamAccess";
import styles from "./portal.module.css";
import { Skeleton } from "./Skeleton";
import { suggestWorkspaceCode } from "./workspaceCode";

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
};

type WorkspaceRow = {
  id: string;
  name: string;
  workspaceCode: string;
  status: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  workspaceMemberships_on_workspace: {
    role: string;
    acceptedAt: string | null;
    user: { id: string; email: string; displayName: string; isActive: boolean };
  }[];
  workspaceInvitations_on_workspace: Invitation[];
  people_on_workspace: { firstName: string; lastName: string; preferredName: string | null }[];
  companies_on_workspace: { name: string; corporationNumber: string | null }[];
  staffAssignments_on_workspace: { user: { id: string; displayName: string } }[];
};

/** Lowercase, without accents, so "Quebec" finds "Québec". */
function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * What a search term matched in a client: its own name/code/contact, or one
 * of its people or businesses (shown under the name so it's clear why it's
 * listed).
 */
function searchMatch(workspace: WorkspaceRow, term: string): { matches: boolean; via?: string } {
  if (!term) return { matches: true };
  const own = [
    workspace.name,
    workspace.workspaceCode,
    workspace.contactEmail ?? "",
    workspace.contactPhone ?? "",
    ...workspace.workspaceMemberships_on_workspace.map((m) => `${m.user.email} ${m.user.displayName}`),
  ];
  if (own.some((value) => fold(value).includes(term))) return { matches: true };
  const person = workspace.people_on_workspace.find((p) =>
    fold(`${p.firstName} ${p.lastName} ${p.preferredName ?? ""}`).includes(term),
  );
  if (person) return { matches: true, via: `${person.preferredName ?? person.firstName} ${person.lastName}` };
  const company = workspace.companies_on_workspace.find((c) =>
    fold(`${c.name} ${c.corporationNumber ?? ""}`).includes(term),
  );
  if (company) return { matches: true, via: company.name };
  return { matches: false };
}

const ACCESS_FILTERS: { value: string; label: string; kinds: AccessState["kind"][] }[] = [
  { value: "", label: "Any access", kinds: [] },
  { value: "active", label: "Active", kinds: ["active"] },
  { value: "invited", label: "Invited", kinds: ["invited"] },
  { value: "attention", label: "Expired or cancelled", kinds: ["expired", "cancelled"] },
  { value: "none", label: "Not invited", kinds: ["none"] },
  { value: "deactivated", label: "Deactivated", kinds: ["deactivated"] },
];

type AccessState =
  | { kind: "active"; email: string; userId: string }
  | { kind: "deactivated"; email: string; userId: string }
  | { kind: "invited"; email: string; expiresAt: string }
  | { kind: "expired"; email: string }
  | { kind: "cancelled"; email: string }
  | { kind: "none"; email: string | null };

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

function accessState(workspace: WorkspaceRow): AccessState {
  // Only the main contact's login decides this; other people the client
  // added (spouse, bookkeeper) are managed on the client's page.
  const contact = workspace.contactEmail?.toLowerCase();
  const isContact = (email: string) => !contact || email.toLowerCase() === contact;
  const memberships = workspace.workspaceMemberships_on_workspace.filter((m) => isContact(m.user.email));
  const invitations = workspace.workspaceInvitations_on_workspace.filter((i) => isContact(i.email));
  const accepted = memberships.find((m) => m.acceptedAt);
  if (accepted) {
    return accepted.user.isActive
      ? { kind: "active", email: accepted.user.email, userId: accepted.user.id }
      : { kind: "deactivated", email: accepted.user.email, userId: accepted.user.id };
  }
  const latest = invitations[0];
  if (!latest) {
    const pending = memberships.find((m) => !m.acceptedAt);
    return { kind: "none", email: pending?.user.email ?? workspace.contactEmail };
  }
  if (latest.status === "PENDING") {
    return new Date(latest.expiresAt).getTime() > Date.now()
      ? { kind: "invited", email: latest.email, expiresAt: latest.expiresAt }
      : { kind: "expired", email: latest.email };
  }
  if (latest.status === "ACCEPTED") {
    // Accepted invitation but no active membership: access was removed.
    return { kind: "cancelled", email: latest.email };
  }
  return latest.status === "EXPIRED"
    ? { kind: "expired", email: latest.email }
    : { kind: "cancelled", email: latest.email };
}

function AccessBadge({ state }: { state: AccessState }) {
  switch (state.kind) {
    case "active":
      return <span className={`${styles.badge} ${styles.badgeGood}`}>Active</span>;
    case "deactivated":
      return <span className={`${styles.badge} ${styles.badgeMuted}`}>Deactivated</span>;
    case "invited":
      // Short badge, expiry underneath: keeps the column narrow on tablets.
      return (
        <>
          <span className={`${styles.badge} ${styles.badgeInfo}`}>Pending</span>
          <div className={styles.subtle}>Expires {dateFormat.format(new Date(state.expiresAt))}</div>
        </>
      );
    case "expired":
      return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite expired</span>;
    case "cancelled":
      return <span className={`${styles.badge} ${styles.badgeWarn}`}>Invite cancelled</span>;
    default:
      return <span className={styles.badge}>Not invited</span>;
  }
}

const emptyForm = {
  name: "",
  workspaceCode: "",
  contactFirstName: "",
  contactLastName: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
  role: "CLIENT",
  personalTaxes: true,
};

export function AdminDashboard({ email, role = "PLATFORM_ADMIN" }: { email: string; role?: string }) {
  // Managers work on their assigned clients; client logins, new clients and
  // staff are admin-only.
  const isAdmin = role === "PLATFORM_ADMIN";
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openFilings, setOpenFilings] = useState<OpenFiling[] | null>(null);
  const [toReview, setToReview] = useState<DocumentToReview[] | null>(null);
  const [followUps, setFollowUps] = useState<OpenFollowUp[]>([]);
  const [messages, setMessages] = useState<ConversationSummary[]>([]);
  const [search, setSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState("name");
  const [recent, setRecent] = useState<RecentClient[]>([]);
  const searchInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [accessRequests, setAccessRequests] = useState<AccessRequestRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [codeEdited, setCodeEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmInviteId, setConfirmInviteId] = useState<string | null>(null);
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{
    workspace: WorkspaceRow;
    typedCode: string;
    error: string;
  } | null>(null);
  const [changeEmail, setChangeEmail] = useState<{
    workspace: WorkspaceRow;
    sendInvite: boolean;
    oldEmail: string;
    newEmail: string;
    confirmEmail: string;
    error: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const result = await portalApi<{ workspaces: WorkspaceRow[] }>("/api/admin/workspaces");
      setWorkspaces(result.workspaces);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t load clients.");
    }
  }, []);

  const loadAccessRequests = useCallback(async () => {
    try {
      const result = await portalApi<{ requests: AccessRequestRow[] }>("/api/admin/access-requests");
      setAccessRequests(result.requests);
    } catch {
      setAccessRequests([]);
    }
  }, []);

  const loadFollowUps = useCallback(async () => {
    try {
      const result = await portalApi<{ followUps: OpenFollowUp[] }>("/api/admin/follow-ups");
      setFollowUps(result.followUps);
    } catch {
      setFollowUps([]);
    }
  }, []);

  useEffect(() => {
    // Defer the initial load so state updates happen after the effect runs.
    void Promise.resolve().then(load);
    void portalApi<{ documents: DocumentToReview[] }>("/api/admin/documents/to-review")
      .then((result) => setToReview(result.documents))
      .catch(() => setToReview(null));
    void portalApi<{ filings: OpenFiling[] }>("/api/admin/filings")
      .then((result) => setOpenFilings(result.filings))
      .catch(() => setOpenFilings(null));
    void Promise.resolve().then(loadFollowUps);
    void portalApi<{ conversations: ConversationSummary[] }>("/api/admin/conversations")
      .then((result) => setMessages(result.conversations))
      .catch(() => setMessages([]));
    if (isAdmin) void Promise.resolve().then(loadAccessRequests);
  }, [load, loadAccessRequests, loadFollowUps, isAdmin]);

  const toReviewCount = toReview ? toReview.length : null;
  const newMessages = messages.filter((row) => row.unread && row.lastFromClient).length;
  const overdueCount = useMemo(() => {
    if (!openFilings) return null;
    const today = todayYmd();
    return openFilings.filter((filing) => filing.nextDueDate < today).length;
  }, [openFilings]);
  // Soonest open filing per client, for the Next due column (the API sorts by due date).
  const nextDue = useMemo(() => {
    const byWorkspace = new Map<string, OpenFiling>();
    for (const filing of openFilings ?? []) {
      if (!byWorkspace.has(filing.workspace.id)) byWorkspace.set(filing.workspace.id, filing);
    }
    return byWorkspace;
  }, [openFilings]);

  // Sort choice and recently opened clients live in this browser.
  useEffect(() => {
    void Promise.resolve().then(() => {
      setSort(readPreference("client-sort", "name"));
      const uid = getFirebaseAuth().currentUser?.uid;
      if (uid) setRecent(readRecentClients(uid));
    });
  }, []);

  // "/" jumps to the search box, like most web apps.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const managers = useMemo(() => {
    const byId = new Map<string, string>();
    for (const workspace of workspaces ?? []) {
      for (const row of workspace.staffAssignments_on_workspace ?? []) byId.set(row.user.id, row.user.displayName);
    }
    return [...byId.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [workspaces]);

  const searchTerm = fold(search.trim());
  const shownWorkspaces = (workspaces ?? [])
    .map((workspace) => ({ workspace, match: searchMatch(workspace, searchTerm) }))
    .filter(({ workspace, match }) => {
      if (!match.matches) return false;
      if ((workspace.status === "ARCHIVED") !== showArchived) return false;
      const filter = ACCESS_FILTERS.find((option) => option.value === accessFilter);
      if (filter && filter.kinds.length > 0 && !filter.kinds.includes(accessState(workspace).kind)) return false;
      if (managerFilter === "_none") return (workspace.staffAssignments_on_workspace ?? []).length === 0;
      if (managerFilter) return (workspace.staffAssignments_on_workspace ?? []).some((row) => row.user.id === managerFilter);
      return true;
    });
  const openedAt = new Map(recent.map((row) => [row.id, row.openedAt]));
  shownWorkspaces.sort((a, b) => {
    if (sort === "recent") {
      const difference = (openedAt.get(b.workspace.id) ?? 0) - (openedAt.get(a.workspace.id) ?? 0);
      if (difference !== 0) return difference;
    } else if (sort === "newest") {
      return b.workspace.createdAt.localeCompare(a.workspace.createdAt);
    } else if (sort === "code") {
      return a.workspace.workspaceCode.localeCompare(b.workspace.workspaceCode);
    }
    return a.workspace.name.localeCompare(b.workspace.name);
  });
  const viaById = new Map(shownWorkspaces.map(({ workspace, match }) => [workspace.id, match.via]));
  const archivedCount = (workspaces ?? []).filter((workspace) => workspace.status === "ARCHIVED").length;
  const poolSize = showArchived ? archivedCount : (workspaces ?? []).length - archivedCount;
  const byId = new Map((workspaces ?? []).map((workspace) => [workspace.id, workspace]));
  const recentLinks = recent
    .map((row) => byId.get(row.id))
    .filter((workspace): workspace is WorkspaceRow => Boolean(workspace) && workspace!.status === "ACTIVE")
    .slice(0, 6);

  const takenCodes = useMemo(
    () => new Set((workspaces ?? []).map((w) => w.workspaceCode.toUpperCase())),
    [workspaces],
  );

  function updateName(name: string) {
    setForm((current) => ({
      ...current,
      name,
      workspaceCode: codeEdited ? current.workspaceCode : suggestWorkspaceCode(name, takenCodes),
    }));
  }

  function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    const code = form.workspaceCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}$/.test(code)) {
      setFormError("Client code must be exactly 3 letters or digits.");
      return;
    }
    if (takenCodes.has(code)) {
      setFormError(`The client code ${code} is already in use.`);
      return;
    }
    if (form.personalTaxes && (!form.contactFirstName.trim() || !form.contactLastName.trim())) {
      setFormError("Enter the contact’s first and last name, or untick “EzPath does this contact’s personal taxes”.");
      return;
    }
    setForm({ ...form, workspaceCode: code, contactEmail: form.contactEmail.trim().toLowerCase() });
    setReviewing(true);
  }

  async function handleCreate() {
    setFormError("");
    setNotice("");
    const code = form.workspaceCode;
    setBusy(true);
    try {
      const created = await portalApi<{ inviteEmail: string; personCreated: boolean }>(
        "/api/admin/workspaces",
        { method: "POST", body: { ...form, workspaceCode: code } },
      );
      setNotice(
        `${form.name} was created. Nothing has been sent yet — use “Invite” when their workspace is ready.` +
          (form.personalTaxes && !created.personCreated
            ? " The personal tax filer couldn’t be added; add them on the client page."
            : ""),
      );
      setForm(emptyForm);
      setCodeEdited(false);
      setReviewing(false);
      setShowForm(false);
      await load();
    } catch (error) {
      setFormError(
        error instanceof PortalApiError || error instanceof Error
          ? error.message
          : "Couldn’t create the client.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResend(workspace: WorkspaceRow, inviteEmail: string, firstInvite = false) {
    setNotice("");
    setLoadError("");
    setRowBusyId(workspace.id);
    try {
      const result = await portalApi<{ invitationId: string; inviteEmail: string }>(
        `/api/admin/workspaces/${workspace.id}/invitations`,
        { method: "POST", body: { email: inviteEmail } },
      );
      await sendInvitationEmail(result.invitationId);
      setNotice(
        firstInvite
          ? `An invitation was emailed to ${result.inviteEmail}. It’s valid for 7 days.`
          : `A new invitation was emailed to ${result.inviteEmail}.`,
      );
      setConfirmInviteId(null);
      await load();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t resend the invitation.");
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleCancel(workspace: WorkspaceRow, inviteEmail: string) {
    setNotice("");
    setLoadError("");
    setRowBusyId(workspace.id);
    try {
      await portalApi(`/api/admin/workspaces/${workspace.id}/invitations`, {
        method: "DELETE",
        body: { email: inviteEmail },
      });
      setNotice(
        `The invitation for ${inviteEmail} was cancelled. Any link already sent no longer gives access.`,
      );
      setConfirmCancelId(null);
      await load();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t cancel the invitation.");
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleSetActive(
    workspace: WorkspaceRow,
    userId: string,
    userEmail: string,
    active: boolean,
  ) {
    setNotice("");
    setLoadError("");
    setRowBusyId(workspace.id);
    try {
      await portalApi(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
        method: "POST",
        body: { active },
      });
      setNotice(
        active
          ? `${userEmail} was reactivated and can sign in again.`
          : `${userEmail} was deactivated and can no longer sign in.`,
      );
      setConfirmDeactivateId(null);
      await load();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn’t update the account.");
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleting) return;
    const { workspace } = deleting;
    if (deleting.typedCode.trim().toUpperCase() !== workspace.workspaceCode.toUpperCase()) {
      setDeleting({ ...deleting, error: `Type ${workspace.workspaceCode} to confirm.` });
      return;
    }
    setNotice("");
    setLoadError("");
    setRowBusyId(workspace.id);
    try {
      await portalApi(`/api/admin/workspaces/${workspace.id}`, {
        method: "DELETE",
        body: { confirmCode: deleting.typedCode.trim().toUpperCase() },
      });
      setNotice(`${workspace.name} (${workspace.workspaceCode}) was deleted.`);
      setDeleting(null);
      await load();
    } catch (error) {
      setDeleting({
        ...deleting,
        error: error instanceof Error ? error.message : "Couldn’t delete the client.",
      });
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleChangeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changeEmail) return;
    const newEmail = changeEmail.newEmail.trim().toLowerCase();
    if (newEmail !== changeEmail.confirmEmail.trim().toLowerCase()) {
      setChangeEmail({ ...changeEmail, error: "The two email addresses don’t match." });
      return;
    }
    if (newEmail === changeEmail.oldEmail.trim().toLowerCase()) {
      setChangeEmail({
        ...changeEmail,
        error: `${newEmail} is already the contact email. Type a different address, or Cancel to keep it.`,
      });
      return;
    }
    setNotice("");
    setLoadError("");
    setRowBusyId(changeEmail.workspace.id);
    try {
      const result = await portalApi<{ invitationId?: string; inviteEmail: string; invited: boolean }>(
        `/api/admin/workspaces/${changeEmail.workspace.id}/invitations`,
        {
          method: "PUT",
          body: { oldEmail: changeEmail.oldEmail, newEmail, sendInvite: changeEmail.sendInvite },
        },
      );
      const invitationId = result.invited ? result.invitationId : undefined;
      if (!invitationId) {
        setNotice(
          `${changeEmail.workspace.name}’s contact email is now ${result.inviteEmail}. Nothing was sent.`,
        );
      } else {
        try {
          await sendInvitationEmail(invitationId);
          setNotice(
            `${changeEmail.workspace.name} now uses ${result.inviteEmail}. A new invitation was emailed; any earlier one no longer works.`,
          );
        } catch {
          setNotice(
            `The email was changed to ${result.inviteEmail}, but the invitation email couldn’t be sent. Use “Resend invite”.`,
          );
        }
      }
      setChangeEmail(null);
      await load();
    } catch (error) {
      setChangeEmail({
        ...changeEmail,
        error: error instanceof Error ? error.message : "Couldn’t change the email.",
      });
    } finally {
      setRowBusyId(null);
    }
  }

  function startChangeEmail(workspace: WorkspaceRow, state: AccessState) {
    if (!state.email) return;
    setNotice("");
    setConfirmCancelId(null);
    setDeleting(null);
    setChangeEmail({
      workspace,
      sendInvite: state.kind !== "none",
      oldEmail: state.email,
      newEmail: "",
      confirmEmail: "",
      error: "",
    });
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>{isAdmin ? "PLATFORM ADMIN" : "EZPATH STAFF"}</p>
          <h1 id="welcome-heading" className={styles.title}>{isAdmin ? "Clients" : "Your clients"}</h1>
          <p className={styles.muted}>
            Signed in as <strong>{email}</strong>
          </p>
        </div>
        <div className={styles.rowButtons}>
          <Link
            className={`${styles.secondaryButton} ${styles.buttonLink} ${toReviewCount ? styles.attention : ""}`}
            href="/inbox"
          >
            To review{toReviewCount !== null ? ` (${toReviewCount})` : ""}
          </Link>
          <Link
            className={`${styles.secondaryButton} ${styles.buttonLink} ${newMessages ? styles.attention : ""}`}
            href="/conversations"
          >
            Messages{newMessages ? ` (${newMessages} new)` : ""}
          </Link>
          <Link
            className={`${styles.secondaryButton} ${styles.buttonLink} ${overdueCount ? styles.attention : ""}`}
            href="/deadlines"
          >
            Deadlines{overdueCount ? ` (${overdueCount} overdue)` : ""}
          </Link>
          <MoreMenu label="More pages" buttonText="More ▾" variant="button">
            <Link href="/learning">Learning notes</Link>
            <Link href="/audit">Activity log</Link>
            <Link href="/transaction-settings">Transaction settings</Link>
            {isAdmin && <Link href="/staff">Staff</Link>}
          </MoreMenu>
          {isAdmin && !showForm && (
            <button
              className={styles.primaryButton}
              type="button"
              onClick={() => {
                setShowForm(true);
                setNotice("");
              }}
            >
              Add client
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p className={styles.success} role="status">
          {notice}
        </p>
      )}
      {loadError && (
        <p className={styles.error} role="alert">
          {loadError}
        </p>
      )}

      {!showForm && workspaces && (
        <AttentionCard
          filings={(openFilings ?? []).filter((filing) => filing.workspace.status !== "ARCHIVED")}
          documents={toReview ?? []}
          followUps={followUps}
          accessRequestCount={isAdmin ? accessRequests.length : 0}
          messages={messages}
          onFollowUpDone={async (note) => {
            try {
              await portalApi(`/api/admin/notes/${note.id}`, { method: "PATCH", body: { isDone: true } });
              setNotice(`Follow-up for ${note.workspace.name} marked done.`);
              await loadFollowUps();
            } catch (error) {
              setLoadError(error instanceof Error ? error.message : "Couldn’t update the follow-up.");
            }
          }}
        />
      )}

      {isAdmin && accessRequests.length > 0 && (
        <div id="access-requests" className={`${styles.card} ${styles.attentionCard}`}>
          <h2>Access requests ({accessRequests.length})</h2>
          <p className={styles.muted}>
            Clients asking to give someone else a login. Nothing is sent until you approve.
          </p>
          <AccessRequestsList
            requests={accessRequests}
            showClient
            onChanged={async (message) => {
              setNotice(message);
              await Promise.all([loadAccessRequests(), load()]);
            }}
          />
        </div>
      )}

      {showForm && reviewing && (
        <div className={styles.card}>
          <h2>Check the details</h2>
          <p className={styles.muted}>
            Creating the client doesn’t send anything. You’ll invite this address later from
            the Clients list, so make sure it’s right.
          </p>
          <p className={styles.reviewEmail}>{form.contactEmail}</p>
          <dl className={styles.reviewList}>
            <dt>Client</dt>
            <dd>{form.name}</dd>
            <dt>Code</dt>
            <dd><span className={styles.code}>{form.workspaceCode}</span></dd>
            {(form.contactFirstName || form.contactLastName) && (
              <><dt>Contact</dt><dd>{`${form.contactFirstName} ${form.contactLastName}`.trim()}</dd></>
            )}
            {form.contactPhone && (<><dt>Phone</dt><dd>{form.contactPhone}</dd></>)}
            <dt>Portal role</dt>
            <dd>{form.role === "WORKSPACE_ADMIN" ? "Client administrator" : "Client"}</dd>
            <dt>Personal taxes</dt>
            <dd>
              {form.personalTaxes
                ? `Yes — ${form.contactFirstName} ${form.contactLastName} is added as the primary filer`
                : "No"}
            </dd>
          </dl>
          {formError && (
            <p className={styles.error} role="alert">
              {formError}
            </p>
          )}
          <div className={styles.actions}>
            <button className={styles.primaryButton} type="button" disabled={busy} onClick={handleCreate}>
              {busy ? "Creating…" : "Create client"}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={busy}
              onClick={() => {
                setReviewing(false);
                setFormError("");
              }}
            >
              Edit details
            </button>
          </div>
        </div>
      )}

      {showForm && !reviewing && (
        <form className={styles.card} onSubmit={handleReview}>
          <h2>Add a client</h2>
          <p className={styles.muted}>
            Creates the client’s workspace without emailing anyone. When their workspace is
            ready, click Invite on the Clients list to send their one-time sign-in link
            (valid for 7 days).
          </p>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Client name *</span>
              <input
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => updateName(e.target.value)}
                placeholder="Acme Holdings Inc."
              />
            </label>
            <label className={styles.field}>
              <span>Client code * (3 characters)</span>
              <input
                required
                maxLength={3}
                value={form.workspaceCode}
                onChange={(e) => {
                  setCodeEdited(true);
                  setForm({ ...form, workspaceCode: e.target.value.toUpperCase() });
                }}
                className={styles.codeInput}
              />
            </label>
            <label className={styles.field}>
              <span>Contact first name{form.personalTaxes ? " *" : ""}</span>
              <input
                required={form.personalTaxes}
                maxLength={100}
                value={form.contactFirstName}
                onChange={(e) => setForm({ ...form, contactFirstName: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Contact last name{form.personalTaxes ? " *" : ""}</span>
              <input
                required={form.personalTaxes}
                maxLength={100}
                value={form.contactLastName}
                onChange={(e) => setForm({ ...form, contactLastName: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Contact email * (gets the invitation when you click Invite)</span>
              <input
                required
                type="email"
                maxLength={254}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Phone</span>
              <input
                type="tel"
                maxLength={40}
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Contact’s portal role</span>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="CLIENT">Client</option>
                <option value="WORKSPACE_ADMIN">Client administrator</option>
              </select>
            </label>
            <label className={`${styles.field} ${styles.fieldWide}`}>
              <span>Address</span>
              <textarea
                rows={2}
                maxLength={500}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </label>
            <label className={`${styles.checkboxField} ${styles.fieldWide}`}>
              <input
                type="checkbox"
                checked={form.personalTaxes}
                onChange={(e) => setForm({ ...form, personalTaxes: e.target.checked })}
              />
              <span>
                EzPath does this contact’s personal taxes
                <small className={styles.subtle}>
                  {" "}— adds them as the primary personal tax filer. Spouses and dependants can be added on the client page.
                </small>
              </span>
            </label>
          </div>

          {formError && (
            <p className={styles.error} role="alert">
              {formError}
            </p>
          )}

          <div className={styles.actions}>
            <button className={styles.primaryButton} type="submit" disabled={busy}>
              Review details
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={busy}
              onClick={() => {
                setShowForm(false);
                setFormError("");
                setForm(emptyForm);
                setCodeEdited(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {deleting && (
        <form className={`${styles.card} ${styles.dangerCard}`} onSubmit={handleDelete}>
          <h2>Delete {deleting.workspace.name} permanently?</h2>
          <p className={styles.muted}>
            This removes the client, its invitations and portal access, and any account that
            was only invited and never signed in. It can’t be undone. The audit log keeps a
            record of the deletion.
          </p>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>
                Type <strong>{deleting.workspace.workspaceCode}</strong> to confirm
              </span>
              <input
                required
                maxLength={3}
                autoFocus
                autoComplete="off"
                className={styles.codeInput}
                value={deleting.typedCode}
                onChange={(e) =>
                  setDeleting({ ...deleting, typedCode: e.target.value.toUpperCase(), error: "" })
                }
              />
            </label>
          </div>
          {deleting.error && (
            <p className={styles.error} role="alert">
              {deleting.error}
            </p>
          )}
          <div className={styles.actions}>
            <button className={styles.dangerButton} type="submit" disabled={rowBusyId !== null}>
              {rowBusyId ? "Deleting…" : "Delete client"}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={rowBusyId !== null}
              onClick={() => setDeleting(null)}
            >
              Keep client
            </button>
          </div>
        </form>
      )}

      {changeEmail && (
        <form className={styles.card} onSubmit={handleChangeEmail}>
          <h2>
            {changeEmail.sendInvite ? "Change invitation email" : "Change contact email"} —{" "}
            {changeEmail.workspace.name}
          </h2>
          <p className={styles.muted}>
            {changeEmail.sendInvite ? (
              <>
                Any invitation sent to <strong>{changeEmail.oldEmail}</strong> stops working, that
                address loses access to this client, and a new invitation is sent to the address
                below.
              </>
            ) : (
              <>
                Replaces <strong>{changeEmail.oldEmail}</strong> as this client’s contact. Nothing is
                sent; use “Invite” when you’re ready.
              </>
            )}
          </p>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>New email *</span>
              <input
                required
                type="email"
                maxLength={254}
                autoFocus
                value={changeEmail.newEmail}
                onChange={(e) => setChangeEmail({ ...changeEmail, newEmail: e.target.value, error: "" })}
              />
            </label>
            <label className={styles.field}>
              <span>Type the new email again *</span>
              <input
                required
                type="email"
                maxLength={254}
                autoComplete="off"
                onPaste={(e) => e.preventDefault()}
                value={changeEmail.confirmEmail}
                onChange={(e) => setChangeEmail({ ...changeEmail, confirmEmail: e.target.value, error: "" })}
              />
            </label>
          </div>
          {changeEmail.error && (
            <p className={styles.error} role="alert">
              {changeEmail.error}
            </p>
          )}
          <div className={styles.actions}>
            <button className={styles.primaryButton} type="submit" disabled={rowBusyId !== null}>
              {rowBusyId ? "Saving…" : changeEmail.sendInvite ? "Save and send invite" : "Save email"}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={rowBusyId !== null}
              onClick={() => setChangeEmail(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className={styles.card}>
        {workspaces === null && !loadError ? (
          <Skeleton label="Loading clients…" cards={2} />
        ) : workspaces && workspaces.length === 0 ? (
          <p className={styles.muted}>
            {isAdmin
              ? "No clients yet. Use “Add client” to create the first one."
              : "No clients are assigned to you yet. Ask an EzPath administrator."}
          </p>
        ) : workspaces ? (
          <>
          <div className={styles.libraryToolbar}>
            <label className={styles.inlineField}>
              <span>Search</span>
              <input
                ref={searchInput}
                className={styles.clientSearch}
                type="search"
                placeholder="Name, code, email, person or business  ( / )"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearch("");
                  if (e.key === "Enter" && shownWorkspaces.length === 1) {
                    router.push(`/clients/${shownWorkspaces[0].workspace.id}`);
                  }
                }}
              />
            </label>
            <label className={styles.inlineField}>
              <span>Access</span>
              <select value={accessFilter} onChange={(e) => setAccessFilter(e.target.value)}>
                {ACCESS_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.inlineField}>
              <span>Sort</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  writePreference("client-sort", e.target.value);
                }}
              >
                <option value="name">Name A–Z</option>
                <option value="recent">Recently opened</option>
                <option value="newest">Newest first</option>
                <option value="code">Code</option>
              </select>
            </label>
            {isAdmin && managers.length > 0 && (
              <label className={styles.inlineField}>
                <span>Manager</span>
                <select value={managerFilter} onChange={(e) => setManagerFilter(e.target.value)}>
                  <option value="">Anyone</option>
                  <option value="_none">No manager</option>
                  {managers.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {recentLinks.length > 0 && !search && !showArchived && (
            <div className={styles.recentClients}>
              <span className={styles.subtle}>Recently opened:</span>
              {recentLinks.map((workspace) => (
                <Link key={workspace.id} className={styles.recentChip} href={`/clients/${workspace.id}`}>
                  {workspace.name}
                </Link>
              ))}
            </div>
          )}
          <p className={styles.subtle}>
            {showArchived ? "Archived clients · " : ""}
            {shownWorkspaces.length === poolSize
              ? `${poolSize} client${poolSize === 1 ? "" : "s"}`
              : `${shownWorkspaces.length} of ${poolSize} clients`}
            {archivedCount > 0 && (
              <>
                {" · "}
                <button
                  className={styles.linkButton}
                  type="button"
                  onClick={() => setShowArchived(!showArchived)}
                >
                  {showArchived ? "Back to active clients" : `Show archived (${archivedCount})`}
                </button>
              </>
            )}
          </p>
          {shownWorkspaces.length === 0 ? (
            <p className={styles.emptyText}>No clients match. Press Esc to clear the search.</p>
          ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Client</th>
                  <th>Next due</th>
                  <th>Portal access</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {shownWorkspaces.map(({ workspace }) => {
                  const state = accessState(workspace);
                  return (
                    <tr key={workspace.id}>
                      <td>
                        <span className={styles.code}>{workspace.workspaceCode}</span>
                      </td>
                      <td>
                        <Link className={styles.clientLink} href={`/clients/${workspace.id}`}>
                          <strong>{workspace.name}</strong>
                        </Link>
                        {viaById.get(workspace.id) && (
                          <div className={styles.subtle}>Includes {viaById.get(workspace.id)}</div>
                        )}
                        <div className={styles.subtle}>
                          {[state.email ?? workspace.contactEmail, workspace.contactPhone].filter(Boolean).join(" · ") ||
                            "No contact details"}
                        </div>
                      </td>
                      <td>
                        {(() => {
                          const filing = nextDue.get(workspace.id);
                          if (!filing) return <span className={styles.subtle}>—</span>;
                          return (
                            <>
                              <span className={styles.nextDueName}>{filing.reportName}</span>
                              <div className={styles.subtle}>{formatDate(filing.nextDueDate)}</div>
                              <DueBadge dueDate={filing.nextDueDate} />
                            </>
                          );
                        })()}
                      </td>
                      <td>
                        <AccessBadge state={state} />
                      </td>
                      <td className={styles.rowActions}>
                        {isAdmin ? (
                        <>
                        {state.kind === "active" && confirmDeactivateId === workspace.id ? (
                          <div className={styles.confirmBox}>
                            <span>
                              Deactivate {state.email}? They’ll be signed out and can’t log in.
                            </span>
                            <button
                              className={styles.dangerLink}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() =>
                                handleSetActive(workspace, state.userId, state.email, false)
                              }
                            >
                              {rowBusyId === workspace.id ? "Deactivating…" : "Yes, deactivate"}
                            </button>
                            <button
                              className={styles.linkButton}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => setConfirmDeactivateId(null)}
                            >
                              Keep
                            </button>
                          </div>
                        ) : state.kind === "active" ? (
                          <div className={styles.rowButtons}>
                            <button
                              className={styles.dangerLink}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => {
                                setNotice("");
                                setConfirmCancelId(null);
                                setConfirmDeactivateId(workspace.id);
                              }}
                            >
                              Deactivate
                            </button>
                          </div>
                        ) : state.kind === "deactivated" ? (
                          <div className={styles.rowButtons}>
                            <button
                              className={styles.linkButton}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() =>
                                handleSetActive(workspace, state.userId, state.email, true)
                              }
                            >
                              {rowBusyId === workspace.id ? "Reactivating…" : "Reactivate"}
                            </button>
                          </div>
                        ) : state.email && confirmCancelId === workspace.id ? (
                          <div className={styles.confirmBox}>
                            <span>Cancel the invitation for {state.email}?</span>
                            <button
                              className={styles.dangerLink}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => handleCancel(workspace, state.email as string)}
                            >
                              {rowBusyId === workspace.id ? "Cancelling…" : "Yes, cancel"}
                            </button>
                            <button
                              className={styles.linkButton}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => setConfirmCancelId(null)}
                            >
                              Keep
                            </button>
                          </div>
                        ) : (state.kind === "none" || state.kind === "cancelled") &&
                          state.email &&
                          confirmInviteId === workspace.id ? (
                          <div className={styles.confirmBox}>
                            <span>
                              Send the invitation to <strong>{state.email}</strong>?
                            </span>
                            <button
                              className={styles.linkButton}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => handleResend(workspace, state.email as string, true)}
                            >
                              {rowBusyId === workspace.id ? "Sending…" : "Send invite"}
                            </button>
                            <button
                              className={styles.linkButton}
                              type="button"
                              disabled={rowBusyId !== null}
                              onClick={() => setConfirmInviteId(null)}
                            >
                              Not yet
                            </button>
                          </div>
                        ) : (
                          <div className={styles.rowButtons}>
                            {state.kind === "none" && state.email && (
                              <button
                                className={styles.linkButton}
                                type="button"
                                disabled={rowBusyId !== null}
                                onClick={() => {
                                  setNotice("");
                                  setConfirmCancelId(null);
                                  setConfirmInviteId(workspace.id);
                                }}
                              >
                                <strong>Invite</strong>
                              </button>
                            )}
                            {(state.kind === "invited" || state.kind === "expired") && (
                              <button
                                className={styles.linkButton}
                                type="button"
                                disabled={rowBusyId !== null}
                                onClick={() => handleResend(workspace, state.email as string)}
                              >
                                {rowBusyId === workspace.id ? "Sending…" : "Resend invite"}
                              </button>
                            )}
                            {state.kind === "cancelled" && state.email && (
                              <button
                                className={styles.linkButton}
                                type="button"
                                disabled={rowBusyId !== null}
                                onClick={() => {
                                  setNotice("");
                                  setConfirmCancelId(null);
                                  setConfirmInviteId(workspace.id);
                                }}
                              >
                                Invite again
                              </button>
                            )}
                            <MoreMenu label={`More actions for ${workspace.name}`}>
                              {state.email && (
                                <button
                                  type="button"
                                  disabled={rowBusyId !== null}
                                  onClick={() => startChangeEmail(workspace, state)}
                                >
                                  Change email
                                </button>
                              )}
                              {(state.kind === "invited" || state.kind === "expired") && (
                                <button
                                  className={styles.menuDanger}
                                  type="button"
                                  disabled={rowBusyId !== null}
                                  onClick={() => setConfirmCancelId(workspace.id)}
                                >
                                  Cancel invite
                                </button>
                              )}
                              <button
                                className={styles.menuDanger}
                                type="button"
                                disabled={rowBusyId !== null}
                                onClick={() => {
                                  setNotice("");
                                  setChangeEmail(null);
                                  setConfirmCancelId(null);
                                  setDeleting({ workspace, typedCode: "", error: "" });
                                }}
                              >
                                Delete client…
                              </button>
                            </MoreMenu>
                          </div>
                        )}
                        </>
                        ) : (
                          <Link className={styles.linkButton} href={`/clients/${workspace.id}`}>
                            Open
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
          </>
        ) : null}
      </div>
    </>
  );
}
