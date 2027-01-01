import "server-only";

import { createTransport } from "nodemailer";
import { ApiError } from "./http";

// Sends portal email through the firm's Google Workspace account
// (smtp.gmail.com) with an app password kept in Secret Manager.
//   SMTP_USER          the Workspace account that signs in to send
//   SMTP_APP_PASSWORD  secret: that account's app password
//   SMTP_FROM          e.g. "EzPath Consulting <joinus@ezpathconsulting.com>"
//                      (an alias of SMTP_USER, added in Gmail "Send mail as")
//   SMTP_REPLY_TO      where client replies go
//   SMTP_NOTICE_FROM   conversation notices, e.g. "EzPath Consulting <info@ezpathconsulting.com>"
//                      (also added in Gmail "Send mail as"); replies go to it

let transport: ReturnType<typeof createTransport> | null = null;

function mailTransport() {
  const user = process.env.SMTP_USER?.trim();
  // Google shows app passwords in groups of four; the spaces aren't part of it.
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    throw new ApiError(503, "email_not_configured", "Sending email isn’t set up on this server yet.");
  }
  transport ??= createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  return { transport, user };
}

export async function sendPortalEmail(
  message: { to: string; subject: string; html: string; text: string },
  { kind = "invitation" }: { kind?: "invitation" | "notice" } = {},
) {
  const { transport: mailer, user } = mailTransport();
  const invitationFrom = process.env.SMTP_FROM?.trim() || user;
  const noticeFrom = process.env.SMTP_NOTICE_FROM?.trim() || invitationFrom;
  try {
    await mailer.sendMail({
      ...(kind === "notice"
        ? { from: noticeFrom, replyTo: noticeFrom }
        : { from: invitationFrom, replyTo: process.env.SMTP_REPLY_TO?.trim() || undefined }),
      ...message,
    });
  } catch (error) {
    // Don't echo SMTP details (they can include the address) to the browser.
    const code = (error as { responseCode?: number; code?: string } | null);
    console.error("Email send failed", code?.code ?? "", code?.responseCode ?? "");
    throw new ApiError(502, "email_failed", "The email couldn’t be sent. Try again in a few minutes.");
  }
}
