package app.wishlist2friends.core.model

import kotlinx.serialization.Serializable

@Serializable
data class Me(val id: String, val name: String, val email: String)

/** Product data read from a store page, used to prefill an item before it is added. */
@Serializable
data class ProductPreview(
    val url: String,
    val title: String?,
    val imageUrl: String?,
    val price: Money?,
    val storeDomain: String,
)
