package app.wishlist2friends.core.network

import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import okhttp3.Request
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class TokenRefresherTest {
    private val server = MockWebServer()
    private val store = MemoryTokenStore(AuthTokens("old-access", "refresh-1"))

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun client(): OkHttpClient {
        val plain = OkHttpClient()
        return plain.newBuilder()
            .addInterceptor(AuthInterceptor(store))
            .authenticator(TokenRefresher(server.url("/"), store, plain))
            .build()
    }

    @Test
    fun `refreshes once on 401 and retries with the new access token`() = runTest {
        server.enqueue(MockResponse.Builder().code(401).build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"accessToken":"new-access","accessTokenExpiresIn":900,"refreshToken":"refresh-2"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).body("ok").build())

        val response = client().newCall(Request.Builder().url(server.url("/v1/me")).build()).execute()

        assertEquals(200, response.code)
        assertEquals("Bearer old-access", server.takeRequest().headers["Authorization"])
        val refresh = server.takeRequest()
        assertEquals("/v1/mobile/token", refresh.url.encodedPath)
        assertEquals("""{"refreshToken":"refresh-1"}""", refresh.body?.utf8())
        assertEquals("Bearer new-access", server.takeRequest().headers["Authorization"])
        assertEquals(AuthTokens("new-access", "refresh-2"), store.read())
    }

    @Test
    fun `signs out when the refresh token is rejected`() = runTest {
        server.enqueue(MockResponse.Builder().code(401).build())
        server.enqueue(MockResponse.Builder().code(401).build())

        val response = client().newCall(Request.Builder().url(server.url("/v1/me")).build()).execute()

        assertEquals(401, response.code)
        assertNull(store.read())
    }

    private class MemoryTokenStore(private var tokens: AuthTokens?) : TokenStore {
        override fun read() = tokens

        override fun write(tokens: AuthTokens?) {
            this.tokens = tokens
        }
    }
}
