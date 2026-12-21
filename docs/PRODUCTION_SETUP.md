# Production setup: client.ezpathconsulting.com

The production portal is a separate Firebase project. Real clients only ever
touch production; `dev` stays your test area.

| | Dev | Production |
|---|---|---|
| Firebase project | `ezpath-unified-dev` | `ezpathconsultinginc` |
| Git branch that deploys | `dev` | `main` |
| Web address | `…hosted.app` | `https://client.ezpathconsulting.com` |
| App Hosting config | `frontend/apphosting.yaml` | `apphosting.yaml` + `frontend/apphosting.production.yaml` |
| CLI alias | `--project dev` | `--project prd` |

Where the data lives:

- **Montréal** (`northamerica-northeast1`): the database, documents and the
  encryption key.
- **Northern Virginia** (`us-east4`): the web servers. App Hosting has no
  Canadian region, so pages and API calls are processed there, but nothing is
  stored there.

> The Data Connect service keeps the technical name
> `ezpath-unified-dev-service` in production too (the generated code refers to
> it by name). It's only a label: the production service, database and data
> are completely separate.

## Phase 1: Create the project (you)

1. **Create the project.** In the [Firebase console](https://console.firebase.google.com):
   **Add project** → name `ezpathconsultinginc`. If that ID is taken, pick
   another and tell Claude. Google Analytics: off.
2. **Turn on billing.** Upgrade to the **Blaze** plan, then set a budget alert
   (e.g. CAD 50/month) when prompted. Production needs billing.
3. **Register the web app.** Project settings → **Add app** → Web, nickname
   "EzPath portal", no Firebase Hosting. Copy the `firebaseConfig` values
   (apiKey, authDomain, projectId, storageBucket, messagingSenderId,
   appId) and send them to Claude. They are public, not secrets.
4. **Authentication.** Build → Authentication → Get started:
   - Sign-in methods: **Email/Password** with **Email link
     (passwordless sign-in)** both on.
   - Settings → **User actions**: turn on **email enumeration protection**.
   - Settings → **Password policy**: require at least 12 characters.
5. **Storage.** Build → Storage → Get started, location
   **northamerica-northeast1 (Montréal)**, production mode.

## Phase 2: Database, rules and encryption key (you run the commands)

From Git Bash:

```bash
cd /d/Projects/ez-unified-clientportal
git checkout dev && git pull

# Database (creates Cloud SQL in Montréal) and storage rules
firebase deploy --only dataconnect,storage --project prd

# Encryption key for credentials and SIN/DOB
P=ezpathconsultinginc
gcloud services enable cloudkms.googleapis.com --project $P
gcloud kms keyrings create ezpath-portal --location northamerica-northeast1 --project $P
gcloud kms keys create client-secrets --keyring ezpath-portal --location northamerica-northeast1 \
  --purpose encryption --rotation-period 90d \
  --next-rotation-time "$(date -u -d '+90 days' +%Y-%m-%dT%H:%M:%SZ)" --project $P
```

The database deploy asks to create the Cloud SQL instance; accept. If it asks
about the free trial, accept the default configuration.

**Never disable or destroy the KMS key or its versions.** Everything
encrypted with it becomes unreadable.

## Phase 3: App Hosting backend (you)

1. Claude adds `frontend/apphosting.production.yaml` with the production web
   config from Phase 1.
2. Publish `dev` as the `main` branch (this creates `main` on GitHub the
   first time):
   ```bash
   git push origin dev:main
   ```
3. Console → Build → **App Hosting** → **Create backend**:
   - Region **us-east4**.
   - Your GitHub repo, live branch **main**, root directory **frontend**,
     automatic rollouts on.
4. Backend → **Settings** → **Environment**: set the environment name to
   **production**. This makes it read `apphosting.production.yaml`.
5. Give the backend permission to use the key (after the backend exists):
   ```bash
   gcloud kms keys add-iam-policy-binding client-secrets --keyring ezpath-portal \
     --location northamerica-northeast1 --project ezpathconsultinginc \
     --member "serviceAccount:firebase-app-hosting-compute@ezpathconsultinginc.iam.gserviceaccount.com" \
     --role roles/cloudkms.cryptoKeyEncrypterDecrypter
   ```
6. Trigger a rollout (or push again) and open the `…hosted.app` address: the
   sign-in page should load.

## Phase 4: client.ezpathconsulting.com (you, in Firebase and GoDaddy)

1. App Hosting backend → **Settings** → **Add custom domain** →
   `client.ezpathconsulting.com`.
2. In **GoDaddy** → My Products → ezpathconsulting.com → **DNS** → **Add New
   Record**, add exactly the records Firebase shows:
   - Usually a **CNAME**: name `client`, value as shown by Firebase.
   - A **TXT** record if asked (name as shown, value `fah-claim=…`).
   - If Firebase lists `_acme-challenge` records, add those too.
   - Don't change the records for your main website (Vercel).
3. Wait for **Connected** in Firebase. The certificate can take a few hours,
   up to 24.
4. Authentication → Settings → **Authorized domains**: add
   `client.ezpathconsulting.com`.

### Emails from your domain

Authentication → **Templates**:

1. For each template, click edit → **Customize domain** →
   `ezpathconsulting.com`.
2. Add the TXT and CNAME records Firebase lists in GoDaddy.
3. When it says "Verification complete", click **Apply custom domain**.
4. Set the sender name to "EzPath Consulting" and the reply-to address to
   your support email.

> If ezpathconsulting.com already has an SPF record (`v=spf1 …`, e.g. for
> Google Workspace or Microsoft 365), don't add a second one: merge the
> `include:` from Firebase into the existing record. Only one SPF record is
> allowed per domain.

## Phase 5: Hardening (you, Claude guides)

From the security review (`docs/SECURITY_REVIEW.md`):

1. **API key restriction.** Google Cloud → APIs & Services → Credentials →
   the browser key:
   - Application restriction: **Websites**, add
     `https://client.ezpathconsulting.com/*` and the `…hosted.app` address.
2. **App Check.** Turn on with reCAPTCHA Enterprise. Claude adds the client
   code; enforce only after it reports valid requests.
3. **Cloud SQL backups.** Google Cloud → SQL → the instance → Backups:
   - Automated daily backups.
   - Point-in-time recovery.
   - This leaves the free trial and starts normal billing; the cost is
     small.
4. **IAM.** Only you are Owner; no other broad roles.
5. **Alerts.**
   - A budget alert, if not set in Phase 1.
   - An uptime check on `https://client.ezpathconsulting.com` in Cloud
     Monitoring.
6. **Strongly recommended: two-step sign-in for staff.** Authentication →
   Settings → upgrade to Identity Platform → multi-factor (authenticator
   app). Claude adds the enrolment screens.

## Phase 6: Go live

1. **Create your admin account.**
   - Sign in at the new address to create your Firebase user.
   - Then run, from `frontend/`:
     ```bash
     FIREBASE_PROJECT_ID=ezpathconsultinginc BOOTSTRAP_ADMIN_UID=<uid> \
     BOOTSTRAP_ADMIN_EMAIL=<email> npm run bootstrap-admin
     ```
   - The UID is shown in Authentication → Users.
2. **Set up the shared settings.** Add your bank formats and category
   templates in **Transaction settings**. They don't copy from dev.
3. **Test.** Run the test plans in `docs/` with one test client, then archive
   it.
4. **Switch the website.** In Vercel, set `REACT_APP_PORTAL_URL` to
   `https://client.ezpathconsulting.com`, then redeploy.
5. **Start entering real clients.**

## Day to day after launch

- **Build and test on `dev`.** When something is ready, release it with
  `git push origin dev:main`. Production updates itself from `main`.
- **Database changes:** deploy to dev first, test, then to production
  *before* merging the code:
  ```bash
  firebase deploy --only dataconnect --project prd
  ```
- **Never run `firebase deploy` without `--project`.**
