import { ProblemSchema } from './common.js';
import {
  GiftIdeaListSchema,
  GiftNoticesSchema,
  PriceDropListSchema,
  WeeklyWishSchema,
} from './giving.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];

/** Giving without an occasion (ADR-0047, ADR-0048). */
export function givingPaths() {
  return {
    '/v1/gift-ideas': {
      get: {
        operationId: 'listGiftIdeas',
        tags: ['giving'],
        security: session,
        description:
          'What friends want within a budget, in reais. At most 40, and 5 per friend, in an order that changes daily. Leaves out what the viewer already reserved and items without a price.',
        parameters: [
          {
            in: 'query' as const,
            name: 'maxCents',
            required: true,
            schema: { type: 'integer' as const, minimum: 100, maximum: 1_000_000_000 },
          },
        ],
        responses: {
          '200': {
            description: 'Ideas',
            content: { 'application/json': { schema: GiftIdeaListSchema } },
          },
          '400': problem('Invalid input'),
          '401': problem('Not signed in'),
        },
      },
    },
    '/v1/price-drops': {
      get: {
        operationId: 'listPriceDrops',
        tags: ['giving'],
        security: session,
        description:
          "Friends' items that cost at least 5% less than a week ago, comparing the cheapest store at both moments. At most 10, and 3 per friend.",
        responses: {
          '200': {
            description: 'Drops, biggest first',
            content: { 'application/json': { schema: PriceDropListSchema } },
          },
          '401': problem('Not signed in'),
        },
      },
    },
    '/v1/weekly-wish': {
      get: {
        operationId: 'getWeeklyWish',
        tags: ['giving'],
        security: session,
        description:
          "One item from a friend's list, the same from Monday to Sunday while it is available.",
        responses: {
          '200': {
            description: 'Wish of the week',
            content: { 'application/json': { schema: WeeklyWishSchema } },
          },
          '401': problem('Not signed in'),
        },
      },
    },
    '/v1/gift-notices': {
      get: {
        operationId: 'getGiftNotices',
        tags: ['giving'],
        security: session,
        responses: {
          '200': {
            description: 'Which e-mails are on',
            content: { 'application/json': { schema: GiftNoticesSchema } },
          },
          '401': problem('Not signed in'),
        },
      },
      put: {
        operationId: 'setGiftNotices',
        tags: ['giving'],
        security: session,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: GiftNoticesSchema } },
        },
        responses: {
          '204': { description: 'Saved' },
          '400': problem('Invalid input'),
          '401': problem('Not signed in'),
        },
      },
    },
  };
}
