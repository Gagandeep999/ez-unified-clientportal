# Testing transactions

Manual test plan for bank formats, category templates, importing a
statement, categorizing (staff and client), rules, export and undo.

A sample file is in `docs/samples/sample-chequing.csv` (8 transactions,
withdrawals and deposits in separate columns).

## Before you start

- Push `dev` and wait for the App Hosting rollout.
- Window **A**: your admin login. Window **B**: the client (e.g. GAS).

## 1. Category template (window A)

1. Clients page → **Transaction settings** → **New template**.
2. Name "Corporation", categories (one per line): Revenue, Utilities,
   Telephone, Meals, Fuel, Supplies, Bank fees.
3. Save. Expected: listed with "7 categories".

## 2. Copy categories into a business

1. Open the client → **GG Business** → **Transactions** tab → **Categories**.
2. Choose "Corporation" under "Copy a template…" → **Copy**.
3. Expected: 7 categories. Add one by hand ("Office rent"), rename it, hide
   it, show it again.

## 3. Import with a new bank format

1. **Import statement**, choose `sample-chequing.csv`, account
   "Desjardins chequing 1234".
2. Click **+ New format from this file**:
   - Name "Sample bank chequing", separator Comma, 1 line before transactions.
   - Date column 1, format YYYY-MM-DD; description column 2.
   - Amounts in **Two columns**: withdrawals column 3, deposits column 4.
   - Expected preview: Hydro −$142.37, client payment +$2,500.00.
   - **Save format**.
3. Back in the import: **Preview**. Expected: 8 transactions, 0 duplicates.
4. **Import 8 transactions**. Expected: progress "0 of 8 categorized";
   money in $4,300.00, money out $624.72.

## 4. Duplicates

1. Import the same file again with the same account → **Preview**.
2. Expected: all 8 flagged **Already imported** and unticked. Cancel.

## 5. Categorize (staff)

1. Set "TIM HORTONS" → Meals with the row's dropdown. Expected: "Saved."
   and progress 1 of 8.
2. Tick both CLIENT PAYMENT rows → bulk bar → Set category **Revenue** →
   **Apply**. Expected: "2 transactions updated."
3. Tick **Sales tax included** on COSTCO; add a note "Office supplies and snacks".
4. Tick two rows → bulk bar → **Sales tax included: Yes**. Expected: "2
   transactions updated." and both rows ticked; **No** clears them.

5. Filters: **Category → Uncategorized only** shows only rows without a
   category; **From/To** limits to those dates; **Amount** 89.95 finds BELL
   CANADA (sign doesn't matter); **Search** looks in descriptions and notes.
   **Clear filters** resets them all.

## 6. Rules

1. **Rules** → "HYDRO" → Utilities, keep "Also apply to 2026’s
   uncategorized" → **Add rule**. Expected: applied to 1 transaction.
2. Add "PETRO" → Fuel without applying.
3. **Import history** → **Undo import**, confirm, then import the file
   again. Expected: Hydro and Petro-Canada arrive already categorized.

## 7. The client categorizes (window B)

1. **Transactions** tab. Expected: GG Business transactions, no Import,
   or history buttons. Selection checkboxes are there; the bulk bar has Set
   category and Sales tax included (Yes / No) but no Export/Delete.
2. Categorize BELL CANADA → Telephone, add a note on MONTHLY ACCOUNT FEE.
3. Window A, refresh: the client's category and note are there.

## 8. Export (window A)

1. Status **Categorized** → select all → **Export CSV**.
2. Open in Excel. Expected columns: Date, Description, Amount, Money in,
   Money out, Account, Category, Tax included, Note; accents display
   correctly.
3. Activity log shows **ledger.import** and **ledger.export** entries.

## 9. Access checks

- A bookkeeper limited to GG Business sees only GG Business transactions;
  an upload-only login has no Transactions tab.
- A manager assigned to the client can import and categorize; a manager not
  assigned can't open the client.
- Deleting a category used by transactions is refused ("Hide it instead").
- The client's administrator (window B) sees **Categories** and **Rules** on
  the Transactions tab and can do everything there that EzPath can (add,
  rename, hide, delete unused categories, copy a template, add and remove
  rules). No Import statement, Import history, Export or Delete transactions.
  A client login that isn't the administrator sees neither button.
