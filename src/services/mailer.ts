import nodemailer from 'nodemailer';
import { config } from '../config/index.js';

const transporter = config.mail.host
  ? nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    })
  : null;

// ── Abuse guards (in memory: this runs as a single server) ─────────────────────
// Free email plans stop at a daily cap (Brevo: ~300/day). Without these, one person hammering "forgot password"
// for somebody else's address could mailbomb that inbox and use up the whole day's allowance for real customers.
const HOUR = 60 * 60 * 1000;
const PER_RECIPIENT_PER_HOUR = 20; // an order with several parcels + status updates stays well under this
const DAILY_LIMIT = parseInt(process.env.MAIL_DAILY_LIMIT || '250', 10); // keep below the provider's own cap
const perRecipient = new Map<string, number[]>();
let dayKey = '';
let dayCount = 0;

/** true = this email may be sent (and is counted); false = over a limit, drop it. */
const allowSend = (to: string): boolean => {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayCount = 0; }
  if (dayCount >= DAILY_LIMIT) return false;

  const key = to.toLowerCase();
  const recent = (perRecipient.get(key) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= PER_RECIPIENT_PER_HOUR) { perRecipient.set(key, recent); return false; }
  recent.push(now);
  perRecipient.set(key, recent);
  dayCount += 1;

  if (perRecipient.size > 5000) { // keep memory bounded
    for (const [k, v] of perRecipient) if (!v.some((t) => now - t < HOUR)) perRecipient.delete(k);
  }
  return true;
};

export const siteUrl = (): string => (Array.isArray(config.cors.origin) ? config.cors.origin[0] : config.cors.origin);

/** Never throws, so a mail outage can't break checkout. Without SMTP_HOST the email is only logged (dev). */
export const sendMail = async (to: string, subject: string, html: string, text?: string): Promise<boolean> => {
  try {
    if (!allowSend(to)) {
      console.warn(`✉️  Email to ${to} dropped: sending limit reached (per-address ${PER_RECIPIENT_PER_HOUR}/hour or ${DAILY_LIMIT}/day)`);
      return false;
    }
    if (!transporter) {
      console.log(`\n✉️  [mail disabled — set SMTP_HOST to send] To: ${to}\n   Subject: ${subject}\n   ${text ?? ''}\n`);
      return false;
    }
    await transporter.sendMail({ from: config.mail.from, to, subject, html, text });
    return true;
  } catch (err) {
    console.error('Email failed:', err);
    return false;
  }
};
