import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Problem } from '@w2f/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ProblemException } from './problem.js';

/** Renders every error as application/problem+json and never leaks internals on 5xx. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();

    let body: Problem;
    if (exception instanceof ProblemException) {
      body = { ...exception.problem };
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      body = {
        type: status === 404 ? 'not_found' : 'http_error',
        title: exception.message,
        status,
      };
    } else {
      this.logger.error({ err: exception }, 'Unhandled error');
      body = { type: 'internal_error', title: 'Internal server error', status: 500 };
    }
    body.correlationId = String(request.id);

    void reply.status(body.status).header('content-type', 'application/problem+json').send(body);
  }
}
