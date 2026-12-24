import { ProblemSchema } from './common.js';
import { MyReservationListSchema, SetPurchasedRequestSchema } from './my-reservations.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];
const uuidParam = (name: string) => ({
  in: 'path' as const,
  name,
  required: true,
  schema: { type: 'string' as const, format: 'uuid' },
});
const errors = { '401': problem('Not signed in'), '404': problem('Not found') };

/** "Minhas reservas" (ADR-0046). */
export function myReservationPaths() {
  return {
    '/v1/reservations': {
      get: {
        operationId: 'listMyReservations',
        tags: ['reservations'],
        security: session,
        responses: {
          '200': {
            description: 'What the signed-in person reserved, across every list',
            content: { 'application/json': { schema: MyReservationListSchema } },
          },
          '401': problem('Not signed in'),
        },
      },
    },
    '/v1/reservations/{itemId}': {
      delete: {
        operationId: 'cancelMyReservation',
        tags: ['reservations'],
        security: session,
        description: 'Works even when the list is no longer visible to this person.',
        parameters: [uuidParam('itemId')],
        responses: { '204': { description: 'Cancelled' }, ...errors },
      },
    },
    '/v1/reservations/{itemId}/purchased': {
      put: {
        operationId: 'setReservationPurchased',
        tags: ['reservations'],
        security: session,
        parameters: [uuidParam('itemId')],
        requestBody: { content: { 'application/json': { schema: SetPurchasedRequestSchema } } },
        responses: { '204': { description: 'Saved' }, '400': problem('Invalid input'), ...errors },
      },
    },
    '/v1/reservations/removed/{id}': {
      delete: {
        operationId: 'dismissRemovedReservation',
        tags: ['reservations'],
        security: session,
        parameters: [uuidParam('id')],
        responses: { '204': { description: 'Dismissed' }, ...errors },
      },
    },
  };
}
