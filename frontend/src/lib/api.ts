"use client";

import { sendSignInLinkToEmail } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

export class PortalApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Calls a portal API route with the signed-in user's Firebase ID token. */
export async function portalApi<T>(path: string, init: { method?: string; body?: unknown } = {}) {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new PortalApiError(401, "unauthenticated", "Sign in to continue.");
  }
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: { code: string; message: string } })
    | null;
  if (!response.ok) {
    throw new PortalApiError(
      response.status,
      payload?.error?.code ?? "request_failed",
      payload?.error?.message ?? "The request failed. Please try again.",
    );
  }
  return payload as T;
}

export function invitationUrl(invitationId: string) {
  return `${window.location.origin}/accept-invite?invitation=${encodeURIComponent(invitationId)}`;
}

/**
 * Asks Firebase to email a one-time sign-in link. Opening it proves the
 * invitee controls the address and marks their email as verified.
 */
export async function sendInvitationEmail(email: string, invitationId: string) {
  await sendSignInLinkToEmail(getFirebaseAuth(), email, {
    url: invitationUrl(invitationId),
    handleCodeInApp: true,
  });
}
