package br.com.wish2friends.core.model

import java.text.NumberFormat
import kotlinx.serialization.Serializable

/** The cheapest known price of an item, and where it is (ADR-0047). */
data class GiftPrice(
    val money: Money,
    val url: String?,
    val storeDomain: String?,
    /** When the store page was read; null for a price the list's owner typed. */
    val checkedAt: String?,
)

/** An item on a friend's list that can still be given. */
data class GiftIdea(
    val itemId: String,
    val wishlistId: String,
    val friendName: String,
    val listTitle: String,
    val title: String,
    val note: String?,
    val imageUrl: String?,
    val price: GiftPrice?,
)

/** An item that got cheaper in the last week (ADR-0048). [mine]: this person already reserved it. */
data class PriceDrop(val idea: GiftIdea, val before: Money, val mine: Boolean)

/** E-mails about giving. Off until the person turns them on. */
data class GiftNotices(val priceDrops: Boolean, val weeklyWish: Boolean)

/** What this person promised to give, across every list (ADR-0046). */
@Serializable
data class MyReservations(val items: List<MyReservation>, val removed: List<RemovedReservation>)

@Serializable
data class MyReservation(
    val itemId: String,
    val ownerName: String,
    val quantity: Int,
    val purchased: Boolean,
    /** Null when the list is no longer visible to this person. */
    val gift: ReservedGift?,
)

@Serializable
data class ReservedGift(
    val title: String,
    val listTitle: String,
    /** Set when the owner is a friend; otherwise the list opens through [shareToken], on the website. */
    val friendWishlistId: String?,
    val shareToken: String?,
    val url: String?,
    val imageUrl: String?,
    val note: String?,
    val price: Money?,
    /** When the price was read from the store; null when the list's owner typed it. */
    val priceReadAt: String?,
)

/** An item this person had reserved and the owner deleted. */
@Serializable
data class RemovedReservation(val id: String, val ownerName: String, val itemTitle: String, val purchased: Boolean)

/** The notes that go with gifts (ADR-0049). */
@Serializable
data class GiftNoteBox(val written: List<WrittenNote>, val received: List<ReceivedNote>)

@Serializable
data class WrittenNote(
    val id: String,
    /** Null after the owner deleted the item. */
    val itemId: String?,
    val itemTitle: String,
    val toName: String,
    /** Null after delivery. */
    val message: String?,
    val deliveredAt: String?,
)

@Serializable
data class ReceivedNote(val id: String, val itemTitle: String, val fromName: String, val message: String, val deliveredAt: String)

const val GIFT_NOTE_MAX = 300

private val LINK = Regex("""://|\bwww\.""", RegexOption.IGNORE_CASE)

/** The API refuses notes with links: a link in a message is how scams travel. */
fun hasLink(text: String): Boolean = LINK.containsMatchIn(text)

/** A round amount as people say it: "R$ 50". */
fun formatWholeReais(reais: Int): String = "R$\u00A0" + NumberFormat.getIntegerInstance(Money.PT_BR).format(reais)
