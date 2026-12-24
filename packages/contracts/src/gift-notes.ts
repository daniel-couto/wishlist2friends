import { z } from 'zod';
import { ReportReasonSchema } from './social.js';

export const GIFT_NOTE_MAX = 300;

/** Notes carry words, not links: a link in a message is how scams travel. */
export const hasLink = (text: string) => /:\/\/|\bwww\./i.test(text);

export const WriteGiftNoteSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1)
      .max(GIFT_NOTE_MAX)
      .refine((text) => !hasLink(text), 'Links are not allowed'),
  })
  .meta({ id: 'WriteGiftNote' });

export const WrittenGiftNoteSchema = z
  .object({
    id: z.uuid(),
    itemId: z.uuid().nullable().describe('null after the owner deleted the item'),
    itemTitle: z.string(),
    toName: z.string(),
    message: z.string().nullable().describe('null after delivery'),
    deliveredAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'WrittenGiftNote' });

export const ReceivedGiftNoteSchema = z
  .object({
    id: z.uuid(),
    itemTitle: z.string(),
    fromName: z.string(),
    message: z.string(),
    deliveredAt: z.iso.datetime(),
  })
  .meta({ id: 'ReceivedGiftNote' });

export const GiftNoteBoxSchema = z
  .object({
    written: z.array(WrittenGiftNoteSchema),
    received: z
      .array(ReceivedGiftNoteSchema)
      .describe('Only notes whose giver said the gift was delivered'),
  })
  .meta({ id: 'GiftNoteBox' });

export const AdminGiftNoteReportSchema = z
  .object({
    id: z.uuid(),
    authorId: z.uuid(),
    authorName: z.string(),
    message: z.string().describe('The text as it was when reported'),
    reason: ReportReasonSchema,
    details: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'AdminGiftNoteReport' });

export const AdminGiftNoteReportListSchema = z
  .object({ items: z.array(AdminGiftNoteReportSchema) })
  .meta({ id: 'AdminGiftNoteReportList' });

export type AdminGiftNoteReportList = z.infer<typeof AdminGiftNoteReportListSchema>;
export type WriteGiftNote = z.infer<typeof WriteGiftNoteSchema>;
export type WrittenGiftNote = z.infer<typeof WrittenGiftNoteSchema>;
export type ReceivedGiftNote = z.infer<typeof ReceivedGiftNoteSchema>;
export type GiftNoteBox = z.infer<typeof GiftNoteBoxSchema>;
