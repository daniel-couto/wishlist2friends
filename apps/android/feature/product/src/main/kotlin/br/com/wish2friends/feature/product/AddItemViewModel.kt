package br.com.wish2friends.feature.product

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import br.com.wish2friends.core.data.repository.ProductRepository
import br.com.wish2friends.core.data.repository.WishlistRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.CatalogMatch
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.NewItem
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.ProductFacts
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.ProductSuggestion
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AddItemState(
    /** What is in the single field: a product name or a store link. */
    val text: String = "",
    val suggestions: List<ProductSuggestion> = emptyList(),
    val nothingFound: Boolean = false,
    val reading: Boolean = false,
    /** Set once there is something to check before saving; it replaces the search field. */
    val form: ItemForm? = null,
    val saving: Boolean = false,
    val saved: Boolean = false,
    val error: AppError? = null,
) {
    val link: String? get() = SharedText.linkIn(text)
}

/** What the person reviews before saving. [url] null means a personal description (ADR-0041). */
data class ItemForm(
    val title: String = "",
    val price: String = "",
    val quantity: String = "1",
    val note: String = "",
    val priority: Priority = Priority.MEDIUM,
    val url: String? = null,
    val imageUrl: String? = null,
    val knownPrice: Money? = null,
    val facts: ProductFacts = ProductFacts(),
    val match: CatalogMatch? = null,
    /** The answer to "is it the same product?"; null until the person answers. */
    val sameProduct: Boolean? = null,
    val storeNotRead: Boolean = false,
    val invalidPrice: Boolean = false,
    val invalidQuantity: Boolean = false,
) {
    val personal: Boolean get() = url == null
    val currency: String get() = knownPrice?.currency ?: "BRL"
}

@HiltViewModel
class AddItemViewModel @Inject constructor(
    savedStateHandle: SavedStateHandle,
    private val products: ProductRepository,
    private val wishlists: WishlistRepository,
) : ViewModel() {
    private val listId = savedStateHandle.toRoute<AddItemRoute>().listId
    private val _state = MutableStateFlow(AddItemState())
    val state: StateFlow<AddItemState> = _state.asStateFlow()

    private var search: Job? = null

    fun onText(value: String) {
        val text = value.take(MAX_TEXT)
        val query = text.trim().take(MAX_QUERY)
        val searchable = query.length >= MIN_QUERY && SharedText.linkIn(text) == null
        search?.cancel()
        _state.update {
            it.copy(
                text = text,
                error = null,
                nothingFound = false,
                suggestions = if (searchable) it.suggestions else emptyList(),
            )
        }
        if (!searchable) return
        search = viewModelScope.launch {
            delay(DEBOUNCE_MS)
            // Suggestions are a shortcut: when they fail, the link and the description still work.
            val found = products.search(query).getOrNull()
            _state.update { it.copy(suggestions = found.orEmpty(), nothingFound = found?.isEmpty() == true) }
        }
    }

    /** Reads the store page of the link in the field. */
    fun readLink() {
        val link = _state.value.link ?: return
        read(link) { current, result ->
            val error = result.exceptionOrNull()?.toAppError()
            when (error) {
                null -> current.copy(form = result.getOrNull()?.let(::formFrom))
                // Saving would fail too: keep the link in the field for another try.
                AppError.Offline -> current.copy(error = error)
                // Reading is best effort: the person can fill in what the page did not tell.
                else -> current.copy(form = ItemForm(url = link), error = error)
            }
        }
    }

    /**
     * Reads the store page again, so the price is from now. The catalog's own name and link win:
     * the item joins that product, whatever the page says today.
     */
    fun pick(suggestion: ProductSuggestion) = read(suggestion.url) { current, result ->
        val fresh = result.getOrNull()?.let(::formFrom)
        val form = fresh?.copy(imageUrl = fresh.imageUrl ?: suggestion.imageUrl, match = null) ?: ItemForm(
            imageUrl = suggestion.imageUrl,
            facts = ProductFacts(imageUrl = suggestion.originalImageUrl, brand = suggestion.brand),
            storeNotRead = true,
        )
        current.copy(form = form.copy(title = suggestion.title.take(MAX_TITLE), url = suggestion.url))
    }

    fun describe() {
        search?.cancel()
        _state.update {
            it.copy(form = ItemForm(title = if (it.link == null) it.text.trim().take(MAX_TITLE) else ""), error = null)
        }
    }

    fun edit(change: (ItemForm) -> ItemForm) = _state.update { s ->
        val form = s.form?.let(change) ?: return@update s
        s.copy(
            form = form.copy(
                title = form.title.take(MAX_TITLE),
                note = form.note.take(MAX_NOTE),
                invalidPrice = false,
                invalidQuantity = false,
            ),
        )
    }

    fun closeForm() = _state.update { it.copy(form = null, error = null) }

    fun save() {
        val s = _state.value
        val form = s.form ?: return
        if (s.saving || s.saved || form.title.isBlank()) return
        val cents = Money.parseBrl(form.price)
        val quantity = form.quantity.toIntOrNull()?.takeIf { it in 1..MAX_QUANTITY }
        val invalidPrice = form.price.isNotBlank() && cents == null
        if (invalidPrice || quantity == null) {
            _state.update { it.copy(form = form.copy(invalidPrice = invalidPrice, invalidQuantity = quantity == null)) }
            return
        }
        _state.update { it.copy(saving = true, error = null) }
        viewModelScope.launch {
            val error = wishlists.addItem(listId, newItem(form, cents, quantity)).exceptionOrNull()?.toAppError()
            _state.update { it.copy(saving = false, saved = error == null, error = error) }
        }
    }

    private fun read(url: String, then: (AddItemState, Result<ProductPreview>) -> AddItemState) {
        if (_state.value.reading) return
        search?.cancel()
        _state.update { it.copy(reading = true, error = null) }
        viewModelScope.launch {
            val result = products.preview(url)
            _state.update { then(it, result).copy(reading = false) }
        }
    }

    private fun formFrom(preview: ProductPreview) = ItemForm(
        title = preview.title.orEmpty().take(MAX_TITLE),
        price = preview.price?.toInput().orEmpty(),
        url = preview.url,
        imageUrl = preview.imageUrl,
        knownPrice = preview.price,
        facts = preview.facts,
        match = preview.match,
    )

    private fun newItem(form: ItemForm, cents: Long?, quantity: Int) = NewItem(
        title = form.title.trim(),
        url = form.url,
        price = cents?.let { Money(it, form.currency) },
        // A corrected price is the person's, not the store's.
        facts = if (cents == form.knownPrice?.cents) form.facts else form.facts.copy(priceSource = null),
        priority = form.priority,
        desiredQuantity = quantity,
        note = form.note.trim().ifEmpty { null },
        confirmedProductId = form.match?.productId?.takeIf { form.sameProduct == true },
    )

    private companion object {
        const val DEBOUNCE_MS = 250L
        const val MIN_QUERY = 2
        const val MAX_QUERY = 100
        const val MAX_TEXT = 2048
        const val MAX_TITLE = 200
        const val MAX_NOTE = 500
        const val MAX_QUANTITY = 99
    }
}
