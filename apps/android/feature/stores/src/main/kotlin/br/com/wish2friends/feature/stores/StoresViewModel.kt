package br.com.wish2friends.feature.stores

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import br.com.wish2friends.core.data.repository.Refresher
import br.com.wish2friends.core.data.repository.StoresRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** What the person is doing on the screen: suggesting a store, or being thanked for a report. */
data class StoresForm(
    val open: Boolean = false,
    val url: String = "",
    val price: String = "",
    val invalidPrice: Boolean = false,
    val busy: Boolean = false,
    val reported: Boolean = false,
    val error: AppError? = null,
)

@HiltViewModel
class StoresViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val repository: StoresRepository,
) : ViewModel() {
    val route: StoresRoute = savedStateHandle.toRoute<StoresRoute>()

    private val refresher = Refresher(
        viewModelScope,
        repository.observe(route.listId).map { all -> all?.filter { it.itemId == route.itemId } },
    ) { repository.refresh(route.listId, route.own) }
    val state: StateFlow<Loadable<List<StoreSuggestion>>> = refresher.state

    private val _form = MutableStateFlow(StoresForm())
    val form: StateFlow<StoresForm> = _form.asStateFlow()

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun openForm() {
        _form.value = StoresForm(open = true)
    }

    fun closeForm() {
        _form.value = StoresForm()
    }

    fun onUrl(value: String) = _form.update { it.copy(url = value.take(MAX_URL), error = null) }

    fun onPrice(value: String) = _form.update { it.copy(price = value, invalidPrice = false) }

    fun suggest() {
        val f = _form.value
        if (f.url.isBlank()) return
        val cents = Money.parseBrl(f.price)
        if (f.price.isNotBlank() && cents == null) {
            _form.value = f.copy(invalidPrice = true)
            return
        }
        act { repository.suggest(route.listId, route.own, route.itemId, f.url.trim(), cents) }
    }

    fun remove(suggestionId: String) = act { repository.remove(route.listId, route.own, suggestionId) }

    fun report(suggestionId: String, reason: ReportReason, details: String) = act(StoresForm(reported = true)) {
        repository.report(route.listId, route.own, suggestionId, reason, details.trim().ifEmpty { null })
    }

    private fun act(after: StoresForm = StoresForm(), block: suspend () -> Result<Unit>) {
        if (_form.value.busy) return
        _form.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            _form.update { if (error == null) after else it.copy(busy = false, error = error) }
            if (error == null) refresher.refresh()
        }
    }

    private companion object {
        const val MAX_URL = 2048
    }
}
