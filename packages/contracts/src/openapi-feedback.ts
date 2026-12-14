import { type z } from 'zod';
import { ProblemSchema } from './common.js';
import {
  AdminFeedbackListSchema,
  AdminFeedbackSchema,
  FeedbackKindSchema,
  FeedbackReceiptSchema,
  FeedbackStatusSchema,
  SendFeedbackRequestSchema,
  UpdateFeedbackRequestSchema,
} from './feedback.js';

const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ProblemSchema } },
});
const json = <T extends z.ZodType>(description: string, schema: T) => ({
  description,
  content: { 'application/json': { schema } },
});
const body = <T extends z.ZodType>(schema: T) => ({ content: { 'application/json': { schema } } });
const admin = [{ adminToken: [] }];
const optionalSession: Record<string, string[]>[] = [{}, { sessionCookie: [] }, { bearerAuth: [] }];
const adminErrors = { '401': problem('Missing or invalid admin token') };

/** In-app feedback (ADR-0037). */
export function feedbackPaths() {
  return {
    '/v1/feedback': {
      post: {
        operationId: 'sendFeedback',
        tags: ['feedback'],
        description:
          'Open to anyone; a session (cookie or bearer) links the feedback to the account. Limits: 20 a day per account, 5 a day per IP when anonymous.',
        security: optionalSession,
        requestBody: body(SendFeedbackRequestSchema),
        responses: {
          '201': json('Feedback stored', FeedbackReceiptSchema),
          '400': problem('Invalid input'),
          '429': problem('Too much feedback today'),
        },
      },
    },
    '/v1/admin/feedback': {
      get: {
        operationId: 'listFeedback',
        tags: ['admin'],
        security: admin,
        parameters: [
          {
            in: 'query' as const,
            name: 'status',
            schema: { type: 'string' as const, enum: [...FeedbackStatusSchema.options] },
          },
          {
            in: 'query' as const,
            name: 'kind',
            schema: { type: 'string' as const, enum: [...FeedbackKindSchema.options] },
          },
        ],
        responses: {
          '200': json('Feedback, newest first (at most 500)', AdminFeedbackListSchema),
          ...adminErrors,
        },
      },
    },
    '/v1/admin/feedback/{id}': {
      patch: {
        operationId: 'updateFeedback',
        tags: ['admin'],
        security: admin,
        parameters: [
          {
            in: 'path' as const,
            name: 'id',
            required: true,
            schema: { type: 'string' as const, format: 'uuid' },
          },
        ],
        requestBody: body(UpdateFeedbackRequestSchema),
        responses: {
          '200': json('Updated feedback', AdminFeedbackSchema),
          '400': problem('Invalid input'),
          ...adminErrors,
          '404': problem('Not found'),
        },
      },
    },
  };
}
