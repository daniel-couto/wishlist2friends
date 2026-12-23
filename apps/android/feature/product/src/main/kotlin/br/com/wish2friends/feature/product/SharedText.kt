package br.com.wish2friends.feature.product

/**
 * Finds the product link in what another app shared. Store apps often send "Look at this! <url>"
 * or a title on one line and the link on the next, so the first http(s) URL wins.
 */
object SharedText {
    private val url = Regex("""https?://[^\s<>"]+""", RegexOption.IGNORE_CASE)

    fun firstUrl(text: String?): String? = text?.let { url.find(it)?.value?.trimEnd('.', ',', ')', ';') }

    /** "loja.com.br/p/1", as some browsers copy it: a domain ending in letters, then "www." or a path. */
    private val bare = Regex(
        """(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\S*|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/\S*)""",
        RegexOption.IGNORE_CASE,
    )

    /**
     * The "add an item" field takes a product name or a store link (ADR-0041). Returns the link, or
     * null when the text is a product name.
     */
    fun linkIn(text: String): String? = firstUrl(text) ?: text.trim().takeIf(bare::matches)?.let { "https://$it" }
}
