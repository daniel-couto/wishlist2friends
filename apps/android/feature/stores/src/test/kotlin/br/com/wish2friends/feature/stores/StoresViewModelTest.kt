package br.com.wish2friends.feature.stores

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import app.cash.turbine.test
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.StoreSuggestion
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

internal fun store(id: String, itemId: String = "i1", mine: Boolean = false, price: Money? = Money(18990)) = StoreSuggestion(
    id = id,
    itemId = itemId,
    url = "https://loja.example/$id",
    host = "loja.example",
    price = price,
    suggestedByName = "Bia",
    createdAt = "2026-12-23T15:00:00.000Z",
    mine = mine,
    canRemove = mine,
)

@RunWith(RobolectricTestRunner::class)
class StoresViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val repository = FakeStoresRepository()

    private fun viewModel() = StoresViewModel(SavedStateHandle(StoresRoute("l1", "i1", "Fone", own = false)), repository)

    @Test
    fun `shows only the links of this item`() = runTest {
        repository.stores.value = mapOf("l1" to listOf(store("s1"), store("s2", itemId = "i2")))
        viewModel().state.test {
            assertEquals(listOf("s1"), expectMostRecentItem().data?.map { it.id })
        }
    }

    @Test
    fun `suggests a link with an optional price and closes the form`() = runTest {
        val vm = viewModel()
        vm.openForm()
        vm.onUrl(" https://outra.example/p ")
        vm.onPrice("199,90")
        vm.suggest()
        assertEquals(listOf(Triple("i1", "https://outra.example/p", 19990L)), repository.suggested)
        assertFalse(vm.form.value.open)
    }

    @Test
    fun `an unreadable price is refused before sending`() = runTest {
        val vm = viewModel()
        vm.openForm()
        vm.onUrl("https://outra.example/p")
        vm.onPrice("barato")
        vm.suggest()
        assertTrue(vm.form.value.invalidPrice)
        assertEquals(0, repository.suggested.size)
    }

    @Test
    fun `a refused link stays in the form with the reason`() = runTest {
        repository.failWith = AppError.Rejected("duplicate_suggestion", null)
        val vm = viewModel()
        vm.openForm()
        vm.onUrl("https://outra.example/p")
        vm.suggest()
        assertEquals("https://outra.example/p", vm.form.value.url)
        assertEquals(repository.failWith, vm.form.value.error)
        assertFalse(vm.form.value.busy)
    }

    @Test
    fun `reports a link and says thanks`() = runTest {
        val vm = viewModel()
        vm.report("s1", ReportReason.FRAUD, " ")
        assertEquals(listOf("s1" to ReportReason.FRAUD), repository.reported)
        assertTrue(vm.form.value.reported)
    }
}
