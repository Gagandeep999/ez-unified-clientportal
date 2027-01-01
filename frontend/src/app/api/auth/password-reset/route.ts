import { getUserProfileByEmailForServer } from "@dataconnect/admin-generated";
import { adminAuth, adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError, readJson, requiredEmail } from "@/server/http";
import { firstNameFrom, passwordResetEmail, portalOrigin } from "@/server/inviteEmails";
import { sendPortalEmail } from "@/server/mailer";

// At most one reset email per address every two minutes, per server.
const RESET_GAP_MS = 2 * 60 * 1000;
const lastSent = new Map<string, number>();

/**
 * "Forgot password?": emails a reset link from the firm's address. The link
 * opens the portal's own /reset-password page. Always answers the same, so
 * the form doesn't reveal which emails have an account.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = requiredEmail(body.email, "Email");
    const now = Date.now();
    if (now - (lastSent.get(email) ?? 0) < RESET_GAP_MS) return Response.json({ status: "ok" });

    const user = await adminAuth().getUserByEmail(email).catch(() => null);
    // No email for unknown or disabled accounts, or the shared demo login.
    if (!user || user.disabled || user.customClaims?.demo === true) return Response.json({ status: "ok" });
    lastSent.set(email, now);
    if (lastSent.size > 5000) lastSent.clear();

    const origin = portalOrigin(request);
    const firebaseLink = await adminAuth().generatePasswordResetLink(email, { url: `${origin}/` });
    // Send people to the portal's own page with the one-time code, not Firebase's.
    const code = new URL(firebaseLink).searchParams.get("oobCode");
    if (!code) return Response.json({ status: "ok" });
    const link = `${origin}/reset-password?code=${encodeURIComponent(code)}`;

    const { data } = await getUserProfileByEmailForServer(adminDataConnect(), { email });
    await sendPortalEmail({
      to: email,
      ...passwordResetEmail({ origin, link, firstName: firstNameFrom(data.userProfiles[0]?.displayName ?? user.displayName) }),
    });
    return Response.json({ status: "ok" });
  } catch (error) {
    return jsonError(error);
  }
}
