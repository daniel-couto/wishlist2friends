package app.wishlist2friends.feature.product

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import app.wishlist2friends.core.data.repository.ProductRepository
import app.wishlist2friends.core.data.repository.WishlistRepository
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.ProductPreview
import app.wishlist2friends.core.model.Wishlist
import app.wishlist2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AddFromShareState(
    val url: String,
    val preview: ProductPreview? = null,
    val loadingPreview: Boolean = true,
    /** The preview failed: the item can still be added, the server reads the page later. */
    val previewError: AppError? = null,
    val lists: List<Wishlist> = emptyList(),
    val selectedListId: String? = null,
    val queued: Boolean = false,
) {
    val canAdd: Boolean get() = selectedListId != null && !queued
}

@HiltViewModel
class AddFromShareViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val products: ProductRepository,
    private val wishlists: WishlistRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(AddFromShareState(url = savedStateHandle.toRoute<AddFromShareRoute>().url))
    val state: StateFlow<AddFromShareState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            val result = products.preview(_state.value.url)
            _state.update {
                it.copy(preview = result.getOrNull(), previewError = result.exceptionOrNull()?.toAppError(), loadingPreview = false)
            }
        }
        viewModelScope.launch {
            wishlists.refreshMyLists()
            wishlists.observeMyLists().collect { lists ->
                val available = lists.orEmpty().filterNot { it.suspended }
                _state.update { s ->
                    s.copy(lists = available, selectedListId = s.selectedListId ?: available.singleOrNull()?.id)
                }
            }
        }
    }

    fun select(listId: String) = _state.update { it.copy(selectedListId = listId) }

    fun add() {
        val s = _state.value
        val listId = s.selectedListId ?: return
        if (s.queued) return
        products.queueAdd(listId, s.url, s.preview?.title)
        _state.update { it.copy(queued = true) }
    }
}
