import "server-only";

import { getClientNoteForServer, getCompanyForServer, getPersonForServer } from "@dataconnect/admin-generated";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, optionalString, requiredString } from "./http";
import { optionalDate, sameId } from "./records";

function flag(value: unknown, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") throw new ApiError(400, "invalid_field", "Expected yes or no.");
  return value;
}

function optionalId(value: unknown, field: string) {
  const id = optionalString(value, field, 40);
  if (id && !isUuid(id)) throw new ApiError(400, "invalid_field", `Choose a valid ${field.toLowerCase()}.`);
  return id;
}

/**
 * What a note or credential is about: the client in general, or one
 * business or one person of the same client.
 */
export async function parseAbout(body: Record<string, unknown>, workspaceId: string) {
  const companyId = optionalId(body.companyId, "Business");
  const personId = optionalId(body.personId, "Person");
  if (companyId && personId) {
    throw new ApiError(400, "invalid_field", "Choose one business or one person, not both.");
  }
  const dataConnect = adminDataConnect();
  if (companyId) {
    const { data } = await getCompanyForServer(dataConnect, { id: companyId });
    if (!data.company || !sameId(data.company.workspace.id, workspaceId)) {
      throw new ApiError(400, "invalid_field", "That business isn’t part of this client.");
    }
  }
  if (personId) {
    const { data } = await getPersonForServer(dataConnect, { id: personId });
    if (!data.person || !sameId(data.person.workspace.id, workspaceId)) {
      throw new ApiError(400, "invalid_field", "That person isn’t part of this client.");
    }
  }
  return { companyId, personId };
}

export async function parseNote(body: Record<string, unknown>, workspaceId: string) {
  return {
    ...(await parseAbout(body, workspaceId)),
    body: requiredString(body.body, "Note", 10_000),
    isPinned: flag(body.isPinned),
    followUpOn: optionalDate(body.followUpOn, "Follow-up date"),
    isDone: flag(body.isDone),
    sharedWithClient: flag(body.sharedWithClient),
  };
}

export async function loadNote(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Note not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getClientNoteForServer(dataConnect, { id });
  if (!data.clientNote) throw new ApiError(404, "not_found", "Note not found.");
  return { dataConnect, workspaceId: data.clientNote.workspace.id };
}

export function parseLearningEntry(body: Record<string, unknown>) {
  return {
    title: optionalString(body.title, "Title", 200),
    topic: optionalString(body.topic, "Topic", 80),
    body: requiredString(body.body, "Note", 20_000),
  };
}
