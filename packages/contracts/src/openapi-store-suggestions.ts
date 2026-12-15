import { type z } from 'zod';
import { ProblemSchema } from './common.js';
import { ReportRequestSchema } from './social.js';
import {
  CreateStoreSuggestionRequestSchema,
  StoreSuggestionListSchema,
  StoreSuggestionSchema,
} from './store-suggestions.js';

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
const session: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearerAuth: [] }];
const admin = [{ adminToken: [] }];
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
const errors = {
  '401': problem('Not signed in'),
  '403': problem('Only the owner and confirmed friends (friends_only)'),
  '404': problem('Not found'),
};

/** One access path: the owner's list, a friend's list, or a share link. */
function pathsFor(prefix: string, params: unknown[], name: string, tag: string) {
  return {
    [`${prefix}/store-suggestions`]: {
      get: {
        operationId: `list${name}StoreSuggestions`,
        tags: [tag],
        security: session,
        parameters: params,
        responses: {
          '200': json(
            'Suggested store links of every item, oldest first',
            StoreSuggestionListSchema,
          ),
          ...errors,
        },
      },
    },
    [`${prefix}/items/{itemId}/store-suggestions`]: {
      post: {
        operationId: `suggest${name}Store`,
        tags: [tag],
        security: session,
        description:
          'Limits: 3 per person and 10 in all per item, 20 a day per person. Nothing is fetched from the link.',
        parameters: [...params, uuidParam('itemId')],
        requestBody: body(CreateStoreSuggestionRequestSchema),
        responses: {
          '201': json('Suggested', StoreSuggestionSchema),
          '400': problem('Invalid input'),
          ...errors,
          '409': problem('This link is already suggested for the item'),
          '422': problem('Invalid link, or too many suggestions on the item'),
          '429': problem('Too many suggestions today'),
        },
      },
    },
    [`${prefix}/store-suggestions/{suggestionId}`]: {
      delete: {
        operationId: `remove${name}StoreSuggestion`,
        tags: [tag],
        security: session,
        description: 'Its author, or the list owner, may remove it.',
        parameters: [...params, uuidParam('suggestionId')],
        responses: { '204': noContent('Removed'), ...errors },
      },
    },
    [`${prefix}/store-suggestions/{suggestionId}/report`]: {
      post: {
        operationId: `report${name}StoreSuggestion`,
        tags: ['moderation'],
        security: session,
        parameters: [...params, uuidParam('suggestionId')],
        requestBody: body(ReportRequestSchema),
        responses: {
          '204': noContent('Reported'),
          ...errors,
          '409': problem('Own suggestion'),
          '429': problem('Too many reports'),
        },
      },
    },
  };
}

/** "Outras lojas" (ADR-0038). */
export function storeSuggestionPaths() {
  return {
    ...pathsFor('/v1/wishlists/{id}', [uuidParam('id')], 'Own', 'wishlists'),
    ...pathsFor('/v1/friend-wishlists/{id}', [uuidParam('id')], 'Friend', 'friends'),
    ...pathsFor('/v1/shared/{token}', [tokenParam], 'Shared', 'shared'),
    '/v1/admin/store-suggestions/{suggestionId}': {
      delete: {
        operationId: 'removeStoreSuggestionAsAdmin',
        tags: ['admin'],
        security: admin,
        parameters: [uuidParam('suggestionId')],
        responses: {
          '204': noContent('Removed, with its reports'),
          '401': problem('Missing or invalid admin token'),
          '404': problem('Not found'),
        },
      },
    },
    '/v1/admin/reports/{reportId}/resolve': {
      post: {
        operationId: 'resolveReport',
        tags: ['admin'],
        security: admin,
        description: 'Closes a report without acting on it.',
        parameters: [uuidParam('reportId')],
        responses: {
          '204': noContent('Resolved'),
          '401': problem('Missing or invalid admin token'),
          '404': problem('No such open report'),
        },
      },
    },
  };
}
