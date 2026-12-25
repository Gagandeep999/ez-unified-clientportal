// Turns the demo client's contact login into the shared, read-only
// marketing demo. Run once (again any time to reset the password).
//
// Before running: in the portal, Add client with code DMO and contact email
// demo@ezpathconsulting.com (do not Invite), then add the sample data.
//
//   FIREBASE_PROJECT_ID=ezpathconsultinginc npm run setup-demo
//
// The password is typed at the prompt, so it never lands in code, GitHub or
// your shell history.
import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { getDataConnect } from "firebase-admin/data-connect";
import readline from "node:readline";
import { connectorConfig } from "@dataconnect/admin-generated";

const allowedProjectIds = ["ezpath-unified-dev", "ezpathconsultinginc"];
const DEMO_CODE = "DMO";

function ask(question, hidden) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Print the prompt, then echo nothing while the password is typed.
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(text);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!allowedProjectIds.includes(projectId ?? "")) {
    throw new Error(`Set FIREBASE_PROJECT_ID to ${allowedProjectIds.join(" or ")}.`);
  }
  const email = (process.env.DEMO_EMAIL ?? "demo@ezpathconsulting.com").trim().toLowerCase();

  const app = initializeApp({ projectId });
  const auth = getAuth(app);
  const dataConnect = getDataConnect(connectorConfig);

  // Only "not found" means the client hasn't been created; anything else
  // (credentials, permissions, wrong project) is shown as it is.
  const authUser = await auth.getUserByEmail(email).catch((error) => {
    if (error?.code === "auth/user-not-found") return null;
    throw error;
  });
  if (!authUser) {
    throw new Error(
      `No login for ${email} yet. In the portal, Add client with code ${DEMO_CODE} and contact email ${email}, then run this again.`,
    );
  }

  const { data } = await dataConnect.executeGraphql(
    `query DemoCheck($uid: String!, $code: String!) {
      userProfile(id: $uid) { platformRole isActive }
      workspaces(where: { workspaceCode: { eq: $code } }, limit: 1) { id name status }
      workspaceMemberships(where: { userId: { eq: $uid } }) { workspace { id workspaceCode } }
    }`,
    { variables: { uid: authUser.uid, code: DEMO_CODE } },
  );

  // Safety: never turn a staff login or a real client's login into a shared one.
  if (data.userProfile?.platformRole !== "CLIENT") {
    throw new Error(`${email} is not a client login. Use a separate address for the demo.`);
  }
  const workspace = data.workspaces[0];
  if (!workspace) throw new Error(`No client with code ${DEMO_CODE}. Create it in the portal first.`);
  if (workspace.status !== "ACTIVE") throw new Error(`${workspace.name} is archived. Reactivate it first.`);
  const others = data.workspaceMemberships.filter((row) => row.workspace.workspaceCode !== DEMO_CODE);
  if (others.length > 0) {
    throw new Error(`${email} also belongs to another client, so it can't be a shared demo login.`);
  }
  if (data.workspaceMemberships.length === 0) {
    throw new Error(`${email} isn't the contact on ${workspace.name}. Set it as the contact email first.`);
  }

  console.log(`Setting up the demo login ${email} for "${workspace.name}" on ${projectId}.`);
  console.log("Note: if the password shows while typing, that's your terminal; it isn't saved anywhere.");
  const password = await ask("Demo password: ", true);
  const again = await ask("Type it again: ", true);
  if (password !== again) throw new Error("The passwords don't match. Nothing was changed.");
  if (password.length < 8) throw new Error("Use at least 8 characters. Nothing was changed.");

  await auth.updateUser(authUser.uid, { password, emailVerified: true, disabled: false });
  // The server reads this claim and refuses every upload, edit and delete.
  await auth.setCustomUserClaims(authUser.uid, { ...(authUser.customClaims ?? {}), demo: true });
  await auth.revokeRefreshTokens(authUser.uid);

  await dataConnect.executeGraphql(
    `mutation DemoActivate($workspaceId: UUID!, $uid: String!) {
      workspaceMembership_update(
        key: { workspaceId: $workspaceId, userId: $uid }
        data: { isActive: true, acceptedAt_expr: "request.time", access: FULL, scope: null }
      )
    }`,
    { variables: { workspaceId: workspace.id, uid: authUser.uid } },
  );

  console.log(`Done. ${email} can now sign in and look around ${workspace.name}, read-only.`);
}

main().catch((error) => {
  const code = error?.errorInfo?.code ?? error?.code;
  const message = error instanceof Error ? error.message : "Demo setup failed.";
  console.error(code ? `${code}: ${message}` : message);
  process.exitCode = 1;
});
