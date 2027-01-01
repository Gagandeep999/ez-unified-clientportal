"use client";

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
 * Staff action: the server emails the invitation (bilingual, from the firm's
 * own address) with the one-time sign-in link for that pending invitation.
 */
export async function sendInvitationEmail(invitationId: string) {
  await portalApi(`/api/admin/invitations/${encodeURIComponent(invitationId)}/email`, { method: "POST" });
}

/** Staff action: the server emails a manager their one-time sign-in link. */
export async function sendStaffInvitationEmail(email: string) {
  await portalApi("/api/admin/staff/invite-email", { method: "POST", body: { email } });
}

/**
 * For someone who isn't signed in and whose link expired (accept page): the
 * server sends the usual invitation email, only to the invited address.
 */
async function requestNewLink(body: Record<string, unknown>) {
  const response = await fetch("/api/invitations/resend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new PortalApiError(response.status, "resend_failed", "We couldn’t send a new link.");
}

export async function requestNewInvitationLink(email: string, invitationId: string) {
  await requestNewLink({ email, invitationId });
}

export async function requestNewStaffLink(email: string) {
  await requestNewLink({ email, staff: true });
}

async function authHeader() {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new PortalApiError(401, "unauthenticated", "Sign in to continue.");
  }
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

/** Uploads one file to a workspace as multipart form data. */
export async function uploadDocument(
  workspaceId: string,
  file: File,
  fields: Record<string, string> = {},
) {
  const form = new FormData();
  form.append("file", file);
  for (const [key, value] of Object.entries(fields)) {
    if (value) form.append(key, value);
  }
  const response = await fetch(`/api/workspaces/${workspaceId}/documents`, {
    method: "POST",
    headers: await authHeader(),
    body: form,
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: { code: string; message: string };
  } | null;
  if (!response.ok) {
    throw new PortalApiError(
      response.status,
      payload?.error?.code ?? "upload_failed",
      payload?.error?.message ?? `Couldn’t upload ${file.name}.`,
    );
  }
}

/**
 * Fetches a document with the user's token and either opens it in a new tab
 * (PDFs and images) or saves it with its file name.
 */
/** A text document's contents (CSV, .txt) for the in-portal preview. */
export async function fetchDocumentText(documentId: string) {
  const response = await fetch(`/api/documents/${documentId}`, { headers: await authHeader(), cache: "no-store" });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: { message: string } } | null;
    throw new Error(payload?.error?.message ?? "Couldn’t open the document.");
  }
  return response.text();
}

export async function openDocument(documentId: string, filename: string, inline: boolean) {
  // Open the tab first (synchronously) so pop-up blockers allow it.
  const previewWindow = inline ? window.open("", "_blank") : null;
  try {
    const response = await fetch(
      `/api/documents/${documentId}${inline ? "?inline=1" : ""}`,
      { headers: await authHeader(), cache: "no-store" },
    );
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: { message: string };
      } | null;
      throw new Error(payload?.error?.message ?? "Couldn’t open the document.");
    }
    const url = URL.createObjectURL(await response.blob());
    if (previewWindow) {
      previewWindow.location.href = url;
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    previewWindow?.close();
    throw error;
  }
}

/** Downloads a file from a portal API route. */
export async function downloadFile(path: string, fileName: string) {
  const response = await fetch(path, { headers: await authHeader(), cache: "no-store" });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: { message: string } } | null;
    throw new Error(payload?.error?.message ?? "Couldn’t download the file.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Downloads a client's documents as a ZIP (staff only). */
export async function downloadExport(workspaceId: string, year: string, folderPath?: string[]) {
  const query = folderPath?.length
    ? `?path=${encodeURIComponent(folderPath.join("/"))}`
    : year
      ? `?year=${encodeURIComponent(year)}`
      : "";
  const response = await fetch(
    `/api/admin/workspaces/${workspaceId}/export${query}`,
    { headers: await authHeader(), cache: "no-store" },
  );
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { message: string };
    } | null;
    throw new Error(payload?.error?.message ?? "Couldn’t build the ZIP.");
  }
  const disposition = response.headers.get("content-disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = match?.[1] ?? "documents.zip";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
