import { z } from 'zod';
import { ExtractionSourceSchema } from './wishlists.js';

export const ReservedGiftSchema = z
  .object({
    title: z.string(),
    listTitle: z.string(),
    friendWishlistId: z
      .uuid()
      .nullable()
      .describe('Open the list through friendship (GET /v1/friend-wishlists/{id})'),
    shareToken: z
      .string()
      .nullable()
      .describe('Open the list through its share link, when the owner is not a friend'),
    url: z.string().nullable(),
    imageProxyUrl: z.string().nullable(),
    note: z.string().nullable(),
    priceCents: z.number().int().nullable(),
    currency: z.string().nullable(),
    priceSource: ExtractionSourceSchema.nullable(),
    priceCapturedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'ReservedGift' });

export const MyReservationSchema = z
  .object({
    itemId: z.uuid(),
    ownerName: z.string(),
    quantity: z.number().int(),
    purchasedAt: z.iso
      .datetime()
      .nullable()
      .describe('Marked by this person; never shown to anyone else'),
    reservedAt: z.iso.datetime(),
    gift: ReservedGiftSchema.nullable().describe(
      'null when this person can no longer see the list (hidden, suspended or friendship ended)',
    ),
  })
  .meta({ id: 'MyReservation' });

export const RemovedReservationSchema = z
  .object({
    id: z.uuid(),
    ownerName: z.string(),
    itemTitle: z.string(),
    purchased: z.boolean(),
    removedAt: z.iso.datetime(),
  })
  .describe('An item this person had reserved and the owner deleted. Kept for 30 days.')
  .meta({ id: 'RemovedReservation' });

export const MyReservationListSchema = z
  .object({
    items: z.array(MyReservationSchema).describe('Newest first'),
    removed: z.array(RemovedReservationSchema).describe('Newest first'),
  })
  .meta({ id: 'MyReservationList' });

export const SetPurchasedRequestSchema = z
  .object({ purchased: z.boolean() })
  .meta({ id: 'SetPurchasedRequest' });

export type ReservedGift = z.infer<typeof ReservedGiftSchema>;
export type MyReservation = z.infer<typeof MyReservationSchema>;
export type RemovedReservation = z.infer<typeof RemovedReservationSchema>;
export type MyReservationList = z.infer<typeof MyReservationListSchema>;
export type SetPurchasedRequest = z.infer<typeof SetPurchasedRequestSchema>;
