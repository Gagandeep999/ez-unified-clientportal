import { recordAuditEvent } from "@dataconnect/admin-generated";
import { assertWorkspace, requireSecretViewer } from "@/server/auth";
import { loadPersonPii } from "@/server/credentials";
import { jsonError } from "@/server/http";
import { decryptValue, encryptionContext } from "@/server/kms";

/** Decrypts a person's SIN and date of birth, audited first. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ personId: string }> },
) {
  try {
    const admin = await requireSecretViewer(request);
    const { personId } = await params;
    const { dataConnect, person } = await loadPersonPii(personId);
    assertWorkspace(admin, person.workspace.id);
    if (!person.piiKeyVersion) {
      return Response.json({ sin: null, dateOfBirth: null }, { headers: { "Cache-Control": "no-store" } });
    }
    await recordAuditEvent(dataConnect, {
      actorId: admin.uid,
      workspaceId: person.workspace.id,
      action: "person.pii.reveal",
      entityType: "Person",
      entityId: personId,
    });
    const keyName = person.piiKeyVersion;
    const sin = person.sinCiphertext
      ? await decryptValue(person.sinCiphertext, keyName, encryptionContext("person", personId, "sin"))
      : null;
    const dateOfBirth = person.dateOfBirthCiphertext
      ? await decryptValue(person.dateOfBirthCiphertext, keyName, encryptionContext("person", personId, "dob"))
      : null;
    return Response.json({ sin, dateOfBirth }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
