import { createDocument } from 'zod-openapi';
import { HealthSchema, ProblemSchema } from './common.js';
import { RegisterStoreRequestSchema, StoreListSchema, StoreSchema } from './stores.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});

/**
 * Single source of truth for the HTTP contract. The api validates with the same Zod schemas,
 * and a contract test checks every route listed here is served by the api.
 */
export function buildOpenApiDocument(): ReturnType<typeof createDocument> {
  return createDocument({
    openapi: '3.1.0',
    info: { title: 'Wishlist2Friends API', version: '0.1.0' },
    servers: [{ url: '/' }],
    paths: {
      '/health': {
        get: {
          operationId: 'getHealth',
          tags: ['ops'],
          responses: {
            '200': {
              description: 'Service healthy',
              content: { 'application/json': { schema: HealthSchema } },
            },
            '503': {
              description: 'A dependency is down',
              content: { 'application/json': { schema: HealthSchema } },
            },
          },
        },
      },
      '/v1/stores': {
        get: {
          operationId: 'listStores',
          tags: ['catalog'],
          responses: {
            '200': {
              description: 'Known stores',
              content: { 'application/json': { schema: StoreListSchema } },
            },
          },
        },
        post: {
          operationId: 'registerStore',
          tags: ['catalog'],
          security: [{ adminToken: [] }],
          requestBody: { content: { 'application/json': { schema: RegisterStoreRequestSchema } } },
          responses: {
            '201': {
              description: 'Store registered',
              content: { 'application/json': { schema: StoreSchema } },
            },
            '400': problem('Invalid input'),
            '401': problem('Missing or invalid admin token'),
            '409': problem('Domain already registered'),
          },
        },
      },
    },
    components: {
      securitySchemes: {
        adminToken: { type: 'apiKey', in: 'header', name: 'x-admin-token' },
      },
    },
  });
}
