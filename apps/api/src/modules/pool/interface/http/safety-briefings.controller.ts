import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  AcceptSafetyBriefingRequestSchema,
  SafetyBriefingRoleSchema,
  type AcceptSafetyBriefingRequest,
  type SafetyBriefingAcceptance,
  type SafetyBriefingDto,
  type SafetyBriefingRole,
} from '@w2f/contracts';
import { ProblemException } from '../../../../shared/http/problem.js';
import { ZodValidationPipe } from '../../../../shared/http/zod-validation.pipe.js';
import { AuthGuard, User, type CurrentUser } from '../../../identity/interface/http/auth.guard.js';
import { SafetyBriefings } from '../../application/safety-briefings.js';

const parseRole = (value: string): SafetyBriefingRole => {
  const role = SafetyBriefingRoleSchema.safeParse(value);
  if (!role.success) {
    throw new ProblemException({ type: 'not_found', title: 'Não encontrado', status: 404 });
  }
  return role.data;
};

/** The pool safety briefing and its acceptance record (ADR-0035). */
@Controller('v1/safety-briefings')
@UseGuards(AuthGuard)
export class SafetyBriefingsController {
  constructor(private readonly briefings: SafetyBriefings) {}

  @Get(':role')
  async get(@Param('role') role: string, @User() user: CurrentUser): Promise<SafetyBriefingDto> {
    const { briefing, acceptedAt } = await this.briefings.get(user.id, parseRole(role));
    return {
      role: briefing.role,
      version: briefing.version,
      title: briefing.title,
      steps: briefing.steps.map((s) => ({ title: s.title, paragraphs: [...s.paragraphs] })),
      quiz: {
        question: briefing.quiz.question,
        options: briefing.quiz.options.map((o) => ({ id: o.id, text: o.text })),
        correctOptionId: briefing.quiz.correctOptionId,
        explanation: briefing.quiz.explanation,
      },
      acknowledgement: briefing.acknowledgement,
      acceptedAt: acceptedAt?.toISOString() ?? null,
    };
  }

  @Post(':role/acceptance')
  @HttpCode(200)
  async accept(
    @Param('role') roleParam: string,
    @User() user: CurrentUser,
    @Body(new ZodValidationPipe(AcceptSafetyBriefingRequestSchema))
    body: AcceptSafetyBriefingRequest,
  ): Promise<SafetyBriefingAcceptance> {
    const role = parseRole(roleParam);
    const r = await this.briefings.accept(user.id, role, body.version, body.answerId);
    if (!r.ok) {
      throw r.error.kind === 'briefing_outdated'
        ? ProblemException.conflict(
            'briefing_outdated',
            'As dicas de segurança mudaram. Abra de novo para ver a versão atual.',
          )
        : new ProblemException({
            type: 'wrong_answer',
            title: 'Resposta incorreta. Releia a explicação e tente de novo.',
            status: 422,
          });
    }
    return { role, version: r.value.version, acceptedAt: r.value.acceptedAt.toISOString() };
  }
}
