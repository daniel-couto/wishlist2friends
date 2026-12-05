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

describe('friend access and suspension', () => {
  const make = (visibility: 'private' | 'friends' | 'link') =>
    Wishlist.create({
      id: 'w1',
      ownerId: 'ana',
      title: 'Natal',
      visibility,
      now: new Date('2026-12-05T00:00:00Z'),
      newShareToken: () => 'tok_aaaaaaaaaaaaaaaa',
    });

  it('friends see friends and link lists, never private ones', () => {
    expect(make('friends').isViewableByFriend(true)).toBe(true);
    expect(make('link').isViewableByFriend(true)).toBe(true);
    expect(make('private').isViewableByFriend(true)).toBe(false);
    expect(make('friends').isViewableByFriend(false)).toBe(false);
  });

  it('a suspended list is hidden from friends and the link until unsuspended', () => {
    const w = make('link');
    w.suspend('fraude', new Date('2026-12-06T00:00:00Z'));
    expect(w.isViewableByLink('tok_aaaaaaaaaaaaaaaa')).toBe(false);
    expect(w.isViewableByFriend(true)).toBe(false);
    w.unsuspend(new Date('2026-12-07T00:00:00Z'));
    expect(w.isViewableByLink('tok_aaaaaaaaaaaaaaaa')).toBe(true);
  });
});
