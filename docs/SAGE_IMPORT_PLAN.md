# Plan: statements to Transactions to Sage

Status: **draft for approval, nothing built yet**. Written 2026-12-28 against
`dev` at `78fbcdd`.

Brings the desktop tool (Sage Expert, `D:\Sage\Code\Sage-Expert`) into the
portal: a statement the client uploads becomes transactions, staff prepare
them for Sage, and the portal creates the IMP file. Sage already accepts IMP
files made by the desktop tool, so the portal must produce the same output.

## The flow

1. The client (or staff) uploads a statement, as today.
2. Staff organize it: business, bank account, month (existing labels).
3. Staff click **Move to Transactions** on the document.
4. A preview shows the rows, the balance check and likely duplicates. Staff
   confirm; the rows go into the Transactions tab.
5. The client categorizes and adds notes, as today.
6. Staff open **Prepare for Sage**: the client's mapper fills in vendor, Sage
   item, tax code, Import and Sale. Staff review.
7. When every check passes, staff create the IMP file. It stays online.
8. Staff import it into Sage, then mark it as imported.

## What happens to each kind of file

| File | Result |
|---|---|
| CSV | Read with the saved bank formats (exists today) |
| Excel (.xlsx) | First sheet is read, then treated like a CSV |
| PDF, known layout | Read by fixed rules, then checked against the bank's balance |
| PDF, unknown layout | **Warning, nothing is moved** (see below) |
| Scanned PDF or image | Not read. Staff make a CSV and import that |
| Old Excel (.xls), Word, text | Not read. Save as .xlsx or CSV first |

No AI is used, and no statement is sent to an outside service.

### Unknown PDF layouts

The portal says: "This statement format isn't set up yet. Nothing was moved."
The document is marked **Format needed**, and stays in the staff inbox until
it is dealt with.

The rules are then written outside the portal:

1. Take two or three statements of that layout (one is enough to start).
2. Write a reader for it: how to recognize the bank, where the opening and
   closing balances are, and which position on the page holds the date,
   description, money out, money in and balance.
3. Prove it: opening balance + transactions = closing balance on every
   statement, and printed totals and counts match where the bank gives them.
4. Run all the older layouts again, to be sure none of them changed.
5. Deploy, then click **Move to Transactions** again.

This suits the practice: a new layout only appears with a new client bank, or
when a bank redesigns its statement. A redesign shows up as an unknown layout
or a failed balance, not as silently wrong rows.

Layouts already written: Amex, CIBC Mastercard (English and French),
Scotiabank Visa, BMO chequing, RBC business chequing, Wealthsimple chequing.

## Checks before anything is moved

| Check | If it fails |
|---|---|
| Opening balance + rows = closing balance | Blocked. Staff can approve with a reason; name and reason are logged |
| Printed totals and counts, where the bank gives them | Same |
| Posting dates fall inside the period printed on the statement | Warning only |
| Same posting date and amount already in this account | Row starts unticked |
| This document was already moved | Blocked until that import is undone |

- The date check uses the **posting date** and the statement's own period,
  never the calendar month. A purchase made before the period and posted
  inside it is normal.
- A CSV normally has no closing balance. If it has a running balance, that is
  checked; otherwise the preview says "No balance to check".
- Today's duplicate check includes the description, so the same purchase from
  a CSV and a PDF would not be caught. It changes to date + amount within the
  same account. Two identical purchases on one day are both shown, for staff
  to decide.

## Who sees what

| | Client | Client admin | EzPath staff |
|---|---|---|---|
| Transactions, categories, notes | Yes | Yes | Yes |
| Move to Transactions | No | No | Yes |
| Vendor, Sage item, tax code, Import, Sale | No | No | Yes |
| Mapper | No | No | Yes |
| IMP files | No | No | Yes |

`GetLedgerBook` serves staff and clients, so the Sage details go in a
**separate table with its own staff-only routes**. They are never sent to a
client's browser, rather than being hidden on screen. IMP files get their own
table too, not `WorkspaceDocument`, which clients can list.

Categories and Sage items stay separate. A client may choose "Meals" while
Sage needs `Food`. The client's category is shown beside the row to help staff
decide.

## Data changes

All additions; no existing column changes meaning.

- **`LedgerTransaction`**: `postedDate` (optional), `sourceDocument` (optional).
- **`LedgerImport`**: `document`, `periodStart`, `periodEnd`,
  `openingBalance`, `closingBalance`, `balanceApprovedBy`,
  `balanceApprovalReason` (all optional).
- **`WorkspaceDocument`**: `moveState` (not moved, moved, format needed).
- **`SageDetail`** (one per transaction): vendor, item, taxCode, include,
  isSale, comment, reviewedBy, reviewedAt.
- **`SageMapperRule`** (per business): text to look for, vendor, item. Loaded
  from the existing `mapper.csv`, and downloadable as one.
- **`SageFile`**: business, account, month, storage path, purchase and sale
  counts and totals, createdBy, importedAt, importedBy, replacedBy.

## Preparing for Sage

Same rules as the desktop tool:

- The longest matching mapper text wins, and it must start a word, so `PAY`
  matches "QUEBE PAY" but not "HELPPAY".
- Known vendors start ticked. Refunds, card payments, bank fees and transfers
  start unticked.
- Money in is marked as a sale, so a deposit can't become a purchase.
- Tax comes from the province in the description, then from how that vendor
  was treated before, then Quebec. An assumed province is labelled.
- **Remember vendor** adds a mapper rule and fills matching rows.

### Checks before an IMP file is created

- Every ticked row has a vendor and a Sage item.
- Tax codes are known, and the tax adds up to the total.
- No card payments; Sale agrees with money in or out.
- Purchases and sales in the finished file match the ticked rows.
- No row is already in a file marked as imported.

### Invoice numbers

The desktop tool numbers invoices by date and vendor within one account
(`2026-10-22-A`). Two accounts with the same vendor on the same day can get the
same number. The portal will number them across the whole business.

### After importing

Marking a file as imported locks its transactions: they can't go into another
IMP file, be deleted, or be removed by undoing an import. A platform admin can
unlock them with a reason. Clients can still change categories and notes.

## How it runs

The portal is TypeScript; the PDF rules are Python and already tested. The
rules run as a **small private Python service on Cloud Run in Montréal**
(`northamerica-northeast1`), one for dev and one for production.

- Only the portal's service account can call it; it has no public access.
- The portal sends a document ID, and the service reads the file directly from
  the private bucket. It keeps nothing and logs no descriptions or amounts.
- It returns rows, period and balances. The portal checks them again.

As today, the portal's web servers are in Northern Virginia, so the rows pass
through there. Files, database and the new service stay in Montréal.

The IMP step is rewritten in TypeScript, and must match the desktop tool's
output exactly for the same input, apart from the invoice numbers above.

## Build order

Each phase is useful alone and is approved before the next one starts.

1. **CSV and Excel.** Move to Transactions, preview, new duplicate check,
   document state, undo.
   *Done when* an uploaded CSV and .xlsx both arrive correctly, moving twice is
   refused, and undo restores the document.
2. **Known PDFs.** Python service, balance checks, "Format needed".
   *Done when* all statements tested on the desktop (28 so far) give the same
   rows in the portal, and an unknown PDF moves nothing.
3. **Prepare for Sage.** Mapper, staff-only details, review screen.
   *Done when* one real month gives the same result as the desktop tool, and a
   client login gets none of these fields from any route.
4. **IMP files.** Create, store, download, mark as imported, lock.
   *Done when* a file for one real month matches the desktop tool's and imports
   into a **backup copy** of the Sage company.

Run one client in both tools for a month before switching. Keep the desktop
tool as a backup.

## Decisions to confirm

The plan assumes the first option in each case.

1. **When do clients see moved transactions?** Straight away, since staff
   checked the preview. *Or* only after staff publish them.
2. **Which staff can create IMP files?** Any staff assigned to the client. *Or*
   platform admins only.
3. **Which mapper is the master once a client moves to the portal?** The
   portal's. The desktop tool uses a downloaded copy.

## Not included

- Reading photos and scans.
- Importing into Sage automatically; Sage runs on EzPath's computer.
- Bank reconciliation.
- The Redistributor scripts in `D:\Sage\Code`.
