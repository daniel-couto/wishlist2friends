package br.com.wish2friends.feature.pool

import androidx.lifecycle.SavedStateHandle
import androidx.navigation.testing.invoke
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Contribution
import br.com.wish2friends.core.model.ContributionStatus
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.PixPayment
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.testing.FakePoolRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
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

    @Test
    fun `briefing walks the steps, checks the answer and records the acceptance`() {
        repository.pools.value = mapOf("l1" to listOf(samplePool().copy(payment = null, briefingRequired = true)))
        val vm = viewModel()
        vm.openBriefing()
        assertEquals("v1", vm.briefing.value?.briefing?.version)
        vm.nextStep()
        assertTrue(vm.briefing.value?.onQuiz == true)

        vm.chooseAnswer("pay")
        vm.checkAnswer()
        assertFalse(vm.briefing.value?.correct == true)
        vm.acceptBriefing()
        assertEquals(emptyList<Pair<String, String>>(), repository.accepted)

        vm.chooseAnswer("stop")
        vm.checkAnswer()
        vm.acceptBriefing()
        assertEquals(listOf("v1" to "stop"), repository.accepted)
        assertNull(vm.briefing.value)
    }

    @Test
    fun `keeps the briefing open when the API refuses the acceptance`() {
        val vm = viewModel()
        vm.openBriefing()
        vm.nextStep()
        vm.chooseAnswer("stop")
        vm.checkAnswer()
        repository.failWith = AppError.Rejected("briefing_outdated", null)
        vm.acceptBriefing()
        assertEquals(AppError.Rejected("briefing_outdated", null), vm.briefing.value?.error)
    }
}
