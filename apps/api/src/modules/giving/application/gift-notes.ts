import { err, ok, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { GiftNoteRepository, NoteBox, NoteReportReason, OpenNoteReport } from './ports.js';

export type GiftNoteError = 'not_found' | 'already_delivered' | 'not_friends';

/**
 * The "porque sim" note (ADR-0049): written with a reservation and hidden from the list's owner until the
 * giver says the gift was delivered. Nothing about an undelivered note may reach the recipient.
 */
export class GiftNotes {
  constructor(
    private readonly notes: GiftNoteRepository,
    private readonly clock: Clock,
  ) {}

  box(userId: string): Promise<NoteBox> {
    return this.notes.box(userId);
  }

  async write(
    userId: string,
    itemId: string,
    message: string,
  ): Promise<Result<void, GiftNoteError>> {
    const target = await this.notes.reservedFromFriend(userId, itemId);
    if (!target) return err('not_found');
    const saved = await this.notes.save({
      ...target,
      itemId,
      fromUserId: userId,
      message,
      at: this.clock.now(),
    });
    return saved ? ok(undefined) : err('already_delivered');
  }

  async deliver(userId: string, noteId: string): Promise<Result<void, GiftNoteError>> {
    const result = await this.notes.deliver(userId, noteId, this.clock.now());
    return result === 'delivered' ? ok(undefined) : err(result);
  }

  /** The giver takes back an undelivered note, or the recipient erases one they received. */
  async remove(userId: string, noteId: string): Promise<Result<void, GiftNoteError>> {
    return (await this.notes.remove(userId, noteId)) ? ok(undefined) : err('not_found');
  }

  /** Only the recipient of a delivered note can report it (ADR-0051). The giver is not told. */
  async report(
    userId: string,
    noteId: string,
    reason: NoteReportReason,
    details: string | null,
  ): Promise<Result<void, GiftNoteError>> {
    const saved = await this.notes.report(userId, noteId, {
      reason,
      details: details?.trim() || null,
      at: this.clock.now(),
    });
    return saved ? ok(undefined) : err('not_found');
  }

  openReports(): Promise<OpenNoteReport[]> {
    return this.notes.openReports(200);
  }

  async resolveReport(reportId: string): Promise<Result<void, GiftNoteError>> {
    const resolved = await this.notes.resolveReport(reportId, this.clock.now());
    return resolved ? ok(undefined) : err('not_found');
  }
}
