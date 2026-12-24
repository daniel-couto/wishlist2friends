import type { Clock } from '../../../shared/kernel/clock.js';
import type { Mailer } from '../../../shared/mail/mailer.js';
import type {
  FriendWishes,
  GiftNoticeRepository,
  NoticeKind,
  NoticePreferences,
  NoticeReader,
} from './ports.js';
import { priceDropWindow } from './price-drops.js';
import type { WeeklyWish } from './weekly-wish.js';

/** At most one price e-mail per person in this time, however many prices fall. */
const QUIET_MS = 24 * 60 * 60 * 1000;

/** Under seven days, so a run a few minutes earlier than last week's still counts as the next week. */
const ALMOST_A_WEEK_MS = 6 * 24 * 60 * 60 * 1000;

/** No names, items or prices: the e-mail provider keeps messages for 30 days (ADR-0036). */
interface NoticeMail {
  subject: string;
  preview: string;
  intro: string[];
  label: string;
  outro: string[];
  why: string;
}

/** The e-mails about giving, all off until the person turns them on (ADR-0048, ADR-0050). */
export class GiftNotices {
  constructor(
    private readonly notices: GiftNoticeRepository,
    private readonly wishes: FriendWishes,
    private readonly weekly: WeeklyWish,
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
      const done = await this.send('priceDrops', person, now, quietSince, {
        subject: 'Um presente que um amigo quer baixou de preço',
        preview: 'Veja o que baixou de preço nas listas dos seus amigos.',
        intro: ['Um item da lista de um amigo seu ficou mais barato.'],
        label: 'Ver o que baixou',
        outro: ['Preços mudam rápido; confira na loja antes de comprar.'],
        why: 'ligou o aviso de queda de preço nas listas dos amigos. Mandamos no máximo um por dia.',
      });
      if (done) sent++;
    }
    return sent;
  }

  /** Run by the worker once a week. Safe to run again: whoever already got this week's is skipped. */
  async weeklyWishes(): Promise<number> {
    const now = this.clock.now();
    const quietSince = new Date(now.getTime() - ALMOST_A_WEEK_MS);
    let sent = 0;
    for (const person of await this.notices.weeklyWishReaders(quietSince)) {
      if (!(await this.weekly.of(person.userId))) continue;
      const done = await this.send('weeklyWish', person, now, quietSince, {
        subject: 'O desejo da semana de um amigo',
        preview: 'Uma ideia de presente, sem data especial.',
        intro: [
          'Escolhemos um item da lista de um amigo seu para esta semana.',
          'Não precisa ser aniversário: às vezes, basta lembrar de alguém.',
        ],
        label: 'Ver o desejo da semana',
        outro: [],
        why: 'ligou o aviso do desejo da semana. Mandamos no máximo um por semana.',
      });
      if (done) sent++;
    }
    return sent;
  }

  /** Marks before sending, so two runs never write twice; undoes the mark if the e-mail was not sent. */
  private async send(
    kind: NoticeKind,
    person: NoticeReader,
    now: Date,
    quietSince: Date,
    mail: NoticeMail,
  ): Promise<boolean> {
    if (!(await this.notices.claim(kind, person.userId, now, quietSince))) return false;
    try {
      await this.mailer.send({
        to: person.email,
        subject: mail.subject,
        preview: mail.preview,
        greeting: 'Olá!',
        intro: mail.intro,
        action: { label: mail.label, url: `${this.publicBaseUrl}/presentear` },
        outro: mail.outro,
        reason: `Você recebeu este e-mail porque ${mail.why} Para desligar, abra ${this.publicBaseUrl}/conta.`,
      });
      return true;
    } catch (error) {
      // Let the job's retry (or the next occasion) try again.
      await this.notices.release(kind, person.userId, person.lastSentAt);
      throw error;
    }
  }
}
