package app.wishlist2friends.core.data

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import app.wishlist2friends.core.data.auth.EncryptedTokenStore
import app.wishlist2friends.core.data.auth.TokenCipher
import app.wishlist2friends.core.network.AuthTokens
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class EncryptedTokenStoreTest {
    @get:Rule
    val tmp = TemporaryFolder()

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @After
    fun tearDown() = scope.cancel()

    /** Reversible stand-in for the Keystore, which does not exist on the JVM. */
    private val cipher = object : TokenCipher {
        override fun encrypt(plain: String) = plain.reversed()

        override fun decrypt(encoded: String) = encoded.reversed()
    }

    @Test
    fun `tokens survive a restart and are not stored in plain text`() = runBlocking {
        val file = tmp.root.resolve("session.preferences_pb")
        val dataStore = PreferenceDataStoreFactory.create(scope = scope) { file }

        EncryptedTokenStore(dataStore, cipher, scope).write(AuthTokens("a1", "r1"))
        withTimeout(5_000) { dataStore.data.first { it.asMap().isNotEmpty() } }

        assertFalse(file.readText(Charsets.ISO_8859_1).contains("\"access\":\"a1\""))
        assertEquals(AuthTokens("a1", "r1"), EncryptedTokenStore(dataStore, cipher, scope).read())
    }

    @Test
    fun `signing out removes the stored tokens`() = runBlocking {
        val file = tmp.root.resolve("session2.preferences_pb")
        val dataStore = PreferenceDataStoreFactory.create(scope = scope) { file }
        val store = EncryptedTokenStore(dataStore, cipher, scope)
        store.write(AuthTokens("a1", "r1"))
        withTimeout(5_000) { dataStore.data.first { it.asMap().isNotEmpty() } }
        store.write(null)
        withTimeout(5_000) { dataStore.data.first { it.asMap().isEmpty() } }

        assertNull(EncryptedTokenStore(dataStore, cipher, scope).read())
    }
}
