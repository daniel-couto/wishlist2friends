/** Output port for transactional e-mail (prompt §3.2: provider behind a Mailer port). */
export interface MailMessage {
  to: string;
  subject: string;
  /** Plain-text part; always present (accessibility, text-only clients, spam filters). */
  text: string;
  /** Optional HTML part with the same content (see templates.ts). */
  html?: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const MAILER = Symbol('Mailer');
