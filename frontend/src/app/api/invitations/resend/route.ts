import { getInvitationForServer, getUserProfileByEmailForServer } from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson, requiredEmail } from "@/server/http";
import { clientInvitationEmail, firstNameFrom, portalOrigin, staffInvitationEmail } from "@/server/inviteEmails";
import { sendPortalEmail } from "@/server/mailer";

// One new link per invitation (or staff email) every two minutes, per server.
const RESEND_GAP_MS = 2 * 60 * 1000;
const lastSent = new Map<string, number>();

function throttled(key: string) {
  const now = Date.now();
  const previous = lastSent.get(key) ?? 0;
  if (now - previous < RESEND_GAP_MS) return true;
  lastSent.set(key, now);
  if (lastSent.size > 5000) lastSent.clear();
  return false;
}

/**
 * "Send me a new link" on the accept page (not signed in). Sends the usual
 * invitation email, but only to the address the invitation was made for (or
 * an active staff login), so it can't be used to mail anyone else. The
 * answer is always the same, so it doesn't reveal who was invited.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");
    const origin = portalOrigin(request);
    const dataConnect = adminDataConnect();

    if (body.staff === true) {
      const { data } = await getUserProfileByEmailForServer(dataConnect, { email });
      const profile = data.userProfiles[0];
      const isStaff = profile?.isActive && (profile.platformRole === "MANAGER" || profile.platformRole === "PLATFORM_ADMIN");
      if (isStaff && !throttled(`staff:${email}`)) {
        const link = await adminAuth().generateSignInWithEmailLink(email, {
          url: `${origin}/accept-invite?staff=1`,
          handleCodeInApp: true,
        });
        await sendPortalEmail({ to: email, ...staffInvitationEmail({ origin, link, firstName: firstNameFrom(profile.displayName) }) });
      }
      return Response.json({ status: "ok" });
    }

    const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
    if (!isUuid(invitationId)) throw new ApiError(400, "invalid_field", "This invitation link isn’t valid.");
    const { data } = await getInvitationForServer(dataConnect, { id: invitationId });
    const invitation = data.workspaceInvitation;
    const usable =
      invitation &&
      invitation.status === "PENDING" &&
      new Date(invitation.expiresAt).getTime() > Date.now() &&
      invitation.email.toLowerCase() === email;
    if (usable && !throttled(`invite:${invitation.id}`)) {
      const { data: profileData } = await getUserProfileByEmailForServer(dataConnect, { email });
      const link = await adminAuth().generateSignInWithEmailLink(invitation.email, {
        url: `${origin}/accept-invite?invitation=${encodeURIComponent(invitation.id)}`,
        handleCodeInApp: true,
      });
      await sendPortalEmail({
        to: invitation.email,
        ...clientInvitationEmail({ origin, link, firstName: firstNameFrom(profileData.userProfiles[0]?.displayName) }),
      });
    }
    return Response.json({ status: "ok" });
  } catch (error) {
    return jsonError(error);
  }
}
