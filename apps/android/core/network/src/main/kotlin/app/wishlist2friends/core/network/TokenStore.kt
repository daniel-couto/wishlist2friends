package app.wishlist2friends.core.network

/** The app's session: a 15-minute access token and a single-use refresh token (ADR-0025). */
data class AuthTokens(val accessToken: String, val refreshToken: String)

/**
 * Where tokens live. Calls are blocking because OkHttp interceptors run on its own threads;
 * implementations keep the current value in memory and persist it encrypted.
 */
interface TokenStore {
    fun read(): AuthTokens?

    fun write(tokens: AuthTokens?)
}
