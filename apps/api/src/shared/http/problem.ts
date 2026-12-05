import { HttpException, HttpStatus } from '@nestjs/common';
import type { Problem } from '@w2f/contracts';

/** HttpException carrying an RFC 9457 problem body, so the filter can render it unchanged. */
export class ProblemException extends HttpException {
  constructor(readonly problem: Omit<Problem, 'correlationId'>) {
    super(problem, problem.status);
  }

  static badRequest(type: string, title: string, issues?: Problem['issues']): ProblemException {
    return new ProblemException({
      type,
      title,
      status: HttpStatus.BAD_REQUEST,
      ...(issues ? { issues } : {}),
    });
  }

  static conflict(type: string, title: string, detail?: string): ProblemException {
    return new ProblemException({
      type,
      title,
      status: HttpStatus.CONFLICT,
      ...(detail ? { detail } : {}),
    });
  }

  static unauthorized(): ProblemException {
    return new ProblemException({
      type: 'unauthorized',
      title: 'Authentication required',
      status: 401,
    });
  }
}
