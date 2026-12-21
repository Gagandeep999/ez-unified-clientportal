import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { getDataConnect } from "firebase-admin/data-connect";
import {
  bootstrapPlatformAdmin,
  connectorConfig,
  listPlatformAdmins,
} from "@dataconnect/admin-generated";

const allowedProjectIds = ["ezpath-unified-dev", "ezpathconsultinginc"];

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name} before bootstrapping the first platform admin.`);
  }
  return value;
}

async function main() {
  const projectId = requiredEnvironmentValue("FIREBASE_PROJECT_ID");
  if (!allowedProjectIds.includes(projectId)) {
    throw new Error(
      `This bootstrap is restricted to ${allowedProjectIds.join(" or ")}; received ${projectId}.`,
    );
  }

  const uid = requiredEnvironmentValue("BOOTSTRAP_ADMIN_UID");
  const expectedEmail = requiredEnvironmentValue("BOOTSTRAP_ADMIN_EMAIL")
    .toLowerCase();
  const app = initializeApp({ projectId });
  const authUser = await getAuth(app).getUser(uid);

  if (authUser.disabled) {
    throw new Error("The Firebase Auth user is disabled.");
  }
  if (!authUser.email || authUser.email.trim().toLowerCase() !== expectedEmail) {
    throw new Error("The Firebase Auth email does not match BOOTSTRAP_ADMIN_EMAIL.");
  }
  if (!authUser.emailVerified) {
    throw new Error("Verify the Firebase Auth email before bootstrapping the admin.");
  }

  const dataConnect = getDataConnect(connectorConfig);
  const { data: existingAdmins } = await listPlatformAdmins(dataConnect);
  if (existingAdmins.userProfiles.length > 0) {
    throw new Error(
      "A platform admin already exists. The first-admin bootstrap can only run once.",
    );
  }

  await bootstrapPlatformAdmin(dataConnect, {
    id: authUser.uid,
    email: expectedEmail,
    displayName: authUser.displayName?.trim() || expectedEmail,
  });

  console.log(`Bootstrapped the first platform admin for ${expectedEmail}.`);
}

main().catch((error) => {
  const code = error?.errorInfo?.code ?? error?.code;
  const message = error instanceof Error ? error.message : "Admin bootstrap failed.";
  console.error(code ? `${code}: ${message}` : message);
  process.exitCode = 1;
});
