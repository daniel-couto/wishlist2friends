package br.com.wish2friends.feature.giving

import app.cash.turbine.test
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.GiftPrice
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.testing.FakeFriendsRepository
import br.com.wish2friends.core.testing.FakeGivingRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

internal fun idea(id: String, title: String, cents: Long, url: String? = "https://loja.example/$id") = GiftIdea(
    itemId = id,
    wishlistId = "l1",
    friendName = "Ana",
    listTitle = "Para casa",
    title = title,
    note = null,
    imageUrl = null,
    price = GiftPrice(Money(cents), url, url?.let { "loja.example" }, url?.let { "2026-12-23T15:00:00.000Z" }),
)

class GivingViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val mug = idea("i1", "Caneca", 4500)
    private val book = idea("i2", "Livro", 8990)
    private val giving = FakeGivingRepository().apply {
        ideas = mapOf(50 to listOf(mug), 100 to listOf(mug, book))
        weekly = book
        drops = listOf(PriceDrop(mug, Money(6000), mine = false))
    }
    private val friends = FakeFriendsRepository()

    private fun viewModel() = GivingViewModel(giving, friends).apply { refresh() }

    @Test
    fun `starts at 50 reais and follows the chosen amount`() = runTest {
        val vm = viewModel()
        assertEquals(listOf(mug), vm.state.value.ideas)
        assertEquals(book, vm.state.value.weekly)
        assertFalse(vm.state.value.refreshing)
        vm.onBudget(100)
        assertEquals(listOf(mug, book), vm.state.value.ideas)
        vm.onBudget(0)
        assertEquals(100, vm.state.value.budget)
    }

    @Test
    fun `a failure keeps what was on the screen`() = runTest {
        val vm = viewModel()
        giving.failWith = AppError.Offline
        vm.refresh()
        assertEquals(listOf(mug), vm.state.value.ideas)
        assertEquals(book, vm.state.value.weekly)
        assertEquals(AppError.Offline, vm.state.value.loadError)
        assertFalse(vm.state.value.refreshing)
    }

    @Test
    fun `the weekly wish leaves when nothing is open any more`() = runTest {
        val vm = viewModel()
        giving.weekly = null
        vm.refresh()
        assertNull(vm.state.value.weekly)
    }

    @Test
    fun `reserving one unit leads to the reservations`() = runTest {
        val vm = viewModel()
        vm.reserved.test {
            vm.reserve(mug)
            awaitItem()
        }
        assertEquals(listOf("i1" to 1), friends.reservations)
        assertFalse(vm.state.value.busy)
    }

    @Test
    fun `a refused reservation says why and stays here`() = runTest {
        val refused = AppError.Rejected("exceeds_desired_quantity", null)
        friends.failWith = refused
        val vm = viewModel()
        vm.reserved.test {
            vm.reserve(mug)
            expectNoEvents()
        }
        assertEquals(refused, vm.state.value.actionError)
    }

    @Test
    fun `a notice changes only after the server accepted it`() = runTest {
        val vm = viewModel()
        val on = GiftNotices(priceDrops = true, weeklyWish = false)
        giving.failWith = AppError.Offline
        vm.setNotices(on)
        assertEquals(false, vm.state.value.notices?.priceDrops)
        giving.failWith = null
        vm.setNotices(on)
        assertTrue(giving.savedNotices.priceDrops)
        assertEquals(on, vm.state.value.notices)
    }
}
