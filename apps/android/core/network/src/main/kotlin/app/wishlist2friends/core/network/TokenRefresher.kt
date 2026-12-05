package app.wishlist2friends.core.network

import app.wishlist2friends.core.network.generated.models.MobileRefreshRequest
import app.wishlist2friends.core.network.generated.models.MobileTokenPair
import kotlinx.serialization.json.Json
import okhttp3.Authenticator
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route

/**
 * On a 401, trades the refresh token for a new pair once and retries the request.
 *
 * Refresh tokens are single use and reuse revokes the session (ADR-0025), so refreshes are
 * serialized: a request that failed with a token another thread already replaced just retries
 * with the new one.
 */
class TokenRefresher(
    private val baseUrl: HttpUrl,
    private val tokens: TokenStore,
    private val plainClient: OkHttpClient,
    private val json: Json = NetworkJson,
) : Authenticator {
    private val lock = Any()

    override fun authenticate(route: Route?, response: Response): Request? {
        val failedWith = response.request.header(AuthInterceptor.AUTHORIZATION)?.removePrefix("Bearer ")
        if (failedWith == null || priorResponseCount(response) >= 2) return null
        val fresh = synchronized(lock) {
            val current = tokens.read() ?: return null
            if (current.accessToken != failedWith) current else refresh(current)
        } ?: return null
        return response.request.newBuilder()
            .header(AuthInterceptor.AUTHORIZATION, "Bearer ${fresh.accessToken}")
            .build()
    }

    private fun refresh(current: AuthTokens): AuthTokens? {
        val body = json.encodeToString(MobileRefreshRequest.serializer(), MobileRefreshRequest(current.refreshToken))
        val request = Request.Builder()
            .url(baseUrl.resolve("v1/mobile/token")!!)
            .post(body.toRequestBody(JSON))
            .build()
        val result = runCatching {
            plainClient.newCall(request).execute().use { res ->
                when {
                    res.isSuccessful -> json.decodeFromString(MobileTokenPair.serializer(), res.body.string())
                    // 400/401: the refresh token is gone or was reused. The session is over.
                    res.code in CLIENT_ERRORS -> null.also { tokens.write(null) }
                    else -> return null
                }
            }
        }.getOrElse { return null } ?: return null
        return AuthTokens(result.accessToken, result.refreshToken).also { tokens.write(it) }
    }

    private fun priorResponseCount(response: Response): Int {
        var count = 0
        var prior = response.priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }

    private companion object {
        val JSON = "application/json".toMediaType()
        val CLIENT_ERRORS = 400..499
    }
}
