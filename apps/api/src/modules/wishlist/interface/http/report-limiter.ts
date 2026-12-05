import { FixedWindowLimiter } from '../../../../shared/http/fixed-window-limiter.js';
import { ProblemException } from '../../../../shared/http/problem.js';

/** Reports per user per day, shared by every report endpoint of this process. */
export const reportLimiter = new FixedWindowLimiter(10, 24 * 60 * 60 * 1000);

export const tooManyReports = (): ProblemException =>
  new ProblemException({
    type: 'too_many_requests',
    title: 'Muitas denúncias hoje. Tente amanhã.',
    status: 429,
  });
