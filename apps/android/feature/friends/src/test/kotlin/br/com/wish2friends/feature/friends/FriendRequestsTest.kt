package br.com.wish2friends.feature.friends

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.BlockedPerson
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendRequest
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.RequestLink
import br.com.wish2friends.core.testing.FakeFriendRequestsRepository
import br.com.wish2friends.core.testing.FakeFriendsRepository
import br.com.wish2friends.core.testing.FakeModerationRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import com.github.takahirom.roborazzi.captureRoboImage
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val bia = FriendRequest("r1", "Bia", "bia@example.com", "2026-12-23T15:00:00.000Z")
private val eva = BlockedPerson("u9", "Eva", "2026-12-20T15:00:00.000Z")

class FriendRequestsViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val requests = FakeFriendRequestsRepository().apply { waiting.value = listOf(bia) }
    private val friends = FakeFriendsRepository()

    private val moderation = FakeModerationRepository()

    private fun viewModel() = FriendRequestsViewModel(requests, friends, moderation)

    @Test
    fun `approving removes the request and refreshes the friends`() = runTest {
        val vm = viewModel()
        vm.approve("r1")
        assertEquals(listOf("r1"), requests.approved)
        assertEquals(emptyList<FriendRequest>(), vm.state.value.waiting)
        assertEquals(emptyList<Friend>(), friends.friends.value)
    }

    @Test
    fun `blocking removes the request and shows the person as blocked`() = runTest {
        val vm = viewModel()
        moderation.blockedOnServer = listOf(eva)
        vm.block("r1")
        assertEquals(listOf("r1"), requests.blocked)
        assertEquals(emptyList<FriendRequest>(), vm.state.value.waiting)
        assertEquals(listOf(eva), moderation.blocked.value)
    }

    @Test
    fun `unblocking keeps the person in the list when it fails`() = runTest {
        moderation.blockedOnServer = listOf(eva)
        val vm = BlocksViewModel(moderation)
        assertEquals(listOf(eva), vm.state.value.people)
        moderation.failWith = AppError.Offline
        vm.unblock("u9")
        assertEquals(listOf(eva), vm.state.value.people)
        assertEquals(AppError.Offline, vm.state.value.error)

        moderation.failWith = null
        vm.unblock("u9")
        assertEquals(BlocksUi(), vm.state.value)
    }

    @Test
    fun `creates, replaces and turns off the link`() = runTest {
        val vm = viewModel()
        assertTrue(vm.state.value.linkKnown)
        assertNull(vm.state.value.link)
        vm.createLink()
        vm.createLink()
        assertEquals("https://w2f.example/pedido/tok2", vm.state.value.link?.url)
        vm.turnOffLink()
        assertNull(vm.state.value.link)
    }

    @Test
    fun `a failed answer keeps the request and shows why`() = runTest {
        val vm = viewModel()
        requests.failWith = AppError.Offline
        vm.decline("r1")
        assertEquals(listOf(bia), vm.state.value.waiting)
        assertEquals(AppError.Offline, vm.state.value.error)
        assertFalse(vm.state.value.busy)
    }

    @Test
    fun `an unknown link is not shown as no link`() = runTest {
        requests.failWith = AppError.Offline
        assertFalse(viewModel().state.value.linkKnown)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class FriendRequestsScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun approvingTakesTwoSteps() {
        val approved = mutableListOf<String>()
        val ui = FriendRequestsUi(
            waiting = listOf(bia),
            link = RequestLink("https://w2f.example/pedido/tok", "2027-01-22T15:00:00.000Z"),
            linkKnown = true,
        )
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendsScreen(
                    state = Loadable(listOf(Friend("u2", "Caio"))),
                    requests = ui,
                    inviteError = null,
                    onOpenFriend = {},
                    onRefresh = {},
                    onInvite = {},
                    requestActions = FriendRequestActions(onApprove = { approved += it }),
                )
            }
        }
        compose.onNodeWithTag("share-link").assertIsDisplayed()
        compose.onNodeWithTag("approve-r1").performClick()
        assertEquals(emptyList<String>(), approved)
        compose.onRoot().captureRoboImage("src/test/screenshots/friend_requests.png")
        compose.onNodeWithTag("confirm-r1").performClick()
        assertEquals(listOf("r1"), approved)
    }

    @Test
    fun blockingAndUnblockingAskFirst() {
        val blocked = mutableListOf<String>()
        val unblocked = mutableListOf<String>()
        compose.setContent {
            W2fTheme(darkTheme = false) {
                FriendsScreen(
                    state = Loadable(listOf(Friend("u2", "Caio"))),
                    requests = FriendRequestsUi(waiting = listOf(bia)),
                    inviteError = null,
                    onOpenFriend = {},
                    onRefresh = {},
                    onInvite = {},
                    requestActions = FriendRequestActions(onBlock = { blocked += it }),
                    blocks = BlocksUi(listOf(eva)),
                    onUnblock = { unblocked += it },
                )
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/friend_blocks.png")
        compose.onNodeWithTag("block-r1").performClick()
        assertEquals(emptyList<String>(), blocked)
        compose.onNodeWithTag("confirm").performClick()
        assertEquals(listOf("r1"), blocked)

        compose.onNodeWithTag("unblock-u9").performClick()
        assertEquals(emptyList<String>(), unblocked)
        compose.onNodeWithTag("confirm").performClick()
        assertEquals(listOf("u9"), unblocked)
    }
}
