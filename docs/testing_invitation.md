# Testing client team access (invitations with EzPath approval)

Manual test plan for client administrators inviting someone (spouse, family
member, bookkeeper) with EzPath approval, limited access, removal, and the
activity log.

## Before you start

- Push `dev` and wait for the App Hosting rollout to finish
  (Firebase console → App Hosting → Rollouts).
- Use three browser windows:
  - **A**: your admin login.
  - **B**: the client's main contact (e.g. gagan.rishi999@gmail.com).
  - **C**: a private/incognito window for the new person.
- Use a Gmail alias for the new person, e.g.
  `gagan.rishi999+bookkeeper@gmail.com`. It arrives in the normal inbox,
  but the portal treats it as a different person.

## 1. Make the main contact a client administrator (window A)

1. Open the client, then **Portal access** in the left list.
2. On the main contact's row: **Change access**, set the role to
   **Client administrator**, then **Save access**.
3. Expected: the row shows "Client administrator".

## 2. Request an invite as the client (window B)

1. Refresh, open the **My info** tab, scroll to **People with access**.
2. Click **Invite someone** and fill in:
   - Email: `gagan.rishi999+bookkeeper@gmail.com`
   - Name: Test Bookkeeper
   - Can see: **Documents and filings**
   - Only for: tick **GG Business** only
   - Note for EzPath: "My bookkeeper"
3. Click **Send request to EzPath**.
4. Expected: a row with **Waiting for EzPath**.
5. Send the same email again. Expected: refused with
   "You already asked for that person".

## 3. Approve it (window A)

1. Go to the **Clients** page.
2. Expected: an **Access requests (1)** card at the top describing the
   request (who asked, who for, access, GG Business, the note).
3. Click **Approve and send invitation**.
4. Expected: "Approved. Invitation emailed to …"; on the client's
   **Portal access** page the bookkeeper shows as **Invited**.

## 4. Accept the invitation (window C)

1. Open the invitation email and copy the link into window C.
2. Complete the sign-in steps.

## 5. Check the bookkeeper sees only GG Business (window C)

- **Home**: only GG Business filings under "Coming up".
- **Documents**: only GG Business documents; nothing from the personal
  filer's folder, nothing general.
- **Filings**: only GG Business, no personal T1.
- **My info**: only GG Business; no personal taxes section and no
  **People with access** panel.
- Upload a test file. Expected: it appears in their list and in your
  **To review** inbox (window A).

## 6. Switch them to upload only (window A → window C)

1. Portal access → **Change access** on the bookkeeper → Can see:
   **Upload only** → save.
2. Refresh window C. Expected: only the **Home** and **Documents** tabs,
   showing only the file they uploaded.

## 7. Remove and restore

1. Window B: My info → People with access → **Remove** the bookkeeper →
   confirm.
2. Refresh window C. Expected: the workspace is gone ("No workspace yet").
3. Window B: there is no Remove button on your own row.
4. Window A: Portal access shows the bookkeeper as **Removed**. Click
   **Restore**, refresh window C: access is back.

## 8. Decline and withdraw

1. Window B: request access for `gagan.rishi999+test2@gmail.com`.
2. Window A: **Decline** with the reason "Please call us first".
3. Window B, refresh. Expected: past requests show
   "Declined · Please call us first".
4. Window B: request a third email, then **Withdraw** it before approving.
   Expected: it disappears from the Access requests card in window A.

## 9. Activity log (window A)

1. Open **Activity log** from the Clients page, and the client's
   Overview → **Activity** tab.
2. Expected: every step above, with who did it and when (request, approval,
   invitation accepted, access change, removal, restore, decline,
   withdrawal).
3. Tick **Sensitive only**. Expected: approvals, removals and any
   credential/SIN reveals remain.

## 10. Extra checks

- The Clients list status still follows the main contact only; adding the
  bookkeeper doesn't change it.
- A client who isn't a client administrator sees no People with access
  panel.

## Known limitation

- The main contact isn't emailed when someone is added or removed (Firebase's
  built-in emails only send sign-in links). Changes show in People with
  access and the activity log. To be added with the production email setup.
