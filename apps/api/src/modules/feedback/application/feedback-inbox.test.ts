import { describe, expect, it } from 'vitest';
import type { Feedback, FeedbackStatus } from '../domain/feedback.js';
import { FeedbackInbox } from './feedback-inbox.js';
import type { FeedbackFilter, FeedbackRepository, FeedbackWithContact } from './ports.js';

class InMemoryFeedback implements FeedbackRepository {
  rows: Feedback[] = [];
  insert(f: Feedback) {
    this.rows.push(f);
    return Promise.resolve();
  }
  list(filter: FeedbackFilter, limit: number) {
    return Promise.resolve(
      this.rows
        .filter(
          (r) =>
            (!filter.status || r.status === filter.status) &&
            (!filter.kind || r.kind === filter.kind),
        )
        .slice(0, limit)
        .map((r): FeedbackWithContact => ({ ...r, contactEmail: null })),
    );
  }
  countByStatus() {
    const c = { new: 0, read: 0, planned: 0, done: 0, dismissed: 0 } as Record<
      FeedbackStatus,
      number
    >;
    for (const r of this.rows) c[r.status]++;
    return Promise.resolve(c);
  }
  update(id: string, changes: { status?: FeedbackStatus; adminNote?: string | null }, now: Date) {
    const i = this.rows.findIndex((r) => r.id === id);
    const row = this.rows[i];
    if (!row) return Promise.resolve(null);
    const next = { ...row, ...changes, updatedAt: now };
    this.rows[i] = next;
    return Promise.resolve({ ...next, contactEmail: null });
  }
}

const setup = () => {
  const repo = new InMemoryFeedback();
  let n = 0;
  const inbox = new FeedbackInbox(
    repo,
    { now: () => new Date('2026-12-14T12:00:00Z') },
    { next: () => `id-${++n}` },
  );
  return { repo, inbox };
};

describe('FeedbackInbox', () => {
  it('stores only the first path segment and drops contact consent without an account', async () => {
    const { repo, inbox } = setup();
    await inbox.send(null, {
      kind: 'bug',
      message: '  Não consigo entrar  ',
      page: '/l/segredo-do-link',
      platform: 'web',
      appVersion: null,
      allowContact: true,
    });
    expect(repo.rows[0]).toMatchObject({
      userId: null,
      message: 'Não consigo entrar',
      page: '/l',
      allowContact: false,
      status: 'new',
    });
  });

  it('keeps contact consent for signed-in senders', async () => {
    const { repo, inbox } = setup();
    await inbox.send('user-1', {
      kind: 'idea',
      message: 'Lista de casamento',
      platform: 'android',
      appVersion: '1.0.0 (3)',
      allowContact: true,
    });
    expect(repo.rows[0]).toMatchObject({
      userId: 'user-1',
      allowContact: true,
      appVersion: '1.0.0 (3)',
    });
  });

  it('updates status and note, and a blank note clears it', async () => {
    const { inbox } = setup();
    const f = await inbox.send('u', {
      kind: 'bug',
      message: 'quebrou',
      platform: 'web',
      allowContact: false,
    });
    const a = await inbox.update(f.id, { status: 'planned', adminNote: ' ver na v2 ' });
    expect(a.ok && a.value).toMatchObject({ status: 'planned', adminNote: 'ver na v2' });
    const b = await inbox.update(f.id, { adminNote: '   ' });
    expect(b.ok && b.value).toMatchObject({ status: 'planned', adminNote: null });
    expect(await inbox.update('missing', { status: 'read' })).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    });
  });
});
