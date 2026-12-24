package br.com.wish2friends.feature.giving

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.FriendsRepository
import br.com.wish2friends.core.data.repository.GivingRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

internal val BUDGETS = listOf(30, 50, 100, 200)
internal const val MAX_BUDGET = 100_000
private const val DEFAULT_BUDGET = 50

/** Null lists and notices are still unknown, which is not the same as empty or off. */
data class GivingUi(
    val budget: Int = DEFAULT_BUDGET,
    val ideas: List<GiftIdea>? = null,
    val drops: List<PriceDrop>? = null,
    val weekly: GiftIdea? = null,
    val notices: GiftNotices? = null,
    val refreshing: Boolean = false,
    val busy: Boolean = false,
    val loadError: AppError? = null,
    val actionError: AppError? = null,
)

@HiltViewModel
class GivingViewModel @Inject constructor(
    private val giving: GivingRepository,
    private val friends: FriendsRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(GivingUi())
    val state: StateFlow<GivingUi> = _state.asStateFlow()

    private val _reserved = MutableSharedFlow<Unit>(extraBufferCapacity = 1)

    /** Something was reserved here: it now lives in "Minhas reservas". */
    val reserved: SharedFlow<Unit> = _reserved

    private var loading: Job? = null

    /** The screen calls this every time it comes back, because reservations change the ideas. */
    fun refresh() {
        loading?.cancel()
        _state.update { it.copy(refreshing = true, loadError = null) }
        loading = viewModelScope.launch { load(_state.value.budget) }
    }

    fun onBudget(reais: Int) {
        if (reais !in 1..MAX_BUDGET || reais == _state.value.budget) return
        _state.update { it.copy(budget = reais, ideas = null) }
        refresh()
    }

    fun reserve(idea: GiftIdea) = act {
        friends.reserve(idea.wishlistId, idea.itemId, 1)
            .onSuccess { _reserved.emit(Unit) }
            // Someone else may have been faster: show what is still open.
            .onFailure { refresh() }
    }

    fun setNotices(notices: GiftNotices) = act {
        giving.setNotices(notices).onSuccess { _state.update { it.copy(notices = notices) } }
    }

    /** A part that fails keeps what it showed before; the others still update. */
    private suspend fun load(budget: Int) = coroutineScope {
        val ideas = async { giving.ideas(budget) }
        val drops = async { giving.priceDrops() }
        val weekly = async { giving.weeklyWish() }
        val notices = async { giving.notices() }
        val results = listOf(ideas.await(), drops.await(), weekly.await(), notices.await())
        val error = results.firstNotNullOfOrNull { it.exceptionOrNull() }?.toAppError()
        val newWeekly = weekly.await()
        _state.update {
            it.copy(
                ideas = ideas.await().getOrNull() ?: it.ideas,
                drops = drops.await().getOrNull() ?: it.drops,
                weekly = if (newWeekly.isSuccess) newWeekly.getOrNull() else it.weekly,
                notices = notices.await().getOrNull() ?: it.notices,
                refreshing = false,
                loadError = error,
            )
        }
    }

    private fun act(block: suspend () -> Result<Unit>) {
        if (_state.value.busy) return
        _state.update { it.copy(busy = true, actionError = null) }
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            _state.update { it.copy(busy = false, actionError = error) }
        }
    }
}
