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

const wholeReais = new Intl.NumberFormat(locale, {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

/** "R$ 50", for round values the person picks. */
export function formatWholeReais(reais: number): string {
  return wholeReais.format(reais);
}

const dateTimeFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });

export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}
