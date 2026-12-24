import { type z } from 'zod';
import { ProblemSchema } from './common.js';
import {
  AcceptSafetyBriefingRequestSchema,
  CreatePoolRequestSchema,
  DeclareContributionRequestSchema,
  ContributionSchema,
  MyPaymentDetailsSchema,
  OwnerPoolListSchema,
  OwnerPoolSchema,
  PaymentDetailsRequestSchema,
  PoolViewListSchema,
  SafetyBriefingAcceptanceSchema,
  SafetyBriefingSchema,
  UpdatePoolRequestSchema,
} from './pools.js';
import {
  AcceptInviteResponseSchema,
  AdminReportListSchema,
  BlockedPersonListSchema,
  FriendInviteSchema,
  FriendListSchema,
  FriendRequestLinkPreviewSchema,
  FriendRequestLinkSchema,
  FriendRequestListSchema,
  FriendRequestResultSchema,
  FriendWishlistsSchema,
  InvitePreviewSchema,
  MyFriendRequestLinkSchema,
  ReportRequestSchema,
  SuspendRequestSchema,
} from './social.js';
import {
  MobileConfigSchema,
  MobileGoogleSignInRequestSchema,
  MobileRefreshRequestSchema,
  MobileSignInRequestSchema,
  MobileTokenPairSchema,
} from './mobile.js';
import { ReserveRequestSchema, SharedWishlistSchema } from './wishlists.js';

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
const authErrors = { '401': problem('Not signed in') };
const adminErrors = { '401': problem('Missing or invalid admin token') };

/** Friendships, friend access to lists, reports and moderation (Phase 3). */
export function socialPaths() {
  return {
    '/v1/friends': {
      get: {
        operationId: 'listFriends',
        tags: ['friends'],
        security: session,
        responses: { '200': json('My friends', FriendListSchema), ...authErrors },
      },
    },
    '/v1/friends/invites': {
      post: {
        operationId: 'createFriendInvite',
        tags: ['friends'],
        security: session,
        responses: {
          '201': json('Single-use invite, valid for 7 days', FriendInviteSchema),
          ...authErrors,
          '429': problem('Too many invites'),
        },
      },
    },
    '/v1/friends/invites/{token}': {
      get: {
        operationId: 'previewFriendInvite',
        tags: ['friends'],
        security: session,
        parameters: [tokenParam],
        responses: {
          '200': json('Who invited you', InvitePreviewSchema),
          ...authErrors,
          '404': problem('Unknown invite'),
        },
      },
    },
    '/v1/friends/invites/{token}/accept': {
      post: {
        operationId: 'acceptFriendInvite',
        tags: ['friends'],
        security: session,
        parameters: [tokenParam],
        responses: {
          '200': json('Now friends', AcceptInviteResponseSchema),
          ...authErrors,
          '404': problem('Unknown invite'),
          '409': problem('Expired, already used, your own invite, or you blocked the inviter'),
        },
      },
    },
    '/v1/friends/request-link': {
      get: {
        operationId: 'getMyFriendRequestLink',
        tags: ['friends'],
        security: session,
        responses: {
          '200': json('My active link, if any', MyFriendRequestLinkSchema),
          ...authErrors,
        },
      },
      post: {
        operationId: 'createFriendRequestLink',
        tags: ['friends'],
        security: session,
        responses: {
          '201': json(
            'Reusable link, valid for 30 days; the previous one stops working',
            FriendRequestLinkSchema,
          ),
          ...authErrors,
          '429': problem('Too many links'),
        },
      },
      delete: {
        operationId: 'deleteFriendRequestLink',
        tags: ['friends'],
        security: session,
        responses: { '204': noContent('Turned off; received requests stay'), ...authErrors },
      },
    },
    '/v1/friends/request-links/{token}': {
      get: {
        operationId: 'previewFriendRequestLink',
        tags: ['friends'],
        security: session,
        parameters: [tokenParam],
        responses: {
          '200': json('Whose link it is', FriendRequestLinkPreviewSchema),
          ...authErrors,
          '404': problem('Unknown, expired or turned off'),
        },
      },
    },
    '/v1/friends/request-links/{token}/requests': {
      post: {
        operationId: 'sendFriendRequest',
        tags: ['friends'],
        security: session,
        parameters: [tokenParam],
        responses: {
          '200': json('Waiting for approval (or already friends)', FriendRequestResultSchema),
          ...authErrors,
          '404': problem('Unknown, expired or turned off'),
          '409': problem('Your own link, too many requests waiting, or you blocked the owner'),
          '429': problem('Too many requests sent today'),
        },
      },
    },
    '/v1/friends/requests': {
      get: {
        operationId: 'listFriendRequests',
        tags: ['friends'],
        security: session,
        responses: { '200': json('Waiting for my answer', FriendRequestListSchema), ...authErrors },
      },
    },
    '/v1/friends/requests/{id}/approve': {
      post: {
        operationId: 'approveFriendRequest',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '200': json('Now friends', AcceptInviteResponseSchema),
          ...authErrors,
          '404': problem('Not waiting for my answer'),
        },
      },
    },
    '/v1/friends/requests/{id}/decline': {
      post: {
        operationId: 'declineFriendRequest',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '204': noContent('Declined; the requester is not told'),
          ...authErrors,
          '404': problem('Not waiting for my answer'),
        },
      },
    },
    '/v1/friends/requests/{id}/block': {
      post: {
        operationId: 'blockFriendRequester',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '204': noContent('Blocked who asked; they are not told'),
          ...authErrors,
          '404': problem('Not waiting for my answer'),
        },
      },
    },
    '/v1/friends/blocks': {
      get: {
        operationId: 'listBlockedPeople',
        tags: ['friends'],
        security: session,
        responses: { '200': json('People I blocked', BlockedPersonListSchema), ...authErrors },
      },
    },
    '/v1/friends/blocks/{userId}': {
      delete: {
        operationId: 'unblockPerson',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('userId')],
        responses: {
          '204': noContent('Unblocked (or was not blocked); does not make you friends again'),
          ...authErrors,
        },
      },
    },
    '/v1/friends/{userId}/block': {
      post: {
        operationId: 'blockFriend',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('userId')],
        responses: {
          '204': noContent('Blocked and no longer friends; they are not told'),
          ...authErrors,
          '404': problem('Not a friend'),
        },
      },
    },
    '/v1/friends/{userId}': {
      delete: {
        operationId: 'removeFriend',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('userId')],
        responses: { '204': noContent('Removed (or were not friends)'), ...authErrors },
      },
    },
    '/v1/friends/{userId}/wishlists': {
      get: {
        operationId: 'listFriendWishlists',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('userId')],
        responses: {
          '200': json('Lists shared with friends', FriendWishlistsSchema),
          ...authErrors,
          '404': problem('Not a friend'),
        },
      },
    },
    '/v1/friend-wishlists/{id}': {
      get: {
        operationId: 'getFriendWishlist',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '200': json('Friend view', SharedWishlistSchema),
          ...authErrors,
          '404': problem('Not found or not shared with you'),
        },
      },
    },
    '/v1/friend-wishlists/{id}/items/{itemId}/reservation': {
      put: {
        operationId: 'reserveFriendItem',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id'), uuidParam('itemId')],
        requestBody: body(ReserveRequestSchema),
        responses: {
          '204': noContent('Reserved'),
          ...authErrors,
          '404': problem('Not found'),
          '409': problem('Already reserved by others'),
        },
      },
      delete: {
        operationId: 'cancelFriendReservation',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id'), uuidParam('itemId')],
        responses: { '204': noContent('Cancelled'), ...authErrors, '404': problem('Not found') },
      },
    },
    '/v1/friend-wishlists/{id}/report': {
      post: {
        operationId: 'reportFriendWishlist',
        tags: ['moderation'],
        security: session,
        parameters: [uuidParam('id')],
        requestBody: body(ReportRequestSchema),
        responses: {
          '204': noContent('Reported'),
          ...authErrors,
          '404': problem('Not found'),
          '429': problem('Too many reports'),
        },
      },
    },
    '/v1/shared/{token}/report': {
      post: {
        operationId: 'reportSharedWishlist',
        tags: ['moderation'],
        security: session,
        parameters: [tokenParam],
        requestBody: body(ReportRequestSchema),
        responses: {
          '204': noContent('Reported'),
          ...authErrors,
          '404': problem('Not found'),
          '429': problem('Too many reports'),
        },
      },
    },
    '/v1/admin/reports': {
      get: {
        operationId: 'listOpenReports',
        tags: ['admin'],
        security: admin,
        responses: {
          '200': json('Open reports, newest first', AdminReportListSchema),
          ...adminErrors,
        },
      },
    },
    '/v1/admin/wishlists/{id}/suspend': {
      post: {
        operationId: 'suspendWishlist',
        tags: ['admin'],
        security: admin,
        parameters: [uuidParam('id')],
        requestBody: body(SuspendRequestSchema),
        responses: {
          '204': noContent('Suspended; its open reports are resolved'),
          ...adminErrors,
          '404': problem('Unknown list'),
        },
      },
    },
    '/v1/admin/wishlists/{id}/unsuspend': {
      post: {
        operationId: 'unsuspendWishlist',
        tags: ['admin'],
        security: admin,
        parameters: [uuidParam('id')],
        responses: {
          '204': noContent('Visible again'),
          ...adminErrors,
          '404': problem('Unknown list'),
        },
      },
    },
  };
}

const contributionErrors = {
  ...authErrors,
  '404': problem('Not found'),
  '403': problem('Not a confirmed friend of the owner, or the safety briefing is due'),
  '409': problem('Pool closed, or own pool'),
  '429': problem('Too many declarations'),
};

const roleParam = {
  in: 'path' as const,
  name: 'role',
  required: true,
  description: 'owner or contributor (SafetyBriefingRole)',
  schema: { type: 'string' as const },
};

/** Pix details and pools ("vaquinhas"); the app never moves money (Phase 3, ADR-0024). */
export function poolPaths() {
  return {
    '/v1/me/payment-details': {
      get: {
        operationId: 'getMyPaymentDetails',
        tags: ['pools'],
        security: session,
        responses: {
          '200': json('My Pix details and change history', MyPaymentDetailsSchema),
          ...authErrors,
        },
      },
      put: {
        operationId: 'setMyPaymentDetails',
        tags: ['pools'],
        security: session,
        requestBody: body(PaymentDetailsRequestSchema),
        responses: {
          '200': json('Saved; an e-mail tells the owner', MyPaymentDetailsSchema),
          '400': problem('Invalid key'),
          ...authErrors,
          '403': problem('reauth_required: sign in again first'),
        },
      },
      delete: {
        operationId: 'removeMyPaymentDetails',
        tags: ['pools'],
        security: session,
        responses: { '204': noContent('Removed at once'), ...authErrors },
      },
    },
    '/v1/safety-briefings/{role}': {
      get: {
        operationId: 'getSafetyBriefing',
        tags: ['pools'],
        security: session,
        parameters: [roleParam],
        responses: {
          '200': json('Current briefing and whether I accepted it', SafetyBriefingSchema),
          ...authErrors,
          '404': problem('Unknown role'),
        },
      },
    },
    '/v1/safety-briefings/{role}/acceptance': {
      post: {
        operationId: 'acceptSafetyBriefing',
        tags: ['pools'],
        security: session,
        parameters: [roleParam],
        requestBody: body(AcceptSafetyBriefingRequestSchema),
        responses: {
          '200': json('Recorded with the date and version', SafetyBriefingAcceptanceSchema),
          ...authErrors,
          '404': problem('Unknown role'),
          '409': problem('The briefing changed: load it again (type briefing_outdated)'),
          '422': problem('Wrong quiz answer (type wrong_answer)'),
        },
      },
    },
    '/v1/wishlists/{id}/pools': {
      get: {
        operationId: 'listMyPools',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '200': json('Pools of my list', OwnerPoolListSchema),
          ...authErrors,
          '404': problem('Not found'),
        },
      },
    },
    '/v1/wishlists/{id}/items/{itemId}/pool': {
      post: {
        operationId: 'createPool',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('id'), uuidParam('itemId')],
        requestBody: body(CreatePoolRequestSchema),
        responses: {
          '201': json('Created', OwnerPoolSchema),
          ...authErrors,
          '403': problem('The owner safety briefing is due (type safety_briefing_required)'),
          '404': problem('Not found'),
          '409': problem('Pool exists, or Pix details missing'),
        },
      },
    },
    '/v1/pools/{poolId}': {
      patch: {
        operationId: 'updatePool',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('poolId')],
        requestBody: body(UpdatePoolRequestSchema),
        responses: {
          '200': json('Updated', OwnerPoolSchema),
          ...authErrors,
          '404': problem('Not found'),
        },
      },
    },
    '/v1/pools/{poolId}/contributions/{contributionId}': {
      delete: {
        operationId: 'withdrawContribution',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('poolId'), uuidParam('contributionId')],
        responses: {
          '204': noContent('Withdrawn'),
          ...authErrors,
          '404': problem('Not found'),
          '409': problem('Already confirmed by the owner'),
        },
      },
    },
    '/v1/pools/{poolId}/contributions/{contributionId}/confirm': {
      post: {
        operationId: 'confirmContribution',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('poolId'), uuidParam('contributionId')],
        responses: {
          '200': json('Updated pool', OwnerPoolSchema),
          ...authErrors,
          '404': problem('Not found'),
        },
      },
    },
    '/v1/pools/{poolId}/contributions/{contributionId}/reject': {
      post: {
        operationId: 'rejectContribution',
        tags: ['pools'],
        security: session,
        parameters: [uuidParam('poolId'), uuidParam('contributionId')],
        responses: {
          '200': json('Updated pool', OwnerPoolSchema),
          ...authErrors,
          '404': problem('Not found'),
        },
      },
    },
    '/v1/shared/{token}/pools': {
      get: {
        operationId: 'listSharedPools',
        tags: ['shared'],
        parameters: [tokenParam],
        responses: {
          '200': json('Pools of the list', PoolViewListSchema),
          '404': problem('Not found'),
        },
      },
    },
    '/v1/shared/{token}/pools/{poolId}/contributions': {
      post: {
        operationId: 'declareSharedContribution',
        tags: ['shared'],
        security: session,
        parameters: [tokenParam, uuidParam('poolId')],
        requestBody: body(DeclareContributionRequestSchema),
        responses: { '201': json('Declared', ContributionSchema), ...contributionErrors },
      },
    },
    '/v1/friend-wishlists/{id}/pools': {
      get: {
        operationId: 'listFriendPools',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id')],
        responses: {
          '200': json('Pools of the list', PoolViewListSchema),
          ...authErrors,
          '404': problem('Not found'),
        },
      },
    },
    '/v1/friend-wishlists/{id}/pools/{poolId}/contributions': {
      post: {
        operationId: 'declareFriendContribution',
        tags: ['friends'],
        security: session,
        parameters: [uuidParam('id'), uuidParam('poolId')],
        requestBody: body(DeclareContributionRequestSchema),
        responses: { '201': json('Declared', ContributionSchema), ...contributionErrors },
      },
    },
  };
}

/** Token flow for the Android app (Phase 4, ADR-0025). */
export function mobilePaths() {
  return {
    '/v1/mobile/sign-in': {
      post: {
        operationId: 'mobileSignIn',
        tags: ['mobile'],
        requestBody: body(MobileSignInRequestSchema),
        responses: {
          '200': json('Signed in', MobileTokenPairSchema),
          '401': problem('Wrong e-mail or password'),
          '403': problem('E-mail not verified'),
          '429': problem('Too many attempts'),
        },
      },
    },
    '/v1/mobile/config': {
      get: {
        operationId: 'getMobileConfig',
        tags: ['mobile'],
        responses: {
          '200': json('What the sign-in screen offers on this server', MobileConfigSchema),
        },
      },
    },
    '/v1/mobile/google-sign-in': {
      post: {
        operationId: 'mobileGoogleSignIn',
        tags: ['mobile'],
        requestBody: body(MobileGoogleSignInRequestSchema),
        responses: {
          '200': json('Signed in; the first time, the account is created', MobileTokenPairSchema),
          '401': problem('Google token refused'),
          '403': problem(
            'account_not_linked: an unconfirmed account has this e-mail; EMAIL_NOT_VERIFIED: Google did not verify it',
          ),
          '404': problem('Google sign-in is off for the app'),
          '429': problem('Too many attempts'),
        },
      },
    },
    '/v1/mobile/token': {
      post: {
        operationId: 'mobileRefresh',
        tags: ['mobile'],
        requestBody: body(MobileRefreshRequestSchema),
        responses: {
          '200': json('New pair; the old refresh token is spent', MobileTokenPairSchema),
          '401': problem('Invalid, expired or reused refresh token: sign in again'),
        },
      },
    },
    '/v1/mobile/sign-out': {
      post: {
        operationId: 'mobileSignOut',
        tags: ['mobile'],
        requestBody: body(MobileRefreshRequestSchema),
        responses: { '204': noContent('Signed out on this device') },
      },
    },
  };
}
