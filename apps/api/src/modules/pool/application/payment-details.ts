import { err, maskPixKey, ok, parsePixKey, type PixKeyType, type Result } from '@w2f/domain';
import type { Clock } from '../../../shared/kernel/clock.js';
import { renderEmail } from '../../../shared/mail/templates.js';
import type { Mailer } from '../../../shared/mail/mailer.js';
import {
  isAcceptedPixKeyType,
  keyChanged,
  needsReauth,
  type PaymentDetails,
} from '../domain/payment-details.js';
import type {
  KeyFingerprinter,
  PaymentDetailsChange,
  PaymentDetailsRepository,
  People,
} from './ports.js';

export type PaymentDetailsError =
  | { readonly kind: 'reauth_required' }
  | { readonly kind: 'invalid_pix_key' }
  | { readonly kind: 'pix_key_type_not_accepted' };

export interface MyPaymentDetailsView {
  details: PaymentDetails | null;
  history: PaymentDetailsChange[];
}

/**
 * The owner's Pix details. The main fraud risk is a hijacked account swapping the key, so a change
 * needs a recent sign-in, e-mails the owner, is kept in a history and shows a 24 h warning (prompt §7).
 * Removing is always allowed at once (LGPD: the key may be personal data).
 */
export class PaymentDetailsService {
  constructor(
    private readonly repo: PaymentDetailsRepository,
    private readonly people: People,
    private readonly mailer: Mailer,
    private readonly fingerprinter: KeyFingerprinter,
    private readonly clock: Clock,
    private readonly baseUrl: string,
  ) {}

  async get(userId: string): Promise<MyPaymentDetailsView> {
    return { details: await this.repo.find(userId), history: await this.repo.history(userId, 20) };
  }

  async set(
    userId: string,
    sessionCreatedAt: Date,
    input: { keyType: PixKeyType; key: string; beneficiaryName: string; city: string },
  ): Promise<Result<MyPaymentDetailsView, PaymentDetailsError>> {
    const now = this.clock.now();
    if (needsReauth(sessionCreatedAt, now)) return err({ kind: 'reauth_required' });
    if (!isAcceptedPixKeyType(input.keyType)) return err({ kind: 'pix_key_type_not_accepted' });
    const parsed = parsePixKey(input.keyType, input.key);
    if (!parsed.ok) return err({ kind: 'invalid_pix_key' });
    const key = parsed.value;
    const fingerprint = this.fingerprinter.fingerprint(`${key.type}:${key.value}`);
    const current = await this.repo.find(userId);
    const changed = keyChanged(await this.repo.lastKeyFingerprint(userId), fingerprint);
    const details: PaymentDetails = {
      userId,
      key,
      beneficiaryName: input.beneficiaryName.trim(),
      city: input.city.trim(),
      updatedAt: now,
      keyChangedAt: changed ? now : (current?.keyChangedAt ?? null),
    };
    await this.repo.save(userId, details, {
      changedAt: now,
      action: 'set',
      keyType: key.type,
      maskedKey: maskPixKey(key),
      keyFingerprint: fingerprint,
    });
    await this.notify(
      userId,
      // No key, not even masked, and no name: the provider keeps e-mails for 30 days (ADR-0036).
      `Seus dados de Pix foram ${current ? 'alterados' : 'cadastrados'}.`,
    );
    return ok(await this.get(userId));
  }

  async remove(userId: string): Promise<void> {
    const current = await this.repo.find(userId);
    if (!current) return;
    await this.repo.save(userId, null, {
      changedAt: this.clock.now(),
      action: 'removed',
      keyType: current.key.type,
      maskedKey: maskPixKey(current.key),
      keyFingerprint: this.fingerprinter.fingerprint(`${current.key.type}:${current.key.value}`),
    });
    await this.notify(
      userId,
      'Seus dados de Pix foram removidos. As vaquinhas deixam de mostrar a chave.',
    );
  }

  private async notify(userId: string, what: string): Promise<void> {
    const contact = await this.people.contact(userId);
    if (!contact) return;
    await this.mailer.send(
      renderEmail({
        to: contact.email,
        siteUrl: this.baseUrl,
        subject: 'Seus dados de Pix no Wish2Friends mudaram',
        preview: what,
        greeting: 'Olá.',
        intro: [what],
        action: { label: 'Revisar meus dados de Pix', url: `${this.baseUrl}/conta/pix` },
        outro: [
          'Se não foi você, entre agora, troque sua senha e remova os dados de Pix.',
          'Por segurança, seus amigos veem um aviso de "dados de pagamento alterados recentemente" por 24 horas depois de uma troca de chave.',
        ],
        reason:
          'Você recebeu este e-mail porque os dados de Pix da sua conta no Wish2Friends mudaram. Avisamos sempre, por segurança.',
      }),
    );
  }
}
