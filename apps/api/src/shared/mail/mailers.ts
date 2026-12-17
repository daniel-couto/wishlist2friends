import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../../config/env.js';
import type { MailMessage, Mailer } from './mailer.js';
import { renderEmail, type RenderedMail } from './templates.js';

/** Development: prints the e-mail (including links) to the log instead of sending it. */
export class ConsoleMailer implements Mailer {
  private readonly logger = new Logger('ConsoleMailer');
  readonly sent: RenderedMail[] = [];

  constructor(private readonly siteUrl = 'http://localhost:3000') {}

  send(message: MailMessage): Promise<void> {
    const mail = renderEmail(message, this.siteUrl);
    this.sent.push(mail);
    this.logger.log({ to: mail.to, subject: mail.subject, text: mail.text }, 'e-mail (not sent)');
    return Promise.resolve();
  }
}

/** Any SMTP provider (vendor-neutral). SMTP_URL example: smtps://user:pass@smtp.provider.com:465 */
export class SmtpMailer implements Mailer {
  private readonly transport: Transporter;

  constructor(
    smtpUrl: string,
    private readonly from: string,
    private readonly siteUrl: string,
  ) {
    this.transport = createTransport(smtpUrl);
  }

  async send(message: MailMessage): Promise<void> {
    const mail = renderEmail(message, this.siteUrl);
    await this.transport.sendMail({
      from: this.from,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: {
        // RFC 3834: machine-generated; well-behaved servers send no auto-replies to it.
        'Auto-Submitted': 'auto-generated',
        // Exchange/Outlook: suppress out-of-office and other automatic responses.
        'X-Auto-Response-Suppress': 'OOF, AutoReply',
      },
    });
  }
}

export function createMailer(env: Env): Mailer {
  return env.MAIL_TRANSPORT === 'smtp' && env.SMTP_URL
    ? new SmtpMailer(env.SMTP_URL, env.MAIL_FROM, env.PUBLIC_BASE_URL)
    : new ConsoleMailer(env.PUBLIC_BASE_URL);
}
