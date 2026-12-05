package app.wishlist2friends.core.testing

import app.wishlist2friends.core.data.repository.FriendsRepository
import app.wishlist2friends.core.data.repository.PoolRepository
import app.wishlist2friends.core.data.repository.ProductRepository
import app.wishlist2friends.core.data.repository.SessionRepository
import app.wishlist2friends.core.data.repository.WishlistRepository
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.AppException
import app.wishlist2friends.core.model.Friend
import app.wishlist2friends.core.model.FriendInvite
import app.wishlist2friends.core.model.FriendWishlist
import app.wishlist2friends.core.model.FriendWishlists
import app.wishlist2friends.core.model.Me
import app.wishlist2friends.core.model.Pool
import app.wishlist2friends.core.model.ProductPreview
import app.wishlist2friends.core.model.Visibility
import app.wishlist2friends.core.model.Wishlist
import app.wishlist2friends.core.model.WishlistDetail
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

    override suspend fun signIn(email: String, password: String) = outcome {
        lastEmail = email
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

    override suspend fun createList(title: String) = outcome {
        Wishlist("new", title, null, Visibility.PRIVATE, 0, false).also { lists.value = (lists.value ?: emptyList()) + it }
    }
}

class FakeProductRepository : FakeBase(), ProductRepository {
    var preview = ProductPreview("https://loja.example/p/1", "Fone", null, null, "loja.example")
    val queued = mutableListOf<Triple<String, String, String?>>()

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

class FakePoolRepository : FakeBase(), PoolRepository {
    val pools = MutableStateFlow<Map<String, List<Pool>>>(emptyMap())
    val declared = mutableListOf<Long>()

    override fun observePools(listId: String): Flow<List<Pool>?> = pools.map { it[listId] }

    override suspend fun refreshPools(listId: String) = outcome { }

    override suspend fun declare(listId: String, poolId: String, amountCents: Long, anonymous: Boolean, message: String?) =
        outcome { declared += amountCents }

    override suspend fun withdraw(listId: String, poolId: String, contributionId: String) = outcome { }
}

