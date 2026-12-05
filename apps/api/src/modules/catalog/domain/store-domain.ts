import { err, ok, type Result } from '@w2f/domain';

export type StoreDomain = string & { readonly __brand: 'StoreDomain' };
export type StoreDomainError = { readonly kind: 'invalid_store_domain'; readonly value: string };

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Normalizes user/admin input ("https://www.Loja.com.br/x", "loja.com.br") to "loja.com.br".
 *
 * [Provável] Stripping only a leading "www." is enough for the stores we care about.
 * We do NOT compute the registrable domain with the Public Suffix List yet, so
 * "m.loja.com.br" stays distinct from "loja.com.br". Revisit in Phase 2 (offers/matching).
 */
export function parseStoreDomain(raw: string): Result<StoreDomain, StoreDomainError> {
  const input = raw.trim().toLowerCase();
  let host: string;
  try {
    host = new URL(input.includes('://') ? input : `https://${input}`).hostname;
  } catch {
    return err({ kind: 'invalid_store_domain', value: raw });
  }
  host = host.replace(/^www\./, '').replace(/\.$/, '');
  const labels = host.split('.');
  const valid =
    host.length <= 253 &&
    labels.length >= 2 &&
    labels.every((l) => LABEL.test(l)) &&
    !/^\d+$/.test(labels.at(-1) ?? ''); // reject IPv4 literals: TLDs are never numeric
  return valid ? ok(host as StoreDomain) : err({ kind: 'invalid_store_domain', value: raw });
}
