import { getUserProfileByEmailForServer } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, readJson, requiredEmail } from "@/server/http";
import { firstNameFrom, portalOrigin, staffInvitationEmail } from "@/server/inviteEmails";
import { sendPortalEmail } from "@/server/mailer";

/** Emails a manager their one-time sign-in link from the firm's own address. */
export async function POST(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");

    const { data } = await getUserProfileByEmailForServer(adminDataConnect(), { email });
    const profile = data.userProfiles[0];
    // Only for EzPath staff logins, never an arbitrary address.
    if (!profile || !profile.isActive || (profile.platformRole !== "MANAGER" && profile.platformRole !== "PLATFORM_ADMIN")) {
      throw new ApiError(404, "not_found", "No active staff login uses that email.");
    }

    const origin = portalOrigin(request);
    const link = await adminAuth().generateSignInWithEmailLink(email, {
      url: `${origin}/accept-invite?staff=1`,
      handleCodeInApp: true,
    });
    const message = staffInvitationEmail({ origin, link, firstName: firstNameFrom(profile.displayName) });
    await sendPortalEmail({ to: email, ...message });

    return Response.json({ sent: true });
  } catch (error) {
    return jsonError(error);
  }
}
