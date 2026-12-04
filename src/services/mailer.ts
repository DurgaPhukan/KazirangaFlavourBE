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

export const siteUrl = (): string => (Array.isArray(config.cors.origin) ? config.cors.origin[0] : config.cors.origin);

/** Never throws, so a mail outage can't break checkout. Without SMTP_HOST the email is only logged (dev). */
export const sendMail = async (to: string, subject: string, html: string, text?: string): Promise<boolean> => {
  try {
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
