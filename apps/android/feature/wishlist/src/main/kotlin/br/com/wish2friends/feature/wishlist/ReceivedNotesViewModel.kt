package br.com.wish2friends.feature.wishlist

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.GiftNotesRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.ReceivedNote
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ReceivedNotesUi(
    val notes: List<ReceivedNote> = emptyList(),
    val reported: Set<String> = emptySet(),
    val busy: Boolean = false,
    val error: AppError? = null,
)

/** Notes that came with gifts this person already received (ADR-0049). */
@HiltViewModel
class ReceivedNotesViewModel @Inject constructor(private val repository: GiftNotesRepository) : ViewModel() {
    private val status = MutableStateFlow(ReceivedNotesUi())

    val state: StateFlow<ReceivedNotesUi> = combine(repository.observe(), status) { box, s -> s.copy(notes = box?.received.orEmpty()) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, ReceivedNotesUi())

    init {
        refresh()
    }

    /** Notes are a bonus on this screen: when they cannot be fetched, the lists still speak for themselves. */
    fun refresh() {
        viewModelScope.launch { repository.refresh() }
    }

    fun erase(id: String) = act { repository.remove(id).onSuccess { repository.refresh() } }

    fun report(id: String, reason: ReportReason, details: String) = act {
        repository.report(id, reason, details.trim().ifEmpty { null })
            .onSuccess { status.update { it.copy(reported = it.reported + id) } }
    }

    private fun act(block: suspend () -> Result<Unit>) {
        if (status.value.busy) return
        status.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            status.update { it.copy(busy = false, error = error) }
        }
    }
}
