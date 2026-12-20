import { recordCredentialReveal } from "@dataconnect/admin-generated";
import { assertWorkspace, requireSecretViewer } from "@/server/auth";
import { loadCredential } from "@/server/credentials";
import { jsonError } from "@/server/http";
import { decryptValue, encryptionContext } from "@/server/kms";

/**
 * Decrypts a credential for a platform admin who signed in recently. The
 * reveal is audited before anything is decrypted.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ credentialId: string }> },
) {
  try {
    const admin = await requireSecretViewer(request);
    const { credentialId } = await params;
    const { dataConnect, credential } = await loadCredential(credentialId);
    assertWorkspace(admin, credential.workspace.id);
    await recordCredentialReveal(dataConnect, {
      id: credentialId,
      entityId: credentialId,
      workspaceId: credential.workspace.id,
      adminId: admin.uid,
    });
    const secret = await decryptValue(
      credential.secretCiphertext,
      credential.keyName,
      encryptionContext("credential", credentialId, "secret"),
    );
    const username = credential.usernameCiphertext
      ? await decryptValue(
          credential.usernameCiphertext,
          credential.keyName,
          encryptionContext("credential", credentialId, "username"),
        )
      : null;
    return Response.json({ username, secret }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
