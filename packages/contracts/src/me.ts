import { z } from 'zod';

export const MeSchema = z
  .object({ id: z.uuid(), name: z.string(), email: z.string(), emailVerified: z.boolean() })
  .meta({ id: 'Me' });

export type Me = z.infer<typeof MeSchema>;
