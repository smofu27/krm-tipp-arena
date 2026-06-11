import nodemailer from "nodemailer";

/** SMTP (Brevo) — fehlt die Konfiguration, wird der Versand still übersprungen (Log-Eintrag). */
export function getTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT ?? 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const transport = getTransport();
  if (!transport) {
    console.warn(`[mailer] SMTP nicht konfiguriert — Mail an ${to} übersprungen ("${subject}")`);
    return false;
  }
  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "KRM Tipp-Arena <e.kruschitz@krm-recycling.com>",
    to,
    subject,
    text,
  });
  return true;
}
