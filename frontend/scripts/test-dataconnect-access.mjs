import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  deleteApp as deleteAdminApp,
  initializeApp as initializeAdminApp,
} from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getDataConnect as getAdminDataConnect } from "firebase-admin/data-connect";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { deleteApp, initializeApp } from "firebase/app";
import {
  connectDataConnectEmulator,
  getDataConnect,
  QueryFetchPolicy,
} from "firebase/data-connect";
import {
  connectorConfig as adminConnectorConfig,
} from "@dataconnect/admin-generated";
import {
  connectorConfig,
  getMyProfile,
  listMyWorkspaces,
} from "@dataconnect/generated";

const projectId = process.env.GCLOUD_PROJECT ?? "demo-ezpath-unified-dev";
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
const dataConnectEmulatorHost = process.env.DATA_CONNECT_EMULATOR_HOST ?? "127.0.0.1:9399";

process.env.FIREBASE_AUTH_EMULATOR_HOST = authEmulatorHost;
process.env.DATA_CONNECT_EMULATOR_HOST = dataConnectEmulatorHost;

const runId = randomUUID();
const credentials = [
  { email: `member-${runId}@example.test`, password: "TestPassword123!" },
  { email: `other-${runId}@example.test`, password: "TestPassword123!" },
];
const workspaceIds = [randomUUID(), randomUUID()];
const workspaceCodes = [
  `A${Math.floor(Math.random() * 90 + 10)}`,
  `B${Math.floor(Math.random() * 90 + 10)}`,
];
const userIds = [];

const seedMutation = `
  mutation SeedAccessFixtures(
    $memberId: String!
    $memberEmail: String!
    $otherId: String!
    $otherEmail: String!
    $firstWorkspaceId: UUID!
    $firstWorkspaceCode: String!
    $secondWorkspaceId: UUID!
    $secondWorkspaceCode: String!
  ) {
    memberProfile: userProfile_upsert(data: {
      id: $memberId
      email: $memberEmail
      displayName: "Access test member"
      platformRole: CLIENT
      isActive: true
    })
    otherProfile: userProfile_upsert(data: {
      id: $otherId
      email: $otherEmail
      displayName: "Access test other"
      platformRole: CLIENT
      isActive: true
    })
    firstWorkspace: workspace_insert(data: {
      id: $firstWorkspaceId
      name: "Access test member workspace"
      workspaceCode: $firstWorkspaceCode
    })
    secondWorkspace: workspace_insert(data: {
      id: $secondWorkspaceId
      name: "Access test other workspace"
      workspaceCode: $secondWorkspaceCode
    })
    firstMembership: workspaceMembership_insert(data: {
      workspace: { id: $firstWorkspaceId }
      user: { id: $memberId }
      role: CLIENT
      isActive: true
    })
    secondMembership: workspaceMembership_insert(data: {
      workspace: { id: $secondWorkspaceId }
      user: { id: $otherId }
      role: CLIENT
      isActive: true
    })
  }
`;

const updateMembershipMutation = `
  mutation UpdateTestMembership($workspaceId: UUID!, $userId: String!, $active: Boolean!) {
    workspaceMembership_update(
      key: { workspaceId: $workspaceId, userId: $userId }
      data: { isActive: $active }
    )
  }
`;

const updateProfileMutation = `
  mutation UpdateTestProfile($userId: String!, $active: Boolean!) {
    userProfile_update(id: $userId, data: { isActive: $active })
  }
`;

const cleanupMutation = `
  mutation DeleteAccessFixtures(
    $memberId: String!
    $otherId: String!
    $firstWorkspaceId: UUID!
    $secondWorkspaceId: UUID!
  ) {
    firstMembership: workspaceMembership_delete(key: { workspaceId: $firstWorkspaceId, userId: $memberId })
    secondMembership: workspaceMembership_delete(key: { workspaceId: $secondWorkspaceId, userId: $otherId })
    firstWorkspace: workspace_delete(id: $firstWorkspaceId)
    secondWorkspace: workspace_delete(id: $secondWorkspaceId)
    memberProfile: userProfile_delete(id: $memberId)
    otherProfile: userProfile_delete(id: $otherId)
  }
`;

function createClientApp(name) {
  const app = initializeApp(
    {
      apiKey: "fake-api-key",
      authDomain: `${projectId}.firebaseapp.com`,
      projectId,
      appId: `1:123456789:web:${name}`,
    },
    name,
  );
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  connectAuthEmulator(auth, `http://${authEmulatorHost}`, {
    disableWarnings: true,
  });
  const dataConnect = getDataConnect(app, connectorConfig);
  const [host, port] = dataConnectEmulatorHost.split(":");
  connectDataConnectEmulator(dataConnect, host, Number(port));
  return { app, auth, dataConnect };
}

async function createVerifiedUser(auth, email, password, adminAuth) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  userIds.push(credential.user.uid);
  await adminAuth.updateUser(credential.user.uid, { emailVerified: true });
  await signOut(auth);
  return signInWithEmailAndPassword(auth, email, password);
}

async function expectDenied(operation, reason) {
  try {
    await operation;
  } catch (error) {
    const graphQLErrors = error?.response?.errors ?? error?.httpResponse?.data?.errors ?? [];
    const codes = graphQLErrors.map(({ extensions }) => extensions?.code);
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    assert.ok(
      ["unauthenticated", "permission-denied", "partial-error"].includes(error?.code) ||
        codes.some((code) => ["UNAUTHENTICATED", "PERMISSION_DENIED"].includes(code)) ||
        message.includes("unauthenticated") ||
        message.includes("permission denied"),
      `${reason} Unexpected error: ${error instanceof Error ? error.message : String(error)}`,
    );
    console.log(`Access denial verified: ${reason}`);
    return;
  }
  assert.fail(reason);
}

function normalizeUUID(value) {
  return value.replaceAll("-", "").toLowerCase();
}

async function main() {
  const adminApp = initializeAdminApp({ projectId });
  const adminAuth = getAdminAuth(adminApp);
  const adminDataConnect = getAdminDataConnect(adminConnectorConfig);
  const client = createClientApp(`access-test-${runId}`);

  try {
    await expectDenied(
      getMyProfile(client.dataConnect),
      "Unauthenticated profile lookup must be denied.",
    );

    const firstCredential = await createUserWithEmailAndPassword(
      client.auth,
      credentials[0].email,
      credentials[0].password,
    );
    userIds.push(firstCredential.user.uid);
    await expectDenied(
      getMyProfile(client.dataConnect),
      "Unverified email profile lookup must be denied.",
    );
    await adminAuth.updateUser(firstCredential.user.uid, { emailVerified: true });
    await signOut(client.auth);
    const firstUser = await signInWithEmailAndPassword(
      client.auth,
      credentials[0].email,
      credentials[0].password,
    );

    const emptyProfile = await getMyProfile(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(emptyProfile.data.userProfiles.length, 0);
    const emptyMemberships = await listMyWorkspaces(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(emptyMemberships.data.workspaceMemberships.length, 0);

    await signOut(client.auth);
    const secondUser = await createVerifiedUser(
      client.auth,
      credentials[1].email,
      credentials[1].password,
      adminAuth,
    );

    const firstCode = workspaceCodes[0];
    const secondCode = workspaceCodes[1];
    await adminDataConnect.executeGraphql(seedMutation, {
      variables: {
        memberId: firstUser.user.uid,
        memberEmail: credentials[0].email,
        otherId: secondUser.user.uid,
        otherEmail: credentials[1].email,
        firstWorkspaceId: workspaceIds[0],
        firstWorkspaceCode: firstCode,
        secondWorkspaceId: workspaceIds[1],
        secondWorkspaceCode: secondCode,
      },
    });

    await signOut(client.auth);
    await signInWithEmailAndPassword(
      client.auth,
      credentials[0].email,
      credentials[0].password,
    );
    const profileResult = await getMyProfile(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(profileResult.data.userProfiles.length, 1);
    assert.equal(profileResult.data.userProfiles[0].id, firstUser.user.uid);
    assert.equal(profileResult.data.userProfiles[0].isActive, true);

    const firstWorkspaces = await listMyWorkspaces(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.deepEqual(
      firstWorkspaces.data.workspaceMemberships.map(({ workspace }) =>
        normalizeUUID(workspace.id),
      ),
      [normalizeUUID(workspaceIds[0])],
      "A user must only receive workspaces with their active membership.",
    );

    await signOut(client.auth);
    await signInWithEmailAndPassword(
      client.auth,
      credentials[1].email,
      credentials[1].password,
    );
    const secondWorkspaces = await listMyWorkspaces(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.deepEqual(
      secondWorkspaces.data.workspaceMemberships.map(({ workspace }) =>
        normalizeUUID(workspace.id),
      ),
      [normalizeUUID(workspaceIds[1])],
      "A second user must not receive the first user's workspace.",
    );

    await adminDataConnect.executeGraphql(updateMembershipMutation, {
      variables: {
        workspaceId: workspaceIds[0],
        userId: firstUser.user.uid,
        active: false,
      },
    });
    await signOut(client.auth);
    await signInWithEmailAndPassword(
      client.auth,
      credentials[0].email,
      credentials[0].password,
    );
    const revokedMemberships = await listMyWorkspaces(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(revokedMemberships.data.workspaceMemberships.length, 0);

    await adminDataConnect.executeGraphql(updateProfileMutation, {
      variables: { userId: firstUser.user.uid, active: false },
    });
    const inactiveProfile = await getMyProfile(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(inactiveProfile.data.userProfiles.length, 0);
    const inactiveWorkspaces = await listMyWorkspaces(client.dataConnect, {
      fetchPolicy: QueryFetchPolicy.SERVER_ONLY,
    });
    assert.equal(inactiveWorkspaces.data.workspaceMemberships.length, 0);

    console.log("SQL Connect access tests passed.");
  } finally {
    await adminDataConnect.executeGraphql(cleanupMutation, {
      variables: {
        memberId: userIds[0] ?? "",
        otherId: userIds[1] ?? "",
        firstWorkspaceId: workspaceIds[0],
        secondWorkspaceId: workspaceIds[1],
      },
    });
    await Promise.all(userIds.map((uid) => adminAuth.deleteUser(uid)));
    await client.auth.signOut();
    await Promise.all([deleteApp(client.app), deleteAdminApp(adminApp)]);
  }
}

main().catch((error) => {
  const graphQLErrors = error?.httpResponse?.data?.errors;
  console.error(
    graphQLErrors ? JSON.stringify(graphQLErrors, null, 2) : error,
  );
  process.exitCode = 1;
});
