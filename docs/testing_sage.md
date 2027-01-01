# Statements to Sage: deploying and testing

Staff move a bank or card statement from Documents to Transactions, fill in
what Sage needs, and create the IMP file. Clients see the transactions, never
the Sage columns or files. The design is in `SAGE_IMPORT_PLAN.md`.

## 1. Deploy to dev

Do these in order. The code needs the new tables, so the database goes first.

1. Database (adds four tables and two optional columns; nothing is removed):

   ```
   firebase deploy --only dataconnect --project dev
   ```

   Read the list of changes before accepting. Stop if it wants to drop
   anything.

2. The PDF reader, a private Cloud Run service. CSV and Excel work without it.

   ```
   gcloud config set project ezpath-unified-dev
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   gcloud iam service-accounts create statement-reader
   gcloud storage buckets add-iam-policy-binding gs://ezpath-unified-dev.firebasestorage.app --member=serviceAccount:statement-reader@ezpath-unified-dev.iam.gserviceaccount.com --role=roles/storage.objectViewer
   gcloud projects add-iam-policy-binding ezpath-unified-dev --member=serviceAccount:964218615293-compute@developer.gserviceaccount.com --role=roles/run.builder --condition=None
   gcloud run deploy statement-reader --source services/statement-reader --region northamerica-northeast1 --no-allow-unauthenticated --service-account statement-reader@ezpath-unified-dev.iam.gserviceaccount.com --memory 1Gi --max-instances 3 --set-env-vars DOCUMENTS_BUCKET=ezpath-unified-dev.firebasestorage.app
   ```

3. Let the portal, and only the portal, call it. `PORTAL_ACCOUNT` is the
   service account of the App Hosting backend (Firebase console → App Hosting
   → the backend → Settings; usually
   `firebase-app-hosting-compute@ezpath-unified-dev.iam.gserviceaccount.com`):

   ```
   gcloud run services add-iam-policy-binding statement-reader --region northamerica-northeast1 --member=serviceAccount:PORTAL_ACCOUNT --role=roles/run.invoker
   ```

4. Put the address that step 2 printed into `STATEMENT_READER_URL` in
   `frontend/apphosting.yaml`, then push `dev` and wait for the rollout.

For production, repeat with `--project prd`, project `ezpathconsultinginc`
(build account `525566623185-compute@developer.gserviceaccount.com`), its bucket, and `frontend/apphosting.production.yaml`.

## 2. Move a statement (staff)

1. Upload a bank statement PDF, organize it as a **Bank statement** of a
   business, then click **Move to Transactions**.
2. Expected: the rows, and a green line saying the balances fit. Nothing is
   added until you click **Move … transactions**.
3. Move it. Expected: badge **In Transactions**; the button is gone.
4. Upload the same PDF again and open it. Expected: every row is marked
   **Already in Transactions** and unticked.
5. Repeat with a CSV and an `.xlsx`.
6. Try a PDF from a bank not listed in section 5. Expected: a warning that
   the format isn't known, badge **Format needed**, nothing added, and the
   file is listed under **To review** for all staff with that client.
7. Try a scanned PDF. Expected: a message that it is a picture.

## 3. Prepare for Sage (staff)

1. In the business: **Transactions → Prepare for Sage → Mapper → Import
   mapper.csv**, and choose the client's file from
   `Configuration/mapper.csv`. Do this once per client.
2. Choose the statement. Expected: known vendors are filled in and ticked.
   Refunds, card payments and new vendors are not ticked.
3. Fill in a new vendor and item, tick it, then **Remember**.
4. Tick a row without a vendor. Expected: **Create IMP file** is off until it
   is fixed.
5. **Create IMP file**, **Download IMP**, and import it into a **copy** of the
   Sage company first. Compare the totals.
6. Change any row. Expected: the old file can't be downloaded any more;
   create it again.
7. **I imported it into Sage**. Expected: the statement is locked. Editing,
   **Undo import** and deleting its transactions are refused. Only an
   administrator can unlock it, with a reason.

Use either the desktop tool or the portal for a given month of a client, not
both: each numbers invoices by itself.

## 4. As the client

Open the same business. Expected: the transactions are there. There is no
**Move to Transactions**, **Prepare for Sage**, or IMP file.

## 5. PDF formats and adding one

Known: Amex, BMO business, Canadian Tire Triangle, CIBC Mastercard, RBC
business chequing, Scotiabank Visa, TD chequing, savings, Visa and line of
credit, TD EasyWeb printout, Wealthsimple chequing and Visa.

The rules are Python code in
`services/statement-reader/statement_reader.py`, one function per layout,
listed in `LAYOUTS`. To add one: write the function, add it to `LAYOUTS`, run
it over every statement you have of that bank, and check that each balances.
Then run `python -m pytest` in that folder, deploy the service again (step 2
above), and use **Move to Transactions** again. Copy the file to
`D:\Sage\Code\Sage-Expert` so the desktop tool knows the format too.

## 6. Checks to run after changing code

```
cd frontend
npm run test:sage
npx tsc --noEmit
npm run lint
```
