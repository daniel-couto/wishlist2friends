package app.wishlist2friends.feature.friends

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import app.wishlist2friends.core.designsystem.W2fTheme
import app.wishlist2friends.core.model.Loadable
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
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class FriendWishlistScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun friendList() {
        val reserved = mutableListOf<String>()
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendWishlistScreen(
                    state = Loadable(FriendWishlistUi(sampleList(), setOf("i3"))),
                    actionError = null,
                    onRefresh = {},
                    onReserve = { reserved += it },
                    onCancel = {},
                    onOpenPool = {},
                    onBack = {},
                )
            }
        }
        compose.onNodeWithTag("cancel-i2").assertIsDisplayed()
        compose.onNodeWithTag("pool-i3").assertIsDisplayed()
        compose.onNodeWithTag("reserve-i1").performClick()
        assertEquals(listOf("i1"), reserved)
        compose.onRoot().captureRoboImage("src/test/screenshots/friend_wishlist.png")
    }
}
