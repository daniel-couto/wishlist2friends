/**
 * How long data that outlives its purpose is kept (LGPD art. 6, III and art. 15). The daily job
 * `privacy.purge-expired` deletes everything past these limits (ADR-0034). Keep in step with
 * docs/privacy/data-map.md and the privacy policy (apps/web/src/i18n/legal.pt-BR.ts).
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export const RETENTION = {
  /** Sign-ups never confirmed: the confirmation link lasts at most a day; a week is generous. */
  unverifiedAccountsMs: 7 * DAY_MS,
  /** Resolved reports: long enough to spot a repeat offender, then gone. */
  resolvedReportsMs: 180 * DAY_MS,
  /**
   * Pix change history (masked key + fingerprint). Enough to look into a scam reported months
   * later; the newest row per user is always kept, because it detects the next key swap.
   */
  pixHistoryMs: 365 * DAY_MS,
  /** Notices that a reserved item was deleted by its owner (ADR-0046). */
  removedReservationsMs: 30 * DAY_MS,
  /** Gift notes never delivered, or erased by the recipient (ADR-0049). */
  idleGiftNotesMs: 365 * DAY_MS,
  /** Feedback marked done or dismissed: enough to notice a bug coming back (ADR-0037). */
  closedFeedbackMs: 180 * DAY_MS,
  /** Any feedback, even never triaged: a ceiling so the inbox cannot grow forever. */
  anyFeedbackMs: 730 * DAY_MS,
} as const;

export interface RetentionCutoffs {
  /** Sessions, refresh tokens, verification links, friend invites, friend request links and friend requests expired before this. */
  expiredBefore: Date;
  unverifiedAccountsBefore: Date;
  resolvedReportsBefore: Date;
  pixHistoryBefore: Date;
  removedReservationsBefore: Date;
  idleGiftNotesBefore: Date;
  closedFeedbackBefore: Date;
  anyFeedbackBefore: Date;
}

export function retentionCutoffs(now: Date): RetentionCutoffs {
  return {
    expiredBefore: now,
    unverifiedAccountsBefore: new Date(now.getTime() - RETENTION.unverifiedAccountsMs),
    resolvedReportsBefore: new Date(now.getTime() - RETENTION.resolvedReportsMs),
    pixHistoryBefore: new Date(now.getTime() - RETENTION.pixHistoryMs),
    removedReservationsBefore: new Date(now.getTime() - RETENTION.removedReservationsMs),
    idleGiftNotesBefore: new Date(now.getTime() - RETENTION.idleGiftNotesMs),
    closedFeedbackBefore: new Date(now.getTime() - RETENTION.closedFeedbackMs),
    anyFeedbackBefore: new Date(now.getTime() - RETENTION.anyFeedbackMs),
  };
}
