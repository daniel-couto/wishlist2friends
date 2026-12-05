package app.wishlist2friends.core.model

import kotlinx.serialization.Serializable

@Serializable
enum class Visibility { PRIVATE, FRIENDS, LINK }

@Serializable
enum class Priority { LOW, MEDIUM, HIGH }

@Serializable
data class Wishlist(
    val id: String,
    val title: String,
    val description: String?,
    val visibility: Visibility,
    val itemCount: Int,
    val suspended: Boolean,
)

@Serializable
data class WishlistItem(
    val id: String,
    val title: String,
    val url: String?,
    val imageUrl: String?,
    val price: Money?,
    val storeDomain: String?,
    val priority: Priority,
    val desiredQuantity: Int,
    val note: String?,
)

@Serializable
data class WishlistDetail(val wishlist: Wishlist, val items: List<WishlistItem>)
