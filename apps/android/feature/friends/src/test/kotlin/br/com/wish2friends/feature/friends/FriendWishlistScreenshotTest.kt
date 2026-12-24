package br.com.wish2friends.feature.friends

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.FriendWishlists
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
class FriendWishlistScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun friendList() {
        val reserved = mutableListOf<String>()
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendWishlistScreen(
                    state = Loadable(FriendWishlistUi(sampleList(), setOf("i3"), mapOf("i1" to 2))),
                    actionError = null,
                    reported = false,
                    onRefresh = {},
                    onReserve = { reserved += it },
                    onCancel = {},
                    onOpenPool = {},
                    onOpenStores = {},
                    onReport = { _, _ -> },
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

    @Test
    fun withoutPoolsTheirButtonIsGoneAndTheListCanBeReported() {
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendWishlistScreen(
                    state = Loadable(FriendWishlistUi(sampleList(), setOf("i3"))),
                    actionError = null,
                    reported = false,
                    onRefresh = {},
                    onReserve = {},
                    onCancel = {},
                    onOpenPool = null,
                    onOpenStores = {},
                    onReport = { _, _ -> },
                    onBack = {},
                )
            }
        }
        compose.onNodeWithTag("pool-i3").assertDoesNotExist()
        compose.onNodeWithTag("report-list").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun endingAFriendshipAndBlockingAskFirst() {
        var removed = 0
        var blocked = 0
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendListsScreen(
                    state = Loadable(FriendWishlists("Ana", emptyList())),
                    removeError = null,
                    onOpenList = {},
                    onRefresh = {},
                    onRemoveFriend = { removed++ },
                    onBlockFriend = { blocked++ },
                    onBack = {},
                )
            }
        }
        compose.onNodeWithTag("friend-options").performClick()
        compose.onNodeWithTag("remove-friend").performClick()
        assertEquals(0, removed)
        compose.onNodeWithTag("confirm-remove").performClick()
        assertEquals(1, removed)

        compose.onNodeWithTag("friend-options").performClick()
        compose.onNodeWithTag("block-friend").performClick()
        assertEquals(0, blocked)
        compose.onNodeWithTag("confirm").performClick()
        assertEquals(1, blocked)
    }
}
