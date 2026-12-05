package app.wishlist2friends.feature.friends

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import app.wishlist2friends.core.data.repository.FriendsRepository
import app.wishlist2friends.core.data.repository.PoolRepository
import app.wishlist2friends.core.data.repository.Refresher
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.Friend
import app.wishlist2friends.core.model.FriendWishlist
import app.wishlist2friends.core.model.FriendWishlists
import app.wishlist2friends.core.model.Loadable
import app.wishlist2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import javax.inject.Inject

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
                .onSuccess { _inviteError.value = null; _inviteLinks.emit(it.link) }
                .onFailure { _inviteError.value = it.toAppError() }
        }
    }
}

@HiltViewModel
class FriendListsViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    repository: FriendsRepository,
) : ViewModel() {
    private val route = savedStateHandle.toRoute<FriendListsRoute>()
    private val refresher = Refresher(viewModelScope, repository.observeFriendLists(route.userId)) {
        repository.refreshFriendLists(route.userId)
    }
    val state: StateFlow<Loadable<FriendWishlists>> = refresher.state

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()
}

data class FriendWishlistUi(val list: FriendWishlist, val itemsWithPool: Set<String>)

@HiltViewModel
class FriendWishlistViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val friends: FriendsRepository,
    private val pools: PoolRepository,
) : ViewModel() {
    val listId: String = savedStateHandle.toRoute<FriendWishlistRoute>().id

    private val cached = combine(friends.observeFriendWishlist(listId), pools.observePools(listId)) { list, poolList ->
        list?.let { FriendWishlistUi(it, poolList.orEmpty().filter { p -> p.open }.map { p -> p.itemId }.toSet()) }
    }
    private val refresher = Refresher(viewModelScope, cached) {
        // Pools are a bonus on this screen: their failure must not hide the list.
        pools.refreshPools(listId)
        friends.refreshFriendWishlist(listId)
    }
    val state: StateFlow<Loadable<FriendWishlistUi>> = refresher.state

    private val _actionError = MutableStateFlow<AppError?>(null)
    val actionError: StateFlow<AppError?> = _actionError

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun reserve(itemId: String) = act { friends.reserve(listId, itemId, 1) }

    fun cancel(itemId: String) = act { friends.cancelReservation(listId, itemId) }

    private fun act(block: suspend () -> Result<Unit>) {
        viewModelScope.launch {
            val error = block().exceptionOrNull()?.toAppError()
            _actionError.value = error
            if (error == null) refresher.refresh()
        }
    }
}

internal fun Flow<FriendWishlists?>.ownerName(): Flow<String?> = map { it?.ownerName }
