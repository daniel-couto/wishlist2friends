import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import type { Health } from '@w2f/contracts';
import { sql } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { DATABASE, type Database } from '../db/database.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  @Get()
  async check(@Res({ passthrough: true }) reply: FastifyReply): Promise<Health> {
    let database: 'up' | 'down' = 'up';
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      database = 'down';
    }
    const healthy = database === 'up';
    void reply.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return { status: healthy ? 'ok' : 'degraded', checks: { database } };
  }
}
