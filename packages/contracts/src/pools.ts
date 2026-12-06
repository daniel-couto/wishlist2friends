import { z } from 'zod';

export const PixKeyTypeSchema = z
  .enum(['random', 'email', 'phone', 'cpf', 'cnpj'])
  .describe('A random key is recommended: it does not expose CPF, phone or e-mail')
  .meta({ id: 'PixKeyType' });

const cents = z.number().int().min(1).max(10_000_000);

export const PaymentDetailsRequestSchema = z
  .object({
    keyType: PixKeyTypeSchema.describe(
      'New details accept only random and cnpj keys (pix_key_type_not_accepted otherwise): a CPF, phone or e-mail key would be shown to everyone who sees the pool',
    ),
    key: z.string().trim().min(1).max(120),
    beneficiaryName: z.string().trim().min(1).max(60),
    city: z.string().trim().min(1).max(60),
  })
  .meta({ id: 'PaymentDetailsRequest' });

export const PaymentDetailsSchema = z
  .object({
    keyType: PixKeyTypeSchema,
    key: z.string(),
    beneficiaryName: z.string(),
    city: z.string(),
    updatedAt: z.iso.datetime(),
    keyChangedAt: z.iso.datetime().nullable().describe('Last time the key replaced another one'),
  })
  .meta({ id: 'PaymentDetails' });

export const PaymentDetailsChangeSchema = z
  .object({
    changedAt: z.iso.datetime(),
    action: z.enum(['set', 'removed']),
    keyType: PixKeyTypeSchema,
    maskedKey: z.string(),
  })
  .meta({ id: 'PaymentDetailsChange' });

export const MyPaymentDetailsSchema = z
  .object({
    details: PaymentDetailsSchema.nullable(),
    history: z.array(PaymentDetailsChangeSchema).describe('Newest first'),
    reauthWindowMinutes: z.number().int().describe('Changing details needs a sign-in this recent'),
  })
  .meta({ id: 'MyPaymentDetails' });

export const PoolStatusSchema = z.enum(['open', 'closed']).meta({ id: 'PoolStatus' });
export const ContributionStatusSchema = z
  .enum(['declared', 'confirmed', 'rejected'])
  .meta({ id: 'ContributionStatus' });

export const CreatePoolRequestSchema = z
  .object({ targetCents: cents })
  .meta({ id: 'CreatePoolRequest' });

export const UpdatePoolRequestSchema = z
  .object({ status: PoolStatusSchema.optional(), targetCents: cents.optional() })
  .meta({ id: 'UpdatePoolRequest' });

export const DeclareContributionRequestSchema = z
  .object({
    amountCents: cents,
    message: z.string().trim().max(280).nullish(),
    anonymous: z.boolean().default(false),
  })
  .meta({ id: 'DeclareContributionRequest' });

export const ContributionSchema = z
  .object({
    id: z.uuid(),
    contributorName: z
      .string()
      .nullable()
      .describe('Null when the contributor chose anonymity or deleted the account'),
    amountCents: z.number().int(),
    message: z.string().nullable(),
    anonymous: z.boolean(),
    status: ContributionStatusSchema,
    declaredAt: z.iso.datetime(),
    decidedAt: z.iso.datetime().nullable(),
    mine: z.boolean(),
  })
  .meta({ id: 'Contribution' });

const poolBase = {
  id: z.uuid(),
  itemId: z.uuid(),
  targetCents: z.number().int(),
  currency: z.literal('BRL'),
  status: PoolStatusSchema,
  declaredCents: z.number().int().describe('Declared and not rejected (includes confirmed)'),
  confirmedCents: z.number().int(),
};

export const OwnerPoolSchema = z
  .object({ ...poolBase, contributions: z.array(ContributionSchema) })
  .meta({ id: 'OwnerPool' });

export const OwnerPoolListSchema = z
  .object({ items: z.array(OwnerPoolSchema) })
  .meta({ id: 'OwnerPoolList' });

export const PoolPaymentSchema = z
  .object({
    keyType: PixKeyTypeSchema,
    key: z.string(),
    beneficiaryName: z.string(),
    city: z.string(),
    brCode: z.string().describe('Static Pix "copia e cola" without amount'),
    keyChangedAt: z.iso.datetime().nullable(),
    recentlyChanged: z
      .boolean()
      .describe('The key replaced another one less than 24 hours ago: show a warning'),
  })
  .meta({ id: 'PoolPayment' });

export const PoolViewSchema = z
  .object({
    ...poolBase,
    ownerName: z.string(),
    payment: PoolPaymentSchema.nullable().describe('Null when the owner removed the Pix details'),
    myContributions: z.array(ContributionSchema),
  })
  .meta({ id: 'PoolView' });

export const PoolViewListSchema = z
  .object({ items: z.array(PoolViewSchema) })
  .meta({ id: 'PoolViewList' });

export type PixKeyType = z.infer<typeof PixKeyTypeSchema>;
export type PaymentDetailsRequest = z.infer<typeof PaymentDetailsRequestSchema>;
export type MyPaymentDetails = z.infer<typeof MyPaymentDetailsSchema>;
export type CreatePoolRequest = z.infer<typeof CreatePoolRequestSchema>;
export type UpdatePoolRequest = z.infer<typeof UpdatePoolRequestSchema>;
export type DeclareContributionRequest = z.infer<typeof DeclareContributionRequestSchema>;
export type Contribution = z.infer<typeof ContributionSchema>;
export type OwnerPool = z.infer<typeof OwnerPoolSchema>;
export type OwnerPoolList = z.infer<typeof OwnerPoolListSchema>;
export type PoolView = z.infer<typeof PoolViewSchema>;
export type PoolViewList = z.infer<typeof PoolViewListSchema>;
