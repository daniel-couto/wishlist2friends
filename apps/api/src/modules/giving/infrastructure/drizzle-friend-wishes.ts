import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { offers, pricePoints } from '../../catalog/infrastructure/catalog.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { friendships } from '../../social/infrastructure/social.schema.js';
import {
  reservations,
  wishlistItems,
  wishlists,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type { FriendWish, FriendWishes, PriceDropWish } from '../application/ports.js';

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

interface DropRow extends WishRow {
  from_cents: number;
  mine: boolean;
}

/**
 * Items the viewer may see through friendship (same rule as Wishlist.isViewableByFriend) and still give:
 * units left and not reserved by the viewer. `withMine` adds what they reserved and have not bought. The price is the cheapest offer of the product, in reais and in stock;
 * without any, what the owner's item says.
 */
function openWishes(viewerId: string, withMine = false): SQL {
  const available = sql`(not r.mine and r.total < i.desired_quantity)`;
  return sql`
    select i.id as item_id, w.id as wishlist_id, w.owner_id, u.name as friend_name,
      w.title as list_title, i.title, i.note, i.image_url, i.desired_quantity as desired,
      r.total as reserved, r.mine, linked.product_id, best.price_cents as store_cents,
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
    left join ${offers} linked on linked.id = i.offer_id
    cross join lateral (
      select coalesce(sum(x.quantity), 0)::int as total,
        coalesce(bool_or(x.user_id = ${viewerId}), false) as mine,
        coalesce(bool_or(x.user_id = ${viewerId} and x.purchased_at is not null), false) as bought
      from ${reservations} x where x.item_id = i.id
    ) r
    left join lateral (
      select o.price_cents, o.url, o.store_domain, o.last_checked_at
      from ${offers} o
      where o.product_id = linked.product_id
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
      and ${withMine ? sql`(${available} or (r.mine and not r.bought))` : available}`;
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

  async pickOne(viewerId: string, seed: string): Promise<FriendWish | null> {
    const { rows } = await this.db.execute<WishRow>(sql`
      with open as (${openWishes(viewerId)})
      select * from open
      order by md5(${seed}::text || owner_id::text), md5(${seed}::text || item_id::text)
      limit 1`);
    return rows[0] ? toWish(rows[0]) : null;
  }

  async priceDrops(input: Parameters<FriendWishes['priceDrops']>[0]): Promise<PriceDropWish[]> {
    const since = input.since.toISOString();
    // Price of each offer at `since`: its last point until then or, for a newer offer, its first point. So
    // finding out about a cheaper store does not count as a drop.
    const { rows } = await this.db.execute<DropRow>(sql`
      with open as (${openWishes(input.viewerId, true)}),
      dropped as (
        select open.*, before.cents as from_cents,
          1 - open.store_cents::float / before.cents as saved
        from open
        cross join lateral (
          select min(p.price_cents) as cents
          from ${offers} o
          cross join lateral (
            select pp.price_cents, pp.currency, pp.availability from ${pricePoints} pp
            where pp.offer_id = o.id
            order by pp.captured_at <= ${since} desc,
              case when pp.captured_at <= ${since} then pp.captured_at end desc,
              pp.captured_at
            limit 1
          ) p
          where o.product_id = open.product_id and p.currency = 'BRL'
            and p.availability <> 'out_of_stock'
        ) before
        where before.cents > 0
          and open.store_cents <= before.cents * (1 - ${input.minDrop}::float)
          ${input.productId ? sql`and open.product_id = ${input.productId}` : sql``}
      ),
      per_friend as (
        select *, row_number() over (partition by owner_id order by saved desc, item_id) as nth
        from dropped
      )
      select * from per_friend where nth <= ${input.perFriend}
      order by saved desc, item_id limit ${input.limit}`);
    return rows.map((r) => ({ ...toWish(r), fromCents: r.from_cents, mine: r.mine }));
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
