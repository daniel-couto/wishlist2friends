package app.wishlist2friends.core.data.repository

import app.wishlist2friends.core.model.Contribution
import app.wishlist2friends.core.model.ContributionStatus
import app.wishlist2friends.core.model.Friend
import app.wishlist2friends.core.model.FriendItem
import app.wishlist2friends.core.model.FriendWishlist
import app.wishlist2friends.core.model.FriendWishlistSummary
import app.wishlist2friends.core.model.FriendWishlists
import app.wishlist2friends.core.model.Money
import app.wishlist2friends.core.model.PixPayment
import app.wishlist2friends.core.model.Pool
import app.wishlist2friends.core.model.Priority
import app.wishlist2friends.core.model.ProductPreview
import app.wishlist2friends.core.model.Visibility
import app.wishlist2friends.core.model.Wishlist
import app.wishlist2friends.core.model.WishlistDetail
import app.wishlist2friends.core.model.WishlistItem
import app.wishlist2friends.core.network.generated.models.ContributionStatus as ApiContributionStatus
import app.wishlist2friends.core.network.generated.models.PoolStatus as ApiPoolStatus
import app.wishlist2friends.core.network.generated.models.Priority as ApiPriority
import app.wishlist2friends.core.network.generated.models.Visibility as ApiVisibility
import app.wishlist2friends.core.network.generated.models.Contribution as ApiContribution
import app.wishlist2friends.core.network.generated.models.Friend as ApiFriend
import app.wishlist2friends.core.network.generated.models.FriendWishlists as ApiFriendWishlists
import app.wishlist2friends.core.network.generated.models.PoolView as ApiPoolView
import app.wishlist2friends.core.network.generated.models.ProductPreview as ApiProductPreview
import app.wishlist2friends.core.network.generated.models.SharedWishlist as ApiSharedWishlist
import app.wishlist2friends.core.network.generated.models.Wishlist as ApiWishlist
import app.wishlist2friends.core.network.generated.models.WishlistDetail as ApiWishlistDetail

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
    )

    fun preview(p: ApiProductPreview) = ProductPreview(
        url = p.url,
        title = p.title?.value,
        imageUrl = image(p.imageProxyUrl, p.imageUrl?.value),
        price = money(p.priceCents?.value, p.currency?.value),
        storeDomain = p.storeDomain,
    )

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
