import { z } from 'zod';

export const VisibilitySchema = z
  .enum(['private', 'friends', 'link'])
  .describe(
    'private: only the owner; friends: accepted friends; link: friends and anyone with the share link',
  )
  .meta({ id: 'Visibility' });

export const PrioritySchema = z.enum(['low', 'medium', 'high']).meta({ id: 'Priority' });
export const AvailabilitySchema = z
  .enum(['in_stock', 'out_of_stock', 'preorder', 'unknown'])
  .meta({ id: 'Availability' });
export const ExtractionSourceSchema = z
  .enum(['store_api', 'json_ld', 'open_graph', 'html_meta', 'manual'])
  .meta({ id: 'ExtractionSource' });

const httpUrl = z.url({ protocol: /^https?$/ }).max(2048);
const currency = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe('ISO 4217');

export const WishlistSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    description: z.string().nullable(),
    visibility: VisibilitySchema,
    shareToken: z.string().nullable().describe('Present when visibility is "link"'),
    allowIndexing: z.boolean().describe('Search engines may index the public page (default false)'),
    revealReservationsToOwner: z
      .boolean()
      .describe('Owner sees how many units were reserved (never by whom)'),
    itemCount: z.number().int(),
    suspended: z
      .boolean()
      .describe('Hidden from friends and the share link by moderation after a report'),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Wishlist' });

export const CreateWishlistRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
    visibility: VisibilitySchema.default('private'),
  })
  .meta({ id: 'CreateWishlistRequest' });

export const UpdateWishlistRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    visibility: VisibilitySchema.optional(),
    allowIndexing: z.boolean().optional(),
    revealReservationsToOwner: z.boolean().optional(),
  })
  .meta({ id: 'UpdateWishlistRequest' });

const itemFields = {
  title: z.string().trim().min(1).max(200),
  url: httpUrl.nullable(),
  imageUrl: httpUrl.nullable(),
  priceCents: z.number().int().min(0).max(1_000_000_000).nullable(),
  currency: currency.nullable(),
  brand: z.string().trim().max(100).nullable(),
  gtin: z.string().trim().max(14).nullable(),
  mpn: z.string().trim().max(100).nullable(),
  sku: z.string().trim().max(100).nullable(),
  priority: PrioritySchema,
  desiredQuantity: z.number().int().min(1).max(99),
  note: z.string().trim().max(500).nullable().describe('Color, size, voltage...'),
};

export const MatchMethodSchema = z
  .enum(['gtin', 'brand_mpn', 'same_url', 'user_confirmed', 'new_product'])
  .describe('How the item was tied to the global catalog')
  .meta({ id: 'MatchMethod' });

export const OfferSummarySchema = z
  .object({
    offerId: z.uuid(),
    storeDomain: z.string(),
    url: z.string(),
    priceCents: z.number().int().nullable(),
    currency: z.string().nullable(),
    availability: AvailabilitySchema,
    monitored: z
      .boolean()
      .describe('false when the store refused automated reading; the price is the last known one'),
    lastCheckedAt: z.iso.datetime().nullable(),
  })
  .describe('A known offer of the same product. Prices may have changed since lastCheckedAt.')
  .meta({ id: 'OfferSummary' });

const priceAlert = z
  .number()
  .int()
  .min(1)
  .max(1_000_000_000)
  .nullable()
  .describe('E-mail the owner when an offer costs at most this much (item currency, cents)');

export const WishlistItemSchema = z
  .object({
    id: z.uuid(),
    wishlistId: z.uuid(),
    ...itemFields,
    imageProxyUrl: z
      .string()
      .nullable()
      .describe('Same-origin URL for the image, served through the api proxy'),
    storeDomain: z.string().nullable(),
    priceSource: ExtractionSourceSchema.nullable(),
    priceCapturedAt: z.iso.datetime().nullable(),
    offerId: z.uuid().nullable().describe('Catalog offer for the item URL (null without a link)'),
    matchMethod: MatchMethodSchema.nullable(),
    priceAlertBelowCents: priceAlert,
    position: z.number().int(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'WishlistItem' });

export const AddItemRequestSchema = z
  .object({
    title: itemFields.title,
    url: itemFields.url.optional(),
    imageUrl: itemFields.imageUrl.optional(),
    priceCents: itemFields.priceCents.optional(),
    currency: itemFields.currency.optional(),
    brand: itemFields.brand.optional(),
    gtin: itemFields.gtin.optional(),
    mpn: itemFields.mpn.optional(),
    sku: itemFields.sku.optional(),
    priority: PrioritySchema.default('medium'),
    desiredQuantity: itemFields.desiredQuantity.default(1),
    note: itemFields.note.optional(),
    priceSource: ExtractionSourceSchema.optional().describe(
      'Where the price came from; "manual" when typed by the user',
    ),
    confirmedProductId: z
      .uuid()
      .nullable()
      .optional()
      .describe('Catalog product the user confirmed from a "is it this one?" suggestion'),
    priceAlertBelowCents: priceAlert.optional(),
  })
  .refine((v) => v.priceCents == null || v.currency != null, {
    path: ['currency'],
    message: 'currency is required with a price',
  })
  .meta({ id: 'AddItemRequest' });

export const UpdateItemRequestSchema = z
  .object({
    title: itemFields.title.optional(),
    url: itemFields.url.optional(),
    imageUrl: itemFields.imageUrl.optional(),
    priceCents: itemFields.priceCents.optional(),
    currency: itemFields.currency.optional(),
    brand: itemFields.brand.optional(),
    gtin: itemFields.gtin.optional(),
    mpn: itemFields.mpn.optional(),
    sku: itemFields.sku.optional(),
    priority: PrioritySchema.optional(),
    desiredQuantity: itemFields.desiredQuantity.optional(),
    note: itemFields.note.optional(),
    priceAlertBelowCents: priceAlert.optional(),
  })
  .meta({ id: 'UpdateItemRequest' });

export const WishlistDetailSchema = z
  .object({
    wishlist: WishlistSchema,
    items: z.array(
      WishlistItemSchema.extend({
        reservedQuantity: z.number().int().nullable(),
        offers: z.array(OfferSummarySchema),
      }),
    ),
  })
  .describe('Owner view. reservedQuantity is null unless revealReservationsToOwner is true.')
  .meta({ id: 'WishlistDetail' });

export const WishlistListSchema = z
  .object({ items: z.array(WishlistSchema) })
  .meta({ id: 'WishlistList' });

export const SharedItemSchema = WishlistItemSchema.omit({
  wishlistId: true,
  priceAlertBelowCents: true,
  matchMethod: true,
})
  .extend({
    offers: z.array(OfferSummarySchema).describe('Best known offers, cheapest first'),
    reservedQuantity: z.number().int().describe('Units reserved by everyone'),
    myReservedQuantity: z
      .number()
      .int()
      .describe('Units reserved by the viewer (0 when anonymous)'),
  })
  .meta({ id: 'SharedItem' });

export const SharedWishlistSchema = z
  .object({
    title: z.string(),
    description: z.string().nullable(),
    ownerName: z.string(),
    allowIndexing: z.boolean(),
    viewerIsOwner: z.boolean(),
    items: z.array(SharedItemSchema),
  })
  .describe(
    'Friend view of a shared list. When the viewer is the owner, reservation numbers are hidden (zeros).',
  )
  .meta({ id: 'SharedWishlist' });

export const ReserveRequestSchema = z
  .object({ quantity: z.number().int().min(1).max(99).default(1) })
  .meta({ id: 'ReserveRequest' });

export const ExtractRequestSchema = z
  .object({ url: z.string().trim().min(1).max(2048) })
  .meta({ id: 'ExtractRequest' });

const field = <T extends z.ZodType>(schema: T) =>
  z.object({ value: schema, source: ExtractionSourceSchema }).nullable();

export const ProductPreviewSchema = z
  .object({
    url: z.string(),
    storeDomain: z.string(),
    extractedAt: z.iso.datetime(),
    title: field(z.string()),
    imageUrl: field(z.string()),
    imageProxyUrl: z.string().nullable(),
    brand: field(z.string()),
    priceCents: field(z.number().int()),
    currency: field(z.string()),
    availability: field(AvailabilitySchema),
    gtin: field(z.string()),
    mpn: field(z.string()),
    sku: field(z.string()),
    catalogMatch: z
      .object({
        productId: z.uuid(),
        title: z.string(),
        imageProxyUrl: z.string().nullable(),
        method: z.enum(['gtin', 'brand_mpn', 'same_url', 'title_similarity']),
        confidence: z.number().min(0).max(1),
        needsConfirmation: z
          .boolean()
          .describe('true for title similarity: ask "is it this one?" and send confirmedProductId'),
      })
      .nullable(),
  })
  .describe('Facts read from the page. The user reviews and edits them before adding the item.')
  .meta({ id: 'ProductPreview' });

export const ProductSearchRequestSchema = z
  .object({ query: z.string().trim().min(2).max(100) })
  .meta({ id: 'ProductSearchRequest' });

export const ProductSuggestionSchema = z
  .object({
    productId: z.uuid(),
    title: z.string(),
    brand: z.string().nullable(),
    imageUrl: z.string().nullable(),
    imageProxyUrl: z.string().nullable(),
    url: z.string().describe('Store page to read again (POST /v1/extract) when picked'),
    storeDomain: z.string(),
  })
  .describe('A catalog product read from a store page. Never says who added it.')
  .meta({ id: 'ProductSuggestion' });

export const ProductSearchResultSchema = z
  .object({ items: z.array(ProductSuggestionSchema) })
  .meta({ id: 'ProductSearchResult' });

export const PriceHistorySchema = z
  .object({
    offer: OfferSummarySchema,
    points: z.array(
      z.object({
        priceCents: z.number().int(),
        currency: z.string(),
        availability: AvailabilitySchema,
        capturedAt: z.iso.datetime(),
      }),
    ),
  })
  .describe('Price changes of one offer over the last 180 days, oldest first')
  .meta({ id: 'PriceHistory' });

export const MergeProductsRequestSchema = z
  .object({ intoProductId: z.uuid() })
  .meta({ id: 'MergeProductsRequest' });

export const ProductRefSchema = z.object({ productId: z.uuid() }).meta({ id: 'ProductRef' });

export type Wishlist = z.infer<typeof WishlistSchema>;
export type CreateWishlistRequest = z.infer<typeof CreateWishlistRequestSchema>;
export type UpdateWishlistRequest = z.infer<typeof UpdateWishlistRequestSchema>;
export type WishlistItem = z.infer<typeof WishlistItemSchema>;
export type AddItemRequest = z.infer<typeof AddItemRequestSchema>;
export type UpdateItemRequest = z.infer<typeof UpdateItemRequestSchema>;
export type WishlistDetail = z.infer<typeof WishlistDetailSchema>;
export type WishlistList = z.infer<typeof WishlistListSchema>;
export type SharedItem = z.infer<typeof SharedItemSchema>;
export type SharedWishlist = z.infer<typeof SharedWishlistSchema>;
export type ReserveRequest = z.infer<typeof ReserveRequestSchema>;
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
export type ProductPreview = z.infer<typeof ProductPreviewSchema>;
export type Visibility = z.infer<typeof VisibilitySchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type Availability = z.infer<typeof AvailabilitySchema>;
export type ExtractionSource = z.infer<typeof ExtractionSourceSchema>;
export type OfferSummary = z.infer<typeof OfferSummarySchema>;
export type MatchMethod = z.infer<typeof MatchMethodSchema>;
export type ProductSearchRequest = z.infer<typeof ProductSearchRequestSchema>;
export type ProductSuggestion = z.infer<typeof ProductSuggestionSchema>;
export type ProductSearchResult = z.infer<typeof ProductSearchResultSchema>;
export type PriceHistory = z.infer<typeof PriceHistorySchema>;
export type MergeProductsRequest = z.infer<typeof MergeProductsRequestSchema>;
export type ProductRef = z.infer<typeof ProductRefSchema>;
