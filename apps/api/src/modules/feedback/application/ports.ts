import type { Feedback, FeedbackKind, FeedbackStatus } from '../domain/feedback.js';

export interface FeedbackWithContact extends Feedback {
  /** The sender's e-mail, only when they allowed contact and the account still exists. */
  readonly contactEmail: string | null;
}

export interface FeedbackFilter {
  readonly status?: FeedbackStatus;
  readonly kind?: FeedbackKind;
}

export interface FeedbackRepository {
  insert(feedback: Feedback): Promise<void>;
  /** Newest first, at most `limit` rows. */
  list(filter: FeedbackFilter, limit: number): Promise<FeedbackWithContact[]>;
  countByStatus(): Promise<Record<FeedbackStatus, number>>;
  update(
    id: string,
    changes: { status?: FeedbackStatus; adminNote?: string | null },
    now: Date,
  ): Promise<FeedbackWithContact | null>;
}

export const FEEDBACK_REPOSITORY = Symbol('FeedbackRepository');
