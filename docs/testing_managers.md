# Testing managers (EzPath staff)

Manual test plan for adding a manager, assigning clients, what a manager can
and can't do, revealing secrets, and deactivation.

## Before you start

- Push `dev` and wait for the App Hosting rollout to finish.
- You need at least two clients (e.g. **Gagandeep Singh / GAS** and a second
  test client). Add a quick test client if needed.
- Use two browser windows:
  - **A**: your admin login.
  - **M**: a private/incognito window for the manager.
- Use a Gmail alias for the manager, e.g. `gagan.rishi999+manager@gmail.com`.
  A Gmail alias that's already a client login (e.g. `+bookkeeper`) can't be
  used for staff.

## 1. Add a manager (window A)

1. Clients page → **Staff**.
2. Expected: you're listed as **Administrator**, "All clients".
3. **Add a manager**: email `gagan.rishi999+manager@gmail.com`, name
   "Test Manager", leave **Can reveal…** unticked, tick only **GAS**.
4. **Add and send invite**. Expected: "Test Manager added. Their sign-in
   link is on its way…"; row shows **Manager**, clients "Gagandeep Singh",
   status **Invited**.
5. Try adding `gagan.rishi999@gmail.com` (a client login) as a manager.
   Expected: refused, "That email already has a portal login".

## 2. Accept the invitation (window M)

1. Open the email, copy the link into window M, confirm the email, set a
   password.
2. Window A, refresh Staff. Expected: status **Active**.

## 3. What the manager sees (window M)

- Home page title **Your clients**, only **Gagandeep Singh** listed.
  No **Add client**, no **Staff** link, no Invite/Deactivate/Delete buttons
  (just **Open**).
- **Deadlines**, **To review**, **Activity log**: only GAS items.
- **Learning notes**: all notes (shared by all staff).
- Open the client:
  - Can add/edit a note, a filing, a registration, upload a document.
  - Credentials: shows "Ask an administrator to reveal", no Reveal button.
  - SIN / date of birth: masked, no Reveal button (Change still works).
  - Portal access: logins listed, but no Change access / Remove buttons and
    no approval card. "EzPath staff on this client" lists Test Manager.

## 4. Unassigned clients are invisible (window M)

1. In window A, open the second test client and copy its address
   (`…/clients/<id>`).
2. Paste it in window M. Expected: "Client not found" (nothing shown).

## 5. Allow revealing secrets

1. Window A, Staff → **Edit** Test Manager → tick **Can reveal…** → Save.
2. Window M, refresh the client. Expected: **Reveal** buttons appear;
   revealing asks for the password if signed in more than 15 minutes ago.
3. Window A, Activity log → **Sensitive only**: the manager's reveal is
   listed with their email.

## 6. Change assignments

1. Window A, Staff → **Edit** → also tick the second client → Save.
2. Window M, refresh home. Expected: both clients listed.
3. Untick it again → Save → window M refresh: back to one client.

## 7. Deactivate and reactivate

1. Window A, Staff → **Deactivate** Test Manager → confirm.
2. Window M, refresh. Expected: signed out / no access; signing in fails.
3. Window A → **Reactivate**. Window M: can sign in again with the password.

## 8. Activity log (window A)

Expected entries: Added manager, Assigned manager to client, Manager
accepted invitation, Edited manager, the manager's own edits on GAS,
Deactivated / Reactivated manager.

## 9. Extra checks

- A document uploaded by the manager shows to the client as
  **From EzPath** (not "Sent to EzPath").
- **Resend invite** on a manager who hasn't accepted yet sends a new link.
