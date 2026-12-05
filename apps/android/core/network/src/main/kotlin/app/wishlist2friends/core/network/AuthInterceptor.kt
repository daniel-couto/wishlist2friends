package app.wishlist2friends.core.network

import okhttp3.Interceptor
import okhttp3.Response

/** Adds the access token to every API call that does not set its own Authorization header. */
class AuthInterceptor(private val tokens: TokenStore) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val access = tokens.read()?.accessToken
        if (access == null || request.header(AUTHORIZATION) != null) return chain.proceed(request)
        return chain.proceed(request.newBuilder().header(AUTHORIZATION, "Bearer $access").build())
    }

    companion object {
        const val AUTHORIZATION = "Authorization"
    }
}
