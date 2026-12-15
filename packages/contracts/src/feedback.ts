import { z } from 'zod';

export const FeedbackKindSchema = z
  .enum(['bug', 'idea', 'praise', 'other'])
  .describe('bug = something broke; idea = suggestion; praise = what works well')
  .meta({ id: 'FeedbackKind' });

export const FeedbackPlatformSchema = z.enum(['web', 'android']).meta({ id: 'FeedbackPlatform' });

export const FeedbackStatusSchema = z
  .enum(['new', 'read', 'planned', 'done', 'dismissed'])
  .describe('done and dismissed are closed: the daily purge deletes them after 180 days')
  .meta({ id: 'FeedbackStatus' });

export const SendFeedbackRequestSchema = z
  .object({
    kind: FeedbackKindSchema,
    message: z.string().trim().min(5).max(2000),
    page: z
      .string()
      .trim()
      .max(200)
      .nullish()
      .describe(
        'Where the person was (web path or Android screen). The api keeps only the first segment, so share tokens and ids never reach the table',
      ),
    platform: FeedbackPlatformSchema,
    appVersion: z.string().trim().max(40).nullish(),
    allowContact: z
      .boolean()
      .default(false)
      .describe(
        'Signed-in only: the maintainer may answer by e-mail. Ignored for anonymous senders',
      ),
  })
  .meta({ id: 'SendFeedbackRequest' });

export const FeedbackReceiptSchema = z
  .object({ id: z.uuid(), createdAt: z.iso.datetime() })
  .meta({ id: 'FeedbackReceipt' });

export const AdminFeedbackSchema = z
  .object({
    id: z.uuid(),
    kind: FeedbackKindSchema,
    message: z.string(),
    page: z.string().nullable(),
    platform: FeedbackPlatformSchema,
    appVersion: z.string().nullable(),
    status: FeedbackStatusSchema,
    adminNote: z.string().nullable(),
    signedIn: z.boolean().describe('Sent from an account (false: anonymous or account deleted)'),
    contactEmail: z
      .string()
      .nullable()
      .describe('Only when the sender allowed contact and the account still exists'),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'AdminFeedback' });

export const AdminFeedbackListSchema = z
  .object({
    items: z.array(AdminFeedbackSchema),
    counts: z
      .record(FeedbackStatusSchema, z.number().int())
      .describe('How many items each status has, ignoring the filters'),
  })
  .meta({ id: 'AdminFeedbackList' });

export const AdminFeedbackQuerySchema = z.object({
  status: FeedbackStatusSchema.optional(),
  kind: FeedbackKindSchema.optional(),
});

export const UpdateFeedbackRequestSchema = z
  .object({
    status: FeedbackStatusSchema.optional(),
    adminNote: z.string().trim().max(2000).nullish(),
  })
  .refine((v) => v.status !== undefined || v.adminNote !== undefined, {
    message: 'Send status, adminNote or both',
  })
  .meta({ id: 'UpdateFeedbackRequest' });

export type FeedbackKind = z.infer<typeof FeedbackKindSchema>;
export type FeedbackPlatform = z.infer<typeof FeedbackPlatformSchema>;
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;
export type SendFeedbackRequest = z.infer<typeof SendFeedbackRequestSchema>;
export type FeedbackReceipt = z.infer<typeof FeedbackReceiptSchema>;
export type AdminFeedback = z.infer<typeof AdminFeedbackSchema>;
export type AdminFeedbackList = z.infer<typeof AdminFeedbackListSchema>;
export type AdminFeedbackQuery = z.infer<typeof AdminFeedbackQuerySchema>;
export type UpdateFeedbackRequest = z.infer<typeof UpdateFeedbackRequestSchema>;
