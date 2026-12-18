# Unified Client Portal Implementation Plan

## Goal

Build one client portal that brings together the useful workflows from
`ez-clientportal`, `ez-worktracker`, and `ez-finances`. Keep the public
consulting website separate; its client-login button will open this portal.

The portal will use one sign-in identity and one shared data platform. A client
can have a workspace before they have any companies, filings, transactions, or
documents.

## Agreed architecture

- **Source code:** GitHub with `dev` and `prd` branches. All implementation and
  Firebase setup work starts on `dev`; do not promote or deploy to `prd` until
  the owner explicitly approves it.
- **Authentication:** Firebase Authentication, with account creation controlled
  by platform admins rather than public sign-up.
- **Relational data:** Firebase SQL Connect backed by Cloud SQL for PostgreSQL.
- **File storage:** Private Cloud Storage for Firebase.
- **Application:** Next.js deployed through Firebase App Hosting.
- **Development Firebase project:** `EzPath-Unified-Dev`
  (`ezpath-unified-dev`). Keep the existing `ezpathconsultinginc` project
  untouched.
- **Custom server-side work:** Add a trusted server-side function only where
  needed for privileged operations, file authorization, imports, or scheduled
  work.
- **Firebase setup:** Provide guided setup for the development project,
  Authentication, SQL Connect/Cloud SQL, Storage, and required access rules.
  Production setup is deferred until explicit approval to promote.

## Core data model

The target relational model below is represented in
`dataconnect/schema/schema.gql` and has been deployed to the dev project. Use
Firebase Auth UID strings for user identity and UUIDs for workspace-owned
business records. Every tenant-owned record must resolve to exactly one
workspace through its direct workspace key or its parent company/transaction.
Do not duplicate a second client row: the workspace is both the client's
customer record and its access boundary.

This is the data-model and access-control foundation, not feature completion.
The client connector currently exposes only `GetMyProfile` and
`ListMyWorkspaces`; each filters by the authenticated UID and active-account
state. All other schema entities have no client operations and remain
inaccessible by default. The `clientportal-admin` connector currently exposes
only the `NO_ACCESS` first-admin bootstrap/list operations. Invitation
provisioning, domain CRUD, KMS encryption/decryption, Storage upload/download
routes, and feature UI are still to be implemented.

### Identity and tenant records

- **`UserProfile`:** Firebase Auth UID primary key; normalized unique email,
  display name, global `PlatformRole` (`PLATFORM_ADMIN`, `MANAGER`, `CLIENT`),
  active status, and timestamps. The database role is authoritative; never
  accept a role from a browser form or rely on a client-supplied custom claim.
- **`Workspace`:** client/customer name, required unique three-character
  workspace code, active status, contact email/phone, address, and timestamps.
  The SQL column enforces uniqueness and a maximum length of three; the trusted
  provisioning operation must enforce exactly three characters. A client must
  have a workspace and membership before first sign-in, even when no company
  exists yet. A workspace has no fixed "client type": it is a household or
  business customer made up of zero or more `Person` records (personal tax)
  and zero or more `Company` records. The UI shows personal and company
  sections only when the workspace has people or companies respectively.
  Date of birth and SIN are per person, not per workspace (see `Person`); the
  unused workspace-level SIN/DOB columns are removed.
- **`WorkspaceMembership`:** composite unique key `(workspace, user)`, role
  (`CLIENT`, `WORKSPACE_ADMIN`, `MANAGER`), active status, assigning user, and
  created/accepted timestamps. The global role and per-workspace role are
  separate: a manager has global role `MANAGER` plus explicit manager
  memberships; a workspace admin is a client-side user with a scoped
  `WORKSPACE_ADMIN` membership. A platform admin does not require membership.
- **`WorkspaceInvitation`:** workspace, normalized invitee email, intended
  workspace role, inviter UID, optional Firebase Auth UID, status
  (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`), expiry, accepted/revoked
  timestamps, and created timestamp. Store only provider invitation/action
  identifiers or token hashes, never a raw setup link or reusable token. Resend
  creates a new expiring invitation and invalidates/revokes the earlier pending
  invitation. Invitation acceptance, Auth account creation, profile creation,
  and membership provisioning must be idempotent and safe under retries.

### Client business and company records

- **`Person`:** an individual whose personal taxes EzPath handles. Workspace,
  first/last name, optional preferred name, relationship within the household
  (`PRIMARY`, `SPOUSE`, `DEPENDANT`, `OTHER`), optional contact email/phone,
  optional linked `UserProfile` (when that person has their own portal login),
  active status, and timestamps. Optional date of birth and SIN are stored as
  application-layer ciphertext with key version, are platform-admin-only, and
  are never selected by client or manager operations. A workspace can contain
  several people (household: spouse, dependants), each with their own
  documents and, later, personal filing records.
- **`Company` (shown as "Business"):** workspace, legal name, business type
  (`CORPORATION`, `SOLE_PROPRIETORSHIP`, `PARTNERSHIP`, `RENTAL_PROPERTY`),
  optional owner (a `Person` of the same workspace, e.g. a self-employed
  driver or rental owner), corporation number (corporations), status, fiscal
  year-end month, local folder name (EzPath's folder on its computer, used by
  the folder view and ZIP), industry, contact email/phone, address, and
  timestamps. Every business type has the same sections and document
  folders; new situations are new business types, not new features. Companies cannot be transferred
  between workspaces.
- **`CompanyRegistration`:** company, authority, registry type, jurisdiction,
  registration number, status, effective date, end/expiry date, source,
  last-verified timestamp, notes, and timestamps.
- **`CompanyAuthorization`:** company, authority, registry type,
  authorized flag, status, notes, and timestamps. Only explicitly approved
  status/identifier fields are client-visible; authorization secrets are not.
- **`CompanyCredential`:** company, credential kind, agency/jurisdiction,
  key name, username, secret/password value, active status, and timestamps.
  Encrypt credential values with an application-layer envelope key protected
  by Cloud KMS. Only trusted server code may decrypt them, and only the
  platform-admin credential operation may return plaintext. Never select
  credential-value fields in a client-facing SQL Connect operation, log them,
  or include them in exports.

### Filings and notes

- **`ReportCatalogEntry`:** stable report code, display name, authority,
  supported frequency, default mandatory flag, and active flag. Seed the fixed
  ez-worktracker catalog from source-controlled data; the catalog is not
  user-editable.
- **`FilingRequirement`:** company, catalog report code, frequency,
  mandatory/active flags, next due date, notes, created/updated timestamps;
  unique per company and report code. Platform admins manage requirements.
- **`FilingRecord`:** company, catalog report code, period, due date, status
  (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `OVERDUE`, `DEFERRED`), notes,
  completion time, timestamps; unique per company/report code/period. Managers
  and platform admins manage records; clients and workspace admins read them.
  Completed periods remain history when a new cycle is created.
- **`CompanyNote`:** company, author UID, body, created timestamp. Platform
  admins create; authorized workspace members read. These are client-visible
  company conversation notes, not internal learning notes.
- **`AdminLearningEntry`:** author UID, body, created/updated timestamps.
  Platform-admin-only quick reference notes, separate from both company notes
  and transaction notes.

### ClientPortal categorization and transaction records

- **`CategoryTemplate`:** globally unique name and active status; platform
  admins manage templates. Copy active templates into the new workspace at
  workspace creation; later template edits do not rewrite existing categories.
- **`WorkspaceCategory`:** workspace, name, optional source template, created
  timestamp; unique by workspace/name. Workspace members can manage categories;
  do not delete a category referenced by transactions, rules, or classification
  history.
- **`AutoCategoryRule`:** workspace, regular-expression pattern, category,
  integer priority, created timestamp; unique by workspace/priority. Validate
  the pattern and category belong to the same workspace. Apply rules in priority
  order during import only; never overwrite a later user classification.
- **`ParserProfile`:** workspace, name, JSON column-mapping/format
  configuration, active status, optional source profile, creator, timestamps;
  unique by workspace/name. A profile referenced by any draft or import batch
  cannot be deleted; deactivate it instead. Global admins may copy a profile
  into a different workspace, with independent configuration after copying.
- **`ImportDraft`:** workspace, parser profile, creator UID, expiry (24 hours),
  commit timestamp/status, and created timestamp. The original CSV is parsed in
  memory and never stored in Cloud Storage.
- **`ImportDraftRow`:** draft, source row number, normalized date/description/
  amount/account name, fingerprint, row errors, duplicate flag, optional
  matching transaction. Users explicitly choose which valid duplicate rows to
  include at commit. Expired drafts and their rows are inaccessible and purged
  by trusted scheduled cleanup.
- **`ImportBatch`:** workspace, parser profile, uploader UID, accepted and
  skipped counts, created timestamp. Preserve import history and link each
  transaction to its batch.
- **`Transaction`:** workspace, batch, source row number, date, description,
  amount, optional account name, tax-included flag, fingerprint, optional
  category, category actor/time, duplicate-reviewed flag, created timestamp,
  optional `deletedAt`/`deletedBy` for audited soft deletion. Do not store
  account balances. Validate transaction, batch, and category all resolve to
  the same workspace.
- **`ClassificationEvent`:** transaction, workspace, actor UID, old/new
  category, created timestamp. Append a row for each category change; do not
  silently rewrite the history.
- **`TransactionNote`:** transaction, author UID, body, created timestamp.
  Visible to authorized members of that transaction's workspace; distinct from
  company notes.

### Documents and audit

- **`WorkspaceDocument`:** workspace, opaque Storage object path, original
  and sanitized display filenames, content type, size, uploader UID, created
  timestamp, and active/deleted status. Store file bytes only in the private
  Storage bucket. Transaction-import CSVs are not workspace documents and are
  never retained. Documents are organized with labels rather than folders:
  - **Belongs to:** at most one `Person` or one `Company` in the same
    workspace, or the workspace in general.
  - **Folder (category) and folder rules:** a fixed, source-controlled list
    in `frontend/src/lib/documentFolders.ts`, named after EzPath's Sage client
    folders. Each folder defines who it applies to (business, person,
    general), which period it needs, and an optional detail. Business: Bank
    and card statements (month + account), GST/QST filings (quarter or year +
    GST/QST), Payroll and source deductions (quarter or year), Sales and
    invoices, Expenses and receipts (quarter or month), Financial statements
    and Income tax return (fiscal year), Annual registry filings (year),
    Business records (type: incorporation, registration, address change,
    revival, e-file registration, power of attorney, other), Contracts and
    leases.
    Person: Tax slips, Receipts and deductions, Notices of assessment, Return
    and summary (year), ID and personal info. Any: Government notices (agency:
    CRA, Revenu Québec, other), Signed documents, Other. The labelling form
    shows only the chosen folder's fields and a "Saved as" path preview.
  - **Period:** year, with month or quarter where the folder needs it.
  - **Visibility:** `CLIENT_VISIBLE` or `INTERNAL` (EzPath-only working
    papers, never returned by client operations).
  - **State:** `TO_REVIEW` (uploaded, not yet organized) or `FILED` (shown as
    "Organized" to staff and "Received" to clients, so it is not mistaken
    for a government filing), with reviewer and review time. There is no per-document "processed" status;
    progress on periodic work is tracked by filing records.

  Clients upload into their own workspace (state `TO_REVIEW`, visibility
  `CLIENT_VISIBLE`) with no classification questions; labelling is done only
  by EzPath. Clients see a simple list of "From EzPath" and "Your uploads"
  with statuses (Sent, Received, From EzPath). For companies whose
  fiscal year does not end in December, years and quarters follow the
  company's fiscal year-end month (a fiscal year is named by the year it
  ends in); months are always calendar months. Staff see
  one cross-client "To review" inbox and file documents by setting labels in
  place, without downloading and re-uploading. ZIP export rebuilds EzPath's
  local folder layout, e.g.
  `<CompanyFolder>/Documents/BankStatements/2026/03-Mar/<file>` for companies
  and `<Person>/<Year>/<Category>/<file>` for people. Accounting-software files
  (Sage `.SAI`/`.SAJ`, backups, `.imp` import files) stay on EzPath's computer
  and are not part of the portal.
- **`AuditEvent`:** actor UID (nullable only for trusted automation), optional
  workspace, action, entity type/ID, timestamp, and minimal sanitized metadata.
  Append-only; never record credential values, SIN, document contents, raw CSV
  rows, invitation URLs/tokens, or transaction descriptions/amounts.

Use database uniqueness and foreign-key constraints for identifiers and
parentage. For relationships whose tenant scope is implied through a parent,
validate workspace consistency in the trusted mutation and cover mismatches
with negative tests. Deactivate memberships and invitations to revoke access;
do not hard-delete users, completed filings, audit events, or imported history
as part of ordinary administration. The retention schedule remains a separate
product decision.

## Existing feature parity review

The source repositories were reviewed before further onboarding work. The
current unified schema is only a foundation; the following is the parity
baseline for the existing applications, not a claim that the features have
already been implemented.

### ez-clientportal

Preserve these current workflows and behaviors:

- **Workspace access:** one user may belong to multiple workspaces; admins and
  workspace admins can invite users with workspace roles. Global admins create
  and delete workspaces, inspect the central access list, change accepted
  members' workspace roles, and copy parser profiles across workspaces.
  Removing a membership revokes workspace access without deleting the user's
  account. Invitations expire; an existing verified account can be added
  directly. The current API has no dedicated invitation-resend or
  invitation-revocation operation. Workspaces have a unique short code and
  receive a copy of the active category templates when created.
- **Workspace categories:** users can add, rename, and delete their own
  workspace categories. Categories referenced by transactions, history, or
  rules cannot be deleted. Admins maintain shared category templates.
- **CSV intake:** admins select the target workspace and parser profile, preview
  normalized rows, inspect row errors and likely duplicates, explicitly choose
  whether to import duplicates, and commit an import batch. Parsing supports
  configurable headers/columns, date and amount formats, debit/credit inputs,
  account names, and normalized fingerprints. CSV contents are parsed in memory;
  preview rows expire after 24 hours and the original CSV is not retained by
  the app.
- **Parser profiles:** authorized workspace admins manage column mappings,
  activate/deactivate profiles, and cannot delete profiles referenced by a
  draft or import history. Global admins can copy a profile to a different
  workspace; copies are independently editable.
- **Transactions:** show date, description, amount, account name, category,
  notes, and editable tax-included status; do not show account balances.
  Workspace users can search, filter by date/account/category/classification,
  sort, paginate, assign/correct categories, and see total/categorized/remaining
  progress across the whole workspace rather than only the current filter.
- **Categorization rules and history:** retain ordered workspace-specific
  pattern rules applied during import, and record each classification change
  with actor, old/new category, and time. Never silently replace a user's saved
  classification. This rule feature exists in the current code even though an
  older proposal describes suggestions as deferred.
- **Transaction notes and export:** workspace users can add notes to individual
  transactions; admins can export only explicitly selected transactions, with
  export actions audited. Preserve safe CSV cell escaping.
- **Administration and audit:** retain workspace access/member management,
  import batch history, deletion/revocation controls, and audit events for
  account, import, transaction, classification, and export actions. Workspace
  admins are scoped to their workspace; only global admins can use global
  access management, create/delete workspaces, or copy profiles.

### ez-worktracker

Preserve these current workflows and behaviors:

- **Separate client and user records:** clients are business/customer records,
  distinct from login identities. Client data includes name, status, contact
  details, address, date of birth, and SIN. Managers are assigned client access;
  client users only see their own client record; admins manage all clients.
- **Company records:** each company belongs to a client and includes legal name,
  corporation number, status, industry, contact details, and address. The
  current app also supports registrations (authority, registry type,
  jurisdiction, number, status, effective/end dates, source, verification
  time), registry authorizations, and company credentials (agency, key name,
  username, secret/password, active status).
- **Filings:** retain the fixed report catalog and company-level obligations
  (authority, frequency, mandatory/optional, active, next due date, notes),
  separately from period-specific filing records (period, due date, status,
  notes, completion time). Admins manage obligations; admins/managers manage
  filing records; client users have read-only filing views. Keep completed
  periods as history and advance the next due date without losing the
  obligation.
- **Company notes/work items:** retain timestamped, attributed company
  conversation notes and follow-ups, with the agreed client visibility and
  permissions. The current API only permits admins to create these notes.
- **Admin learning entries:** the existing app has a separate admin-only
  create/view/edit/delete page for quick learning notes; it is not the same as
  client-visible company notes.
- **Search and audit:** retain scoped client/company lookup and the audit log
  data model. The current Worktracker backend defines the audit table but does
  not write or expose audit events through its API; implement and verify actual
  audit behavior rather than treating the table alone as a working feature.

### Coverage status in the unified app

| Existing area | Unified plan/schema status |
| --- | --- |
| Firebase identity, profile, global roles | Done for admin and clients: one-time admin bootstrap, email-verified sign-in, verify-email screen, forgot password, deactivate/reactivate client accounts (profile inactive + Firebase sign-in disabled + sessions revoked). Manager accounts remain. |
| Client/workspace profile and multi-user membership | Done: admins create a client workspace (suggested editable unique code, contact details) with its first member; clients see their own workspaces. Delete is allowed only for clients nobody has activated. Client detail page, people, and multiple members per workspace remain. |
| Workspace invitations, role management, access overview | Done: 7-day invitations sent as Firebase email sign-in links (verifies the email), review-before-send, resend, change email, cancel, accept with password setup, all audited. Workspace-admin self-service invitations, remove-from-client, and manager assignment remain. |
| Companies, registrations, authorizations | Target company, registration metadata, and authorization entities are in the schema; feature operations and UI remain. |
| Company credentials and sensitive client identifiers | Ciphertext fields and key-version metadata are in the schema, with no client operation that reads them. KMS-backed encryption and restricted server operations are not implemented. |
| Filing requirements, period records, notes | Filing/catalog/note entities and statuses are in the schema; catalog seeding, role-specific operations, and UI remain. |
| ClientPortal categories, templates, ordered rules | Entities and uniqueness constraints are in the schema; operations and workflows remain. |
| ClientPortal parser profiles and profile copying | Entity is in the schema; operations and workflows remain. |
| ClientPortal import drafts, row errors, duplicate review, batches | Entities are in the schema; import processing, expiry cleanup, operations, and UI remain. |
| ClientPortal transactions, classification history, transaction notes | Entities are in the schema; transaction operations and UI remain. |
| Selected-transaction admin export and progress/search/filter behavior | Not implemented; schema presence does not provide these workflows. |
| Audit logs and admin learning entries | Entities are in the schema; audit writers, restricted queries, and learning-entry UI remain. |
| People (personal tax) | New: `Person` entity and household support are planned; not yet in the schema. |
| Private documents | Metadata entity is in the schema; label fields (belongs-to, category, period, visibility, review state) are planned. Storage rules deny all direct access (deployed). Upload/download routes, inbox, and ZIP export are not implemented. |

Two old Worktracker README concepts, `reminder` and `invoice`, are not present
in the inspected live table list or current backend models/routes. They are not
part of the parity scope; either can be considered later as a separate feature
request. The Worktracker's admin-only `learning_entries` page is implemented
and is listed above so it is not silently dropped.

Some legacy behaviors are intentional non-parity decisions: companies will not
be transferred between workspaces, public self-sign-up is not planned, and
hard-delete/retention behavior must follow the unified retention decision
rather than copying a legacy delete path. Sensitive data must also be protected
at the API/data boundary; do not copy any legacy response behavior that could
expose credentials to client users. In particular, Worktracker's company
response schema includes credential fields and its company endpoints return
that schema to client roles; the unified app must separate credential reads from
client-visible company data and enforce authorization server-side.

## Roles and access

| Data/action | Platform admin | Manager (assigned workspaces only) | Workspace admin (own workspace only) | Client (own membership only) |
| --- | --- | --- | --- | --- |
| Users, global roles, workspace creation/archiving, manager assignment | Manage globally | No | No | No |
| Workspace membership and invitations | Manage all workspaces | No | Invite/remove local client/workspace-admin members; cannot grant manager/platform roles | No |
| Client/workspace profile | Create/update/archive; read all | Read/update assigned workspace's operational profile | Read approved contact fields | Read approved contact fields |
| Date of birth, SIN, company credentials | Manage and retrieve through restricted server operation | No access by default | No | No |
| Company, registrations, non-secret authorizations | Create/read/update/archive globally | Read/manage assigned workspaces | Read approved client-visible fields | Read approved client-visible fields |
| Filing requirements/catalog | Manage requirements; catalog changes through source-controlled seed | Read assigned workspaces | Read own workspace | Read own workspace |
| Filing records | Create/read/update; preserve history | Create/read/update in assigned workspaces | Read own workspace | Read own workspace |
| Company notes | Create; read all | Read assigned workspaces | Read own workspace | Read own workspace |
| Categories, rules, parser profiles | Manage globally; copy profiles | Manage assigned operational profiles | Manage own categories/rules/profiles | Manage own categories/rules; cannot manage parser profiles |
| CSV imports and transaction data | Import, review, correct, and soft-delete globally | Import/review/manage assigned workspace data | Import/review/manage own workspace data | Read own transactions; assign categories, edit tax-included flag, add transaction notes |
| Selected-transaction CSV export | Export explicitly selected rows only | No | No | No |
| Documents | Read/write all workspaces | Read/write assigned workspaces | Read/write own workspace | Read/write own workspace |
| Audit events and admin learning entries | Read/write through trusted operations; learning entries admin-only | No global audit or learning access | No | No |

Company notes remain platform-admin-created as agreed; transaction notes are
member-created and workspace-visible. The platform admin's global scope and the
manager's assignment scope are not membership substitutes. A Workspace Admin
is a client-side local administrator, not an employee manager or platform admin.
Workspace Admin promotion/removal must leave at least one active Workspace
Admin per workspace. Credential and SIN access is platform-admin-only by
default; a browser role or hidden UI control never grants access.

### Enforcement boundaries

- **Firebase Auth:** Disable public sign-up. Require verified, non-anonymous
  Firebase Auth identities for client connector operations. Create/invite
  accounts through trusted admin flows. Every exposed operation must return
  data only when the `UserProfile` matching `auth.uid` exists and is active.
- **SQL Connect client connector:** Every exposed query/mutation has an
  explicit `@auth` directive and server-side authorization checks for profile
  activity, global role, and membership role. Use `auth.uid` as the identity;
  never accept a caller-supplied UID as proof of identity. For workspace reads
  and writes, check membership and role with SQL Connect authorization lookups
  (`@check`/`@redact`) or an equivalent server-enforced predicate, and filter
  results to authorized workspace IDs. Mutations that perform authorization
  lookups and writes are transactional. Default every unreviewed operation to
  `NO_ACCESS`; do not rely on `USER` alone, frontend guards, guessed IDs, or the
  Firebase Console's database-level RLS indicator.
  Currently only `GetMyProfile` and `ListMyWorkspaces` are exposed; all other
  domain operations remain unavailable until implemented with their role and
  workspace predicates.
- **Privileged connector/server routes:** Keep Admin SDK operations in a
  separate server-only connector marked `@auth(level: NO_ACCESS)`. Admin SDK
  calls bypass SQL Connect client authorization, so each public Next.js server
  route must verify the Firebase ID token, load the active profile and current
  database role/membership, and authorize the exact resource before invoking
  an Admin SDK operation. Never ship service credentials or the admin SDK
  bundle to the browser.
- **Sensitive credentials:** The ordinary client connector has no operation
  that selects credential or encrypted SIN values. Trusted server routes
  enforce platform-admin-only access before a KMS decrypt; record metadata-only
  audit events for reads/updates. Managers and client-side roles receive
  allowlisted response types without secret fields.
- **Cloud Storage:** Keep direct client Storage rules deny-all. Uploads and
  downloads are streamed through trusted server routes (files are at most
  25 MB), which verify the Firebase token, active profile, membership, and
  document permission on every request; this avoids URL-signing permissions
  and bucket CORS configuration. Generate opaque workspace-scoped object paths
  server-side, decide the content type from an allowlisted extension (never
  the browser), serve with `nosniff` and attachment disposition (inline only
  for PDFs and common images), and audit uploads, views, downloads and
  removals without logging file contents. Clients may remove their own
  uploads only while they are still To review.
- **App Check and tests:** Add Firebase App Check as defense in depth after the
  app is available. Test each role against both allowed and denied operations,
  including guessed foreign workspace/company/transaction/document IDs,
  inactive users, revoked memberships, expired invitations, secret fields,
  stale client sessions, and cross-workspace foreign keys.

## Implementation stages

1. **Review and map source workflows.** Use the feature parity inventory above
   as the checklist. Reuse behavior where useful; do not copy separate
   authentication or client/user schemas, and do not mark a feature complete
   until its role boundaries and edge cases are covered.
2. **Create the app foundation.** Set up the web app and development Firebase
   project, including Authentication, SQL Connect/Cloud SQL, Storage, access
   rules, and local development. Keep all work on `dev`; do not configure or
   deploy production until approved.
3. **Implement identity and access.** Add user profiles, platform roles,
   workspaces, memberships, admin-managed invitations, and role-aware
   navigation. Add the separate workspace-admin membership role without
   weakening platform-admin, manager, and client boundaries.
4. **Implement workspace administration.** In this order:
   1. Client detail page with **People** (household members for personal tax)
      and **Companies** (legal name, number, status, industry, contacts,
      registrations, non-secret authorization status). Clients see a
      read-only, field-allowlisted view of their own people and companies.
   2. **Document exchange** (moved up from stage 6 because it serves both
      personal-tax and company clients): client uploads, the cross-client
      "To review" inbox, labels, visibility, and ZIP export, using private
      Cloud Storage, with files streamed through trusted server routes.
   3. Sensitive data with Cloud KMS: SIN/DOB on people and company
      credentials, platform-admin-only with audited reads.
   4. Manager accounts and assignments, workspace membership management, and
      the separate admin-only learning-notes workflow.
5. **Implement filings and notes.** Reproduce ez-worktracker behavior:
   maintain company filing requirements separately from per-period filing
   records; use a fixed report catalog and the existing filing statuses.
   Platform admins manage requirements; admins and managers manage filing
   records, while clients can view them read-only. Keep completed filing
   records as history and create a new record for each cycle. Add company-linked
   notes that admins create and authorized workspace users can read, including
   client users.
6. **Document follow-ups.** Optionally link documents to filing records
   (e.g. a GST/QST return to its period) once filings exist.
7. **Bring in transaction workflows.** Add category templates and
   workspace-specific categories/rules, parser profiles, safe CSV
   preview/import with duplicate review and batch history, the searchable and
   paginated transaction table, notes, tax-included status, classification
   history, workspace-wide progress, selected-row admin export, and audit
   events using the parity inventory as the acceptance checklist.
8. **Verify and deploy.** Test role boundaries, workspace isolation,
   invitations, private credential access, audit coverage, imports, exports,
   uploads, and key workflows on `dev`. Configure production Firebase services
   and GitHub deployment only after explicit approval to promote to `prd`.

## Client onboarding

The first platform admin is created through a trusted, one-time bootstrap:
the project owner creates and verifies their Firebase Auth user, then runs the
development bootstrap after the admin connector is deployed, using that user's
UID and email. From `frontend/`, run the script in a trusted environment with
Application Default Credentials authorized for the dev project:

```powershell
$env:FIREBASE_PROJECT_ID = "ezpath-unified-dev"
$env:BOOTSTRAP_ADMIN_UID = "<Firebase Auth UID>"
$env:BOOTSTRAP_ADMIN_EMAIL = "<verified email>"
npm run bootstrap-admin
```

The bootstrap creates the `PLATFORM_ADMIN` profile through the SQL Connect
Admin SDK, refuses to run if a platform admin already exists, and is never
exposed as a public endpoint. Subsequent client accounts are provisioned by
admins through expiring setup invitations.

1. An admin adds the client with their name and email.
2. The system provisions the client account and ensures it has workspace
   access. If the client has no assigned workspace, create an empty default
   workspace and pending membership before the first sign-in.
3. The client receives an expiring account-setup invitation link; the app does
   not email a generated password.
4. After signing in, the client sees their initially empty workspace and can
    upload documents, even if no company or filing exists yet.

## File access and sensitive information

Store documents in a private bucket under workspace-scoped paths. Before
uploading or downloading, verify the user’s workspace membership and permission;
do not treat a file path or workspace ID as proof of access. Keep government
credentials out of client-readable records, restrict access to them, and audit
access and updates. Avoid placing document contents, credentials, or transaction
details in logs.

## Initial completion criteria

- One Firebase Auth account and application user profile work across all portal
  features.
- Platform admins can create clients and workspaces and manage the agreed
  workspace data.
- Managers see only assigned workspaces and can administer them without gaining
  platform-wide permissions.
- Clients see only their workspace’s permitted data and files.
- Client accounts have workspace access before first sign-in; an empty default
  workspace supports document upload without requiring a company or filing.
- Company notes follow ez-worktracker behavior: admin-created and visible
  read-only to authorized clients.
- Company filing requirements and per-period filing records are separate;
  clients can view filing records read-only.
- A new client can accept an invitation and upload a document before any company
  or filing has been added.
- Cross-workspace access is denied and covered by tests.

## Scope note

The exact `ez-finances` workflows should be confirmed from that project’s
documentation before implementing its features; they are out of scope for the
first release. Clients are not given a fixed type: personal-tax and company
features appear according to the people and companies a workspace contains.
No data is migrated from ez-worktracker or ez-clientportal; client records will
be entered by hand in production, which doubles as acceptance testing.
Retention policy decisions are deferred. Do not start production-branch setup or deployment until the
owner explicitly approves promotion from `dev` to `prd`.
