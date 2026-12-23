package br.com.wish2friends.core.model

import java.text.NumberFormat
import java.util.Currency
import java.util.Locale
import kotlinx.serialization.Serializable

/** An amount in the currency's minor unit (centavos for BRL), as the API sends it. */
@Serializable
data class Money(val cents: Long, val currency: String = "BRL") {
    fun format(locale: Locale = PT_BR): String {
        val format = NumberFormat.getCurrencyInstance(locale)
        runCatching { Currency.getInstance(currency) }.getOrNull()?.let { format.currency = it }
        return format.format(cents / CENTS_PER_UNIT)
    }

    /** The amount as a person would type it, to prefill a field: "1299,90". */
    fun toInput(): String {
        val fraction = (cents % CENTS_PER_UNIT.toLong()).toString().padStart(2, '0')
        return "${cents / CENTS_PER_UNIT.toLong()},$fraction"
    }

    companion object {
        private const val CENTS_PER_UNIT = 100.0
        val PT_BR: Locale = Locale.forLanguageTag("pt-BR")

        /** The API's limit for any amount: R$ 10 million. */
        private const val MAX_CENTS = 1_000_000_000L

        private val BRAZILIAN = Regex("""(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{0,2}))?""")

        /** "12.50": many Android number keyboards only offer the dot. */
        private val DOT_DECIMAL = Regex("""(\d+)\.(\d{0,2})""")

        /**
         * Parses what a person types ("12", "12,5", "12.50", "1.234,56") into cents, or null when it is
         * not a positive amount.
         */
        fun parseBrl(input: String): Long? {
            val cleaned = input.trim().removePrefix("R$").trim()
            val match = BRAZILIAN.matchEntire(cleaned) ?: DOT_DECIMAL.matchEntire(cleaned) ?: return null
            val (units, fraction) = match.destructured
            val cents = (units.replace(".", "") + fraction.padEnd(2, '0')).toLongOrNull() ?: return null
            return cents.takeIf { it in 1..MAX_CENTS }
        }
    }
}
