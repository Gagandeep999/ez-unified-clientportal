import "server-only";

import { applicationDefault } from "firebase-admin/app";
import { ApiError } from "./http";

// Application-layer encryption with Cloud KMS. Secrets are encrypted with a
// symmetric KMS key before they are stored; the database only ever holds
// ciphertext. Each value is bound to its record and field (additional
// authenticated data), so a ciphertext copied onto another record or field
// won't decrypt. KMS rotates key versions; old ciphertext keeps decrypting.

const PREFIX = "kms1:";
const credential = applicationDefault();

export function kmsKeyName() {
  const name = process.env.KMS_KEY_NAME;
  if (!name) {
    throw new ApiError(
      503,
      "encryption_not_configured",
      "Encryption isn’t set up on this server yet (KMS_KEY_NAME).",
    );
  }
  return name;
}

/** Context for one encrypted field, e.g. ("credential", id, "secret"). */
export function encryptionContext(entity: string, id: string, field: string) {
  return `${entity}:${id.replace(/-/g, "").toLowerCase()}:${field}`;
}

async function callKms(keyName: string, method: "encrypt" | "decrypt", body: Record<string, string>) {
  const { access_token: accessToken } = await credential.getAccessToken();
  const response = await fetch(`https://cloudkms.googleapis.com/v1/${keyName}:${method}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) {
    // The error body has no secret material; log it for diagnosis.
    console.error(`KMS ${method} failed`, response.status, await response.text().catch(() => ""));
    throw new ApiError(502, "encryption_failed", "The encryption service didn’t respond. Try again.");
  }
  return (await response.json()) as Record<string, string>;
}

const toBase64 = (value: string) => Buffer.from(value, "utf8").toString("base64");

export async function encryptValue(plaintext: string, context: string) {
  const keyName = kmsKeyName();
  const result = await callKms(keyName, "encrypt", {
    plaintext: toBase64(plaintext),
    additionalAuthenticatedData: toBase64(context),
  });
  return { ciphertext: `${PREFIX}${result.ciphertext}`, keyName };
}

export async function decryptValue(stored: string, keyName: string, context: string) {
  if (!stored.startsWith(PREFIX)) {
    throw new ApiError(500, "unknown_ciphertext", "This value was stored in an unknown format.");
  }
  const result = await callKms(keyName, "decrypt", {
    ciphertext: stored.slice(PREFIX.length),
    additionalAuthenticatedData: toBase64(context),
  });
  return Buffer.from(result.plaintext ?? "", "base64").toString("utf8");
}

/** Digits only, 9 long, with a valid check digit (Luhn). */
export function normalizeSin(value: string) {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^\d{9}$/.test(digits)) {
    throw new ApiError(400, "invalid_sin", "A SIN has 9 digits.");
  }
  let sum = 0;
  for (let index = 0; index < 9; index += 1) {
    let digit = Number(digits[index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  if (sum % 10 !== 0) {
    throw new ApiError(400, "invalid_sin", "That SIN isn’t valid. Check the digits.");
  }
  return digits;
}
