gcloud auth application-default login
Set-Location 'D:\Projects\ez-unified-clientportal\frontend'
$env:FIREBASE_PROJECT_ID = 'ezpath-unified-dev'
$env:BOOTSTRAP_ADMIN_UID = '<get_from_firebase>'
$env:BOOTSTRAP_ADMIN_EMAIL = 'gagan@ezpathconsulting.com'
npm run bootstrap-admin