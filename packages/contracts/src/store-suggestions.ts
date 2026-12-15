import { z } from 'zod';

/** "Outras lojas" (ADR-0038): other places to buy an item, suggested by friends or the owner. */
export const StoreSuggestionSchema = z
  .object({
    id: z.uuid(),
    itemId: z.uuid(),
    url: z.string(),
    host: z
      .string()
      .describe('Host name of the link, without "www." (punycode for internationalized names)'),
    priceCents: z
      .number()
      .int()
      .nullable()
      .describe('Price in BRL cents typed by whoever suggested it; never checked by the app'),
    suggestedByName: z.string(),
    createdAt: z.iso.datetime().describe('When it was suggested ("visto em")'),
    mine: z.boolean().describe('The viewer suggested it'),
    canRemove: z.boolean().describe('The viewer suggested it or owns the list'),
  })
  .meta({ id: 'StoreSuggestion' });

export const StoreSuggestionListSchema = z
  .object({ items: z.array(StoreSuggestionSchema) })
  .meta({ id: 'StoreSuggestionList' });

export const CreateStoreSuggestionRequestSchema = z
  .object({
    url: z.string().trim().min(1).max(2048).describe('http or https link to a named host'),
    priceCents: z.number().int().min(0).max(1_000_000_000).nullish(),
  })
  .meta({ id: 'CreateStoreSuggestionRequest' });

export type StoreSuggestion = z.infer<typeof StoreSuggestionSchema>;
export type StoreSuggestionList = z.infer<typeof StoreSuggestionListSchema>;
export type CreateStoreSuggestionRequest = z.infer<typeof CreateStoreSuggestionRequestSchema>;
