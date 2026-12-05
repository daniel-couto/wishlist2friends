import { z } from 'zod';

/** Error body returned by every endpoint (RFC 9457 "problem details" subset). */
export const ProblemSchema = z
  .object({
    type: z.string().describe('Stable machine-readable error code, e.g. "validation_error".'),
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    correlationId: z.string().optional(),
    issues: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional()
      .describe('Field-level validation issues.'),
  })
  .meta({ id: 'Problem' });

export type Problem = z.infer<typeof ProblemSchema>;

export const HealthSchema = z
  .object({
    status: z.enum(['ok', 'degraded']),
    checks: z.record(z.string(), z.enum(['up', 'down'])),
  })
  .meta({ id: 'Health' });

export type Health = z.infer<typeof HealthSchema>;
