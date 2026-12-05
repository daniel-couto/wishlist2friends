package app.wishlist2friends.core.model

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

    companion object {
        private const val CENTS_PER_UNIT = 100.0
        val PT_BR: Locale = Locale.forLanguageTag("pt-BR")

        /** Parses what a person types ("12", "12,5", "1.234,56") into cents, or null when it is not a positive amount. */
        fun parseBrl(input: String): Long? {
            val cleaned = input.trim().removePrefix("R$").trim().replace(".", "").replace(',', '.')
            val value = cleaned.toBigDecimalOrNull() ?: return null
            if (value.signum() <= 0 || value.scale() > 2) return null
            return value.movePointRight(2).longValueExact()
        }
    }
}
