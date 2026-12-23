package br.com.wish2friends.feature.stores

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.Loadable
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
class StoresScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun aLinkOpensOnlyAfterTheWarning() {
        val opened = mutableListOf<String>()
        compose.setContent {
            W2fTheme(darkTheme = false) {
                StoresScreen(
                    itemTitle = "Fone de ouvido",
                    own = false,
                    state = Loadable(listOf(store("s1"), store("s2", mine = true, price = null))),
                    form = StoresForm(),
                    actions = StoresActions(onOpenLink = { opened += it }),
                )
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/other_stores.png")
        compose.onNodeWithTag("open-s1").performClick()
        assertEquals(emptyList<String>(), opened)
        compose.onNodeWithTag("leave").assertIsDisplayed()
        compose.onNodeWithTag("go").performClick()
        assertEquals(listOf("https://loja.example/s1"), opened)
        compose.onNodeWithTag("leave").assertDoesNotExist()
    }
}
