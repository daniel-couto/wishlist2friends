package br.com.wish2friends.feature.pool

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import br.com.wish2friends.core.data.repository.PoolRepository
import br.com.wish2friends.core.data.repository.Refresher
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.SafetyBriefing
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class DeclareForm(
    val amount: String = "",
    val message: String = "",
    val anonymous: Boolean = false,
    val sending: Boolean = false,
    val error: AppError? = null,
    val invalidAmount: Boolean = false,
    val sent: Boolean = false,
)

/** Progress through the safety briefing dialog; `briefing` is null while it loads. */
data class BriefingUi(
    val briefing: SafetyBriefing? = null,
    val step: Int = 0,
    val answer: String? = null,
    val checked: Boolean = false,
    val sending: Boolean = false,
    val error: AppError? = null,
) {
    val onQuiz: Boolean get() = briefing != null && step >= briefing.steps.size
    val correct: Boolean get() = checked && answer != null && answer == briefing?.correctOptionId
    val total: Int get() = (briefing?.steps?.size ?: 0) + 1
}

@HiltViewModel
class PoolViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val repository: PoolRepository,
) : ViewModel() {
    private val route = savedStateHandle.toRoute<PoolRoute>()
    private val refresher = Refresher(
        viewModelScope,
        repository.observePools(route.listId).map { pools -> pools?.firstOrNull { it.itemId == route.itemId } },
    ) { repository.refreshPools(route.listId) }
    val state: StateFlow<Loadable<Pool>> = refresher.state

    private val _form = MutableStateFlow(DeclareForm())
    val form: StateFlow<DeclareForm> = _form.asStateFlow()

    private val _briefing = MutableStateFlow<BriefingUi?>(null)
    val briefing: StateFlow<BriefingUi?> = _briefing.asStateFlow()

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun onAmount(value: String) = _form.update { it.copy(amount = value, invalidAmount = false, sent = false) }

    fun onMessage(value: String) = _form.update { it.copy(message = value.take(MAX_MESSAGE)) }

    fun onAnonymous(value: Boolean) = _form.update { it.copy(anonymous = value) }

    /** Records that the person says they paid. Only the owner can confirm it (ADR-0024). */
    fun declare() {
        val pool = state.value.data ?: return
        val f = _form.value
        if (f.sending) return
        val cents = Money.parseBrl(f.amount)
        if (cents == null) {
            _form.update { it.copy(invalidAmount = true) }
            return
        }
        _form.update { it.copy(sending = true, error = null) }
        viewModelScope.launch {
            val result = repository.declare(route.listId, pool.id, cents, f.anonymous, f.message.trim().ifEmpty { null })
            val error = result.exceptionOrNull()?.toAppError()
            _form.update {
                if (error == null) DeclareForm(sent = true) else it.copy(sending = false, error = error)
            }
            if (error == null) refresher.refresh()
        }
    }

    fun withdraw(contributionId: String) {
        val pool = state.value.data ?: return
        viewModelScope.launch {
            val error = repository.withdraw(route.listId, pool.id, contributionId).exceptionOrNull()?.toAppError()
            _form.update { it.copy(error = error) }
            if (error == null) refresher.refresh()
        }
    }

    /** Opens the safety briefing; the API keeps the Pix key hidden until it is accepted (ADR-0034). */
    fun openBriefing() {
        _briefing.value = BriefingUi()
        viewModelScope.launch {
            val result = repository.safetyBriefing()
            _briefing.update { ui ->
                ui?.copy(briefing = result.getOrNull(), error = result.exceptionOrNull()?.toAppError())
            }
        }
    }

    fun closeBriefing() {
        _briefing.value = null
    }

    fun nextStep() = _briefing.update { it?.copy(step = it.step + 1) }

    fun previousStep() = _briefing.update { it?.copy(step = (it.step - 1).coerceAtLeast(0)) }

    fun chooseAnswer(optionId: String) = _briefing.update { it?.copy(answer = optionId, checked = false) }

    fun checkAnswer() = _briefing.update { if (it?.answer == null) it else it.copy(checked = true) }

    fun acceptBriefing() {
        val ui = _briefing.value ?: return
        val briefing = ui.briefing ?: return
        val answer = ui.answer ?: return
        if (!ui.correct || ui.sending) return
        _briefing.value = ui.copy(sending = true, error = null)
        viewModelScope.launch {
            val error = repository.acceptSafetyBriefing(briefing.version, answer).exceptionOrNull()?.toAppError()
            if (error == null) {
                _briefing.value = null
                refresher.refresh()
            } else {
                _briefing.update { it?.copy(sending = false, error = error) }
            }
        }
    }

    private companion object {
        const val MAX_MESSAGE = 280
    }
}
