import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../../config/env.js';
import type { MailMessage, Mailer } from './mailer.js';

/** Development: prints the e-mail (including links) to the log instead of sending it. */
export class ConsoleMailer implements Mailer {
  private readonly logger = new Logger('ConsoleMailer');
  readonly sent: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    this.logger.log(
      { to: message.to, subject: message.subject, text: message.text },
      'e-mail (not sent)',
    );
    return Promise.resolve();
  }
}

/** Any SMTP provider (vendor-neutral). SMTP_URL example: smtps://user:pass@smtp.provider.com:465 */
export class SmtpMailer implements Mailer {
  private readonly transport: Transporter;

  constructor(
    smtpUrl: string,
    private readonly from: string,
  ) {
    this.transport = createTransport(smtpUrl);
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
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
    ? new SmtpMailer(env.SMTP_URL, env.MAIL_FROM)
    : new ConsoleMailer();
}
