package app.wishlist2friends.feature.pool

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import app.wishlist2friends.core.designsystem.W2fTheme
import app.wishlist2friends.core.model.Loadable
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class PoolScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun poolWithRecentKeyChange() {
        compose.setContent {
            W2fTheme(darkTheme = false) {
                PoolScreen(Loadable(samplePool(recentlyChanged = true)), DeclareForm(), PoolActions())
            }
        }
        compose.onNodeWithTag("key-changed").assertIsDisplayed()
        compose.onNodeWithTag("copy-pix").assertExists()
        compose.onRoot().captureRoboImage("src/test/screenshots/pool_key_changed.png")
    }
}
