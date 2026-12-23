package br.com.wish2friends.core.model

import kotlinx.serialization.Serializable

/** Product data read from a store page, used to prefill an item before it is added. */
@Serializable
data class ProductPreview(
    val url: String,
    val title: String?,
    /** What the app shows: the API's image proxy when there is one. */
    val imageUrl: String?,
    val price: Money?,
    val storeDomain: String,
    /** What the store page says, sent back when the item is saved. */
    val facts: ProductFacts = ProductFacts(),
    val match: CatalogMatch? = null,
)

/** Details the person does not edit in the app; they help the API recognize the product. */
@Serializable
data class ProductFacts(
    val imageUrl: String? = null,
    val brand: String? = null,
    val gtin: String? = null,
    val mpn: String? = null,
    val sku: String? = null,
    /** Where the price came from, in the API's own terms; null when a person typed it. */
    val priceSource: String? = null,
)

/** A product the catalog already knows that looks like the page just read (ADR-0020). */
@Serializable
data class CatalogMatch(
    val productId: String,
    val title: String,
    val imageUrl: String?,
    /** Ask "is it the same product?"; only a yes links the item to it. */
    val needsConfirmation: Boolean,
)

/** A product suggested while the person types (ADR-0041). It never says who added it. */
data class ProductSuggestion(
    val productId: String,
    val title: String,
    val brand: String?,
    val imageUrl: String?,
    val originalImageUrl: String?,
    val url: String,
    val storeDomain: String,
)

/** An item about to be added. Without [url] it is a personal description, seen only on the list. */
data class NewItem(
    val title: String,
    val url: String? = null,
    val price: Money? = null,
    val facts: ProductFacts = ProductFacts(),
    val priority: Priority = Priority.MEDIUM,
    val desiredQuantity: Int = 1,
    val note: String? = null,
    val confirmedProductId: String? = null,
)
