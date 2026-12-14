import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { FEEDBACK_STATUSES, type Feedback, type FeedbackStatus } from '../domain/feedback.js';
import type {
  FeedbackFilter,
  FeedbackRepository,
  FeedbackWithContact,
} from '../application/ports.js';
import { feedback } from './feedback.schema.js';

const columns = {
  id: feedback.id,
  userId: feedback.userId,
  kind: feedback.kind,
  message: feedback.message,
  page: feedback.page,
  platform: feedback.platform,
  appVersion: feedback.appVersion,
  allowContact: feedback.allowContact,
  status: feedback.status,
  adminNote: feedback.adminNote,
  createdAt: feedback.createdAt,
  updatedAt: feedback.updatedAt,
  email: users.email,
};

/** A joined row; the left join makes `email` null for anonymous or deleted senders. */
type Row = Feedback & { email: string | null };

const toFeedback = ({ email, ...r }: Row): FeedbackWithContact => ({
  ...r,
  // The e-mail is read here, never copied into the feedback row, and only with consent.
  contactEmail: r.allowContact && r.userId ? email : null,
});

export class DrizzleFeedbackRepository implements FeedbackRepository {
  constructor(private readonly db: Database) {}

  async insert(f: Feedback): Promise<void> {
    await this.db.insert(feedback).values(f);
  }

  async list(filter: FeedbackFilter, limit: number): Promise<FeedbackWithContact[]> {
    const where: SQL[] = [];
    if (filter.status) where.push(eq(feedback.status, filter.status));
    if (filter.kind) where.push(eq(feedback.kind, filter.kind));
    const rows = await this.db
      .select(columns)
      .from(feedback)
      .leftJoin(users, eq(users.id, feedback.userId))
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(feedback.createdAt))
      .limit(limit);
    return (rows as Row[]).map(toFeedback);
  }

  async countByStatus(): Promise<Record<FeedbackStatus, number>> {
    const rows = await this.db
      .select({ status: feedback.status, n: count() })
      .from(feedback)
      .groupBy(feedback.status);
    const counts = Object.fromEntries(FEEDBACK_STATUSES.map((s) => [s, 0])) as Record<
      FeedbackStatus,
      number
    >;
    for (const r of rows) counts[r.status] = r.n;
    return counts;
  }

  async update(
    id: string,
    changes: { status?: FeedbackStatus; adminNote?: string | null },
    now: Date,
  ): Promise<FeedbackWithContact | null> {
    const [updated] = await this.db
      .update(feedback)
      .set({ ...changes, updatedAt: now })
      .where(eq(feedback.id, id))
      .returning({ id: feedback.id });
    if (!updated) return null;
    const [row] = await this.db
      .select(columns)
      .from(feedback)
      .leftJoin(users, eq(users.id, feedback.userId))
      .where(eq(feedback.id, id));
    return row ? toFeedback(row) : null;
  }
}
