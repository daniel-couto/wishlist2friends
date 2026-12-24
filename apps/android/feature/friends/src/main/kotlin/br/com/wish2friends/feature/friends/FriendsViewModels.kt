package br.com.wish2friends.feature.friends

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import br.com.wish2friends.core.data.repository.FriendsRepository
import br.com.wish2friends.core.data.repository.ModerationRepository
import br.com.wish2friends.core.data.repository.PoolRepository
import br.com.wish2friends.core.data.repository.Refresher
import br.com.wish2friends.core.data.repository.StoresRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.countByItem
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

@HiltViewModel
class FriendsViewModel @Inject constructor(private val repository: FriendsRepository) : ViewModel() {
    private val refresher = Refresher(viewModelScope, repository.observeFriends(), repository::refreshFriends)
    val state: StateFlow<Loadable<List<Friend>>> = refresher.state

    private val _inviteLinks = MutableSharedFlow<String>(extraBufferCapacity = 1)

    /** A fresh invite link to hand to the share sheet. */
    val inviteLinks: SharedFlow<String> = _inviteLinks

    private val _inviteError = MutableStateFlow<AppError?>(null)
    val inviteError: StateFlow<AppError?> = _inviteError

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun invite() {
        viewModelScope.launch {
            repository.createInvite()
                .onSuccess {
                    _inviteError.value = null
                    _inviteLinks.emit(it.link)
                }
                .onFailure { _inviteError.value = it.toAppError() }
        }
    }
}

@HiltViewModel
class FriendListsViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val repository: FriendsRepository,
    private val moderation: ModerationRepository,
) : ViewModel() {
    private val route = savedStateHandle.toRoute<FriendListsRoute>()
    private val refresher = Refresher(viewModelScope, repository.observeFriendLists(route.userId)) {
        repository.refreshFriendLists(route.userId)
    }
    val state: StateFlow<Loadable<FriendWishlists>> = refresher.state

    private val _removed = MutableStateFlow(false)

    /** The friendship ended: there is nothing left to show here. */
    val removed: StateFlow<Boolean> = _removed

    private val _removeError = MutableStateFlow<AppError?>(null)
    val removeError: StateFlow<AppError?> = _removeError

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun removeFriend() = end { moderation.removeFriend(route.userId) }

    fun blockFriend() = end { moderation.blockFriend(route.userId).onSuccess { moderation.refreshBlocked() } }

    private fun end(block: suspend () -> Result<Unit>) {
        viewModelScope.launch {
            block()
                .onSuccess {
                    repository.refreshFriends()
                    _removed.value = true
                }
                .onFailure { _removeError.value = it.toAppError() }
        }
    }
}

data class FriendWishlistUi(
    val list: FriendWishlist,
    val itemsWithPool: Set<String>,
    /** How many other stores were suggested for each item. */
    val storeCounts: Map<String, Int> = emptyMap(),
)

@HiltViewModel
class FriendWishlistViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val friends: FriendsRepository,
    private val pools: PoolRepository,
    private val stores: StoresRepository,
    private val moderation: ModerationRepository,
) : ViewModel() {
    val listId: String = savedStateHandle.toRoute<FriendWishlistRoute>().id

    private val cached = combine(
        friends.observeFriendWishlist(listId),
        pools.observePools(listId),
        stores.observe(listId),
    ) { list, poolList, storeList ->
        list?.let {
            FriendWishlistUi(it, poolList.orEmpty().filter { p -> p.open }.map { p -> p.itemId }.toSet(), storeList.countByItem())
        }
    }
    private val refresher = Refresher(viewModelScope, cached) {
        // Pools and other stores are a bonus on this screen: their failure must not hide the list.
        pools.refreshPools(listId)
        stores.refresh(listId, own = false)
        friends.refreshFriendWishlist(listId)
    }
    val state: StateFlow<Loadable<FriendWishlistUi>> = refresher.state

    private val _actionError = MutableStateFlow<AppError?>(null)
    val actionError: StateFlow<AppError?> = _actionError

    private val _reported = MutableStateFlow(false)
    val reported: StateFlow<Boolean> = _reported

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun reserve(itemId: String) = act { friends.reserve(listId, itemId, 1) }

    fun cancel(itemId: String) = act { friends.cancelReservation(listId, itemId) }

    fun report(reason: ReportReason, details: String) {
        viewModelScope.launch {
            moderation.reportFriendWishlist(listId, reason, details.trim().ifEmpty { null })
                .onSuccess {
                    _actionError.value = null
                    _reported.value = true
                }
                .onFailure { _actionError.value = it.toAppError() }
        }
    }

    private fun act(block: suspend () -> Result<Unit>) {
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            _actionError.value = error
            if (error == null) refresher.refresh()
        }
    }
}
