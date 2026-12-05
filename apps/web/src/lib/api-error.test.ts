import { describe, expect, it } from 'vitest';
import { toApiError } from './api-error';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('toApiError', () => {
  it('maps a known problem type to our copy', async () => {
    const error = await toApiError(
      json(409, { type: 'exceeds_desired_quantity', title: 'x', status: 409 }),
    );
    expect(error).toMatchObject({ status: 409, type: 'exceeds_desired_quantity' });
    expect(error.message).toBe('Esse item já foi reservado por outras pessoas.');
  });

  it('maps Better Auth error codes', async () => {
    const error = await toApiError(
      json(401, { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid' }),
    );
    expect(error.message).toBe('E-mail ou senha incorretos.');
  });

  it('uses the problem title for other client errors', async () => {
    const error = await toApiError(
      json(422, { type: 'other', title: 'Título da API', status: 422 }),
    );
    expect(error.message).toBe('Título da API');
  });

  it('never shows server error details', async () => {
    const error = await toApiError(
      json(500, { type: 'internal', title: 'stack trace', status: 500 }),
    );
    expect(error.message).toBe('Algo deu errado. Tente de novo.');
  });

  it('survives a non-JSON body', async () => {
    const error = await toApiError(new Response('<html>Bad gateway</html>', { status: 502 }));
    expect(error.message).toBe('Algo deu errado. Tente de novo.');
  });

  it('says to wait when rate limited', async () => {
    const error = await toApiError(new Response('', { status: 429 }));
    expect(error.message).toMatch(/Muitas tentativas/);
  });
});
