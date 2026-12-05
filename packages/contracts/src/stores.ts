import { z } from 'zod';

/**
 * Store = a retailer domain (e.g. "mercadolivre.com.br") and how we may collect data from it.
 * `collectionPolicy` lets the maintainer switch collection off for a domain without a deploy.
 */
export const CollectionPolicySchema = z
  .enum(['api', 'structured_data', 'disabled'])
  .meta({ id: 'CollectionPolicy' });

export const StoreSchema = z
  .object({
    id: z.uuid(),
    domain: z.string().describe('Registrable domain, lower case, without "www."'),
    name: z.string(),
    collectionPolicy: CollectionPolicySchema,
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Store' });

export const RegisterStoreRequestSchema = z
  .object({
    domain: z.string().min(3).max(253),
    name: z.string().trim().min(1).max(100),
    collectionPolicy: CollectionPolicySchema.default('structured_data'),
  })
  .meta({ id: 'RegisterStoreRequest' });

export const StoreListSchema = z.object({ items: z.array(StoreSchema) }).meta({ id: 'StoreList' });

export type Store = z.infer<typeof StoreSchema>;
export type RegisterStoreRequest = z.infer<typeof RegisterStoreRequestSchema>;
export type StoreList = z.infer<typeof StoreListSchema>;
