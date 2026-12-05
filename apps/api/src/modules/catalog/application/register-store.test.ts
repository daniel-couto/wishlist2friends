import { describe, expect, it } from 'vitest';
import { InMemoryStoreRepository } from '../infrastructure/in-memory-store.repository.js';
import { RegisterStore } from './register-store.js';

const fixedClock = { now: () => new Date('2026-12-05T12:00:00Z') };
const sequentialIds = () => {
  let n = 0;
  return { next: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` };
};

describe('RegisterStore', () => {
  it('registers a normalized store', async () => {
    const repo = new InMemoryStoreRepository();
    const result = await new RegisterStore(repo, fixedClock, sequentialIds()).execute({
      domain: 'https://www.Loja.com.br/x',
      name: '  Loja ',
      collectionPolicy: 'structured_data',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.domain).toBe('loja.com.br');
    expect(result.value.name).toBe('Loja');
    expect(result.value.createdAt.toISOString()).toBe('2026-12-05T12:00:00.000Z');
    expect(await repo.list()).toHaveLength(1);
  });

  it('rejects an invalid domain without touching the repository', async () => {
    const repo = new InMemoryStoreRepository();
    const result = await new RegisterStore(repo, fixedClock, sequentialIds()).execute({
      domain: '127.0.0.1',
      name: 'x',
      collectionPolicy: 'api',
    });
    expect(result).toEqual({
      ok: false,
      error: { kind: 'invalid_store_domain', value: '127.0.0.1' },
    });
    expect(await repo.list()).toHaveLength(0);
  });

  it('reports a duplicate domain as a business error', async () => {
    const useCase = new RegisterStore(new InMemoryStoreRepository(), fixedClock, sequentialIds());
    await useCase.execute({ domain: 'a.com', name: 'A', collectionPolicy: 'api' });
    const second = await useCase.execute({
      domain: 'www.a.com',
      name: 'A2',
      collectionPolicy: 'api',
    });
    expect(second).toEqual({
      ok: false,
      error: { kind: 'store_already_registered', domain: 'a.com' },
    });
  });
});
