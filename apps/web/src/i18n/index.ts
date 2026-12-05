import { ptBR } from './pt-BR';

export const locale = 'pt-BR';
/** Single locale for now; swap for a per-request lookup when a second locale exists. */
export const t = ptBR;

const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'short' });

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}
