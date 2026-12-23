package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.CatalogMatch
import br.com.wish2friends.core.model.Contribution
import br.com.wish2friends.core.model.ContributionStatus
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendItem
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.FriendWishlistSummary
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.NewItem
import br.com.wish2friends.core.model.PixPayment
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.ProductFacts
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.ProductSuggestion
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.SafetyBriefing
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.model.Visibility
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import br.com.wish2friends.core.model.WishlistItem
import br.com.wish2friends.core.network.generated.models.AddItemRequest
import br.com.wish2friends.core.network.generated.models.ExtractionSource
import br.com.wish2friends.core.network.generated.models.Contribution as ApiContribution
import br.com.wish2friends.core.network.generated.models.ContributionStatus as ApiContributionStatus
import br.com.wish2friends.core.network.generated.models.Friend as ApiFriend
import br.com.wish2friends.core.network.generated.models.FriendWishlists as ApiFriendWishlists
import br.com.wish2friends.core.network.generated.models.PoolPaymentLock as ApiPoolPaymentLock
import br.com.wish2friends.core.network.generated.models.PoolStatus as ApiPoolStatus
import br.com.wish2friends.core.network.generated.models.PoolView as ApiPoolView
import br.com.wish2friends.core.network.generated.models.Priority as ApiPriority
import br.com.wish2friends.core.network.generated.models.ProductPreview as ApiProductPreview
import br.com.wish2friends.core.network.generated.models.ProductSuggestion as ApiProductSuggestion
import br.com.wish2friends.core.network.generated.models.ReportReason as ApiReportReason
import br.com.wish2friends.core.network.generated.models.SafetyBriefing as ApiSafetyBriefing
import br.com.wish2friends.core.network.generated.models.SharedWishlist as ApiSharedWishlist
import br.com.wish2friends.core.network.generated.models.StoreSuggestion as ApiStoreSuggestion
import br.com.wish2friends.core.network.generated.models.Visibility as ApiVisibility
import br.com.wish2friends.core.network.generated.models.Wishlist as ApiWishlist
import br.com.wish2friends.core.network.generated.models.WishlistDetail as ApiWishlistDetail

/**
 * Generated DTOs stop here: features only see core:model (checked by Konsist). Image URLs prefer
 * the API's image proxy, which is relative to the API origin, so [resolve] makes them absolute.
 */
internal class Mappers(private val resolve: (String) -> String) {
    fun wishlist(w: ApiWishlist) = Wishlist(
        id = w.id,
        title = w.title,
        description = w.description,
        visibility = visibility(w.visibility),
        itemCount = w.itemCount,
        suspended = w.suspended,
    )

    fun detail(d: ApiWishlistDetail) = WishlistDetail(
        wishlist = wishlist(d.wishlist),
        items = d.items.map {
            WishlistItem(
                id = it.id,
                title = it.title,
                url = it.url,
                imageUrl = image(it.imageProxyUrl, it.imageUrl),
                price = money(it.priceCents, it.currency),
                storeDomain = it.storeDomain,
                priority = priority(it.priority),
                desiredQuantity = it.desiredQuantity,
                note = it.note,
            )
        },
    )

    fun friend(f: ApiFriend) = Friend(userId = f.userId, name = f.name)

    fun friendLists(f: ApiFriendWishlists) = FriendWishlists(
        ownerName = f.ownerName,
        lists = f.items.map { FriendWishlistSummary(it.id, it.title, it.description, it.itemCount) },
    )

    fun friendWishlist(id: String, s: ApiSharedWishlist) = FriendWishlist(
        id = id,
        title = s.title,
        description = s.description,
        ownerName = s.ownerName,
        items = s.items.map {
            FriendItem(
                item = WishlistItem(
                    id = it.id,
                    title = it.title,
                    url = it.url,
                    imageUrl = image(it.imageProxyUrl, it.imageUrl),
                    price = money(it.priceCents, it.currency),
                    storeDomain = it.storeDomain,
                    priority = priority(it.priority),
                    desiredQuantity = it.desiredQuantity,
                    note = it.note,
                ),
                reservedQuantity = it.reservedQuantity,
                myReservedQuantity = it.myReservedQuantity,
            )
        },
    )

    fun pool(p: ApiPoolView) = Pool(
        id = p.id,
        itemId = p.itemId,
        target = Money(p.targetCents.toLong()),
        declared = Money(p.declaredCents.toLong()),
        confirmed = Money(p.confirmedCents.toLong()),
        open = p.status == ApiPoolStatus.OPEN,
        ownerName = p.ownerName,
        payment = p.payment?.let { PixPayment(it.beneficiaryName, it.key, it.brCode, it.recentlyChanged) },
        myContributions = p.myContributions.filter { it.mine }.map(::contribution),
        briefingRequired = p.paymentLock == ApiPoolPaymentLock.SAFETY_BRIEFING,
    )

    fun safetyBriefing(b: ApiSafetyBriefing) = SafetyBriefing(
        version = b.version,
        title = b.title,
        steps = b.steps.map { SafetyBriefing.Step(it.title, it.paragraphs) },
        question = b.quiz.question,
        options = b.quiz.options.map { SafetyBriefing.Option(it.id, it.text) },
        correctOptionId = b.quiz.correctOptionId,
        explanation = b.quiz.explanation,
        acknowledgement = b.acknowledgement,
    )

    fun preview(p: ApiProductPreview) = ProductPreview(
        url = p.url,
        title = p.title?.value,
        imageUrl = image(p.imageProxyUrl, p.imageUrl?.value),
        price = money(p.priceCents?.value, p.currency?.value),
        storeDomain = p.storeDomain,
        facts = ProductFacts(
            imageUrl = p.imageUrl?.value,
            brand = p.brand?.value,
            gtin = p.gtin?.value,
            mpn = p.mpn?.value,
            sku = p.sku?.value,
            priceSource = p.priceCents?.source?.value,
        ),
        match = p.catalogMatch?.let { CatalogMatch(it.productId, it.title, image(it.imageProxyUrl, null), it.needsConfirmation) },
    )

    fun suggestion(s: ApiProductSuggestion) = ProductSuggestion(
        productId = s.productId,
        title = s.title,
        brand = s.brand,
        imageUrl = image(s.imageProxyUrl, s.imageUrl),
        originalImageUrl = s.imageUrl,
        url = s.url,
        storeDomain = s.storeDomain,
    )

    fun newItem(i: NewItem) = AddItemRequest(
        title = i.title,
        url = i.url,
        imageUrl = i.facts.imageUrl,
        priceCents = i.price?.let { Math.toIntExact(it.cents) },
        currency = i.price?.currency,
        brand = i.facts.brand,
        gtin = i.facts.gtin,
        mpn = i.facts.mpn,
        sku = i.facts.sku,
        priority = when (i.priority) {
            Priority.LOW -> ApiPriority.LOW
            Priority.MEDIUM -> ApiPriority.MEDIUM
            Priority.HIGH -> ApiPriority.HIGH
        },
        desiredQuantity = i.desiredQuantity,
        note = i.note,
        priceSource = i.price?.let { priceSource(i.facts.priceSource) },
        confirmedProductId = i.confirmedProductId,
    )

    fun storeSuggestion(s: ApiStoreSuggestion) = StoreSuggestion(
        id = s.id,
        itemId = s.itemId,
        url = s.url,
        host = s.host,
        price = money(s.priceCents, null),
        suggestedByName = s.suggestedByName,
        createdAt = s.createdAt,
        mine = s.mine,
        canRemove = s.canRemove,
    )

    fun reportReason(r: ReportReason) = when (r) {
        ReportReason.FRAUD -> ApiReportReason.FRAUD
        ReportReason.OFFENSIVE -> ApiReportReason.OFFENSIVE
        ReportReason.SPAM -> ApiReportReason.SPAM
        ReportReason.OTHER -> ApiReportReason.OTHER
    }

    private fun priceSource(name: String?) = ExtractionSource.entries.firstOrNull { it.value == name } ?: ExtractionSource.MANUAL

    private fun contribution(c: ApiContribution) = Contribution(
        id = c.id,
        amount = Money(c.amountCents.toLong()),
        status = when (c.status) {
            ApiContributionStatus.DECLARED -> ContributionStatus.DECLARED
            ApiContributionStatus.CONFIRMED -> ContributionStatus.CONFIRMED
            ApiContributionStatus.REJECTED -> ContributionStatus.REJECTED
        },
        anonymous = c.anonymous,
    )

    private fun image(proxy: String?, original: String?): String? = proxy?.let(resolve) ?: original

    private fun money(cents: Int?, currency: String?) = cents?.let { Money(it.toLong(), currency ?: "BRL") }

    private fun visibility(v: ApiVisibility) = when (v) {
        ApiVisibility.PRIVATE -> Visibility.PRIVATE
        ApiVisibility.FRIENDS -> Visibility.FRIENDS
        ApiVisibility.LINK -> Visibility.LINK
    }

    private fun priority(p: ApiPriority) = when (p) {
        ApiPriority.LOW -> Priority.LOW
        ApiPriority.MEDIUM -> Priority.MEDIUM
        ApiPriority.HIGH -> Priority.HIGH
    }
}
