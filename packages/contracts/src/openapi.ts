import { createDocument } from 'zod-openapi';
import { HealthSchema, ProblemSchema } from './common.js';
import { MeSchema } from './me.js';
import { feedbackPaths } from './openapi-feedback.js';
import { giftNotePaths } from './openapi-gift-notes.js';
import { givingPaths } from './openapi-giving.js';
import { myReservationPaths } from './openapi-my-reservations.js';
import { storeSuggestionPaths } from './openapi-store-suggestions.js';
import { mobilePaths, poolPaths, socialPaths } from './openapi-phase3.js';
import { RegisterStoreRequestSchema, StoreListSchema, StoreSchema } from './stores.js';
import {
  AddItemRequestSchema,
  CreateWishlistRequestSchema,
  ExtractRequestSchema,
  MergeProductsRequestSchema,
  PriceHistorySchema,
  ProductPreviewSchema,
  ProductRefSchema,
  ProductSearchRequestSchema,
  ProductSearchResultSchema,
  ReserveRequestSchema,
  SharedWishlistSchema,
  UpdateItemRequestSchema,
  UpdateWishlistRequestSchema,
  WishlistDetailSchema,
  WishlistItemSchema,
  WishlistListSchema,
  WishlistSchema,
} from './wishlists.js';
import { type z } from 'zod';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});

const json = <T extends z.ZodType>(description: string, schema: T) => ({
  description,
  content: { 'application/json': { schema } },
});
const body = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const noContent = (description: string) => ({ description });
// Either the web cookie or the Android access token (ADR-0025).
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];
const uuidParam = (name: string) => ({
  in: 'path' as const,
  name,
  required: true,
  schema: { type: 'string' as const, format: 'uuid' },
});
const tokenParam = {
  in: 'path' as const,
  name: 'token',
  required: true,
  schema: { type: 'string' as const },
};
const authErrors = { '401': problem('Not signed in') };

/**
 * Single source of truth for the HTTP contract. The api validates with the same Zod schemas,
 * and a contract test checks every route listed here is served by the api.
 */
export function buildOpenApiDocument(
  version: '3.1.0' | '3.0.3' = '3.1.0',
): ReturnType<typeof createDocument> {
  return createDocument({
    openapi: version,
    info: { title: 'Wish2Friends API', version: '0.1.0' },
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
      '/v1/extract': {
        post: {
          operationId: 'extractProduct',
          tags: ['catalog'],
          security: session,
          requestBody: body(ExtractRequestSchema),
          responses: {
            '200': json('Product facts read from the page', ProductPreviewSchema),
            '400': problem('Invalid or blocked URL'),
            ...authErrors,
            '422': problem('Store does not allow automated reading'),
            '429': problem('Too many requests'),
            '502': problem('Store page unreachable'),
          },
        },
      },
      '/v1/products/search': {
        post: {
          operationId: 'searchProducts',
          tags: ['catalog'],
          security: session,
          requestBody: body(ProductSearchRequestSchema),
          responses: {
            '200': json(
              'Known products for autocomplete, best match first',
              ProductSearchResultSchema,
            ),
            '400': problem('Query too short or too long'),
            ...authErrors,
            '429': problem('Too many requests'),
          },
        },
      },
      '/v1/offers/{offerId}/price-history': {
        get: {
          operationId: 'getPriceHistory',
          tags: ['catalog'],
          parameters: [uuidParam('offerId')],
          responses: {
            '200': json('Price history of the offer', PriceHistorySchema),
            '404': problem('Unknown offer'),
          },
        },
      },
      '/v1/admin/products/{productId}/merge': {
        post: {
          operationId: 'mergeProducts',
          tags: ['admin'],
          security: [{ adminToken: [] }],
          parameters: [uuidParam('productId')],
          requestBody: body(MergeProductsRequestSchema),
          responses: {
            '200': json('Surviving product', ProductRefSchema),
            '400': problem('Same product'),
            '401': problem('Missing or invalid admin token'),
            '404': problem('Unknown product'),
          },
        },
      },
      '/v1/admin/offers/{offerId}/split': {
        post: {
          operationId: 'splitOffer',
          tags: ['admin'],
          security: [{ adminToken: [] }],
          parameters: [uuidParam('offerId')],
          responses: {
            '200': json('New product holding the offer', ProductRefSchema),
            '401': problem('Missing or invalid admin token'),
            '404': problem('Unknown offer'),
          },
        },
      },
      '/v1/images': {
        get: {
          operationId: 'getImage',
          tags: ['catalog'],
          parameters: [
            { in: 'query', name: 'u', required: true, schema: { type: 'string' } },
            { in: 'query', name: 's', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'Image bytes (jpeg, png, webp, gif, avif)' },
            '404': problem('Unknown or unsigned image'),
            '502': problem('Image unavailable'),
          },
        },
      },
      '/v1/wishlists': {
        get: {
          operationId: 'listMyWishlists',
          tags: ['wishlists'],
          security: session,
          responses: { '200': json('My lists', WishlistListSchema), ...authErrors },
        },
        post: {
          operationId: 'createWishlist',
          tags: ['wishlists'],
          security: session,
          requestBody: body(CreateWishlistRequestSchema),
          responses: {
            '201': json('Created', WishlistSchema),
            '400': problem('Invalid input'),
            ...authErrors,
          },
        },
      },
      '/v1/wishlists/{id}': {
        get: {
          operationId: 'getMyWishlist',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id')],
          responses: {
            '200': json('Owner view', WishlistDetailSchema),
            ...authErrors,
            '404': problem('Not found'),
          },
        },
        patch: {
          operationId: 'updateWishlist',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id')],
          requestBody: body(UpdateWishlistRequestSchema),
          responses: {
            '200': json('Updated', WishlistSchema),
            '400': problem('Invalid input'),
            ...authErrors,
            '404': problem('Not found'),
          },
        },
        delete: {
          operationId: 'deleteWishlist',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id')],
          responses: { '204': noContent('Deleted'), ...authErrors, '404': problem('Not found') },
        },
      },
      '/v1/wishlists/{id}/share-link': {
        post: {
          operationId: 'rotateShareLink',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id')],
          responses: {
            '200': json('New share token', WishlistSchema),
            ...authErrors,
            '404': problem('Not found'),
          },
        },
      },
      '/v1/wishlists/{id}/items': {
        post: {
          operationId: 'addItem',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id')],
          requestBody: body(AddItemRequestSchema),
          responses: {
            '201': json('Created', WishlistItemSchema),
            '400': problem('Invalid input'),
            ...authErrors,
            '404': problem('Not found'),
            '422': problem('List is full'),
          },
        },
      },
      '/v1/wishlists/{id}/items/{itemId}': {
        patch: {
          operationId: 'updateItem',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id'), uuidParam('itemId')],
          requestBody: body(UpdateItemRequestSchema),
          responses: {
            '200': json('Updated', WishlistItemSchema),
            '400': problem('Invalid input'),
            ...authErrors,
            '404': problem('Not found'),
          },
        },
        delete: {
          operationId: 'removeItem',
          tags: ['wishlists'],
          security: session,
          parameters: [uuidParam('id'), uuidParam('itemId')],
          responses: { '204': noContent('Removed'), ...authErrors, '404': problem('Not found') },
        },
      },
      '/v1/shared/{token}': {
        get: {
          operationId: 'getSharedWishlist',
          tags: ['shared'],
          parameters: [tokenParam],
          responses: {
            '200': json('Friend view', SharedWishlistSchema),
            '404': problem('Not found or not shared'),
          },
        },
      },
      '/v1/shared/{token}/items/{itemId}/reservation': {
        put: {
          operationId: 'reserveItem',
          tags: ['shared'],
          security: session,
          parameters: [tokenParam, uuidParam('itemId')],
          requestBody: body(ReserveRequestSchema),
          responses: {
            '204': noContent('Reserved'),
            ...authErrors,
            '404': problem('Not found'),
            '409': problem('Already reserved by others, or own list'),
          },
        },
        delete: {
          operationId: 'cancelReservation',
          tags: ['shared'],
          security: session,
          parameters: [tokenParam, uuidParam('itemId')],
          responses: { '204': noContent('Cancelled'), ...authErrors, '404': problem('Not found') },
        },
      },
      ...socialPaths(),
      ...poolPaths(),
      ...mobilePaths(),
      ...feedbackPaths(),
      ...storeSuggestionPaths(),
      ...myReservationPaths(),
      ...givingPaths(),
      ...giftNotePaths(),
      '/v1/me': {
        get: {
          operationId: 'getMe',
          tags: ['account'],
          security: session,
          responses: { '200': json('Signed-in user', MeSchema), ...authErrors },
        },
      },
      '/v1/me/export': {
        get: {
          operationId: 'exportMyData',
          tags: ['account'],
          security: session,
          responses: {
            '200': { description: 'JSON file with all personal data (LGPD portability)' },
            ...authErrors,
          },
        },
      },
    },
    components: {
      securitySchemes: {
        adminToken: { type: 'apiKey', in: 'header', name: 'x-admin-token' },
        sessionCookie: { type: 'apiKey', in: 'cookie', name: 'w2f.session_token' },
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  });
}
