package br.com.wish2friends.feature.friends

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.RequestLink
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

    @Test
    fun friendList() {
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendWishlistScreen(
                    state = Loadable(FriendWishlistUi(sampleList(), emptySet(), mapOf("i1" to 2))),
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
        compose.onRoot().captureRoboImage("src/test/screenshots/play_friend_list.png")
    }

    @Test
    fun friends() {
        val link = RequestLink("https://w2f.example/pedido/tok", "2027-01-22T15:00:00.000Z")
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendsScreen(
                    state = Loadable(listOf(Friend("u1", "Ana"), Friend("u2", "Caio"), Friend("u3", "Bia"))),
                    requests = FriendRequestsUi(link = link, linkKnown = true),
                    inviteError = null,
                    onOpenFriend = {},
                    onRefresh = {},
                    onInvite = {},
                    requestActions = FriendRequestActions(),
                )
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/play_friends.png")
    }
}
