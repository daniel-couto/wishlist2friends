package app.wishlist2friends.feature.pool

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import app.wishlist2friends.core.data.repository.PoolRepository
import app.wishlist2friends.core.data.repository.Refresher
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.Loadable
import app.wishlist2friends.core.model.Money
import app.wishlist2friends.core.model.Pool
import app.wishlist2friends.core.model.toAppError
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

    private companion object {
        const val MAX_MESSAGE = 280
    }
}
