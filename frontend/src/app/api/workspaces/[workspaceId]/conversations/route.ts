import { randomUUID } from "node:crypto";
import { ConversationStatus, createConversation, listWorkspaceConversations } from "@dataconnect/admin-generated";
import {
  assertCanUseConversations,
  canSeeConversation,
  parseMessage,
  parseSubject,
  summarize,
} from "@/server/conversations";
import { notifyClientsOfMessage } from "@/server/conversationNotices";
import { ApiError, jsonError, readJson } from "@/server/http";
import { portalOrigin } from "@/server/inviteEmails";
import { parseAbout } from "@/server/notes";
import { canSeeEntity, requireWorkspaceAccess } from "@/server/workspaceAccess";

type RouteContext = { params: Promise<{ workspaceId: string }> };

/** This client's conversations the caller may see, with unread flags. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId } = await params;
    const { caller, dataConnect, policy, isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    if (policy?.access === "UPLOAD_ONLY") return Response.json({ conversations: [], isStaff: false });
    const { data } = await listWorkspaceConversations(dataConnect, { workspaceId, userId: caller.uid });
    const conversations = data.conversations
      .filter((conversation) => canSeeConversation(policy, conversation))
      .map((conversation) => summarize(conversation, caller.uid));
    return Response.json({ conversations, isStaff: isAdmin });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Starts a conversation with its first message. EzPath starting one is
 * asking the client something, so it begins as "Waiting on client".
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId } = await params;
    const { caller, dataConnect, policy, isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    assertCanUseConversations(policy);
    const body = await readJson(request);
    const subject = parseSubject(body.subject);
    const message = parseMessage(body.body);
    const about = await parseAbout(body, workspaceId);
    if (
      (about.companyId && !canSeeEntity(policy, "company", about.companyId)) ||
      (about.personId && !canSeeEntity(policy, "person", about.personId))
    ) {
      throw new ApiError(404, "not_found", "Not found.");
    }
    const id = randomUUID();
    await createConversation(dataConnect, {
      id,
      entityId: id,
      messageId: randomUUID(),
      workspaceId,
      companyId: about.companyId,
      personId: about.personId,
      subject,
      body: message,
      status: isAdmin ? ConversationStatus.WAITING_ON_CLIENT : ConversationStatus.OPEN,
      actorId: caller.uid,
    });
    if (isAdmin) await notifyClientsOfMessage(dataConnect, { conversationId: id, origin: portalOrigin(request) });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
