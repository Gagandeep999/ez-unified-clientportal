import "server-only";

import { ConversationStatus, getConversationForServer } from "@dataconnect/admin-generated";
import type { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid, requiredString } from "./http";
import { sameId } from "./records";
import { canSeeEntity, type MemberPolicy } from "./workspaceAccess";

const STATUSES = Object.values(ConversationStatus) as string[];

export function parseStatus(value: unknown): ConversationStatus {
  if (typeof value !== "string" || !STATUSES.includes(value)) {
    throw new ApiError(400, "invalid_field", "Choose a valid status.");
  }
  return value as ConversationStatus;
}

export function parseSubject(value: unknown) {
  return requiredString(value, "Subject", 200);
}

export function parseMessage(value: unknown) {
  return requiredString(value, "Message", 10_000);
}

type About = { company?: { id: string } | null; person?: { id: string } | null };

/** Clients see general conversations and ones about people/businesses in their scope. */
export function canSeeConversation(policy: MemberPolicy | null, conversation: About) {
  if (!policy) return true;
  if (policy.access === "UPLOAD_ONLY") return false;
  if (conversation.company) return canSeeEntity(policy, "company", conversation.company.id);
  if (conversation.person) return canSeeEntity(policy, "person", conversation.person.id);
  return true;
}

/** Upload-only logins just send files; they don't use conversations. */
export function assertCanUseConversations(policy: MemberPolicy | null) {
  if (policy?.access === "UPLOAD_ONLY") {
    throw new ApiError(403, "forbidden", "Your access doesn’t include messages.");
  }
}

/** Loads a conversation and checks it belongs to the workspace and the caller may see it. */
export async function loadConversation(
  dataConnect: ReturnType<typeof adminDataConnect>,
  conversationId: string,
  workspaceId: string,
  policy: MemberPolicy | null,
) {
  if (!isUuid(conversationId)) throw new ApiError(404, "not_found", "Conversation not found.");
  const { data } = await getConversationForServer(dataConnect, { id: conversationId });
  const conversation = data.conversation;
  if (!conversation || !sameId(conversation.workspace.id, workspaceId) || !canSeeConversation(policy, conversation)) {
    throw new ApiError(404, "not_found", "Conversation not found.");
  }
  return conversation;
}

type Summarizable = {
  id: string;
  subject: string;
  status: string;
  lastMessageAt: string;
  company?: { id: string; name: string } | null;
  person?: { id: string; firstName: string; lastName: string; preferredName?: string | null } | null;
  lastMessageBy?: { id: string; displayName: string; platformRole: string } | null;
  conversationReads_on_conversation: { lastReadAt: string }[];
};

/** What lists show: who it's about, whether it's unread for this person, who spoke last. */
export function summarize<T extends Summarizable>(conversation: T, userId: string) {
  const read = conversation.conversationReads_on_conversation[0]?.lastReadAt;
  const last = conversation.lastMessageBy;
  const unread = Boolean(
    last && last.id !== userId && (!read || Date.parse(read) < Date.parse(conversation.lastMessageAt)),
  );
  const person = conversation.person;
  return {
    id: conversation.id,
    subject: conversation.subject,
    status: conversation.status,
    lastMessageAt: conversation.lastMessageAt,
    about: conversation.company
      ? { kind: "company" as const, id: conversation.company.id, name: conversation.company.name }
      : person
        ? {
            kind: "person" as const,
            id: person.id,
            name: `${person.preferredName?.trim() || person.firstName} ${person.lastName}`.trim(),
          }
        : null,
    unread,
    lastFromClient: last?.platformRole === "CLIENT",
  };
}

type RawMessage = {
  id: string;
  kind: string;
  body: string;
  createdAt: string;
  author: { id: string; displayName: string; email: string; platformRole: string };
};

/** Clients see EzPath staff as "Name · EzPath" and never their emails. */
export function presentMessage(message: RawMessage, userId: string, forStaff: boolean) {
  const fromStaff = message.author.platformRole !== "CLIENT";
  const name = message.author.displayName && message.author.displayName !== message.author.email
    ? message.author.displayName
    : forStaff
      ? message.author.email
      : fromStaff
        ? "EzPath"
        : "Client";
  return {
    id: message.id,
    kind: message.kind,
    body: message.body,
    createdAt: message.createdAt,
    author: { name, fromStaff, isMe: message.author.id === userId, ...(forStaff ? { email: message.author.email } : {}) },
  };
}
