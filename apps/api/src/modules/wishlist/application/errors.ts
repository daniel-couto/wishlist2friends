/**
 * "not_found" is also returned when the resource exists but the caller may not see it:
 * answering 403 would confirm that a private list or item exists (IDOR hardening, prompt §8).
 */
export type WishlistError =
  | { readonly kind: 'not_found' }
  | { readonly kind: 'owner_cannot_reserve' }
  | { readonly kind: 'exceeds_desired_quantity' }
  | { readonly kind: 'too_many_items' };

export const notFound = { kind: 'not_found' } as const;
