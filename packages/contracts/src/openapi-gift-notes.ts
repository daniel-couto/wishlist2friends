import { ProblemSchema } from './common.js';
import { GiftNoteBoxSchema, WriteGiftNoteSchema } from './gift-notes.js';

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

/** The "porque sim" note (ADR-0049). */
export function giftNotePaths() {
  return {
    '/v1/gift-notes': {
      get: {
        operationId: 'listGiftNotes',
        tags: ['giving'],
        security: session,
        responses: {
          '200': {
            description: 'Notes written and received',
            content: { 'application/json': { schema: GiftNoteBoxSchema } },
          },
          '401': problem('Not signed in'),
        },
      },
    },
    '/v1/gift-notes/items/{itemId}': {
      put: {
        operationId: 'writeGiftNote',
        tags: ['giving'],
        security: session,
        description: "Writes or changes the note for an item reserved from a friend's list.",
        parameters: [uuidParam('itemId')],
        requestBody: { content: { 'application/json': { schema: WriteGiftNoteSchema } } },
        responses: {
          '204': { description: 'Saved, still hidden from the recipient' },
          '400': problem('Invalid input'),
          ...errors,
          '409': problem('Already delivered'),
        },
      },
    },
    '/v1/gift-notes/{id}/deliver': {
      post: {
        operationId: 'deliverGiftNote',
        tags: ['giving'],
        security: session,
        description:
          'The gift was delivered: shows the note, with the name of who gave, to the recipient.',
        parameters: [uuidParam('id')],
        responses: {
          '204': { description: 'Delivered' },
          ...errors,
          '409': problem('No longer friends'),
        },
      },
    },
    '/v1/gift-notes/{id}': {
      delete: {
        operationId: 'removeGiftNote',
        tags: ['giving'],
        security: session,
        description:
          'The giver takes back an undelivered note, or the recipient erases a received one.',
        parameters: [uuidParam('id')],
        responses: { '204': { description: 'Removed' }, ...errors },
      },
    },
  };
}
