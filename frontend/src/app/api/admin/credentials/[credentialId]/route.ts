import { deleteCredential, updateCredential } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { loadCredential, parseCredentialFields, secretInput } from "@/server/credentials";
import { jsonError, readJson } from "@/server/http";
import { decryptValue, encryptionContext, encryptValue, kmsKeyName } from "@/server/kms";
import { parseAbout } from "@/server/notes";

type RouteContext = { params: Promise<{ credentialId: string }> };

/**
 * Edits a credential. Username/secret are re-encrypted only when sent;
 * leaving them out keeps the stored values.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { credentialId } = await params;
    const { dataConnect, credential } = await loadCredential(credentialId);
    assertWorkspace(admin, credential.workspace.id);
    const workspaceId = credential.workspace.id;
    const body = await readJson(request);
    const fields = parseCredentialFields(body);
    const about = await parseAbout(body, workspaceId);
    const username = secretInput(body.username, "Username", 500);
    const secret = secretInput(body.secret, "Password or code", 2000) ?? undefined;

    const usernameContext = encryptionContext("credential", credentialId, "username");
    const secretContext = encryptionContext("credential", credentialId, "secret");
    let { usernameCiphertext, secretCiphertext, keyName } = credential;

    // Values written with an older key are re-encrypted under the current
    // one whenever either changes, so one record never mixes keys.
    const currentKey = kmsKeyName();
    const rewrap = (username !== undefined || secret !== undefined) && keyName !== currentKey;
    if (secret !== undefined || rewrap) {
      const plain = secret ?? (await decryptValue(secretCiphertext, keyName, secretContext));
      secretCiphertext = (await encryptValue(plain, secretContext)).ciphertext;
    }
    if (username === null) {
      usernameCiphertext = null;
    } else if (username !== undefined || (rewrap && usernameCiphertext)) {
      const plain = username ?? (await decryptValue(usernameCiphertext!, keyName, usernameContext));
      usernameCiphertext = (await encryptValue(plain, usernameContext)).ciphertext;
    }
    if (secret !== undefined || username !== undefined) keyName = currentKey;

    await updateCredential(dataConnect, {
      id: credentialId,
      entityId: credentialId,
      workspaceId,
      ...about,
      ...fields,
      usernameCiphertext,
      secretCiphertext,
      keyName,
      isActive: body.isActive !== false,
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { credentialId } = await params;
    const { dataConnect, credential } = await loadCredential(credentialId);
    assertWorkspace(admin, credential.workspace.id);
    await deleteCredential(dataConnect, {
      id: credentialId,
      entityId: credentialId,
      workspaceId: credential.workspace.id,
      adminId: admin.uid,
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
