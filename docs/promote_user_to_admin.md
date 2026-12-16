# Bootstrap the first platform admin (dev)

Run in PowerShell. The Firebase Auth user must already exist
(Firebase Console → Authentication → Add user).

```powershell
gcloud auth application-default login
gcloud auth application-default set-quota-project ezpath-unified-dev
Set-Location 'D:\Projects\ez-unified-clientportal\frontend'
$env:FIREBASE_PROJECT_ID = 'ezpath-unified-dev'
$env:BOOTSTRAP_ADMIN_UID = '<get_from_firebase>'
$env:BOOTSTRAP_ADMIN_EMAIL = 'gagan@ezpathconsulting.com'

# 1. Console-created users are unverified. This prints a one-time
#    verification link; open it in your browser. Do not share the link.
npm run admin-verification-link

# 2. Create the PLATFORM_ADMIN profile (runs only once).
npm run bootstrap-admin
```
