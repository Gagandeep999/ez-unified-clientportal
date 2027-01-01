import "server-only";

// Bilingual (English first, then French) invitation emails. Every value from the database
// is escaped before it goes into the HTML.

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** First name from a display name, or "" when it's only an email address. */
export function firstNameFrom(displayName: string | null | undefined) {
  const name = displayName?.trim() ?? "";
  if (!name || name.includes("@")) return "";
  return name.split(/\s+/)[0];
}

type Section = { greeting: string; paragraphs: string[]; button: string; footer: string[] };

function layout({ origin, link, fr, en }: { origin: string; link: string; fr: Section; en: Section }) {
  const section = (part: Section, lang: string) => `
    <div lang="${lang}">
      <p style="margin:0 0 14px;font-size:16px;">${part.greeting}</p>
      ${part.paragraphs.map((text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${text}</p>`).join("")}
      <p style="margin:22px 0;">
        <a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#1565c0;color:#ffffff;font-weight:600;text-decoration:none;">${part.button}</a>
      </p>
      ${part.footer.map((text) => `<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#5f6e94;">${text}</p>`).join("")}
    </div>`;
  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f7f9ff;">
  <div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:#1f2a44;">
    <div style="margin-bottom:22px;">
      <img src="${escapeHtml(origin)}/ezpath-logo.png" width="44" height="44" alt="EzPath" style="vertical-align:middle;border-radius:10px;">
      <span style="margin-left:10px;font-size:16px;font-weight:700;vertical-align:middle;">EzPath Consulting</span>
    </div>
    <div style="padding:26px;border-radius:16px;background:#ffffff;border:1px solid #d6deef;">
      ${section(en, "en")}
      <hr style="margin:26px 0;border:0;border-top:1px solid #e3e9f5;">
      ${section(fr, "fr")}
    </div>
    <p style="margin:18px 0 0;font-size:12px;color:#76839f;text-align:center;">EzPath Consulting · client.ezpathconsulting.com</p>
  </div>
</body></html>`;
}

function plainText(link: string, fr: Section, en: Section) {
  const strip = (value: string) => value.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const block = (part: Section) =>
    [part.greeting, "", ...part.paragraphs.flatMap((text) => [strip(text), ""]), `${part.button}: ${link}`, "", ...part.footer.map(strip)].join("\n");
  return `${block(en)}\n\n----\n\n${block(fr)}\n\nEzPath Consulting · client.ezpathconsulting.com\n`;
}

export function clientInvitationEmail({
  origin,
  link,
  firstName,
}: {
  origin: string;
  link: string;
  firstName: string;
}) {
  const name = escapeHtml(firstName);
  const fr: Section = {
    greeting: name ? `Bonjour ${name},` : "Bonjour,",
    paragraphs: [
      "EzPath Consulting a créé votre portail client sécurisé.",
      "Vous pourrez y déposer vos documents, suivre vos échéances fiscales et consulter ce que nous partageons avec vous, au même endroit.",
    ],
    button: "Activer mon accès",
    footer: [
      "Ce lien vous est destiné et ne fonctionne qu’une seule fois. Après l’avoir ouvert, vous choisirez votre mot de passe. S’il a expiré, la page vous permettra d’en demander un nouveau.",
      "Vous n’attendiez pas ce courriel? Ignorez-le, ou répondez-y pour nous joindre.",
    ],
  };
  const en: Section = {
    greeting: name ? `Hello ${name},` : "Hello,",
    paragraphs: [
      "EzPath Consulting has set up your secure client portal.",
      "You can use it to send us your documents, keep track of your tax deadlines and see what we share with you, all in one place.",
    ],
    button: "Activate my access",
    footer: [
      "This link is meant for you and works only once. After opening it, you’ll choose your password. If it has expired, the page will let you ask for a new one.",
      "Weren’t expecting this email? You can ignore it, or reply to reach us.",
    ],
  };
  return {
    subject: "Your EzPath client portal is ready | Votre portail client EzPath est prêt",
    html: layout({ origin, link, fr, en }),
    text: plainText(link, fr, en),
  };
}

export function staffInvitationEmail({ origin, link, firstName }: { origin: string; link: string; firstName: string }) {
  const name = escapeHtml(firstName);
  const fr: Section = {
    greeting: name ? `Bonjour ${name},` : "Bonjour,",
    paragraphs: ["Vous avez été ajouté(e) à l’équipe EzPath sur le portail client. Vous y trouverez les clients qui vous sont confiés."],
    button: "Ouvrir le portail",
    footer: ["Ce lien vous est destiné et ne fonctionne qu’une seule fois. Après l’avoir ouvert, vous choisirez votre mot de passe."],
  };
  const en: Section = {
    greeting: name ? `Hello ${name},` : "Hello,",
    paragraphs: ["You’ve been added to the EzPath team on the client portal, where you’ll find the clients assigned to you."],
    button: "Open the portal",
    footer: ["This link is meant for you and works only once. After opening it, you’ll choose your password."],
  };
  return {
    subject: "You’re invited to the EzPath team | Invitation à l’équipe EzPath",
    html: layout({ origin, link, fr, en }),
    text: plainText(link, fr, en),
  };
}

export function passwordResetEmail({ origin, link, firstName }: { origin: string; link: string; firstName: string }) {
  const name = escapeHtml(firstName);
  const en: Section = {
    greeting: name ? `Hello ${name},` : "Hello,",
    paragraphs: [
      "We received a request to reset the password for your EzPath client portal.",
      "Choose a new password with the button below.",
    ],
    button: "Choose a new password",
    footer: [
      "This link is meant for you, works only once and expires after a short time. If it has expired, ask for a new one from the sign-in page.",
      "Didn’t ask for this? You can ignore this email; your password stays the same.",
    ],
  };
  const fr: Section = {
    greeting: name ? `Bonjour ${name},` : "Bonjour,",
    paragraphs: [
      "Nous avons reçu une demande de réinitialisation du mot de passe de votre portail client EzPath.",
      "Choisissez un nouveau mot de passe à l’aide du bouton ci-dessous.",
    ],
    button: "Choisir un nouveau mot de passe",
    footer: [
      "Ce lien vous est destiné, ne fonctionne qu’une seule fois et expire rapidement. S’il a expiré, demandez-en un nouveau depuis la page de connexion.",
      "Vous n’avez rien demandé? Ignorez ce courriel; votre mot de passe reste le même.",
    ],
  };
  return {
    subject: "Reset your EzPath portal password | Réinitialiser votre mot de passe EzPath",
    html: layout({ origin, link, fr, en }),
    text: plainText(link, fr, en),
  };
}

/** "You have a new message": no message text, subject or names of the client's people. */
export function conversationNoticeEmail({ origin, link, firstName }: { origin: string; link: string; firstName: string }) {
  const name = escapeHtml(firstName);
  const en: Section = {
    greeting: name ? `Hello ${name},` : "Hello,",
    paragraphs: ["EzPath Consulting sent you a new message in your secure client portal."],
    button: "Open my portal",
    footer: [
      "For your privacy, the message itself isn’t included in this email.",
      "You get at most one email per conversation per day. To stop these emails, turn them off under My info in the portal.",
    ],
  };
  const fr: Section = {
    greeting: name ? `Bonjour ${name},` : "Bonjour,",
    paragraphs: ["EzPath Consulting vous a envoyé un nouveau message dans votre portail client sécurisé."],
    button: "Ouvrir mon portail",
    footer: [
      "Pour protéger votre confidentialité, le message n’est pas inclus dans ce courriel.",
      "Vous recevez au plus un courriel par conversation par jour. Pour ne plus en recevoir, désactivez-les sous « My info » dans le portail.",
    ],
  };
  return {
    subject: "New message from EzPath Consulting | Nouveau message d’EzPath Consulting",
    html: layout({ origin, link, fr, en }),
    text: plainText(link, fr, en),
  };
}

/** The portal address for links: the admin's own page origin, checked. */
export function portalOrigin(request: Request) {
  const candidate = request.headers.get("origin") ?? new URL(request.url).origin;
  try {
    const url = new URL(candidate);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol === "https:" || local) return url.origin;
  } catch {
    // fall through
  }
  return new URL(request.url).origin;
}
