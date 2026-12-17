import type { Mailer } from '../../../shared/mail/mailer.js';
import { renderEmail } from '../../../shared/mail/templates.js';
import type { Clock } from '../../../shared/kernel/clock.js';
import type {
  PriceAlertCandidates,
  UserContact,
  WishlistItemRepository,
} from './ports/repositories.js';

export interface PriceDropNotice {
  offerId: string;
  productId: string;
  fromCents: number;
  toCents: number;
  currency: string;
}

/**
 * Reacts to `catalog.price_dropped` (via the outbox): e-mails owners whose alert threshold was
 * reached. Idempotent: an item is alerted once per lower price, so redelivery sends nothing new.
 */
export class PriceAlerts {
  constructor(
    private readonly candidates: PriceAlertCandidates,
    private readonly items: WishlistItemRepository,
    private readonly users: UserContact,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
    private readonly publicBaseUrl: string,
  ) {}

  async handle(drop: PriceDropNotice): Promise<number> {
    let sent = 0;
    for (const { item, ownerId } of await this.candidates.forProduct(drop.productId)) {
      const s = item.snapshot();
      if ((s.currency ?? 'BRL') !== drop.currency || !item.wantsAlertAt(drop.toCents)) continue;
      const owner = await this.users.contact(ownerId);
      if (!owner) continue;
      await this.mailer.send(
        // Minimal content: no item name, no prices, no recipient name. The e-mail provider keeps
        // messages for 30 days (ADR-0036); the details are one click away, in the app.
        renderEmail({
          to: owner.email,
          siteUrl: this.publicBaseUrl,
          subject: 'Um item da sua lista baixou de preço',
          preview: 'Um item chegou ao preço que você escolheu.',
          greeting: 'Olá!',
          intro: ['Um item em que você pediu aviso de preço chegou ao valor que você escolheu.'],
          action: { label: 'Ver minha lista', url: `${this.publicBaseUrl}/listas/${s.wishlistId}` },
          outro: ['Preços mudam rápido; confira na loja antes de comprar.'],
          reason:
            'Você recebeu este e-mail porque ativou um aviso de preço em um item da sua lista. Para parar, apague o valor de alerta do item.',
        }),
      );
      item.markAlerted(drop.toCents, this.clock.now());
      await this.items.save(item);
      sent++;
    }
    return sent;
  }
}
