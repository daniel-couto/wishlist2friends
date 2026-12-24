package br.com.wish2friends.core.data

import br.com.wish2friends.core.data.cache.SnapshotDao
import br.com.wish2friends.core.data.cache.SnapshotEntity
import br.com.wish2friends.core.data.cache.SnapshotStore
import br.com.wish2friends.core.data.repository.DefaultGiftNotesRepository
import br.com.wish2friends.core.data.repository.DefaultGivingRepository
import br.com.wish2friends.core.data.repository.DefaultReservationsRepository
import br.com.wish2friends.core.data.repository.GivingMappers
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.AppException
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.AuthTokens
import br.com.wish2friends.core.network.TokenStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

private class MemoryDao : SnapshotDao {
    private val rows = MutableStateFlow<Map<String, SnapshotEntity>>(emptyMap())

    override fun observe(key: String): Flow<SnapshotEntity?> = rows.map { it[key] }

    override suspend fun put(snapshot: SnapshotEntity) {
        rows.value += snapshot.key to snapshot
    }

    override suspend fun clear() {
        rows.value = emptyMap()
    }
}

private object NoTokens : TokenStore {
    override fun read(): AuthTokens? = null

    override fun write(tokens: AuthTokens?) = Unit
}

/** What the API really sends, nulls included, through the generated client. */
class GivingRepositoriesTest {
    private val server = MockWebServer()
    private val cache = SnapshotStore(MemoryDao())
    private lateinit var api: ApiClient

    @Before
    fun start() {
        server.start()
        api = ApiClient(server.url("/").toString(), NoTokens)
    }

    @After
    fun stop() = server.close()

    private fun answer(body: String) = server.enqueue(
        MockResponse.Builder().code(200).addHeader("content-type", "application/json").body(body).build(),
    )

    private val idea = """"itemId":"i1","wishlistId":"l1","friendName":"Ana","listTitle":"Casa","title":"Caneca","note":null,
        "imageProxyUrl":"/v1/images/x","desiredQuantity":1,"reservedQuantity":0,
        "price":{"cents":4500,"currency":"BRL","url":null,"storeDomain":null,"checkedAt":null}"""

    @Test
    fun `asks for ideas in cents and reads a typed price`() = runTest {
        answer("""{"items":[{$idea}]}""")
        val giving = DefaultGivingRepository(api, GivingMappers(api))
        val found = giving.ideas(50).getOrThrow().single()
        assertEquals("5000", server.takeRequest().url.queryParameter("maxCents"))
        assertEquals(Money(4500), found.price?.money)
        assertNull(found.price?.checkedAt)
        assertEquals(server.url("/v1/images/x").toString(), found.imageUrl)
    }

    @Test
    fun `reads price drops, and a week without a wish`() = runTest {
        val giving = DefaultGivingRepository(api, GivingMappers(api))
        answer("""{"items":[{$idea,"fromCents":6000,"mine":true}]}""")
        val drop = giving.priceDrops().getOrThrow().single()
        assertEquals(Money(6000), drop.before)
        assertEquals(true, drop.mine)
        answer("""{"item":null}""")
        assertNull(giving.weeklyWish().getOrThrow())
        answer("""{"item":{$idea}}""")
        assertEquals("i1", giving.weeklyWish().getOrThrow()?.itemId)
    }

    @Test
    fun `saves the reservations, with and without access to the list`() = runTest {
        val repository = DefaultReservationsRepository(api, cache, GivingMappers(api))
        answer(
            """{"items":[
            {"itemId":"i1","ownerName":"Ana","quantity":2,"purchasedAt":"2026-12-23T15:00:00.000Z","reservedAt":"2026-12-23T15:00:00.000Z",
             "gift":{"title":"Caneca","listTitle":"Casa","friendWishlistId":"l1","shareToken":null,"url":null,"imageProxyUrl":null,
             "note":null,"priceCents":4500,"currency":"BRL","priceSource":"manual","priceCapturedAt":"2026-12-23T15:00:00.000Z"}},
            {"itemId":"i2","ownerName":"Bia","quantity":1,"purchasedAt":null,"reservedAt":"2026-12-23T15:00:00.000Z","gift":null}],
            "removed":[{"id":"r1","ownerName":"Ana","itemTitle":"Livro","purchased":false,"removedAt":"2026-12-23T15:00:00.000Z"}]}""",
        )
        repository.refresh().getOrThrow()
        val saved = repository.observe().first()!!
        assertEquals(listOf(true, false), saved.items.map { it.purchased })
        assertNull("a typed price has no reading date", saved.items[0].gift?.priceReadAt)
        assertNull(saved.items[1].gift)
        assertEquals("Livro", saved.removed.single().itemTitle)
    }

    @Test
    fun `reads notes, reports one, and explains a refusal`() = runTest {
        val repository = DefaultGiftNotesRepository(api, cache, GivingMappers(api))
        answer(
            """{"written":[{"id":"n1","itemId":null,"itemTitle":"Caneca","toName":"Ana","message":null,"deliveredAt":null}],
            "received":[{"id":"n2","itemTitle":"Livro","fromName":"Bia","message":"Oi","deliveredAt":"2026-12-23T15:00:00.000Z"}]}""",
        )
        repository.refresh().getOrThrow()
        assertEquals("Oi", repository.observe().first()?.received?.single()?.message)
        server.takeRequest()

        server.enqueue(MockResponse.Builder().code(204).build())
        repository.report("n2", ReportReason.SPAM, null).getOrThrow()
        assertEquals("/v1/gift-notes/n2/report", server.takeRequest().url.encodedPath)

        server.enqueue(
            MockResponse.Builder().code(409).addHeader("content-type", "application/problem+json")
                .body("""{"type":"not_friends","title":"x","status":409}""").build(),
        )
        val refused = repository.deliver("n1").exceptionOrNull() as AppException
        assertEquals("not_friends", (refused.error as AppError.Rejected).code)
    }
}
