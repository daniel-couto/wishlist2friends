package app.wishlist2friends.core.data.repository

import app.wishlist2friends.core.model.Loadable
import app.wishlist2friends.core.model.toAppError
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/**
 * The state of an offline-first screen: whatever is saved on the device, plus the status of the
 * last refresh. A failed refresh shows an error next to the saved data instead of replacing it.
 */
class Refresher<T>(
    private val scope: CoroutineScope,
    cached: Flow<T?>,
    private val fetch: suspend () -> Result<Unit>,
) {
    private val status = MutableStateFlow(Loadable<Unit>(refreshing = true))

    val state: StateFlow<Loadable<T>> = combine(cached, status) { data, s -> Loadable(data, s.refreshing, s.error) }
        .stateIn(scope, SharingStarted.Eagerly, Loadable(refreshing = true))

    fun refresh() {
        status.value = Loadable(refreshing = true)
        scope.launch {
            status.value = Loadable(refreshing = false, error = fetch().exceptionOrNull()?.toAppError())
        }
    }
}
