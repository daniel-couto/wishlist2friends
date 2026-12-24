package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.data.auth.EncryptedTokenStore
import br.com.wish2friends.core.model.FriendRequest
import br.com.wish2friends.core.model.RequestLink
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.FriendRequestLink
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach

@Singleton
class DefaultFriendRequestsRepository @Inject internal constructor(
    private val api: ApiClient,
    tokens: EncryptedTokenStore,
    appScope: CoroutineScope,
) : FriendRequestsRepository {
    private val requests = MutableStateFlow<List<FriendRequest>>(emptyList())
    override val waiting: StateFlow<List<FriendRequest>> = requests.asStateFlow()

    init {
        // Another account may sign in next on this phone.
        tokens.tokens.filter { it == null }.onEach { requests.value = emptyList() }.launchIn(appScope)
    }

    override suspend fun refresh(): Result<Unit> = apiCall { api.friends.listFriendRequests() }
        .map { list -> requests.value = list.items.map { FriendRequest(it.id, it.name, it.email, it.createdAt) } }

    override suspend fun approve(id: String): Result<Unit> = apiCall { api.friends.approveFriendRequest(id) }.asUnit().dropping(id)

    override suspend fun decline(id: String): Result<Unit> = apiCall { api.friends.declineFriendRequest(id) }.asUnit().dropping(id)

    override suspend fun block(id: String): Result<Unit> = apiCall { api.friends.blockFriendRequester(id) }.asUnit().dropping(id)

    override suspend fun link(): Result<RequestLink?> = apiCall { api.friends.getMyFriendRequestLink() }.map { it.link?.let(::requestLink) }

    override suspend fun createLink(): Result<RequestLink> = apiCall { api.friends.createFriendRequestLink() }.map(::requestLink)

    override suspend fun turnOffLink(): Result<Unit> = apiCall { api.friends.deleteFriendRequestLink() }.asUnit()

    private fun Result<Unit>.dropping(id: String) = onSuccess { requests.value = requests.value.filterNot { it.id == id } }

    private fun requestLink(link: FriendRequestLink) =
        RequestLink(url = api.baseUrl.resolve("pedido/${link.token}").toString(), expiresAt = link.expiresAt)
}
