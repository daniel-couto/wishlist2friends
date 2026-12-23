package br.com.wish2friends.core.model

import kotlinx.serialization.Serializable

/** Another place to buy an item, suggested by a person and checked by nobody (ADR-0038). */
@Serializable
data class StoreSuggestion(
    val id: String,
    val itemId: String,
    val url: String,
    /** The host the link really goes to, as the API read it. Shown in bold so that fakes stand out. */
    val host: String,
    val price: Money?,
    val suggestedByName: String,
    val createdAt: String,
    val mine: Boolean,
    val canRemove: Boolean,
)

enum class ReportReason { FRAUD, OFFENSIVE, SPAM, OTHER }

fun List<StoreSuggestion>?.countByItem(): Map<String, Int> = orEmpty().groupingBy { it.itemId }.eachCount()
