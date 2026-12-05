import { err, ok, type Result } from './result.js';

/**
 * Pix keys as registered in the Central Bank directory (DICT). The app never moves money: it only
 * shows the owner's key and a static BR Code (prompt §7).
 */
export type PixKeyType = 'random' | 'email' | 'phone' | 'cpf' | 'cnpj';

export interface PixKey {
  readonly type: PixKeyType;
  /** Canonical form, as written in the BR Code: digits for CPF/CNPJ, +55… for phones, lowercase e-mail and random keys. */
  readonly value: string;
}

export type PixKeyError = { readonly kind: 'invalid_pix_key'; readonly type: PixKeyType };

const RANDOM_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[\x21-\x3f\x41-\x7e]+@[\x21-\x3f\x41-\x7e]+\.[\x21-\x3f\x41-\x7e]+$/;

/** Mod-11 check digits shared by CPF and CNPJ (weights differ). */
function mod11Digit(digits: string, weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += Number(digits[i]) * (weights[i] ?? 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidCpf(raw: string): boolean {
  const d = raw.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const first = mod11Digit(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = mod11Digit(d, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(d[9]) && second === Number(d[10]);
}

export function isValidCnpj(raw: string): boolean {
  const d = raw.replace(/\D/g, '');
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const first = mod11Digit(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = mod11Digit(d, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(d[12]) && second === Number(d[13]);
}

export function parsePixKey(type: PixKeyType, raw: string): Result<PixKey, PixKeyError> {
  const input = raw.trim();
  const fail = err({ kind: 'invalid_pix_key', type } as const);
  switch (type) {
    case 'random': {
      const v = input.toLowerCase();
      return RANDOM_KEY.test(v) ? ok({ type, value: v }) : fail;
    }
    case 'email': {
      const v = input.toLowerCase();
      return v.length <= 77 && EMAIL.test(v) ? ok({ type, value: v }) : fail;
    }
    case 'phone': {
      // Brazilian numbers: DDD (2 digits) + 8 or 9 digits, stored as +55DDDNNNNNNNNN.
      let d = input.replace(/\D/g, '');
      if (d.length === 12 || d.length === 13) {
        if (!d.startsWith('55')) return fail;
        d = d.slice(2);
      }
      return /^[1-9]{2}9?\d{8}$/.test(d) ? ok({ type, value: `+55${d}` }) : fail;
    }
    case 'cpf': {
      const d = input.replace(/\D/g, '');
      return isValidCpf(d) ? ok({ type, value: d }) : fail;
    }
    case 'cnpj': {
      const d = input.replace(/\D/g, '');
      return isValidCnpj(d) ? ok({ type, value: d }) : fail;
    }
  }
}

/** Hides most of a key for history and e-mails (the key itself is personal data for CPF/phone/e-mail). */
export function maskPixKey(key: PixKey): string {
  const v = key.value;
  if (key.type === 'email') {
    const [user = '', domain = ''] = v.split('@');
    return `${user.slice(0, 2)}***@${domain}`;
  }
  return v.length <= 6 ? '***' : `${v.slice(0, 3)}***${v.slice(-2)}`;
}

/**
 * CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF), as required for EMV ID 63 by the
 * Central Bank's "Manual de Padrões para Iniciação do Pix" (v2.10.0), formatted as 4 uppercase hex digits.
 */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let c = 0; c < payload.length; c++) {
    crc ^= asciiCode(payload, c) << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Payloads built here are ASCII only (names are folded, keys validated), so one char = one byte. */
function asciiCode(text: string, index: number): number {
  const code = text.charCodeAt(index);
  if (code > 0x7f) throw new RangeError('BR Code payloads built here must be ASCII');
  return code;
}

function field(id: string, value: string): string {
  for (let c = 0; c < value.length; c++) asciiCode(value, c);
  const length = value.length;
  if (length > 99) throw new RangeError(`BR Code field ${id} is longer than 99 bytes`);
  return `${id}${String(length).padStart(2, '0')}${value}`;
}

/** EMV names are limited (name 25, city 15); plain ASCII avoids reader incompatibilities. Letter case is kept. */
function emvName(value: string, max: number): string {
  const ascii = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ascii.slice(0, max).trim();
}

export interface StaticBrCodeInput {
  key: PixKey;
  beneficiaryName: string;
  city: string;
  /** Suggested amount in BRL cents; omitted lets the payer type any amount. */
  amountCents?: number | null;
  /** Up to 25 letters/digits; defaults to "***" (no transaction id), per the manual. */
  txid?: string | null;
}

export type BrCodeError =
  | { readonly kind: 'invalid_amount' }
  | { readonly kind: 'invalid_txid' }
  | { readonly kind: 'invalid_name' }
  | { readonly kind: 'invalid_city' };

/**
 * Static Pix BR Code ("Pix copia e cola"), following the object list of the Central Bank's
 * "Manual de Padrões para Iniciação do Pix" v2.10.0, section 2.6 (static QR).
 */
export function staticPixBrCode(input: StaticBrCodeInput): Result<string, BrCodeError> {
  const name = emvName(input.beneficiaryName, 25);
  const city = emvName(input.city, 15);
  if (!name) return err({ kind: 'invalid_name' });
  if (!city) return err({ kind: 'invalid_city' });
  const txid = input.txid ?? '***';
  if (txid !== '***' && !/^[A-Za-z0-9]{1,25}$/.test(txid)) return err({ kind: 'invalid_txid' });
  const amount = input.amountCents;
  if (
    amount !== undefined &&
    amount !== null &&
    (!Number.isInteger(amount) || amount <= 0 || amount > 9_999_999_999)
  ) {
    return err({ kind: 'invalid_amount' });
  }
  const parts = [
    field('00', '01'),
    field('26', field('00', 'br.gov.bcb.pix') + field('01', input.key.value)),
    field('52', '0000'),
    field('53', '986'),
    amount ? field('54', (amount / 100).toFixed(2)) : '',
    field('58', 'BR'),
    field('59', name),
    field('60', city),
    field('62', field('05', txid)),
  ];
  const withoutCrc = `${parts.join('')}6304`;
  return ok(withoutCrc + crc16(withoutCrc));
}
