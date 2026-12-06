package br.com.wish2friends.feature.wishlist

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import br.com.wish2friends.core.data.repository.Refresher
import br.com.wish2friends.core.data.repository.WishlistRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

@HiltViewModel
class MyListsViewModel @Inject constructor(private val repository: WishlistRepository) : ViewModel() {
    private val refresher = Refresher(viewModelScope, repository.observeMyLists(), repository::refreshMyLists)
    val state: StateFlow<Loadable<List<Wishlist>>> = refresher.state

    private val _createError = MutableStateFlow<AppError?>(null)
    val createError: StateFlow<AppError?> = _createError

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()

    fun create(title: String) {
        val trimmed = title.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch {
            _createError.update { repository.createList(trimmed).exceptionOrNull()?.toAppError() }
        }
    }
}

@HiltViewModel
class MyListViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    repository: WishlistRepository,
) : ViewModel() {
    val listId: String = savedStateHandle.toRoute<MyListRoute>().id
    private val refresher = Refresher(viewModelScope, repository.observeMyList(listId)) { repository.refreshMyList(listId) }
    val state: StateFlow<Loadable<WishlistDetail>> = refresher.state

    init {
        refresher.refresh()
    }

    fun refresh() = refresher.refresh()
}
