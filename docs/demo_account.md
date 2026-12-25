# Demo account (marketing)

A shared login people can use to explore the client portal with sample data.

- Login: `demo@ezpathconsulting.com` (no mailbox needed; nobody can reset it)
- Client code: `DMO`
- Read-only: the server refuses every upload, edit, delete and request from
  this login (Firebase custom claim `demo: true`, checked in `server/auth.ts`).
  The portal also hides upload/remove and shows a "You're exploring a demo" note.
- The DMO client is left out of staff Deadlines and Needs attention.

## Set up (production)

1. Deploy the code (`git push origin dev:main`).
2. In the portal (as admin): **Add client**
   - Client name: e.g. `Maple Leaf Bakery (Demo)`, code `DMO`
   - Contact email `demo@ezpathconsulting.com`
   - Do **not** click Invite.
3. Fill it with sample data: people, a business, owners, filings (set one to
   "Waiting on client" so Home shows "We need from you"), upload a few sample
   PDFs (share some with the client), import `docs/samples/sample-chequing.csv`.
   Use made-up names, numbers and SINs only.
4. From `frontend/`:
   ```
   FIREBASE_PROJECT_ID=ezpathconsultinginc npm run setup-demo
   ```
   Type the password when asked (twice). Re-run any time to change it.
5. Sign in on a private window with the demo login to check.

## Keep in mind

- Anyone with the password could, with developer tools, change the demo's
  Firebase password or delete the login itself. They can't see or change any
  other client. If that happens, re-run step 4 (recreate the client's contact
  login first if it was deleted).
- Filings age: every few months, mark sample filings filed or update dates so
  nothing looks long overdue.
- Don't add real documents or credentials to the DMO client.
