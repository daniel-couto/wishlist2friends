package br.com.wish2friends.feature.wishlist

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.Visibility
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import br.com.wish2friends.core.model.WishlistItem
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

    private fun item(id: String, title: String, cents: Long) = WishlistItem(
        id = id, title = title, url = null, imageUrl = null, price = Money(cents), storeDomain = "loja.example",
        priority = Priority.MEDIUM, desiredQuantity = 1, note = null,
    )

    @Test
    fun myList() {
        val list = Wishlist("l1", "Meu aniversário", null, Visibility.FRIENDS, 4, false)
        val items = listOf(
            item("i1", "Fone de ouvido sem fio", 24900),
            item("i2", "Livro de receitas brasileiras", 8990),
            item("i3", "Cafeteira elétrica 1,2 L", 18990),
            item("i4", "Mochila para notebook", 15990),
        )
        compose.setContent {
            W2fTheme(darkTheme = false) { MyListScreen(Loadable(WishlistDetail(list, items)), mapOf("i1" to 2), {}, {}, {}, {}) }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/play_my_list.png")
    }
}
