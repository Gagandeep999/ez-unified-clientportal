import { randomUUID } from "node:crypto";
import { createCredential, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { parseCredentialFields, secretInput } from "@/server/credentials";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { encryptionContext, encryptValue } from "@/server/kms";
import { parseAbout } from "@/server/notes";

/** Stores an agency login for a client; username and secret are encrypted. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    assertWorkspace(admin, workspaceId);
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");

    const body = await readJson(request);
    const fields = parseCredentialFields(body);
    const about = await parseAbout(body, workspaceId);
    const username = secretInput(body.username, "Username", 500);
    const secret = secretInput(body.secret, "Password or code", 2000);
    if (!secret) throw new ApiError(400, "missing_field", "Password or code is required.");

    const id = randomUUID();
    const encryptedSecret = await encryptValue(secret, encryptionContext("credential", id, "secret"));
    const encryptedUsername = username
      ? await encryptValue(username, encryptionContext("credential", id, "username"))
      : null;
    await createCredential(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      ...about,
      ...fields,
      usernameCiphertext: encryptedUsername?.ciphertext ?? null,
      secretCiphertext: encryptedSecret.ciphertext,
      keyName: encryptedSecret.keyName,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
