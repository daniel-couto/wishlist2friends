import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { offers } from '../../catalog/infrastructure/catalog.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { friendships } from '../../social/infrastructure/social.schema.js';
import {
  reservations,
  wishlistItems,
  wishlists,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type { FriendWish, FriendWishes } from '../application/ports.js';

interface WishRow extends Record<string, unknown> {
  item_id: string;
  wishlist_id: string;
  friend_name: string;
  list_title: string;
  title: string;
  note: string | null;
  image_url: string | null;
  desired: number;
  reserved: number;
  price_cents: number | null;
  price_url: string | null;
  price_store: string | null;
  price_checked_at: Date | string | null;
}

/**
 * Items the viewer may see through friendship (same rule as Wishlist.isViewableByFriend), with units left
 * and not reserved by the viewer. The price is the cheapest offer of the product, in reais and in stock;
 * without any, what the owner's item says.
 */
function openWishes(viewerId: string): SQL {
  return sql`
    select i.id as item_id, w.id as wishlist_id, w.owner_id, u.name as friend_name,
      w.title as list_title, i.title, i.note, i.image_url, i.desired_quantity as desired,
      r.total as reserved,
      coalesce(best.price_cents, own.price_cents) as price_cents,
      case when best.price_cents is null then i.url else best.url end as price_url,
      case when best.price_cents is null then i.store_domain else best.store_domain end as price_store,
      case when best.price_cents is null then own.captured_at else best.last_checked_at end
        as price_checked_at
    from ${friendships} f
    join ${wishlists} w
      on w.owner_id = case when f.user_a = ${viewerId} then f.user_b else f.user_a end
    join ${users} u on u.id = w.owner_id
    join ${wishlistItems} i on i.wishlist_id = w.id
    cross join lateral (
      select coalesce(sum(x.quantity), 0)::int as total,
        coalesce(bool_or(x.user_id = ${viewerId}), false) as mine
      from ${reservations} x where x.item_id = i.id
    ) r
    left join lateral (
      select o.price_cents, o.url, o.store_domain, o.last_checked_at
      from ${offers} o
      where o.product_id = (select p.product_id from ${offers} p where p.id = i.offer_id)
        and o.price_cents is not null and o.currency = 'BRL' and o.availability <> 'out_of_stock'
      order by o.price_cents limit 1
    ) best on true
    left join lateral (
      select i.price_cents,
        case when i.price_source <> 'manual' then i.price_captured_at end as captured_at
      where i.currency = 'BRL'
    ) own on true
    where (f.user_a = ${viewerId} or f.user_b = ${viewerId})
      and w.visibility <> 'private' and w.suspended_at is null
      and r.total < i.desired_quantity and not r.mine`;
}

export class DrizzleFriendWishes implements FriendWishes {
  constructor(private readonly db: Database) {}

  async underBudget(input: Parameters<FriendWishes['underBudget']>[0]): Promise<FriendWish[]> {
    const { rows } = await this.db.execute<WishRow>(sql`
      with open as (${openWishes(input.viewerId)}),
      shuffled as (
        select *, md5(${input.seed}::text || item_id::text) as spot from open
        where price_cents <= ${input.maxCents}
      ),
      per_friend as (
        select *, row_number() over (partition by owner_id order by spot) as nth from shuffled
      )
      select * from per_friend where nth <= ${input.perFriend}
      order by spot limit ${input.limit}`);
    return rows.map(toWish);
  }
}

function toWish(r: WishRow): FriendWish {
  return {
    itemId: r.item_id,
    wishlistId: r.wishlist_id,
    friendName: r.friend_name,
    listTitle: r.list_title,
    title: r.title,
    note: r.note,
    imageUrl: r.image_url,
    desiredQuantity: r.desired,
    reservedQuantity: r.reserved,
    price:
      r.price_cents === null
        ? null
        : {
            cents: r.price_cents,
            currency: 'BRL',
            url: r.price_url,
            storeDomain: r.price_store,
            checkedAt: r.price_checked_at === null ? null : new Date(r.price_checked_at),
          },
  };
}
