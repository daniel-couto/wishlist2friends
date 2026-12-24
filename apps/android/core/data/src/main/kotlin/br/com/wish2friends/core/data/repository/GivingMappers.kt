package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.GiftPrice
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.MyReservation
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.model.ReceivedNote
import br.com.wish2friends.core.model.RemovedReservation
import br.com.wish2friends.core.model.ReservedGift
import br.com.wish2friends.core.model.WrittenNote
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.ExtractionSource
import javax.inject.Inject
import br.com.wish2friends.core.network.generated.models.GiftIdea as ApiGiftIdea
import br.com.wish2friends.core.network.generated.models.GiftNoteBox as ApiGiftNoteBox
import br.com.wish2friends.core.network.generated.models.MyReservationList as ApiMyReservationList
import br.com.wish2friends.core.network.generated.models.PriceDrop as ApiPriceDrop
import br.com.wish2friends.core.network.generated.models.ReservedGift as ApiReservedGift

/** Generated DTOs of the giving area to the app's models, like [Mappers]. */
internal class GivingMappers @Inject constructor(private val api: ApiClient) {
    fun idea(i: ApiGiftIdea) = GiftIdea(
        itemId = i.itemId,
        wishlistId = i.wishlistId,
        friendName = i.friendName,
        listTitle = i.listTitle,
        title = i.title,
        note = i.note,
        imageUrl = image(i.imageProxyUrl),
        price = i.price?.let { GiftPrice(Money(it.cents.toLong(), it.currency), it.url, it.storeDomain, it.checkedAt) },
    )

    fun drop(d: ApiPriceDrop) = PriceDrop(
        idea = GiftIdea(
            itemId = d.itemId,
            wishlistId = d.wishlistId,
            friendName = d.friendName,
            listTitle = d.listTitle,
            title = d.title,
            note = d.note,
            imageUrl = image(d.imageProxyUrl),
            price = d.price?.let { GiftPrice(Money(it.cents.toLong(), it.currency), it.url, it.storeDomain, it.checkedAt) },
        ),
        before = Money(d.fromCents.toLong(), d.price?.currency ?: "BRL"),
        mine = d.mine,
    )

    fun reservations(r: ApiMyReservationList) = MyReservations(
        items = r.items.map { MyReservation(it.itemId, it.ownerName, it.quantity, it.purchasedAt != null, it.gift?.let(::gift)) },
        removed = r.removed.map { RemovedReservation(it.id, it.ownerName, it.itemTitle, it.purchased) },
    )

    fun notes(b: ApiGiftNoteBox) = GiftNoteBox(
        written = b.written.map { WrittenNote(it.id, it.itemId, it.itemTitle, it.toName, it.message, it.deliveredAt) },
        received = b.received.map { ReceivedNote(it.id, it.itemTitle, it.fromName, it.message, it.deliveredAt) },
    )

    private fun gift(g: ApiReservedGift) = ReservedGift(
        title = g.title,
        listTitle = g.listTitle,
        friendWishlistId = g.friendWishlistId,
        shareToken = g.shareToken,
        url = g.url,
        imageUrl = image(g.imageProxyUrl),
        note = g.note,
        price = g.priceCents?.let { Money(it.toLong(), g.currency ?: "BRL") },
        priceReadAt = g.priceCapturedAt.takeIf { g.priceSource != ExtractionSource.MANUAL },
    )

    /** The image proxy is relative to the API origin. */
    private fun image(path: String?): String? = path?.let { api.baseUrl.resolve(it)?.toString() ?: it }
}
