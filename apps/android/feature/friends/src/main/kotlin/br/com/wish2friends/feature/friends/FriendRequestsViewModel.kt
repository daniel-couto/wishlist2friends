package br.com.wish2friends.feature.friends

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.FriendRequestsRepository
import br.com.wish2friends.core.data.repository.FriendsRepository
import br.com.wish2friends.core.data.repository.ModerationRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.FriendRequest
import br.com.wish2friends.core.model.RequestLink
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

data class FriendRequestsUi(
    val waiting: List<FriendRequest> = emptyList(),
    val link: RequestLink? = null,
    /** False until the API answers: "no link" and "not known yet" must not look the same. */
    val linkKnown: Boolean = false,
    val busy: Boolean = false,
    val error: AppError? = null,
)

/** Requests and the reusable link on the Friends screen (ADR-0040). */
@HiltViewModel
class FriendRequestsViewModel @Inject constructor(
    private val requests: FriendRequestsRepository,
    private val friends: FriendsRepository,
    private val moderation: ModerationRepository,
) : ViewModel() {
    private val local = MutableStateFlow(FriendRequestsUi())
    val state: StateFlow<FriendRequestsUi> = combine(local, requests.waiting) { ui, waiting -> ui.copy(waiting = waiting) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, FriendRequestsUi())

    init {
        refresh()
    }

    /** A failure here stays quiet: the Friends screen already reports its own refresh. */
    fun refresh() {
        viewModelScope.launch { requests.refresh() }
        viewModelScope.launch {
            requests.link().onSuccess { link -> local.update { it.copy(link = link, linkKnown = true) } }
        }
    }

    fun approve(id: String) = act { requests.approve(id).onSuccess { friends.refreshFriends() } }

    fun decline(id: String) = act { requests.decline(id) }

    fun block(id: String) = act { requests.block(id).onSuccess { moderation.refreshBlocked() } }

    fun createLink() = act { requests.createLink().map { link -> local.update { it.copy(link = link, linkKnown = true) } } }

    fun turnOffLink() = act { requests.turnOffLink().onSuccess { local.update { it.copy(link = null) } } }

    private fun act(block: suspend () -> Result<Unit>) {
        if (local.value.busy) return
        local.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            local.update { it.copy(busy = false, error = error) }
        }
    }
}
