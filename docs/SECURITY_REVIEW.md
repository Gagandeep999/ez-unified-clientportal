# Security review: EzPath unified client portal

Date: 2026-12-20 · Branch: `dev` · Reviewer: Claude (code review, no live
penetration testing)

## Scope and method

Reviewed the whole application with one question: can anyone see or change
something they shouldn't?

- All 61 API route files under `frontend/src/app/api` (auth call, workspace
  check, input validation, what each returns).
- All 115 Data Connect operations in `clientportal-admin` and the 2 in the
  client-callable `clientportal` connector.
- Storage rules, the encryption code (`server/kms.ts`), the document, ZIP and
  CSV export paths, the invitation and staff-invitation flows, and the
  session handling in the browser.
- Secrets in the repository and logging.

Not covered: live testing against the deployed site, Google Cloud IAM and
Firebase console settings (see the production checklist below), and
third-party dependency audits (run `npm audit` on your machine).

## What's solid

- **One way in.** Every server route verifies the Firebase ID token with
  revocation checks and a verified email, then checks the database profile
  (the database role is authoritative, never token claims or the browser).
- **The database can't be reached directly.** All 115 admin operations are
  `@auth(level: NO_ACCESS)` (callable only by the server's Admin SDK). The
  two client-callable queries only return the caller's own profile and
  accepted, active memberships.
- **Files can't be reached directly.** Storage rules deny all access; files
  are streamed by server routes after the access check. Only PDFs and common
  images are shown inline; everything else downloads. Content types come from
  the extension, never the browser, with `nosniff`.
- **Tenant isolation.** Every record is resolved to its workspace on the
  server before any change, and references are checked to belong to the same
  client (owners, document labels, note/credential subjects, filing targets,
  categories and transactions of a book, access-request scopes). Unknown and
  forbidden records return the same 404.
- **Limited logins are enforced on the server**, not just hidden in the
  interface: scoped and upload-only client logins, and managers limited to
  their assigned clients (lists are filtered, direct access gives 404).
- **Secrets.** Credentials, SIN and date of birth are encrypted with Cloud
  KMS, bound to their record and field; only ciphertext is stored. Revealing
  needs an admin (or a manager allowed to), a sign-in within 15 minutes, and
  is audited before decryption.
- **Audit trail** of every change, reveal, download and export; no operation
  deletes audit events.
- **Exports** escape spreadsheet formulas (CSV injection); ZIP entry names
  come from sanitized names (no `../` paths).
- **No secrets in the repository.** `apphosting.yaml` holds only the public
  Firebase web config and the KMS key's resource name.
- **No cross-site request forgery.** The API uses bearer tokens, not cookies.

## Findings

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| 1 | Medium | A manager could remove a client's logins and withdraw access requests through the client-side routes (`/api/workspaces/[id]/members/[userId]` and `…/access-requests/[id]`), because those routes treated any staff as an administrator. Managers are not supposed to manage client logins. | **Fixed**: only platform admins or the client's own administrator. |
| 2 | Medium | No security headers (clickjacking, MIME sniffing, HTTPS pinning, referrer, browser features). | **Fixed**: HSTS, `X-Frame-Options`, `nosniff`, referrer and permissions policies, and an enforced policy blocking framing, plugins, `<base>` and form hijacking. The full content security policy runs in **report-only** mode first (see below). |
| 3 | Low | Staff sessions stayed signed in indefinitely on a shared or unattended computer. | **Fixed**: staff are signed out after 60 minutes without activity. |
| 4 | Low | Unexpected server errors were logged with their full message, which for database errors can quote values (e.g. an email). | **Fixed**: values and email addresses are masked in logs. |
| 5 | Low | JSON request bodies had no size limit. | **Fixed**: 4 MB cap (a 3,000-row import is about 1 MB). |
| 6 | Info | Storage rules comment described signed URLs that aren't used. | **Fixed** (comment only). |
| 7 | Low | Any staff member can edit or delete any learning note. | Accepted for now (staff-only, audited). |
| 8 | Low | Assigning a manager to a client ID that doesn't exist returns a generic error instead of a clear message. | Accepted (admin-only, no data exposed). |
| 9 | Low | The accept-invite page can send a new sign-in link to any address. It's limited by Firebase's quotas, and the link only works for the invited account. | Accepted. |
| 10 | Info | Credential "Notes" are stored unencrypted (labelled as such in the form). | By design. |

## Before going to production (console settings)

These live in the Firebase / Google Cloud consoles, not in the code:

1. **Authentication**
   - Turn on **email enumeration protection**.
   - Set a **password policy** (12+ characters).
   - Limit **authorized domains** to the production portal domain.
   - Strongly recommended: **multi-factor authentication** for staff
     (requires upgrading Firebase Auth to Identity Platform; SMS or
     authenticator app).
2. **API key**: in Google Cloud → Credentials, restrict the production web
   API key to the portal's domain (HTTP referrer) and to the Firebase APIs it
   uses.
3. **App Check**: enable for Data Connect, Storage and Auth so only the real
   site can call them.
4. **Cloud SQL**: automated daily backups with point-in-time recovery; no
   public IP access beyond Data Connect.
5. **KMS**: separate key in the production project; only the App Hosting
   service account has Encrypter/Decrypter; never disable or destroy key
   versions (data becomes unreadable).
6. **IAM**: least privilege; only you as project owner; no personal accounts
   with broad roles on the production project.
7. **Budget alerts** and an **uptime/error alert** for the backend.
8. **Content security policy**: after a week in production, open the
   browser console on each page. If nothing is reported as blocked by
   `Content-Security-Policy-Report-Only`, switch it to enforced in
   `frontend/next.config.ts`.
9. Run `npm audit` in `frontend/` and update anything critical before launch.

## Residual risks

- A staff account takeover is the biggest risk (staff can see many clients).
  Mitigations: strong passwords, MFA (recommended above), the 15-minute
  re-sign-in for reveals, idle sign-out, the activity log.
- The browser receives client data it's allowed to see; a compromised
  computer or browser extension on a client's side is outside our control.
