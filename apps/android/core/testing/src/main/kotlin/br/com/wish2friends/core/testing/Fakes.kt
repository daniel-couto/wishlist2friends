package br.com.wish2friends.core.testing

import br.com.wish2friends.core.data.repository.FriendRequestsRepository
import br.com.wish2friends.core.data.repository.FriendsRepository
import br.com.wish2friends.core.data.repository.ModerationRepository
import br.com.wish2friends.core.data.repository.PoolRepository
import br.com.wish2friends.core.data.repository.ProductRepository
import br.com.wish2friends.core.data.repository.SessionRepository
import br.com.wish2friends.core.data.repository.StoresRepository
import br.com.wish2friends.core.data.repository.WishlistRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.AppException
import br.com.wish2friends.core.model.BlockedPerson
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendInvite
import br.com.wish2friends.core.model.FriendRequest
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Me
import br.com.wish2friends.core.model.NewItem
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.ProductSuggestion
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.RequestLink
import br.com.wish2friends.core.model.SafetyBriefing
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.model.Visibility
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.map

/** In-memory repositories for ViewModel tests. `failWith` makes the next calls fail. */
open class FakeBase {
    var failWith: AppError? = null

    protected fun <T> outcome(value: () -> T): Result<T> =
        failWith?.let { Result.failure(AppException(it)) } ?: Result.success(value())
}

class FakeSessionRepository : FakeBase(), SessionRepository {
    override val signedIn = MutableStateFlow(false)
    var lastEmail: String? = null
    var clientId: String? = null
    val googleTokens = mutableListOf<Pair<String, String>>()

    override suspend fun signIn(email: String, password: String) = outcome {
        lastEmail = email
        signedIn.value = true
    }

    override suspend fun googleClientId() = outcome { clientId }

    override suspend fun signInWithGoogle(idToken: String, nonce: String) = outcome {
        googleTokens += idToken to nonce
        signedIn.value = true
    }

    override suspend fun signOut() {
        signedIn.value = false
    }

    override suspend fun me() = outcome { Me("u1", "Ana", "ana@example.com") }
}

class FakeWishlistRepository : FakeBase(), WishlistRepository {
    val lists = MutableStateFlow<List<Wishlist>?>(null)
    val details = MutableStateFlow<Map<String, WishlistDetail>>(emptyMap())
    var remoteLists: List<Wishlist> = emptyList()
    var refreshCount = 0

    override fun observeMyLists(): Flow<List<Wishlist>?> = lists

    override suspend fun refreshMyLists() = outcome {
        refreshCount++
        lists.value = remoteLists
    }

    override fun observeMyList(id: String): Flow<WishlistDetail?> = details.map { it[id] }

    override suspend fun refreshMyList(id: String) = outcome { }

    val added = mutableListOf<Pair<String, NewItem>>()

    override suspend fun addItem(listId: String, item: NewItem) = outcome { added += listId to item }

    override suspend fun createList(title: String) = outcome {
        Wishlist("new", title, null, Visibility.PRIVATE, 0, false).also { lists.value = (lists.value ?: emptyList()) + it }
    }
}

class FakeProductRepository : FakeBase(), ProductRepository {
    var preview = ProductPreview("https://loja.example/p/1", "Fone", null, null, "loja.example")
    val queued = mutableListOf<Triple<String, String, String?>>()

    var known: List<ProductSuggestion> = emptyList()
    val searches = mutableListOf<String>()

    override suspend fun search(query: String) = outcome {
        searches += query
        known.filter { it.title.contains(query, ignoreCase = true) }
    }

    override suspend fun preview(url: String) = outcome { preview.copy(url = url) }

    override fun queueAdd(listId: String, url: String, title: String?) {
        queued += Triple(listId, url, title)
    }
}

class FakeFriendsRepository : FakeBase(), FriendsRepository {
    val friends = MutableStateFlow<List<Friend>?>(null)
    val friendLists = MutableStateFlow<Map<String, FriendWishlists>>(emptyMap())
    val wishlists = MutableStateFlow<Map<String, FriendWishlist>>(emptyMap())
    val reservations = mutableListOf<Pair<String, Int>>()

    override fun observeFriends(): Flow<List<Friend>?> = friends

    override suspend fun refreshFriends() = outcome { if (friends.value == null) friends.value = emptyList() }

    override suspend fun createInvite() = outcome { FriendInvite("tok", "https://w2f.example/convite/tok") }

    override fun observeFriendLists(userId: String): Flow<FriendWishlists?> = friendLists.map { it[userId] }

    override suspend fun refreshFriendLists(userId: String) = outcome { }

    override fun observeFriendWishlist(id: String): Flow<FriendWishlist?> = wishlists.map { it[id] }

    override suspend fun refreshFriendWishlist(id: String) = outcome { }

    override suspend fun reserve(listId: String, itemId: String, quantity: Int) = outcome {
        reservations += itemId to quantity
    }

    override suspend fun cancelReservation(listId: String, itemId: String) = outcome {
        reservations.removeAll { it.first == itemId }
        Unit
    }
}

class FakeFriendRequestsRepository : FakeBase(), FriendRequestsRepository {
    override val waiting = MutableStateFlow<List<FriendRequest>>(emptyList())
    val approved = mutableListOf<String>()
    val declined = mutableListOf<String>()
    val blocked = mutableListOf<String>()
    var activeLink: RequestLink? = null
    private var created = 0

    override suspend fun refresh() = outcome { }

    override suspend fun approve(id: String) = outcome {
        approved += id
        waiting.value = waiting.value.filterNot { it.id == id }
    }

    override suspend fun decline(id: String) = outcome {
        declined += id
        waiting.value = waiting.value.filterNot { it.id == id }
    }

    override suspend fun block(id: String) = outcome {
        blocked += id
        waiting.value = waiting.value.filterNot { it.id == id }
    }

    override suspend fun link() = outcome { activeLink }

    override suspend fun createLink() = outcome {
        created++
        RequestLink("https://w2f.example/pedido/tok$created", "2027-01-22T12:00:00.000Z").also { activeLink = it }
    }

    override suspend fun turnOffLink() = outcome { activeLink = null }
}

class FakeStoresRepository : FakeBase(), StoresRepository {
    val stores = MutableStateFlow<Map<String, List<StoreSuggestion>>>(emptyMap())
    val suggested = mutableListOf<Triple<String, String, Long?>>()
    val removed = mutableListOf<String>()
    val reported = mutableListOf<Pair<String, ReportReason>>()

    override fun observe(listId: String): Flow<List<StoreSuggestion>?> = stores.map { it[listId] }

    override suspend fun refresh(listId: String, own: Boolean) = outcome { }

    override suspend fun suggest(listId: String, own: Boolean, itemId: String, url: String, priceCents: Long?) = outcome {
        suggested += Triple(itemId, url, priceCents)
    }

    override suspend fun remove(listId: String, own: Boolean, suggestionId: String) = outcome { removed += suggestionId }

    override suspend fun report(listId: String, own: Boolean, suggestionId: String, reason: ReportReason, details: String?) =
        outcome { reported += suggestionId to reason }
}

class FakeModerationRepository : FakeBase(), ModerationRepository {
    override val blocked = MutableStateFlow<List<BlockedPerson>>(emptyList())
    val removed = mutableListOf<String>()
    val reported = mutableListOf<Triple<String, ReportReason, String?>>()

    /** What the API would answer on the next refresh. */
    var blockedOnServer: List<BlockedPerson> = emptyList()

    override suspend fun refreshBlocked() = outcome { blocked.value = blockedOnServer }

    override suspend fun blockFriend(userId: String) = outcome {
        blockedOnServer += BlockedPerson(userId, "Pessoa $userId", "2026-12-24T12:00:00.000Z")
    }

    override suspend fun unblock(userId: String) = outcome {
        blockedOnServer = blockedOnServer.filterNot { it.userId == userId }
        blocked.value = blockedOnServer
    }

    override suspend fun removeFriend(userId: String) = outcome { removed += userId }

    override suspend fun reportFriendWishlist(listId: String, reason: ReportReason, details: String?) =
        outcome { reported += Triple(listId, reason, details) }
}

class FakePoolRepository : FakeBase(), PoolRepository {
    val pools = MutableStateFlow<Map<String, List<Pool>>>(emptyMap())
    val declared = mutableListOf<Long>()

    override fun observePools(listId: String): Flow<List<Pool>?> = pools.map { it[listId] }

    override suspend fun refreshPools(listId: String) = outcome { }

    override suspend fun declare(listId: String, poolId: String, amountCents: Long, anonymous: Boolean, message: String?) =
        outcome { declared += amountCents }

    override suspend fun withdraw(listId: String, poolId: String, contributionId: String) = outcome { }

    var briefing = SafetyBriefing(
        version = "v1",
        title = "Antes de contribuir",
        steps = listOf(SafetyBriefing.Step("Confira o nome", listOf("O banco mostra o nome de quem recebe."))),
        question = "O nome é diferente. E agora?",
        options = listOf(SafetyBriefing.Option("pay", "Pago"), SafetyBriefing.Option("stop", "Paro e confirmo")),
        correctOptionId = "stop",
        explanation = "Pare e fale com o amigo.",
        acknowledgement = "Entendi.",
    )
    val accepted = mutableListOf<Pair<String, String>>()

    override suspend fun safetyBriefing() = outcome { briefing }

    override suspend fun acceptSafetyBriefing(version: String, answerId: String) = outcome {
        accepted += version to answerId
    }
}
