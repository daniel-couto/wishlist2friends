package br.com.wish2friends.feature.product

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Visibility
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.testing.FakeProductRepository
import br.com.wish2friends.core.testing.FakeWishlistRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AddFromShareViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val products = FakeProductRepository()
    private val wishlists = FakeWishlistRepository()
    private val url = "https://loja.example/p/1"

    private fun viewModel() = AddFromShareViewModel(SavedStateHandle(AddFromShareRoute(url)), products, wishlists)

    @Test
    fun `preselects the only list and queues the item`() {
        wishlists.remoteLists = listOf(Wishlist("l1", "Natal", null, Visibility.FRIENDS, 0, false))
        val vm = viewModel()

        assertEquals("l1", vm.state.value.selectedListId)
        assertEquals("Fone", vm.state.value.preview?.title)
        vm.add()
        vm.add()

        assertTrue(vm.state.value.queued)
        assertEquals(listOf(Triple("l1", url, "Fone")), products.queued)
    }

    @Test
    fun `a failed preview still lets the person add the link`() {
        products.failWith = AppError.Offline
        wishlists.remoteLists = listOf(
            Wishlist("l1", "Natal", null, Visibility.FRIENDS, 0, false),
            Wishlist("l2", "Casa", null, Visibility.PRIVATE, 0, false),
        )
        val vm = viewModel()

        assertNull(vm.state.value.preview)
        assertFalse(vm.state.value.canAdd)
        vm.select("l2")
        vm.add()
        assertEquals(listOf(Triple("l2", url, null)), products.queued)
    }

    @Test
    fun `suspended lists are not offered`() {
        wishlists.remoteLists = listOf(Wishlist("l1", "Natal", null, Visibility.FRIENDS, 0, true))
        assertEquals(emptyList<Wishlist>(), viewModel().state.value.lists)
    }
}

class SharedTextTest {
    @Test
    fun `finds the link in text shared by store apps`() {
        assertEquals("https://loja.example/p/1", SharedText.firstUrl("Olha isso! https://loja.example/p/1"))
        assertEquals("https://a.example/x?y=1", SharedText.firstUrl("Produto\nhttps://a.example/x?y=1."))
        assertNull(SharedText.firstUrl("sem link"))
        assertNull(SharedText.firstUrl(null))
    }

    @Test
    fun `tells a store link from a product name`() {
        assertEquals("https://loja.example/p/1", SharedText.linkIn("https://loja.example/p/1"))
        assertEquals("https://www.loja.com.br", SharedText.linkIn(" www.loja.com.br "))
        assertEquals("https://loja.com.br/p/1", SharedText.linkIn("loja.com.br/p/1"))
        assertNull(SharedText.linkIn("Cabo USB 2.0/3.0"))
        assertNull(SharedText.linkIn("Fone JBL T.110"))
    }
}
