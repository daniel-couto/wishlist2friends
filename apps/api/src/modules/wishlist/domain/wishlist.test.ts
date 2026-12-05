import { describe, expect, it } from 'vitest';
import { Wishlist } from './wishlist.js';

const now = new Date('2026-12-05T00:00:00Z');
let n = 0;
const token = () => `token-${++n}`;

describe('Wishlist', () => {
  it('is private, non-indexable and keeps reservations secret by default', () => {
    const w = Wishlist.create({
      id: 'w',
      ownerId: 'o',
      title: ' Natal ',
      visibility: 'private',
      now,
      newShareToken: token,
    });
    expect(w.snapshot()).toMatchObject({
      title: 'Natal',
      shareToken: null,
      allowIndexing: false,
      revealReservationsToOwner: false,
    });
  });

  it('creates a share token when shared by link and validates it', () => {
    const w = Wishlist.create({
      id: 'w',
      ownerId: 'o',
      title: 'x',
      visibility: 'link',
      now,
      newShareToken: token,
    });
    expect(w.isViewableByLink(w.shareToken!)).toBe(true);
    expect(w.isViewableByLink('other')).toBe(false);
  });

  it('stops answering the link when made private, and restores the same link later', () => {
    const w = Wishlist.create({
      id: 'w',
      ownerId: 'o',
      title: 'x',
      visibility: 'link',
      now,
      newShareToken: token,
    });
    const original = w.shareToken!;
    w.update({ visibility: 'private' }, now, token);
    expect(w.isViewableByLink(original)).toBe(false);
    w.update({ visibility: 'link' }, now, token);
    expect(w.isViewableByLink(original)).toBe(true);
  });

  it('turns indexing off when the list is not public', () => {
    const w = Wishlist.create({
      id: 'w',
      ownerId: 'o',
      title: 'x',
      visibility: 'link',
      now,
      newShareToken: token,
    });
    w.update({ allowIndexing: true }, now, token);
    w.update({ visibility: 'private' }, now, token);
    expect(w.snapshot().allowIndexing).toBe(false);
  });

  it('rotating the token invalidates the old link', () => {
    const w = Wishlist.create({
      id: 'w',
      ownerId: 'o',
      title: 'x',
      visibility: 'link',
      now,
      newShareToken: token,
    });
    const old = w.shareToken!;
    w.rotateShareToken(now, token);
    expect(w.isViewableByLink(old)).toBe(false);
  });
});
