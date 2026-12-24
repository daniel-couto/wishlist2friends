import { ProblemSchema } from './common.js';
import {
  AdminGiftNoteReportListSchema,
  GiftNoteBoxSchema,
  WriteGiftNoteSchema,
} from './gift-notes.js';
import { ReportRequestSchema } from './social.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];
const admin: Record<string, string[]>[] = [{ adminToken: [] }];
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
    '/v1/gift-notes/{id}/report': {
      post: {
        operationId: 'reportGiftNote',
        tags: ['moderation'],
        security: session,
        description: 'The recipient reports a delivered note (ADR-0051). The giver is not told.',
        parameters: [uuidParam('id')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: ReportRequestSchema } },
        },
        responses: {
          '204': { description: 'Reported' },
          '400': problem('Invalid input'),
          ...errors,
          '429': problem('Too many reports'),
        },
      },
    },
    '/v1/admin/gift-note-reports': {
      get: {
        operationId: 'listOpenGiftNoteReports',
        tags: ['admin'],
        security: admin,
        responses: {
          '200': {
            description: 'Open reports of notes, newest first',
            content: { 'application/json': { schema: AdminGiftNoteReportListSchema } },
          },
          '401': problem('Missing or invalid admin token'),
        },
      },
    },
    '/v1/admin/gift-note-reports/{id}/resolve': {
      post: {
        operationId: 'resolveGiftNoteReport',
        tags: ['admin'],
        security: admin,
        parameters: [uuidParam('id')],
        responses: {
          '204': { description: 'Resolved' },
          '401': problem('Missing or invalid admin token'),
          '404': problem('Unknown or already resolved report'),
        },
      },
    },
  };
}
