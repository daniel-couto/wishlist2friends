package br.com.wish2friends.feature.product

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.CatalogMatch
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.ProductFacts
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.ProductSuggestion
import br.com.wish2friends.core.testing.FakeProductRepository
import br.com.wish2friends.core.testing.FakeWishlistRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
class AddItemViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val products = FakeProductRepository()
    private val wishlists = FakeWishlistRepository()
    private val kettle = ProductSuggestion(
        productId = "p1",
        title = "Chaleira elétrica 220V",
        brand = "Marca",
        imageUrl = null,
        originalImageUrl = "https://loja.example/c.jpg",
        url = "https://loja.example/chaleira",
        storeDomain = "loja.example",
    )
    private val page = ProductPreview(
        url = "https://loja.example/chaleira",
        title = "Chaleira em promoção",
        imageUrl = null,
        price = Money(15990),
        storeDomain = "loja.example",
        facts = ProductFacts(brand = "Marca", priceSource = "json_ld"),
    )

    private fun viewModel() = AddItemViewModel(SavedStateHandle(AddItemRoute("l1")), products, wishlists)

    private val saved get() = wishlists.added.single().second

    @Test
    fun `searches once the person pauses, and not for a link`() = runTest {
        products.known = listOf(kettle)
        val vm = viewModel()
        vm.onText("c")
        vm.onText("ch")
        vm.onText("chaleira")
        advanceUntilIdle()
        assertEquals(listOf("chaleira"), products.searches)
        assertEquals(listOf(kettle), vm.state.value.suggestions)

        vm.onText("https://loja.example/chaleira")
        advanceUntilIdle()
        assertEquals(1, products.searches.size)
        assertEquals(emptyList<ProductSuggestion>(), vm.state.value.suggestions)
        assertEquals("https://loja.example/chaleira", vm.state.value.link)
    }

    @Test
    fun `says so when nothing matches, but not when the search fails`() = runTest {
        val vm = viewModel()
        vm.onText("cafeteira")
        advanceUntilIdle()
        assertTrue(vm.state.value.nothingFound)

        products.failWith = AppError.Offline
        vm.onText("cafeteiras")
        advanceUntilIdle()
        assertFalse(vm.state.value.nothingFound)
        assertNull(vm.state.value.error)
    }

    @Test
    fun `a picked product keeps the catalog name and gets the current price`() = runTest {
        products.preview = page
        val vm = viewModel()
        vm.pick(kettle)
        assertEquals("159,90", vm.state.value.form?.price)
        vm.save()

        assertTrue(vm.state.value.saved)
        assertEquals("Chaleira elétrica 220V", saved.title)
        assertEquals(kettle.url, saved.url)
        assertEquals(Money(15990), saved.price)
        assertEquals("json_ld", saved.facts.priceSource)
    }

    @Test
    fun `a picked product can be saved when its store does not answer`() = runTest {
        products.failWith = AppError.Rejected("unreachable", null)
        val vm = viewModel()
        vm.pick(kettle)
        assertTrue(vm.state.value.form!!.storeNotRead)
        vm.save()
        assertNull(saved.price)
        assertEquals("https://loja.example/c.jpg", saved.facts.imageUrl)
    }

    @Test
    fun `a corrected price is not attributed to the store`() = runTest {
        products.preview = page
        val vm = viewModel()
        vm.onText("https://loja.example/chaleira")
        vm.readLink()
        vm.edit { it.copy(price = "149.90") }
        vm.save()
        assertEquals(Money(14990), saved.price)
        assertNull(saved.facts.priceSource)
    }

    @Test
    fun `a personal description never carries a link`() = runTest {
        val vm = viewModel()
        vm.onText(" remédio da minha mãe ")
        vm.describe()
        assertTrue(vm.state.value.form!!.personal)
        vm.save()
        assertEquals("remédio da minha mãe", saved.title)
        assertNull(saved.url)
        assertNull(saved.confirmedProductId)
    }

    @Test
    fun `an unreadable page still lets the person fill in the item`() = runTest {
        products.failWith = AppError.Rejected("robots_disallowed", null)
        val vm = viewModel()
        vm.onText("loja.example/p/1")
        vm.readLink()
        assertEquals(AppError.Rejected("robots_disallowed", null), vm.state.value.error)
        vm.save()
        assertEquals(0, wishlists.added.size)
        vm.edit { it.copy(title = "Fone") }
        vm.save()
        assertEquals("https://loja.example/p/1", saved.url)
    }

    @Test
    fun `offline keeps the link in the field`() = runTest {
        products.failWith = AppError.Offline
        val vm = viewModel()
        vm.onText("https://loja.example/p/1")
        vm.readLink()
        assertNull(vm.state.value.form)
        assertEquals("https://loja.example/p/1", vm.state.value.text)
        assertEquals(AppError.Offline, vm.state.value.error)
    }

    @Test
    fun `links the item to a similar product only after a yes`() = runTest {
        products.preview = page.copy(match = CatalogMatch("p9", "Chaleira", null, needsConfirmation = true))
        val vm = viewModel()
        vm.onText("https://loja.example/chaleira")
        vm.readLink()
        vm.save()
        assertNull(saved.confirmedProductId)

        val other = viewModel()
        other.onText("https://loja.example/chaleira")
        other.readLink()
        other.edit { it.copy(sameProduct = true) }
        other.save()
        assertEquals("p9", wishlists.added.last().second.confirmedProductId)
    }

    @Test
    fun `refuses a price or quantity it cannot read`() = runTest {
        val vm = viewModel()
        vm.onText("Livro")
        vm.describe()
        vm.edit { it.copy(price = "caro", quantity = "0") }
        vm.save()
        assertTrue(vm.state.value.form!!.invalidPrice)
        assertTrue(vm.state.value.form!!.invalidQuantity)
        assertEquals(0, wishlists.added.size)
    }
}
