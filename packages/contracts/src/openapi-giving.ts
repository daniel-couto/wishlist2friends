import { ProblemSchema } from './common.js';
import { GiftIdeaListSchema } from './giving.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];

/** Giving without an occasion (ADR-0047). */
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
  };
}
