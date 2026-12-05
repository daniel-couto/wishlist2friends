export type Visibility = 'private' | 'friends' | 'link';

export interface WishlistProps {
  id: string;
  ownerId: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  shareToken: string | null;
  allowIndexing: boolean;
  revealReservationsToOwner: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Aggregate root for a list. Items live in their own repository (they are edited one at a time
 * and a list can be long), but every item change goes through a use case that first loads and
 * authorizes the Wishlist.
 */
export class Wishlist {
  private constructor(private props: WishlistProps) {}

  static create(input: {
    id: string;
    ownerId: string;
    title: string;
    description?: string | null;
    visibility: Visibility;
    now: Date;
    newShareToken: () => string;
  }): Wishlist {
    return new Wishlist({
      id: input.id,
      ownerId: input.ownerId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      visibility: input.visibility,
      shareToken: input.visibility === 'link' ? input.newShareToken() : null,
      allowIndexing: false, // privacy by default (prompt §8)
      revealReservationsToOwner: false, // keep the surprise by default (prompt §1.4)
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static restore(props: WishlistProps): Wishlist {
    return new Wishlist({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get ownerId(): string {
    return this.props.ownerId;
  }
  get visibility(): Visibility {
    return this.props.visibility;
  }
  get shareToken(): string | null {
    return this.props.shareToken;
  }
  snapshot(): Readonly<WishlistProps> {
    return { ...this.props };
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId === userId;
  }

  /** Who may open the list through its share link. Friends visibility arrives with friendships (Phase 3). */
  isViewableByLink(token: string): boolean {
    return (
      this.props.visibility === 'link' &&
      this.props.shareToken !== null &&
      this.props.shareToken === token
    );
  }

  update(
    changes: Partial<
      Pick<
        WishlistProps,
        'title' | 'description' | 'visibility' | 'allowIndexing' | 'revealReservationsToOwner'
      >
    >,
    now: Date,
    newShareToken: () => string,
  ): void {
    const next = { ...this.props };
    if (changes.title !== undefined) next.title = changes.title.trim();
    if (changes.description !== undefined) next.description = changes.description?.trim() || null;
    if (changes.allowIndexing !== undefined) next.allowIndexing = changes.allowIndexing;
    if (changes.revealReservationsToOwner !== undefined)
      next.revealReservationsToOwner = changes.revealReservationsToOwner;
    if (changes.visibility !== undefined) {
      next.visibility = changes.visibility;
      // Keep the token when leaving "link" so re-enabling restores the same link; it is ignored while not "link".
      if (changes.visibility === 'link' && !next.shareToken) next.shareToken = newShareToken();
    }
    if (next.visibility !== 'link') next.allowIndexing = false;
    next.updatedAt = now;
    this.props = next;
  }

  /** Invalidates the old link (e.g. it leaked to the wrong group). */
  rotateShareToken(now: Date, newShareToken: () => string): void {
    this.props = { ...this.props, shareToken: newShareToken(), updatedAt: now };
  }
}
