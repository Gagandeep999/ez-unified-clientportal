// Prints a one-time Firebase email-verification link for the owner's own
// account, so the first platform admin can verify their email before running
// `npm run bootstrap-admin`. Run only in a trusted local terminal; the link is
// sensitive and is never stored or sent anywhere by this script.
import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";

const allowedProjectIds = ["ezpath-unified-dev", "ezpathconsultinginc"];

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name} before generating a verification link.`);
  }
  return value;
}

async function main() {
  const projectId = requiredEnvironmentValue("FIREBASE_PROJECT_ID");
  if (!allowedProjectIds.includes(projectId)) {
    throw new Error(
      `This script is restricted to ${allowedProjectIds.join(" or ")}; received ${projectId}.`,
    );
  }

  const uid = requiredEnvironmentValue("BOOTSTRAP_ADMIN_UID");
  const expectedEmail = requiredEnvironmentValue("BOOTSTRAP_ADMIN_EMAIL")
    .toLowerCase();
  const auth = getAuth(initializeApp({ projectId }));
  const authUser = await auth.getUser(uid);

  if (!authUser.email || authUser.email.trim().toLowerCase() !== expectedEmail) {
    throw new Error("The Firebase Auth email does not match BOOTSTRAP_ADMIN_EMAIL.");
  }
  if (authUser.emailVerified) {
    console.log(`${expectedEmail} is already verified. Run npm run bootstrap-admin.`);
    return;
  }

  const link = await auth.generateEmailVerificationLink(authUser.email);
  console.log("Open this one-time link in your browser to verify the email:");
  console.log("");
  console.log(link);
  console.log("");
  console.log("Then run: npm run bootstrap-admin");
}

main().catch((error) => {
  const code = error?.errorInfo?.code ?? error?.code;
  const message = error instanceof Error ? error.message : "Unknown error.";
  console.error(code ? `${code}: ${message}` : message);
  process.exitCode = 1;
});
