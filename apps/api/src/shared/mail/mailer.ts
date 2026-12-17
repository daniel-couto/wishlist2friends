/**
 * Output port for transactional e-mail (prompt §3.2: provider behind a Mailer port).
 *
 * Callers describe the content; the adapter renders it (text + HTML, see templates.ts), so use
 * cases stay free of presentation and every e-mail shares one layout.
 */
export interface MailMessage {
  to: string;
  subject: string;
  /** Preview line shown by mail clients next to the subject. Never secrets. */
  preview: string;
  greeting: string;
  /** Paragraphs before the action. */
  intro: readonly string[];
  action?: { label: string; url: string };
  /** Paragraphs after the action (expiry, "if it wasn't you"). */
  outro?: readonly string[];
  /** Why the person received this e-mail. */
  reason: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const MAILER = Symbol('Mailer');
