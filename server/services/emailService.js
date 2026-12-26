import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (env.smtp.host && env.smtp.user && env.smtp.password) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.password },
    });
    return transporter;
  }
  return null;
}

export async function sendEmail({ to, subject, text, html }) {
  const tx = getTransporter();
  if (tx) {
    await tx.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, provider: 'smtp' };
  }

  // Dev console fallback when SMTP credentials are not configured
  console.warn(`[DEV EMAIL FALLBACK] to=${to} subject="${subject}" body="${text}"`);
  return {
    sent: true,
    provider: 'console_dev',
    devNotice: 'Development console email active — SMTP not configured.',
  };
}
