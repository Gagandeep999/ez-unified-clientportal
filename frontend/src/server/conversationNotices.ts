import "server-only";

import { getConversationForNotices, recordConversationNotice } from "@dataconnect/admin-generated";
import { canSeeConversation } from "./conversations";
import { adminAuth, type adminDataConnect } from "./firebaseAdmin";
import { conversationNoticeEmail, firstNameFrom } from "./inviteEmails";
import { sendPortalEmail } from "./mailer";
import { sameId } from "./records";
import { type MemberAccessLevel, normalizeScope } from "./workspaceAccess";

// At most one email per conversation per person per day.
const GAP_MS = 24 * 60 * 60 * 1000;
// An open conversation refreshes (and marks itself read) every 30 seconds, so
// a read this recent means the person is looking at it right now.
const VIEWING_MS = 90 * 1000;

/**
 * After EzPath writes a message the client sees: emails each client who can
 * see the conversation, unless they're looking at it right now, were already
 * emailed about it in the last day, or turned these emails off. Never throws:
 * a failed email must not fail the message.
 */
export async function notifyClientsOfMessage(
  dataConnect: ReturnType<typeof adminDataConnect>,
  { conversationId, origin }: { conversationId: string; origin: string },
) {
  try {
    const { data } = await getConversationForNotices(dataConnect, { id: conversationId });
    const conversation = data.conversation;
    if (!conversation || conversation.workspace.status !== "ACTIVE") return;
    const now = Date.now();

    const recipients = conversation.workspace.workspaceMemberships_on_workspace.filter((member) => {
      const user = member.user;
      if (user.platformRole !== "CLIENT" || !user.isActive || !user.conversationEmails) return false;
      const policy = {
        role: member.role,
        access: (member.access ?? "FULL") as MemberAccessLevel,
        scope: normalizeScope(member.scope),
      };
      if (!canSeeConversation(policy, conversation)) return false;
      const read = conversation.conversationReads_on_conversation.find((row) => sameId(row.user.id, user.id));
      if (read && now - Date.parse(read.lastReadAt) < VIEWING_MS) return false;
      const sent = conversation.conversationNotices_on_conversation.find((row) => sameId(row.user.id, user.id));
      return !sent || now - Date.parse(sent.lastSentAt) >= GAP_MS;
    });
    if (recipients.length === 0) return;

    // Skip the demo login and logins disabled in Firebase Auth.
    const { users } = await adminAuth().getUsers(recipients.map((member) => ({ uid: member.user.id })));
    const allowed = new Set(
      users.filter((user) => !user.disabled && user.customClaims?.demo !== true).map((user) => user.uid),
    );

    const link = `${origin}/#workspace=${encodeURIComponent(conversation.workspace.id)}&conversation=${encodeURIComponent(conversation.id)}`;
    for (const { user } of recipients) {
      if (!allowed.has(user.id)) continue;
      try {
        // Recorded first, so a retry never emails the same person twice in a day.
        await recordConversationNotice(dataConnect, { conversationId: conversation.id, userId: user.id });
        await sendPortalEmail(
          { to: user.email, ...conversationNoticeEmail({ origin, link, firstName: firstNameFrom(user.displayName) }) },
          { kind: "notice" },
        );
      } catch {
        console.error("Conversation notice failed", conversation.id);
      }
    }
  } catch {
    console.error("Conversation notices failed", conversationId);
  }
}
