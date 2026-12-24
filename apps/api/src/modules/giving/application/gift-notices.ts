import type { Clock } from '../../../shared/kernel/clock.js';
import type { Mailer } from '../../../shared/mail/mailer.js';
import type { FriendWishes, GiftNoticeRepository, NoticePreferences } from './ports.js';
import { priceDropWindow } from './price-drops.js';

/** At most one price e-mail per person in this time, however many prices fall. */
const QUIET_MS = 24 * 60 * 60 * 1000;

/** The e-mails about giving, all off until the person turns them on (ADR-0048). */
export class GiftNotices {
  constructor(
    private readonly notices: GiftNoticeRepository,
    private readonly wishes: FriendWishes,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
    private readonly publicBaseUrl: string,
  ) {}

  preferences(userId: string): Promise<NoticePreferences> {
    return this.notices.preferences(userId);
  }

  save(userId: string, preferences: NoticePreferences): Promise<void> {
    return this.notices.save(userId, preferences);
  }

  /**
   * Reacts to `catalog.price_dropped`. Writes only to people who would see this product under "Baixaram de
   * preço" right now, so e-mail and page never disagree. Safe to run twice for the same event.
   */
  async priceDropped(productId: string): Promise<number> {
    const now = this.clock.now();
    const quietSince = new Date(now.getTime() - QUIET_MS);
    let sent = 0;
    for (const person of await this.notices.priceDropReaders(productId, quietSince)) {
      const drops = await this.wishes.priceDrops({
        ...priceDropWindow(now),
        viewerId: person.userId,
        productId,
        perFriend: 1,
        limit: 1,
      });
      if (drops.length === 0) continue;
      if (!(await this.notices.claimPriceDrop(person.userId, now, quietSince))) continue;
      try {
        await this.mailer.send({
          to: person.email,
          // No names, items or prices: the e-mail provider keeps messages for 30 days (ADR-0036).
          subject: 'Um presente que um amigo quer baixou de preço',
          preview: 'Veja o que baixou de preço nas listas dos seus amigos.',
          greeting: 'Olá!',
          intro: ['Um item da lista de um amigo seu ficou mais barato.'],
          action: { label: 'Ver o que baixou', url: `${this.publicBaseUrl}/presentear` },
          outro: ['Preços mudam rápido; confira na loja antes de comprar.'],
          reason: `Você recebeu este e-mail porque ligou o aviso de queda de preço nas listas dos amigos. Mandamos no máximo um por dia. Para desligar, abra ${this.publicBaseUrl}/conta.`,
        });
      } catch (error) {
        // Not sent: let the job's retry (or the next drop) try again.
        await this.notices.releasePriceDrop(person.userId, person.lastSentAt);
        throw error;
      }
      sent++;
    }
    return sent;
  }
}
