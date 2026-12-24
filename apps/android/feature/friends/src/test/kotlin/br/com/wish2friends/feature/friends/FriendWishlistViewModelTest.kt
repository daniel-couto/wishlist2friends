package br.com.wish2friends.feature.friends

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import app.cash.turbine.test
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.FriendItem
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.WishlistItem
import br.com.wish2friends.core.testing.FakeFriendsRepository
import br.com.wish2friends.core.testing.FakeModerationRepository
import br.com.wish2friends.core.testing.FakePoolRepository
import br.com.wish2friends.core.testing.FakeStoresRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

internal fun sampleList(): FriendWishlist = FriendWishlist(
    id = "l1",
    title = "Aniversário da Ana",
    description = null,
    ownerName = "Ana",
    items = listOf(
        FriendItem(item("i1", "Livro de receitas", 8990), reservedQuantity = 0, myReservedQuantity = 0),
        FriendItem(item("i2", "Fone de ouvido", 24900), reservedQuantity = 1, myReservedQuantity = 1),
        FriendItem(item("i3", "Bicicleta", 159900), reservedQuantity = 1, myReservedQuantity = 0),
    ),
)

private fun item(id: String, title: String, cents: Long) = WishlistItem(
    id = id, title = title, url = null, imageUrl = null, price = Money(cents), storeDomain = "loja.example",
    priority = Priority.MEDIUM, desiredQuantity = 1, note = null,
)

@RunWith(RobolectricTestRunner::class)
class FriendWishlistViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val friends = FakeFriendsRepository().apply { wishlists.value = mapOf("l1" to sampleList()) }
    private val pools = FakePoolRepository()

    private val moderation = FakeModerationRepository()

    private fun viewModel() = FriendWishlistViewModel(
        SavedStateHandle(FriendWishlistRoute("l1")),
        friends,
        pools,
        FakeStoresRepository(),
        moderation,
    )

    @Test
    fun `marks items that have an open pool`() = runTest {
        val pool = Pool("p1", "i3", Money(100000), Money(0), Money(0), true, "Ana", null, emptyList())
        pools.pools.value = mapOf("l1" to listOf(pool, pool.copy(id = "p2", itemId = "i1", open = false)))

        viewModel().state.test {
            assertEquals(setOf("i3"), expectMostRecentItem().data?.itemsWithPool)
        }
    }

    @Test
    fun `reserves one unit and reports refusals`() = runTest {
        val vm = viewModel()
        vm.reserve("i1")
        assertEquals(listOf("i1" to 1), friends.reservations)

        friends.failWith = AppError.Rejected("item_fully_reserved", null)
        vm.reserve("i3")
        assertEquals(AppError.Rejected("item_fully_reserved", null), vm.actionError.value)
    }

    @Test
    fun `reports the list and thanks only when it was sent`() = runTest {
        val vm = viewModel()
        moderation.failWith = AppError.Offline
        vm.report(ReportReason.SPAM, " ")
        assertFalse(vm.reported.value)
        assertEquals(AppError.Offline, vm.actionError.value)

        moderation.failWith = null
        vm.report(ReportReason.SPAM, " ")
        assertTrue(vm.reported.value)
        assertEquals(listOf(Triple("l1", ReportReason.SPAM, null)), moderation.reported)
    }

    @Test
    fun `ends a friendship, and stays on the screen when that fails`() = runTest {
        val vm = FriendListsViewModel(SavedStateHandle(FriendListsRoute("u2")), friends, moderation)
        moderation.failWith = AppError.Offline
        vm.removeFriend()
        assertFalse(vm.removed.value)
        assertEquals(AppError.Offline, vm.removeError.value)

        moderation.failWith = null
        vm.removeFriend()
        assertTrue(vm.removed.value)
        assertEquals(listOf("u2"), moderation.removed)
    }

    @Test
    fun `blocks a friend and leaves the screen`() = runTest {
        val vm = FriendListsViewModel(SavedStateHandle(FriendListsRoute("u2")), friends, moderation)
        vm.blockFriend()
        assertTrue(vm.removed.value)
        assertEquals(listOf("u2"), moderation.blocked.value.map { it.userId })
    }
}
