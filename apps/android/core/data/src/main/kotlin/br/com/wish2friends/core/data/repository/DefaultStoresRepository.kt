package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.data.cache.SnapshotStore
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.CreateStoreSuggestionRequest
import br.com.wish2friends.core.network.generated.models.ReportRequest
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.builtins.ListSerializer

@Singleton
class DefaultStoresRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: Mappers,
) : StoresRepository {
    override fun observe(listId: String): Flow<List<StoreSuggestion>?> =
        cache.observe(key(listId), ListSerializer(StoreSuggestion.serializer()))

    override suspend fun refresh(listId: String, own: Boolean): Result<Unit> = apiCall {
        if (own) api.wishlists.listOwnStoreSuggestions(listId) else api.friends.listFriendStoreSuggestions(listId)
    }.map { cache.put(key(listId), ListSerializer(StoreSuggestion.serializer()), it.items.map(map::storeSuggestion)) }

    override suspend fun suggest(listId: String, own: Boolean, itemId: String, url: String, priceCents: Long?): Result<Unit> = apiCall {
        val request = CreateStoreSuggestionRequest(url = url, priceCents = priceCents?.let(Math::toIntExact))
        if (own) {
            api.wishlists.suggestOwnStore(listId, itemId, request)
        } else {
            api.friends.suggestFriendStore(listId, itemId, request)
        }
    }.asUnit()

    override suspend fun remove(listId: String, own: Boolean, suggestionId: String): Result<Unit> = apiCall {
        if (own) {
            api.wishlists.removeOwnStoreSuggestion(listId, suggestionId)
        } else {
            api.friends.removeFriendStoreSuggestion(listId, suggestionId)
        }
    }.asUnit()

    override suspend fun report(
        listId: String,
        own: Boolean,
        suggestionId: String,
        reason: ReportReason,
        details: String?,
    ): Result<Unit> = apiCall {
        val request = ReportRequest(reason = map.reportReason(reason), details = details)
        if (own) {
            api.moderation.reportOwnStoreSuggestion(listId, suggestionId, request)
        } else {
            api.moderation.reportFriendStoreSuggestion(listId, suggestionId, request)
        }
    }.asUnit()

    private fun key(listId: String) = "stores/$listId"
}
