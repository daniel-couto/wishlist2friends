package app.wishlist2friends.core.model

import kotlinx.serialization.Serializable

@Serializable
enum class ContributionStatus { DECLARED, CONFIRMED, REJECTED }

@Serializable
data class Contribution(
    val id: String,
    val amount: Money,
    val status: ContributionStatus,
    val anonymous: Boolean,
)

/** How to pay the list owner directly. The app never moves money (ADR-0024). */
@Serializable
data class PixPayment(
    val beneficiaryName: String,
    val maskedKey: String,
    val brCode: String,
    /** The owner changed the Pix key in the last 24 hours: show a warning before anyone pays. */
    val recentlyChanged: Boolean,
)

@Serializable
data class Pool(
    val id: String,
    val itemId: String,
    val target: Money,
    val declared: Money,
    val confirmed: Money,
    val open: Boolean,
    val ownerName: String,
    val payment: PixPayment?,
    val myContributions: List<Contribution>,
) {
    /** Confirmed share of the target, from 0 to 1. */
    val progress: Float
        get() = if (target.cents <= 0) 0f else (confirmed.cents.toFloat() / target.cents).coerceIn(0f, 1f)
}
