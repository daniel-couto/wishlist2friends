import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Per account: generous, people testing the app send a lot (ADR-0037). */
export const accountFeedbackLimiter = new FixedWindowLimiter(20, DAY_MS);
/** Per IP without an account: enough for "I can't sign in", tight enough to keep spam out. */
export const anonymousFeedbackLimiter = new FixedWindowLimiter(5, DAY_MS);
