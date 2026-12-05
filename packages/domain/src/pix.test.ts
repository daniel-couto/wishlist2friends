import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { crc16, isValidCnpj, isValidCpf, maskPixKey, parsePixKey, staticPixBrCode } from './pix.js';

// Verbatim examples from the Central Bank's "Manual de Padrões para Iniciação do Pix" v2.10.0.
const OFFICIAL_STATIC =
  '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
const OFFICIAL_COMPOSITE_WITH_AMOUNT =
  '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865406100.505802BR5913Fulano de Tal6008BRASILIA62070503***80740014br.gov.bcb.pix2552pix.example.com/rec/2353c790eefb11eaadc10242ac12000263042875';

/** Splits an EMV payload into [id, value] pairs, checking every length prefix. */
function parseEmv(payload: string): [string, string][] {
  const out: [string, string][] = [];
  let i = 0;
  while (i < payload.length) {
    const id = payload.slice(i, i + 2);
    const len = Number(payload.slice(i + 2, i + 4));
    out.push([id, payload.slice(i + 4, i + 4 + len)]);
    i += 4 + len;
  }
  expect(i).toBe(payload.length);
  return out;
}

describe('crc16', () => {
  it('matches the CRCs of the official examples', () => {
    for (const example of [OFFICIAL_STATIC, OFFICIAL_COMPOSITE_WITH_AMOUNT]) {
      expect(crc16(example.slice(0, -4))).toBe(example.slice(-4));
    }
  });
  it('matches the CRC-16/CCITT-FALSE check value', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
});

describe('staticPixBrCode', () => {
  const key = { type: 'random', value: '123e4567-e12b-12d1-a456-426655440000' } as const;

  it('reproduces the official static example exactly', () => {
    const r = staticPixBrCode({ key, beneficiaryName: 'Fulano de Tal', city: 'BRASILIA' });
    expect(r).toEqual({ ok: true, value: OFFICIAL_STATIC });
  });

  it('writes the amount as the official example does (ID 54, two decimals)', () => {
    const r = staticPixBrCode({
      key,
      beneficiaryName: 'Fulano de Tal',
      city: 'BRASILIA',
      amountCents: 10050,
    });
    expect(r.ok && r.value).toContain('5406100.50');
  });

  it('strips accents and limits name (25) and city (15)', () => {
    const r = staticPixBrCode({
      key,
      beneficiaryName: 'José da Conceição Albuquerque Neto',
      city: 'São José dos Campos',
    });
    if (!r.ok) throw new Error('expected ok');
    const fields = Object.fromEntries(parseEmv(r.value));
    expect(fields['59']).toBe('Jose da Conceicao Albuque');
    expect(fields['60']).toBe('Sao Jose dos Ca');
  });

  it('rejects bad amounts and txids', () => {
    const base = { key, beneficiaryName: 'Ana', city: 'Recife' };
    expect(staticPixBrCode({ ...base, amountCents: 0 }).ok).toBe(false);
    expect(staticPixBrCode({ ...base, amountCents: 1.5 }).ok).toBe(false);
    expect(staticPixBrCode({ ...base, txid: 'has space' }).ok).toBe(false);
  });

  it('always produces a well-formed payload with a valid CRC (property)', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 40 }).filter((s) => /[A-Za-z0-9]/.test(s)),
        fc.string({ minLength: 1, maxLength: 30 }).filter((s) => /[A-Za-z0-9]/.test(s)),
        fc.option(fc.integer({ min: 1, max: 100_000_000 }), { nil: null }),
        (name, city, amountCents) => {
          const r = staticPixBrCode({ key, beneficiaryName: name, city, amountCents });
          if (!r.ok) return;
          const fields = parseEmv(r.value);
          expect(fields.at(-1)?.[0]).toBe('63');
          expect(crc16(r.value.slice(0, -4))).toBe(r.value.slice(-4));
        },
      ),
    );
  });
});

describe('parsePixKey', () => {
  it('normalizes each key type', () => {
    expect(parsePixKey('phone', '(11) 98765-4321')).toEqual({
      ok: true,
      value: { type: 'phone', value: '+5511987654321' },
    });
    expect(parsePixKey('phone', '+55 11 98765-4321').ok).toBe(true);
    expect(parsePixKey('email', ' Ana@Example.com ')).toEqual({
      ok: true,
      value: { type: 'email', value: 'ana@example.com' },
    });
    expect(parsePixKey('random', '123E4567-E12B-12D1-A456-426655440000').ok).toBe(true);
    expect(parsePixKey('cpf', '529.982.247-25')).toEqual({
      ok: true,
      value: { type: 'cpf', value: '52998224725' },
    });
    expect(parsePixKey('cnpj', '11.222.333/0001-81').ok).toBe(true);
  });

  it('rejects invalid keys', () => {
    expect(parsePixKey('cpf', '111.111.111-11').ok).toBe(false);
    expect(parsePixKey('cpf', '529.982.247-24').ok).toBe(false);
    expect(parsePixKey('cnpj', '11.222.333/0001-80').ok).toBe(false);
    expect(parsePixKey('phone', '12345').ok).toBe(false);
    expect(parsePixKey('random', 'not-a-uuid').ok).toBe(false);
  });

  it('accepts every CPF built with correct check digits (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 9, maxLength: 9 }),
        (base) => {
          const digits = base.join('');
          if (/^(\d)\1{8}$/.test(digits)) return;
          const dv = (s: string, start: number): number => {
            let sum = 0;
            for (let i = 0; i < s.length; i++) sum += Number(s[i]) * (start - i);
            const r = sum % 11;
            return r < 2 ? 0 : 11 - r;
          };
          const d1 = dv(digits, 10);
          const d2 = dv(digits + String(d1), 11);
          const cpf = `${digits}${d1}${d2}`;
          expect(isValidCpf(cpf)).toBe(true);
          const wrong = `${digits}${d1}${(d2 + 1) % 10}`;
          expect(isValidCpf(wrong)).toBe(false);
        },
      ),
    );
    expect(isValidCnpj('11222333000181')).toBe(true);
  });

  it('masks keys for history and e-mails', () => {
    expect(maskPixKey({ type: 'email', value: 'ana.lima@example.com' })).toBe('an***@example.com');
    expect(maskPixKey({ type: 'cpf', value: '52998224725' })).toBe('529***25');
  });
});
