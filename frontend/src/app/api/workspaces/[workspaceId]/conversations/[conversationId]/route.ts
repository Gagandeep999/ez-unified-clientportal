import {
  ConversationStatus,
  addConversationInternalNote,
  addConversationMessage,
  adminListConversationMessages,
  clientListConversationMessages,
  markConversationRead,
  setConversationStatus,
} from "@dataconnect/admin-generated";
import { notifyClientsOfMessage } from "@/server/conversationNotices";
import { loadConversation, parseMessage, parseStatus, presentMessage } from "@/server/conversations";
import { portalOrigin } from "@/server/inviteEmails";
import { ApiError, jsonError, readJson } from "@/server/http";
import { requireWorkspaceAccess } from "@/server/workspaceAccess";

type RouteContext = { params: Promise<{ workspaceId: string; conversationId: string }> };

/** The messages (internal notes for EzPath only); opening it marks it read. */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, conversationId } = await params;
    const { caller, dataConnect, policy, isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    const conversation = await loadConversation(dataConnect, conversationId, workspaceId, policy);
    const { data } = isAdmin
      ? await adminListConversationMessages(dataConnect, { conversationId: conversation.id })
      : await clientListConversationMessages(dataConnect, { conversationId: conversation.id });
    // The demo login can't write, so it doesn't keep read markers.
    if (!caller.isDemo) await markConversationRead(dataConnect, { conversationId: conversation.id, userId: caller.uid });
    return Response.json({
      conversation: { id: conversation.id, subject: conversation.subject, status: conversation.status },
      messages: data.conversationMessages.map((message) => presentMessage(message, caller.uid, isAdmin)),
      isStaff: isAdmin,
    });
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Adds a message. EzPath may add an internal note instead ({ internal: true })
 * and set the status with it; a client reply always reopens the conversation.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, conversationId } = await params;
    const { caller, dataConnect, policy, isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    const conversation = await loadConversation(dataConnect, conversationId, workspaceId, policy);
    const body = await readJson(request);
    const text = parseMessage(body.body);
    if (body.internal === true) {
      if (!isAdmin) throw new ApiError(403, "forbidden", "Only EzPath can add internal notes.");
      await addConversationInternalNote(dataConnect, {
        conversationId: conversation.id,
        workspaceId,
        body: text,
        actorId: caller.uid,
      });
    } else {
      // Writing in a closed conversation reopens it; a client reply always does.
      const status: ConversationStatus = isAdmin
        ? body.status === undefined
          ? conversation.status === ConversationStatus.CLOSED
            ? ConversationStatus.OPEN
            : conversation.status
          : parseStatus(body.status)
        : ConversationStatus.OPEN;
      await addConversationMessage(dataConnect, {
        conversationId: conversation.id,
        workspaceId,
        body: text,
        status,
        actorId: caller.uid,
      });
      if (isAdmin) await notifyClientsOfMessage(dataConnect, { conversationId: conversation.id, origin: portalOrigin(request) });
    }
    return Response.json({ status: "sent" }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

/** EzPath sets the status (Open, Waiting on client, Closed). */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, conversationId } = await params;
    const { caller, dataConnect, policy, isAdmin } = await requireWorkspaceAccess(request, workspaceId);
    if (!isAdmin) throw new ApiError(403, "forbidden", "Only EzPath can change the status.");
    const conversation = await loadConversation(dataConnect, conversationId, workspaceId, policy);
    const body = await readJson(request);
    const status = parseStatus(body.status);
    await setConversationStatus(dataConnect, {
      id: conversation.id,
      entityId: conversation.id,
      workspaceId,
      status,
      actorId: caller.uid,
      metadata: { status },
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
