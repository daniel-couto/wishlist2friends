import { z } from 'zod';

export const GiftIdeasQuerySchema = z.object({
  maxCents: z.coerce.number().int().min(100).max(1_000_000_000),
});

export const GiftIdeaSchema = z
  .object({
    itemId: z.uuid(),
    wishlistId: z.uuid().describe('Reserve through /v1/friend-wishlists/{id}'),
    friendName: z.string(),
    listTitle: z.string(),
    title: z.string(),
    note: z.string().nullable(),
    imageProxyUrl: z.string().nullable(),
    desiredQuantity: z.number().int(),
    reservedQuantity: z.number().int(),
    price: z
      .object({
        cents: z.number().int(),
        currency: z.string(),
        url: z.string().nullable(),
        storeDomain: z.string().nullable(),
        checkedAt: z.iso
          .datetime()
          .nullable()
          .describe('When the store page was read; null for a price typed by the owner'),
      })
      .nullable()
      .describe('Cheapest known price, and where'),
  })
  .describe("An item on a friend's list that nobody has fully reserved")
  .meta({ id: 'GiftIdea' });

export const GiftIdeaListSchema = z
  .object({ items: z.array(GiftIdeaSchema) })
  .meta({ id: 'GiftIdeaList' });

export const PriceDropSchema = GiftIdeaSchema.extend({
  fromCents: z.number().int().describe('Cheapest price a week before'),
  mine: z.boolean().describe('Reserved by the viewer and not bought yet'),
}).meta({ id: 'PriceDrop' });

export const PriceDropListSchema = z
  .object({ items: z.array(PriceDropSchema) })
  .meta({ id: 'PriceDropList' });

export const GiftNoticesSchema = z
  .object({
    priceDrops: z.boolean().describe("E-mail when an item on a friend's list gets cheaper"),
  })
  .describe('E-mails about giving. Off until the person turns them on')
  .meta({ id: 'GiftNotices' });

export type PriceDrop = z.infer<typeof PriceDropSchema>;
export type PriceDropList = z.infer<typeof PriceDropListSchema>;
export type GiftNotices = z.infer<typeof GiftNoticesSchema>;
export type GiftIdeasQuery = z.infer<typeof GiftIdeasQuerySchema>;
export type GiftIdea = z.infer<typeof GiftIdeaSchema>;
export type GiftIdeaList = z.infer<typeof GiftIdeaListSchema>;
