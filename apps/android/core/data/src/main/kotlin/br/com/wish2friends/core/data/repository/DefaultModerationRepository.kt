package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.data.auth.EncryptedTokenStore
import br.com.wish2friends.core.model.BlockedPerson
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.ReportRequest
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
class DefaultModerationRepository @Inject internal constructor(
    private val api: ApiClient,
    tokens: EncryptedTokenStore,
    appScope: CoroutineScope,
) : ModerationRepository {
    private val people = MutableStateFlow<List<BlockedPerson>>(emptyList())
    override val blocked: StateFlow<List<BlockedPerson>> = people.asStateFlow()

    init {
        // Another account may sign in next on this phone.
        tokens.tokens.filter { it == null }.onEach { people.value = emptyList() }.launchIn(appScope)
    }

    override suspend fun refreshBlocked(): Result<Unit> = apiCall { api.friends.listBlockedPeople() }
        .map { list -> people.value = list.items.map { BlockedPerson(it.userId, it.name, it.blockedAt) } }

    override suspend fun blockFriend(userId: String): Result<Unit> = apiCall { api.friends.blockFriend(userId) }.asUnit()

    override suspend fun unblock(userId: String): Result<Unit> = apiCall { api.friends.unblockPerson(userId) }.asUnit()
        .onSuccess { people.value = people.value.filterNot { it.userId == userId } }

    override suspend fun removeFriend(userId: String): Result<Unit> = apiCall { api.friends.removeFriend(userId) }.asUnit()

    override suspend fun reportFriendWishlist(listId: String, reason: ReportReason, details: String?): Result<Unit> = apiCall {
        api.moderation.reportFriendWishlist(listId, ReportRequest(reason = reason.toApi(), details = details))
    }.asUnit()
}
