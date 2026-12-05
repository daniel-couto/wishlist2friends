import type { Mailer } from '../../../shared/mail/mailer.js';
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

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(cents / 100);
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
      await this.mailer.send({
        to: owner.email,
        subject: `Baixou de preço: ${s.title}`,
        text:
          `Olá, ${owner.name}!\n\n"${s.title}" está por ${formatMoney(drop.toCents, drop.currency)} ` +
          `(antes ${formatMoney(drop.fromCents, drop.currency)}). Você pediu aviso abaixo de ` +
          `${formatMoney(s.priceAlertBelowCents!, drop.currency)}.\n\n` +
          `Veja na sua lista: ${this.publicBaseUrl}/listas/${s.wishlistId}\n\n` +
          `Preços mudam rápido; confira na loja antes de comprar.\n` +
          `Para parar estes avisos, apague o valor de alerta do item.`,
      });
      item.markAlerted(drop.toCents, this.clock.now());
      await this.items.save(item);
      sent++;
    }
    return sent;
  }
}
