import { Notification } from '../models/index.js';
import { sendEmail } from './emailService.js';

export async function notifyUser({ userId, email, title, body, link = '', sendMail = false }) {
  try {
    await Notification.create({ user: userId, title, body, link });
    if (sendMail && email) {
      await sendEmail({ to: email, subject: `${title} — RentUp`, text: body });
    }
  } catch (err) {
    console.warn('[Notification] Failed:', err.message);
  }
}
