import { err, ok, type Result } from '@w2f/domain';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import {
  normalizeAppVersion,
  normalizePage,
  type Feedback,
  type FeedbackKind,
  type FeedbackPlatform,
  type FeedbackStatus,
} from '../domain/feedback.js';
import type { FeedbackFilter, FeedbackRepository, FeedbackWithContact } from './ports.js';

export interface SendFeedback {
  readonly kind: FeedbackKind;
  readonly message: string;
  readonly page?: string | null;
  readonly platform: FeedbackPlatform;
  readonly appVersion?: string | null;
  readonly allowContact: boolean;
}

export const FEEDBACK_LIST_LIMIT = 500;

/** Receives feedback from anyone and lets the maintainer triage it (ADR-0037). */
export class FeedbackInbox {
  constructor(
    private readonly repo: FeedbackRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async send(userId: string | null, input: SendFeedback): Promise<Feedback> {
    const now = this.clock.now();
    const feedback: Feedback = {
      id: this.ids.next(),
      userId,
      kind: input.kind,
      message: input.message.trim(),
      page: normalizePage(input.page),
      platform: input.platform,
      appVersion: normalizeAppVersion(input.appVersion),
      // Without an account there is nobody to contact: the app never asks anonymous senders
      // for an address (ADR-0034).
      allowContact: userId !== null && input.allowContact,
      status: 'new',
      adminNote: null,
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.insert(feedback);
    return feedback;
  }

  async list(
    filter: FeedbackFilter,
  ): Promise<{ items: FeedbackWithContact[]; counts: Record<FeedbackStatus, number> }> {
    const [items, counts] = await Promise.all([
      this.repo.list(filter, FEEDBACK_LIST_LIMIT),
      this.repo.countByStatus(),
    ]);
    return { items, counts };
  }

  async update(
    id: string,
    changes: { status?: FeedbackStatus; adminNote?: string | null },
  ): Promise<Result<FeedbackWithContact, { kind: 'not_found' }>> {
    const note = changes.adminNote === undefined ? undefined : changes.adminNote?.trim() || null;
    const updated = await this.repo.update(
      id,
      {
        ...(changes.status ? { status: changes.status } : {}),
        ...(note !== undefined ? { adminNote: note } : {}),
      },
      this.clock.now(),
    );
    return updated ? ok(updated) : err({ kind: 'not_found' });
  }
}
