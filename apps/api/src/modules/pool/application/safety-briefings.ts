import {
  err,
  isSafetyBriefingAnswerCorrect,
  ok,
  safetyBriefing,
  type Result,
  type SafetyBriefing,
  type SafetyBriefingRole,
} from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { SafetyBriefingRepository } from './ports.js';

export type SafetyBriefingError = { readonly kind: 'briefing_outdated' | 'wrong_answer' };

/**
 * The short safety tutorial people finish before creating a pool or seeing a Pix key to pay
 * (ADR-0034). The acceptance is stored with the version, so a later text change asks again.
 */
export class SafetyBriefings {
  constructor(
    private readonly repo: SafetyBriefingRepository,
    private readonly clock: Clock,
  ) {}

  async get(
    userId: string,
    role: SafetyBriefingRole,
  ): Promise<{ briefing: SafetyBriefing; acceptedAt: Date | null }> {
    const briefing = safetyBriefing(role);
    return { briefing, acceptedAt: await this.repo.acceptedAt(userId, role, briefing.version) };
  }

  async accept(
    userId: string,
    role: SafetyBriefingRole,
    version: string,
    answerId: string,
  ): Promise<Result<{ version: string; acceptedAt: Date }, SafetyBriefingError>> {
    const briefing = safetyBriefing(role);
    if (version !== briefing.version) return err({ kind: 'briefing_outdated' });
    if (!isSafetyBriefingAnswerCorrect(role, answerId)) return err({ kind: 'wrong_answer' });
    const acceptedAt = await this.repo.accept(userId, role, version, this.clock.now());
    return ok({ version, acceptedAt });
  }

  async isDue(userId: string, role: SafetyBriefingRole): Promise<boolean> {
    return (await this.repo.acceptedAt(userId, role, safetyBriefing(role).version)) === null;
  }
}
