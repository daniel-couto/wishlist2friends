import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from './openapi.js';
import { RegisterStoreRequestSchema } from './stores.js';

describe('OpenAPI document', () => {
  it('declares every operation with a unique operationId', () => {
    const doc = buildOpenApiDocument();
    const ids = Object.values(doc.paths ?? {}).flatMap((item) =>
      Object.values(item ?? {})
        .filter(
          (op): op is { operationId: string } =>
            typeof op === 'object' && op !== null && 'operationId' in op,
        )
        .map((op) => op.operationId),
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('registers named component schemas', () => {
    const doc = buildOpenApiDocument();
    expect(Object.keys(doc.components?.schemas ?? {})).toEqual(
      expect.arrayContaining(['Store', 'Problem', 'Health']),
    );
  });
});

describe('RegisterStoreRequestSchema', () => {
  it('defaults collectionPolicy to structured_data', () => {
    const parsed = RegisterStoreRequestSchema.parse({ domain: 'loja.com.br', name: 'Loja' });
    expect(parsed.collectionPolicy).toBe('structured_data');
  });
});
