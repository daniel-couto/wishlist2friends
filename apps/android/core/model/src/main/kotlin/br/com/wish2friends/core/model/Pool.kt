package br.com.wish2friends.core.model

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
    /** The Pix key is hidden until this person finishes the safety briefing (ADR-0034). */
    val briefingRequired: Boolean = false,
) {
    /** Confirmed share of the target, from 0 to 1. */
    val progress: Float
        get() = if (target.cents <= 0) 0f else (confirmed.cents.toFloat() / target.cents).coerceIn(0f, 1f)
}

/** The short safety tutorial shown before the Pix key; the text comes from the API (ADR-0034). */
data class SafetyBriefing(
    val version: String,
    val title: String,
    val steps: List<Step>,
    val question: String,
    val options: List<Option>,
    val correctOptionId: String,
    val explanation: String,
    val acknowledgement: String,
) {
    data class Step(val title: String, val paragraphs: List<String>)

    data class Option(val id: String, val text: String)
}
