package app.wishlist2friends.feature.wishlist

import app.cash.turbine.test
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.Visibility
import app.wishlist2friends.core.model.Wishlist
import app.wishlist2friends.core.testing.FakeWishlistRepository
import app.wishlist2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test

class MyListsViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val repository = FakeWishlistRepository()
    private val saved = Wishlist("1", "Aniversário", null, Visibility.FRIENDS, 3, false)

    @Test
    fun `refreshes on start and shows the fresh lists`() = runTest {
        repository.remoteLists = listOf(saved)
        val viewModel = MyListsViewModel(repository)

        viewModel.state.test {
            val state = expectMostRecentItem()
            assertEquals(listOf(saved), state.data)
            assertFalse(state.refreshing)
        }
        assertEquals(1, repository.refreshCount)
    }

    @Test
    fun `keeps showing saved lists when offline`() = runTest {
        repository.lists.value = listOf(saved)
        repository.failWith = AppError.Offline
        val viewModel = MyListsViewModel(repository)

        viewModel.state.test {
            val state = expectMostRecentItem()
            assertEquals(listOf(saved), state.data)
            assertEquals(AppError.Offline, state.error)
        }
    }

    @Test
    fun `creating a list ignores blank titles`() = runTest {
        val viewModel = MyListsViewModel(repository)
        viewModel.create("   ")
        assertEquals(emptyList<Wishlist>(), repository.lists.value)
        viewModel.create(" Natal ")
        assertEquals("Natal", repository.lists.value!!.last().title)
    }
}
