package app.wishlist2friends.feature.pool

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.Contribution
import app.wishlist2friends.core.model.ContributionStatus
import app.wishlist2friends.core.model.Money
import app.wishlist2friends.core.model.PixPayment
import app.wishlist2friends.core.model.Pool
import app.wishlist2friends.core.testing.FakePoolRepository
import app.wishlist2friends.core.testing.MainDispatcherRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

internal fun samplePool(recentlyChanged: Boolean = false) = Pool(
    id = "p1",
    itemId = "i1",
    target = Money(150000),
    declared = Money(60000),
    confirmed = Money(40000),
    open = true,
    ownerName = "Ana",
    payment = PixPayment(
        beneficiaryName = "Ana Souza",
        maskedKey = "an***@example.com",
        brCode = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR" +
            "5913Fulano de Tal6008BRASILIA62070503***63041D3D",
        recentlyChanged = recentlyChanged,
    ),
    myContributions = listOf(Contribution("c1", Money(5000), ContributionStatus.DECLARED, anonymous = false)),
)

@RunWith(RobolectricTestRunner::class)
class PoolViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val repository = FakePoolRepository().apply { pools.value = mapOf("l1" to listOf(samplePool())) }

    private fun viewModel() = PoolViewModel(SavedStateHandle(PoolRoute("l1", "i1")), repository)

    @Test
    fun `shows the pool of the chosen item`() {
        assertEquals("p1", viewModel().state.value.data?.id)
    }

    @Test
    fun `rejects amounts that are not positive and sends valid ones in cents`() {
        val vm = viewModel()
        vm.onAmount("0")
        vm.declare()
        assertTrue(vm.form.value.invalidAmount)
        assertEquals(emptyList<Long>(), repository.declared)

        vm.onAmount("25,90")
        vm.declare()
        assertEquals(listOf(2590L), repository.declared)
        assertTrue(vm.form.value.sent)
    }

    @Test
    fun `keeps the typed amount when the API refuses`() {
        repository.failWith = AppError.Rejected("pool_closed", null)
        val vm = viewModel()
        vm.onAmount("10")
        vm.declare()
        assertEquals("10", vm.form.value.amount)
        assertEquals(AppError.Rejected("pool_closed", null), vm.form.value.error)
    }
}
