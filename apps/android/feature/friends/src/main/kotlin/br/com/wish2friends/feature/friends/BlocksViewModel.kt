package br.com.wish2friends.feature.friends

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.ModerationRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.BlockedPerson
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

data class BlocksUi(val people: List<BlockedPerson> = emptyList(), val busy: Boolean = false, val error: AppError? = null)

/** People this person blocked, at the end of the Friends screen (ADR-0052). */
@HiltViewModel
class BlocksViewModel @Inject constructor(private val moderation: ModerationRepository) : ViewModel() {
    private val local = MutableStateFlow(BlocksUi())
    val state: StateFlow<BlocksUi> = combine(local, moderation.blocked) { ui, people -> ui.copy(people = people) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, BlocksUi())

    init {
        refresh()
    }

    /** A failure here stays quiet: the Friends screen already reports its own refresh. */
    fun refresh() {
        viewModelScope.launch { moderation.refreshBlocked() }
    }

    fun unblock(userId: String) {
        if (local.value.busy) return
        local.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val error = moderation.unblock(userId).exceptionOrNull()?.toAppError()
            local.update { it.copy(busy = false, error = error) }
        }
    }
}
