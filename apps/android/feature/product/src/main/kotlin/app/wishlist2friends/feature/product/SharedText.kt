package app.wishlist2friends.feature.product

/**
 * Finds the product link in what another app shared. Store apps often send "Look at this! <url>"
 * or a title on one line and the link on the next, so the first http(s) URL wins.
 */
object SharedText {
    private val url = Regex("""https?://[^\s<>"]+""", RegexOption.IGNORE_CASE)

    fun firstUrl(text: String?): String? = text?.let { url.find(it)?.value?.trimEnd('.', ',', ')', ';') }
}
