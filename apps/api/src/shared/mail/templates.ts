import type { MailMessage } from './mailer.js';

/**
 * One layout for every transactional e-mail, sent as multipart (plain text + HTML).
 *
 * Deliverability choices (Outlook scored the old text-only, link-only messages as spam):
 * - both parts carry the same words, so filters see a consistent message;
 * - the action is a labelled button and the same address is also shown as text, so the visible
 *   link never differs from its target;
 * - every message says why the person got it;
 * - no images, no remote resources and no tracking (privacy policy: we do not track e-mail);
 *   the brand is a styled wordmark, so nothing is fetched when the message is opened.
 */
export interface EmailContent {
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
  /** Public origin of the web app, shown in the footer. */
  siteUrl: string;
}

const ACCENT = '#b4235a';
const TEXT = '#1c1917';
const MUTED = '#57534e';
const BORDER = '#d6d3d1';
const BACKGROUND = '#fbfaf8';
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function renderEmail(content: EmailContent): MailMessage {
  return {
    to: content.to,
    subject: content.subject,
    text: renderText(content),
    html: renderHtml(content),
  };
}

function siteLabel(siteUrl: string): string {
  try {
    return new URL(siteUrl).host;
  } catch {
    return siteUrl;
  }
}

function renderText(c: EmailContent): string {
  const lines: string[] = [c.greeting, ''];
  for (const p of c.intro) lines.push(p, '');
  // The action URL must stay the first address in the text part (tests and some clients rely on it).
  if (c.action) lines.push(`${c.action.label}:`, c.action.url, '');
  for (const p of c.outro ?? []) lines.push(p, '');
  lines.push('—', `Wish2Friends · ${siteLabel(c.siteUrl)}`, c.reason);
  return lines.join('\n');
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${TEXT};">${escapeHtml(text)}</p>`;
}

function button(label: string, url: string): string {
  const href = escapeHtml(url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;">
<tr><td bgcolor="${ACCENT}" style="border-radius:8px;">
<a href="${href}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;line-height:24px;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(label)}</a>
</td></tr></table>
<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:${MUTED};">Se o botão não funcionar, copie este endereço no navegador:<br><a href="${href}" target="_blank" style="color:${ACCENT};word-break:break-all;">${href}</a></p>`;
}

function renderHtml(c: EmailContent): string {
  const site = escapeHtml(siteLabel(c.siteUrl));
  const body = [
    paragraph(c.greeting),
    ...c.intro.map(paragraph),
    c.action ? button(c.action.label, c.action.url) : '',
    ...(c.outro ?? []).map(paragraph),
  ].join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(c.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${BACKGROUND};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(c.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${BACKGROUND};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:${FONT};">
<tr><td style="padding:0 0 16px;font-size:22px;font-weight:700;color:${ACCENT};">Wish2Friends</td></tr>
<tr><td style="background-color:#ffffff;border:1px solid ${BORDER};border-radius:12px;padding:28px 24px 12px;">
${body}
</td></tr>
<tr><td style="padding:16px 4px 0;font-size:13px;line-height:20px;color:${MUTED};">
<p style="margin:0 0 8px;">${escapeHtml(c.reason)}</p>
<p style="margin:0;">Wish2Friends · <a href="${escapeHtml(c.siteUrl)}" target="_blank" style="color:${MUTED};">${site}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
