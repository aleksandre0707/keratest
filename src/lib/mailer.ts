import nodemailer, { type Transporter } from "nodemailer";
import { isMailable, type Email } from "./order-email";

// Sends the shop's own e-mails over SMTP. The same SMTP account serves the
// sign-in e-mails Supabase sends (set there separately, see README). Off until
// SMTP_HOST is set; never throws, because a lost e-mail must not undo an order.

export type MailResult = "sent" | "off" | "failed";

type Config = { host: string; port: number; user: string; pass: string; from: string };

export function mailConfig(env: Record<string, string | undefined> = process.env): Config | null {
  const host = env.SMTP_HOST?.trim();
  const from = env.MAIL_FROM?.trim();
  if (!host || !from) return null;
  const port = Number(env.SMTP_PORT) || 465;
  return { host, port, user: env.SMTP_USER ?? "", pass: env.SMTP_PASS ?? "", from };
}

let transport: Transporter | null = null;

function transporter(config: Config): Transporter {
  transport ??= nodemailer.createTransport({
    host: config.host,
    port: config.port,
    // 465 speaks TLS from the first byte; other ports upgrade when the server offers it.
    secure: config.port === 465,
    ...(config.user ? { auth: { user: config.user, pass: config.pass } } : {}),
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
  });
  return transport;
}

export async function sendMail(to: string, email: Email): Promise<MailResult> {
  const config = mailConfig();
  if (!config) return "off";
  if (!isMailable(to)) return "failed";
  try {
    await transporter(config).sendMail({ from: config.from, to, ...email });
    return "sent";
  } catch (error) {
    // The address stays out of the log.
    console.error("sending mail failed:", error instanceof Error ? error.message : error);
    return "failed";
  }
}
