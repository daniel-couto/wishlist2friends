package br.com.wish2friends.feature.product

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.ProductSuggestion
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The real screen with sample data, in the 1080x1920 size Google Play asks for (docs/release/play-store.md). */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h640dp-xxhdpi")
class PlayListingScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    private fun suggestion(id: String, title: String) = ProductSuggestion(
        productId = id,
        title = title,
        brand = null,
        imageUrl = null,
        originalImageUrl = null,
        url = "https://loja.example/$id",
        storeDomain = "loja.example",
    )

    @Test
    fun suggestions() {
        val state = AddItemState(
            text = "cafeteira",
            suggestions = listOf(
                suggestion("p1", "Cafeteira elétrica 1,2 L com jarra de vidro 127V"),
                suggestion("p2", "Cafeteira elétrica 1,2 L com jarra de vidro 220V"),
                suggestion("p3", "Cafeteira italiana de alumínio para 6 xícaras"),
            ),
        )
        compose.setContent { W2fTheme(darkTheme = false) { AddItemScreen(state, AddItemActions()) } }
        compose.onRoot().captureRoboImage("src/test/screenshots/play_add_item.png")
    }
}
