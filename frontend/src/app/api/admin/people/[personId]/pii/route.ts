import { setPersonPii } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { loadPersonPii, parseDateOfBirth, secretInput } from "@/server/credentials";
import { jsonError, readJson } from "@/server/http";
import { decryptValue, encryptionContext, encryptValue, kmsKeyName, normalizeSin } from "@/server/kms";

/**
 * Sets or clears a person's SIN and date of birth (encrypted). A field left
 * out keeps its stored value; null or "" clears it.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ personId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { personId } = await params;
    const { dataConnect, person } = await loadPersonPii(personId);
    assertWorkspace(admin, person.workspace.id);
    const body = await readJson(request);
    const sinInput = secretInput(body.sin, "SIN", 20);
    const dobInput = body.dateOfBirth === undefined ? undefined : parseDateOfBirth(body.dateOfBirth);

    const sinContext = encryptionContext("person", personId, "sin");
    const dobContext = encryptionContext("person", personId, "dob");
    const currentKey = kmsKeyName();
    const oldKey = person.piiKeyVersion ?? currentKey;

    // Both fields share one key version: re-encrypt the untouched one too if
    // it was written with an older key.
    let sinPlain = sinInput === undefined ? undefined : sinInput === null ? null : normalizeSin(sinInput);
    let dobPlain = dobInput;
    if (oldKey !== currentKey) {
      if (sinPlain === undefined && person.sinCiphertext) {
        sinPlain = await decryptValue(person.sinCiphertext, oldKey, sinContext);
      }
      if (dobPlain === undefined && person.dateOfBirthCiphertext) {
        dobPlain = await decryptValue(person.dateOfBirthCiphertext, oldKey, dobContext);
      }
    }

    const sinCiphertext =
      sinPlain === undefined
        ? (person.sinCiphertext ?? null)
        : sinPlain === null
          ? null
          : (await encryptValue(sinPlain, sinContext)).ciphertext;
    const dateOfBirthCiphertext =
      dobPlain === undefined
        ? (person.dateOfBirthCiphertext ?? null)
        : dobPlain === null
          ? null
          : (await encryptValue(dobPlain, dobContext)).ciphertext;
    const sinLast3 =
      sinPlain === undefined ? undefined : sinPlain === null ? null : sinPlain.slice(-3);

    await setPersonPii(dataConnect, {
      id: personId,
      entityId: personId,
      workspaceId: person.workspace.id,
      sinCiphertext,
      sinLast3: sinLast3 === undefined ? (person.sinLast3 ?? null) : sinLast3,
      dateOfBirthCiphertext,
      hasDateOfBirth: dateOfBirthCiphertext !== null,
      piiKeyVersion: sinCiphertext || dateOfBirthCiphertext ? currentKey : null,
      adminId: admin.uid,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
