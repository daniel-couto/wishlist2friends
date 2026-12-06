import type {
  Contribution as ContributionDto,
  MyPaymentDetails,
  OwnerPool,
  PoolView,
} from '@w2f/contracts';
import { ProblemException } from '../../../../shared/http/problem.js';
import type {
  MyPaymentDetailsView,
  PaymentDetailsError,
} from '../../application/payment-details.js';
import type {
  ContributionView,
  FriendPoolView,
  OwnerPoolView,
  PoolError,
} from '../../application/pools.js';
import { REAUTH_WINDOW_MS } from '../../domain/payment-details.js';

export function toMyPaymentDetailsDto(v: MyPaymentDetailsView): MyPaymentDetails {
  return {
    details: v.details
      ? {
          keyType: v.details.key.type,
          key: v.details.key.value,
          beneficiaryName: v.details.beneficiaryName,
          city: v.details.city,
          updatedAt: v.details.updatedAt.toISOString(),
          keyChangedAt: v.details.keyChangedAt?.toISOString() ?? null,
        }
      : null,
    history: v.history.map((h) => ({ ...h, changedAt: h.changedAt.toISOString() })),
    reauthWindowMinutes: REAUTH_WINDOW_MS / 60_000,
  };
}

export function toContributionDto(c: ContributionView): ContributionDto {
  return {
    id: c.id,
    contributorName: c.contributorName,
    amountCents: c.amountCents,
    message: c.message,
    anonymous: c.anonymous,
    status: c.status,
    declaredAt: c.declaredAt.toISOString(),
    decidedAt: c.decidedAt?.toISOString() ?? null,
    mine: c.mine,
  };
}

export function toOwnerPoolDto(v: OwnerPoolView): OwnerPool {
  return {
    id: v.pool.id,
    itemId: v.pool.itemId,
    targetCents: v.pool.targetCents,
    currency: 'BRL',
    status: v.pool.status,
    declaredCents: v.declaredCents,
    confirmedCents: v.confirmedCents,
    contributions: v.contributions.map(toContributionDto),
  };
}

export function toPoolViewDto(v: FriendPoolView): PoolView {
  return {
    id: v.pool.id,
    itemId: v.pool.itemId,
    targetCents: v.pool.targetCents,
    currency: 'BRL',
    status: v.pool.status,
    declaredCents: v.declaredCents,
    confirmedCents: v.confirmedCents,
    ownerName: v.ownerName,
    payment: v.payment?.brCode
      ? {
          keyType: v.payment.details.key.type,
          key: v.payment.details.key.value,
          beneficiaryName: v.payment.details.beneficiaryName,
          city: v.payment.details.city,
          brCode: v.payment.brCode,
          keyChangedAt: v.payment.details.keyChangedAt?.toISOString() ?? null,
          recentlyChanged: v.payment.recentlyChanged,
        }
      : null,
    paymentLock: v.paymentLock,
    myContributions: v.myContributions.map(toContributionDto),
  };
}

export function toPoolProblem(error: PoolError | PaymentDetailsError): ProblemException {
  switch (error.kind) {
    case 'not_found':
      return new ProblemException({ type: 'not_found', title: 'Não encontrado', status: 404 });
    case 'pool_exists':
      return ProblemException.conflict('pool_exists', 'Este item já tem uma vaquinha');
    case 'payment_details_missing':
      return ProblemException.conflict(
        'payment_details_missing',
        'Cadastre seus dados de Pix antes de criar uma vaquinha',
      );
    case 'friends_only':
      return new ProblemException({
        type: 'friends_only',
        title: 'A vaquinha é só para amigos confirmados do dono da lista',
        status: 403,
      });
    case 'safety_briefing_required':
      return new ProblemException({
        type: 'safety_briefing_required',
        title: 'Antes de continuar, veja as dicas de segurança da vaquinha',
        status: 403,
      });
    case 'own_pool':
      return ProblemException.conflict(
        'own_pool',
        'Você não pode contribuir com a sua própria vaquinha',
      );
    case 'pool_closed':
      return ProblemException.conflict('pool_closed', 'Esta vaquinha está encerrada');
    case 'already_confirmed':
      return ProblemException.conflict(
        'already_confirmed',
        'O dono já confirmou esta contribuição; peça a ele para corrigir',
      );
    case 'reauth_required':
      return new ProblemException({
        type: 'reauth_required',
        title: 'Por segurança, entre de novo para alterar seus dados de Pix',
        status: 403,
      });
    case 'invalid_pix_key':
      return ProblemException.badRequest(
        'invalid_pix_key',
        'Chave Pix inválida para o tipo escolhido',
      );
    case 'pix_key_type_not_accepted':
      return ProblemException.badRequest(
        'pix_key_type_not_accepted',
        'Use uma chave aleatória: CPF, CNPJ, celular e e-mail ficariam visíveis para quem vê a vaquinha',
      );
  }
}
