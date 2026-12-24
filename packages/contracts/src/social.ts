import { z } from 'zod';

export const FriendInviteSchema = z
  .object({
    token: z.string().describe('Goes in the invite link; shown only once'),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'FriendInvite' });

export const InviteRefusalSchema = z
  .enum(['invite_expired', 'invite_used', 'own_invite', 'you_blocked'])
  .meta({ id: 'InviteRefusal' });

export const InvitePreviewSchema = z
  .object({
    inviterName: z.string(),
    inviterEmail: z
      .string()
      .nullable()
      .describe(
        'Confirmed e-mail of who created the invite, so the invitee can check who it is; null when the viewer cannot accept it',
      ),
    expiresAt: z.iso.datetime(),
    refusal: InviteRefusalSchema.nullable().describe('Why the viewer cannot accept, if so'),
    alreadyFriends: z.boolean(),
  })
  .meta({ id: 'InvitePreview' });

export const AcceptInviteResponseSchema = z
  .object({ friendId: z.uuid() })
  .meta({ id: 'AcceptInviteResponse' });

export const FriendRequestLinkSchema = z
  .object({
    token: z.string().describe('Goes in the reusable link that asks for friendship'),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'FriendRequestLink' });

export const MyFriendRequestLinkSchema = z
  .object({
    link: FriendRequestLinkSchema.nullable().describe('null when there is no active link'),
  })
  .meta({ id: 'MyFriendRequestLink' });

export const FriendRequestLinkPreviewSchema = z
  .object({
    ownerName: z.string(),
    state: z
      .enum(['can_request', 'requested', 'already_friends', 'own_link', 'you_blocked'])
      .describe(
        'What the viewer can do; a declined request still reads "requested". "you_blocked": the viewer blocked the owner and has to unblock them first',
      ),
  })
  .meta({ id: 'FriendRequestLinkPreview' });

export const FriendRequestResultSchema = z
  .object({ state: z.enum(['requested', 'already_friends']) })
  .meta({ id: 'FriendRequestResult' });

export const FriendRequestSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    email: z.string().describe('Confirmed e-mail of who asked, so the owner can recognize them'),
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'FriendRequest' });

export const FriendRequestListSchema = z
  .object({ items: z.array(FriendRequestSchema) })
  .meta({ id: 'FriendRequestList' });

export const FriendSchema = z
  .object({ userId: z.uuid(), name: z.string(), since: z.iso.datetime() })
  .meta({ id: 'Friend' });

export const FriendListSchema = z
  .object({ items: z.array(FriendSchema) })
  .meta({ id: 'FriendList' });

export const BlockedPersonSchema = z
  .object({ userId: z.uuid(), name: z.string(), blockedAt: z.iso.datetime() })
  .meta({ id: 'BlockedPerson' });

export const BlockedPersonListSchema = z
  .object({ items: z.array(BlockedPersonSchema) })
  .meta({ id: 'BlockedPersonList' });

export const FriendWishlistSummarySchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    description: z.string().nullable(),
    itemCount: z.number().int(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'FriendWishlistSummary' });

export const FriendWishlistsSchema = z
  .object({ ownerName: z.string(), items: z.array(FriendWishlistSummarySchema) })
  .describe('Lists a friend shares with friends (visibility "friends" or "link")')
  .meta({ id: 'FriendWishlists' });

export const ReportReasonSchema = z
  .enum(['fraud', 'offensive', 'spam', 'other'])
  .meta({ id: 'ReportReason' });

export const ReportRequestSchema = z
  .object({
    reason: ReportReasonSchema,
    details: z.string().trim().max(1000).nullish(),
  })
  .meta({ id: 'ReportRequest' });

export const AdminReportSchema = z
  .object({
    id: z.uuid(),
    wishlistId: z.uuid(),
    wishlistTitle: z.string(),
    reason: ReportReasonSchema,
    details: z.string().nullable(),
    createdAt: z.iso.datetime(),
    wishlistSuspended: z.boolean(),
    storeSuggestion: z
      .object({ id: z.uuid(), url: z.string(), host: z.string() })
      .nullable()
      .describe('Set when the report is about one suggested store link (ADR-0038)'),
  })
  .meta({ id: 'AdminReport' });

export const AdminReportListSchema = z
  .object({ items: z.array(AdminReportSchema) })
  .meta({ id: 'AdminReportList' });

export const SuspendRequestSchema = z
  .object({ reason: z.string().trim().min(1).max(500) })
  .meta({ id: 'SuspendRequest' });

export type FriendInvite = z.infer<typeof FriendInviteSchema>;
export type InvitePreview = z.infer<typeof InvitePreviewSchema>;
export type InviteRefusal = z.infer<typeof InviteRefusalSchema>;
export type AcceptInviteResponse = z.infer<typeof AcceptInviteResponseSchema>;
export type FriendRequestLink = z.infer<typeof FriendRequestLinkSchema>;
export type MyFriendRequestLink = z.infer<typeof MyFriendRequestLinkSchema>;
export type FriendRequestLinkPreview = z.infer<typeof FriendRequestLinkPreviewSchema>;
export type FriendRequestResult = z.infer<typeof FriendRequestResultSchema>;
export type FriendRequest = z.infer<typeof FriendRequestSchema>;
export type FriendRequestList = z.infer<typeof FriendRequestListSchema>;
export type Friend = z.infer<typeof FriendSchema>;
export type FriendList = z.infer<typeof FriendListSchema>;
export type BlockedPerson = z.infer<typeof BlockedPersonSchema>;
export type BlockedPersonList = z.infer<typeof BlockedPersonListSchema>;
export type FriendWishlists = z.infer<typeof FriendWishlistsSchema>;
export type ReportRequest = z.infer<typeof ReportRequestSchema>;
export type AdminReportList = z.infer<typeof AdminReportListSchema>;
export type SuspendRequest = z.infer<typeof SuspendRequestSchema>;
