package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.NewItem
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.network.generated.models.AddItemRequest
import br.com.wish2friends.core.network.generated.models.ExtractionSource
import br.com.wish2friends.core.network.generated.models.Priority as ApiPriority
import br.com.wish2friends.core.network.generated.models.ReportReason as ApiReportReason
import br.com.wish2friends.core.network.generated.models.StoreSuggestion as ApiStoreSuggestion

internal fun NewItem.toRequest() = AddItemRequest(
    title = title,
    url = url,
    imageUrl = facts.imageUrl,
    priceCents = price?.let { Math.toIntExact(it.cents) },
    currency = price?.currency,
    brand = facts.brand,
    gtin = facts.gtin,
    mpn = facts.mpn,
    sku = facts.sku,
    priority = when (priority) {
        Priority.LOW -> ApiPriority.LOW
        Priority.MEDIUM -> ApiPriority.MEDIUM
        Priority.HIGH -> ApiPriority.HIGH
    },
    desiredQuantity = desiredQuantity,
    note = note,
    priceSource = price?.let { priceSource(facts.priceSource) },
    confirmedProductId = confirmedProductId,
)

private fun priceSource(name: String?) = ExtractionSource.entries.firstOrNull { it.value == name } ?: ExtractionSource.MANUAL

internal fun ApiStoreSuggestion.toModel() = StoreSuggestion(
    id = id,
    itemId = itemId,
    url = url,
    host = host,
    // The API only takes prices in reais here.
    price = priceCents?.let { Money(it.toLong()) },
    suggestedByName = suggestedByName,
    createdAt = createdAt,
    mine = mine,
    canRemove = canRemove,
)

internal fun ReportReason.toApi() = when (this) {
    ReportReason.FRAUD -> ApiReportReason.FRAUD
    ReportReason.OFFENSIVE -> ApiReportReason.OFFENSIVE
    ReportReason.SPAM -> ApiReportReason.SPAM
    ReportReason.OTHER -> ApiReportReason.OTHER
}
