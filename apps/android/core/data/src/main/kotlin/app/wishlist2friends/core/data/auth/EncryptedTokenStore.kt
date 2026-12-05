package app.wishlist2friends.core.data.auth

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import app.wishlist2friends.core.network.AuthTokens
import app.wishlist2friends.core.network.TokenStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Keeps the session tokens in memory for OkHttp and, encrypted with the Keystore, in DataStore so
 * a restart does not sign the person out. Tokens are never written in plain text.
 */
class EncryptedTokenStore(
    private val dataStore: DataStore<Preferences>,
    private val cipher: TokenCipher,
    private val scope: CoroutineScope,
) : TokenStore {
    private val state: MutableStateFlow<AuthTokens?> = MutableStateFlow(runBlocking { load() })

    val tokens: StateFlow<AuthTokens?> = state.asStateFlow()

    override fun read(): AuthTokens? = state.value

    override fun write(tokens: AuthTokens?) {
        state.value = tokens
        scope.launch {
            dataStore.edit { prefs ->
                if (tokens == null) {
                    prefs.remove(KEY)
                } else {
                    prefs[KEY] = cipher.encrypt(Json.encodeToString(Stored.serializer(), Stored(tokens.accessToken, tokens.refreshToken)))
                }
            }
        }
    }

    private suspend fun load(): AuthTokens? {
        val sealed = dataStore.data.first()[KEY] ?: return null
        val stored = cipher.decrypt(sealed)
            ?.let { runCatching { Json.decodeFromString(Stored.serializer(), it) }.getOrNull() }
            ?: return null
        return AuthTokens(stored.access, stored.refresh)
    }

    @Serializable
    private data class Stored(val access: String, val refresh: String)

    private companion object {
        val KEY = stringPreferencesKey("session")
    }
}
