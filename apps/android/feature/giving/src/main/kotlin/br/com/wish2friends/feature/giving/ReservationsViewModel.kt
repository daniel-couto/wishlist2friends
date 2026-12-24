package br.com.wish2friends.feature.giving

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.GiftNotesRepository
import br.com.wish2friends.core.data.repository.Refresher
import br.com.wish2friends.core.data.repository.ReservationsRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GIFT_NOTE_MAX
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.WrittenNote
import br.com.wish2friends.core.model.hasLink
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** [notes] is null while unknown: offering to write one then could replace a note that exists. */
data class ReservationsUi(val reservations: MyReservations, val notes: List<WrittenNote>?) {
    fun noteFor(itemId: String): WrittenNote? = notes?.firstOrNull { it.itemId == itemId }

    /** Undelivered notes with no card to show them: the item is gone, or the list is hidden now. */
    val looseNotes: List<WrittenNote>
        get() {
            val onCards = reservations.items.filter { it.gift != null }.map { it.itemId }.toSet()
            return notes.orEmpty().filter { it.deliveredAt == null && it.itemId !in onCards }
        }
}

enum class NoteProblem { EMPTY, LINK }

data class NoteDraft(val itemId: String, val toName: String, val text: String, val problem: NoteProblem? = null)

data class ReservationsForm(val busy: Boolean = false, val error: AppError? = null, val draft: NoteDraft? = null)

@HiltViewModel
class ReservationsViewModel @Inject constructor(
    private val reservations: ReservationsRepository,
    private val notes: GiftNotesRepository,
) : ViewModel() {
    private val refresher = Refresher(
        viewModelScope,
        combine(reservations.observe(), notes.observe()) { mine, box -> mine?.let { ReservationsUi(it, box?.written) } },
    ) {
        val noted = notes.refresh()
        reservations.refresh().fold(onSuccess = { noted }, onFailure = { Result.failure(it) })
    }
    val state: StateFlow<Loadable<ReservationsUi>> = refresher.state

    private val _form = MutableStateFlow(ReservationsForm())
    val form: StateFlow<ReservationsForm> = _form.asStateFlow()

    /** The screen calls this every time it comes back, for example from the store. */
    fun refresh() = refresher.refresh()

    fun setPurchased(itemId: String, purchased: Boolean) = act { reservations.setPurchased(itemId, purchased) }

    fun cancel(itemId: String) = act { reservations.cancel(itemId) }

    fun dismiss(id: String) = act { reservations.dismissRemoved(id) }

    fun deliver(noteId: String) = act { notes.deliver(noteId) }

    fun removeNote(noteId: String) = act { notes.remove(noteId) }

    fun openNote(itemId: String, toName: String) {
        val current = state.value.data?.noteFor(itemId)?.message.orEmpty()
        _form.value = ReservationsForm(draft = NoteDraft(itemId, toName, current))
    }

    fun onNote(text: String) = _form.update { it.copy(draft = it.draft?.copy(text = text.take(GIFT_NOTE_MAX), problem = null)) }

    fun closeNote() = _form.update { it.copy(draft = null, error = null) }

    fun saveNote() {
        val draft = _form.value.draft ?: return
        val text = draft.text.trim()
        val problem = when {
            text.isEmpty() -> NoteProblem.EMPTY
            hasLink(text) -> NoteProblem.LINK
            else -> null
        }
        if (problem != null) {
            _form.update { it.copy(draft = draft.copy(problem = problem)) }
        } else {
            act { notes.write(draft.itemId, text) }
        }
    }

    /** A failure keeps the draft open, with the reason. */
    private fun act(block: suspend () -> Result<Unit>) {
        if (_form.value.busy) return
        _form.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            _form.update { if (error == null) ReservationsForm() else it.copy(busy = false, error = error) }
            if (error == null) refresher.refresh()
        }
    }
}
