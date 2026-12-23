package br.com.wish2friends.feature.product

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.ProductSuggestion
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class AddItemScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    private fun suggestion(id: String, title: String) = ProductSuggestion(
        productId = id,
        title = title,
        brand = "Marca",
        imageUrl = null,
        originalImageUrl = null,
        url = "https://loja.example/$id",
        storeDomain = "loja.example",
    )

    @Test
    fun suggestions() {
        val picked = mutableListOf<String>()
        val state = AddItemState(
            text = "cafeteira",
            suggestions = listOf(
                suggestion("p1", "Cafeteira elétrica programável 1,2 L com jarra de vidro e filtro permanente 127V"),
                suggestion("p2", "Cafeteira elétrica programável 1,2 L com jarra de vidro e filtro permanente 220V"),
            ),
        )
        compose.setContent {
            W2fTheme(darkTheme = false) { AddItemScreen(state, AddItemActions(onPick = { picked += it.productId })) }
        }
        compose.onNodeWithTag("personal").assertIsDisplayed()
        compose.onNodeWithTag("suggestion-p2").performClick()
        assertEquals(listOf("p2"), picked)
        compose.onRoot().captureRoboImage("src/test/screenshots/add_item_suggestions.png")
    }

    @Test
    fun personalDescription() {
        val state = AddItemState(form = ItemForm(title = "Meias de lã, número 38"))
        compose.setContent { W2fTheme(darkTheme = false) { AddItemScreen(state, AddItemActions()) } }
        compose.onNodeWithTag("save").assertExists()
        compose.onRoot().captureRoboImage("src/test/screenshots/add_item_personal.png")
    }
}
