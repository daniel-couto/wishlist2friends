package br.com.wish2friends.core.model

import kotlinx.serialization.Serializable

@Serializable
data class Friend(val userId: String, val name: String)

@Serializable
data class FriendWishlistSummary(val id: String, val title: String, val description: String?, val itemCount: Int)

@Serializable
data class FriendWishlists(val ownerName: String, val lists: List<FriendWishlistSummary>)

/** An item on a friend's list, with what the friends of the owner can see about reservations. */
@Serializable
data class FriendItem(
    val item: WishlistItem,
    val reservedQuantity: Int,
    val myReservedQuantity: Int,
) {
    val available: Int get() = (item.desiredQuantity - reservedQuantity).coerceAtLeast(0)
    val canReserve: Boolean get() = available > 0
    val reservedByMe: Boolean get() = myReservedQuantity > 0
}

@Serializable
data class FriendWishlist(
    val id: String,
    val title: String,
    val description: String?,
    val ownerName: String,
    val items: List<FriendItem>,
)

@Serializable
data class FriendInvite(val token: String, val link: String)

/** Someone who opened the person's request link and is waiting for an answer (ADR-0040). */
data class FriendRequest(val id: String, val name: String, val email: String, val createdAt: String)

/** Someone this person blocked (ADR-0052). Only who blocked can see it. */
data class BlockedPerson(val userId: String, val name: String, val blockedAt: String)

/** The reusable link that lets people ask for friendship. It grants nothing by itself. */
data class RequestLink(val url: String, val expiresAt: String)
