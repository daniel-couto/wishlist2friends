package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.ReportRequest
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class DefaultModerationRepository @Inject internal constructor(private val api: ApiClient) : ModerationRepository {
    override suspend fun removeFriend(userId: String): Result<Unit> = apiCall { api.friends.removeFriend(userId) }.asUnit()

    override suspend fun reportFriendWishlist(listId: String, reason: ReportReason, details: String?): Result<Unit> = apiCall {
        api.moderation.reportFriendWishlist(listId, ReportRequest(reason = reason.toApi(), details = details))
    }.asUnit()
}
