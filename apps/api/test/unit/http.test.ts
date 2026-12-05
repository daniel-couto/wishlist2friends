import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  buildOpenApiDocument,
  HealthSchema,
  ProblemSchema,
  StoreListSchema,
  StoreSchema,
} from '@w2f/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryStoreRepository } from '../../src/modules/catalog/infrastructure/in-memory-store.repository.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

const healthyDb = { execute: () => Promise.resolve({ rows: [] }) };
const brokenDb = { execute: () => Promise.reject(new Error('connection refused')) };

describe('HTTP api (in-memory adapters)', () => {
  let app: NestFastifyApplication;
  const fastify = () => app.getHttpAdapter().getInstance();

  beforeEach(async () => {
    app = await createTestApp({
      env: testEnv(),
      storeRepository: new InMemoryStoreRepository(),
      database: healthyDb,
    });
  });
  afterEach(async () => {
    await app.close();
  });

  it('serves every route declared in the OpenAPI contract', () => {
    const doc = buildOpenApiDocument();
    for (const [path, item] of Object.entries(doc.paths ?? {})) {
      for (const method of Object.keys(item ?? {})) {
        expect(
          fastify().hasRoute({
            method: method.toUpperCase(),
            url: path.replace(/\{(\w+)\}/g, ':$1'),
          }),
          `${method} ${path}`,
        ).toBe(true);
      }
    }
  });

  it('GET /health reports ok and echoes a correlation id', async () => {
    const res = await fastify().inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'trace-12345678' },
    });
    expect(res.statusCode).toBe(200);
    expect(HealthSchema.parse(res.json())).toEqual({ status: 'ok', checks: { database: 'up' } });
    expect(res.headers['x-request-id']).toBe('trace-12345678');
  });

  it('replaces an unsafe incoming request id', async () => {
    const res = await fastify().inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': '<script>' },
    });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('POST /v1/stores requires the admin token', async () => {
    const res = await fastify().inject({
      method: 'POST',
      url: '/v1/stores',
      payload: { domain: 'a.com', name: 'A' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(ProblemSchema.parse(res.json()).type).toBe('unauthorized');
  });

  it('POST /v1/stores validates the body', async () => {
    const res = await fastify().inject({
      method: 'POST',
      url: '/v1/stores',
      headers: { 'x-admin-token': ADMIN_TOKEN },
      payload: { domain: 'a.com' },
    });
    expect(res.statusCode).toBe(400);
    const problem = ProblemSchema.parse(res.json());
    expect(problem.type).toBe('validation_error');
    expect(problem.issues?.map((i) => i.path)).toContain('name');
    expect(problem.correlationId).toBeTruthy();
  });

  it('registers, lists and rejects duplicates', async () => {
    const headers = { 'x-admin-token': ADMIN_TOKEN };
    const created = await fastify().inject({
      method: 'POST',
      url: '/v1/stores',
      headers,
      payload: { domain: 'https://www.Loja.com.br', name: 'Loja' },
    });
    expect(created.statusCode).toBe(201);
    expect(StoreSchema.parse(created.json())).toMatchObject({
      domain: 'loja.com.br',
      collectionPolicy: 'structured_data',
    });

    const list = await fastify().inject({ method: 'GET', url: '/v1/stores' });
    expect(StoreListSchema.parse(list.json()).items).toHaveLength(1);

    const dup = await fastify().inject({
      method: 'POST',
      url: '/v1/stores',
      headers,
      payload: { domain: 'loja.com.br', name: 'X' },
    });
    expect(dup.statusCode).toBe(409);
  });

  it('unknown routes return a problem document', async () => {
    const res = await fastify().inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    expect(ProblemSchema.parse(res.json()).type).toBe('not_found');
  });
});

describe('GET /health with database down', () => {
  it('returns 503 degraded', async () => {
    const app = await createTestApp({ env: testEnv(), database: brokenDb });
    const res = await app.getHttpAdapter().getInstance().inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: 'degraded', checks: { database: 'down' } });
    await app.close();
  });
});
