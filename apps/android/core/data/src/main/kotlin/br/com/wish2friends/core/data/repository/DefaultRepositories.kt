package br.com.wish2friends.core.data.repository

import androidx.work.WorkManager
import br.com.wish2friends.core.data.auth.EncryptedTokenStore
import br.com.wish2friends.core.data.cache.SnapshotStore
import br.com.wish2friends.core.data.work.AddItemWorker
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendInvite
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Me
import br.com.wish2friends.core.model.NewItem
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.ProductSuggestion
import br.com.wish2friends.core.model.SafetyBriefing
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.AuthTokens
import br.com.wish2friends.core.network.generated.models.AcceptSafetyBriefingRequest
import br.com.wish2friends.core.network.generated.models.CreateWishlistRequest
import br.com.wish2friends.core.network.generated.models.DeclareContributionRequest
import br.com.wish2friends.core.network.generated.models.ExtractRequest
import br.com.wish2friends.core.network.generated.models.MobileGoogleSignInRequest
import br.com.wish2friends.core.network.generated.models.MobileRefreshRequest
import br.com.wish2friends.core.network.generated.models.MobileSignInRequest
import br.com.wish2friends.core.network.generated.models.ProductSearchRequest
import br.com.wish2friends.core.network.generated.models.ReserveRequest
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.serialization.builtins.ListSerializer

/** Cache keys. Each one is a screen's worth of data. */
private object Keys {
    const val MY_LISTS = "my-lists"
    const val FRIENDS = "friends"
    fun myList(id: String) = "my-list/$id"
    fun friendLists(userId: String) = "friend-lists/$userId"
    fun friendList(id: String) = "friend-list/$id"
    fun pools(listId: String) = "pools/$listId"
}

@Singleton
class DefaultSessionRepository @Inject internal constructor(
    private val api: ApiClient,
    private val tokens: EncryptedTokenStore,
    private val cache: SnapshotStore,
    appScope: CoroutineScope,
) : SessionRepository {
    override val signedIn: StateFlow<Boolean> = tokens.tokens.map { it != null }
        .stateIn(appScope, SharingStarted.Eagerly, tokens.read() != null)

    override suspend fun signIn(email: String, password: String): Result<Unit> =
        apiCall { api.mobile.mobileSignIn(MobileSignInRequest(email, password)) }
            .map { tokens.write(AuthTokens(it.accessToken, it.refreshToken)) }

    override suspend fun googleClientId(): Result<String?> = apiCall { api.mobile.getMobileConfig() }.map { it.googleClientId }

    override suspend fun signInWithGoogle(idToken: String, nonce: String): Result<Unit> =
        apiCall { api.mobile.mobileGoogleSignIn(MobileGoogleSignInRequest(idToken, nonce)) }
            .map { tokens.write(AuthTokens(it.accessToken, it.refreshToken)) }

    /** Revokes the session on the server when possible; the device forgets it either way. */
    override suspend fun signOut() {
        tokens.read()?.let { current -> apiCall { api.mobile.mobileSignOut(MobileRefreshRequest(current.refreshToken)) } }
        tokens.write(null)
        cache.clear()
    }

    override suspend fun me(): Result<Me> = apiCall { api.account.getMe() }.map { Me(it.id, it.name, it.email) }
}

@Singleton
class DefaultWishlistRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: Mappers,
) : WishlistRepository {
    override fun observeMyLists(): Flow<List<Wishlist>?> = cache.observe(Keys.MY_LISTS, ListSerializer(Wishlist.serializer()))

    override suspend fun refreshMyLists(): Result<Unit> = apiCall { api.wishlists.listMyWishlists() }
        .map { cache.put(Keys.MY_LISTS, ListSerializer(Wishlist.serializer()), it.items.map(map::wishlist)) }

    override fun observeMyList(id: String): Flow<WishlistDetail?> = cache.observe(Keys.myList(id), WishlistDetail.serializer())

    override suspend fun refreshMyList(id: String): Result<Unit> = apiCall { api.wishlists.getMyWishlist(id) }
        .map { cache.put(Keys.myList(id), WishlistDetail.serializer(), map.detail(it)) }

    override suspend fun createList(title: String): Result<Wishlist> =
        apiCall { api.wishlists.createWishlist(CreateWishlistRequest(title = title)) }
            .map(map::wishlist)
            .onSuccess { refreshMyLists() }

    override suspend fun addItem(listId: String, item: NewItem): Result<Unit> =
        apiCall { api.wishlists.addItem(listId, item.toRequest()) }
            .asUnit()
            // The item is saved: a failed refresh only means the list shows it a little later.
            .onSuccess { refreshMyList(listId) }
}

@Singleton
class DefaultProductRepository @Inject internal constructor(
    private val api: ApiClient,
    private val map: Mappers,
    private val workManager: WorkManager,
) : ProductRepository {
    override suspend fun preview(url: String): Result<ProductPreview> =
        apiCall { api.catalog.extractProduct(ExtractRequest(url)) }.map(map::preview)

    override suspend fun search(query: String): Result<List<ProductSuggestion>> =
        apiCall { api.catalog.searchProducts(ProductSearchRequest(query)) }.map { it.items.map(map::suggestion) }

    override fun queueAdd(listId: String, url: String, title: String?) {
        workManager.enqueue(AddItemWorker.request(listId, url, title))
    }
}

@Singleton
class DefaultFriendsRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: Mappers,
) : FriendsRepository {
    override fun observeFriends(): Flow<List<Friend>?> = cache.observe(Keys.FRIENDS, ListSerializer(Friend.serializer()))

    override suspend fun refreshFriends(): Result<Unit> = apiCall { api.friends.listFriends() }
        .map { cache.put(Keys.FRIENDS, ListSerializer(Friend.serializer()), it.items.map(map::friend)) }

    override suspend fun createInvite(): Result<FriendInvite> = apiCall { api.friends.createFriendInvite() }
        .map { FriendInvite(it.token, api.baseUrl.resolve("convite/${it.token}").toString()) }

    override fun observeFriendLists(userId: String): Flow<FriendWishlists?> =
        cache.observe(Keys.friendLists(userId), FriendWishlists.serializer())

    override suspend fun refreshFriendLists(userId: String): Result<Unit> =
        apiCall { api.friends.listFriendWishlists(userId) }
            .map { cache.put(Keys.friendLists(userId), FriendWishlists.serializer(), map.friendLists(it)) }

    override fun observeFriendWishlist(id: String): Flow<FriendWishlist?> =
        cache.observe(Keys.friendList(id), FriendWishlist.serializer())

    override suspend fun refreshFriendWishlist(id: String): Result<Unit> = apiCall { api.friends.getFriendWishlist(id) }
        .map { cache.put(Keys.friendList(id), FriendWishlist.serializer(), map.friendWishlist(id, it)) }

    override suspend fun reserve(listId: String, itemId: String, quantity: Int): Result<Unit> =
        apiCall { api.friends.reserveFriendItem(listId, itemId, ReserveRequest(quantity)) }.asUnit()

    override suspend fun cancelReservation(listId: String, itemId: String): Result<Unit> =
        apiCall { api.friends.cancelFriendReservation(listId, itemId) }.asUnit()
}

@Singleton
class DefaultPoolRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: Mappers,
) : PoolRepository {
    override fun observePools(listId: String): Flow<List<Pool>?> =
        cache.observe(Keys.pools(listId), ListSerializer(Pool.serializer()))

    override suspend fun refreshPools(listId: String): Result<Unit> = apiCall { api.friends.listFriendPools(listId) }
        .map { cache.put(Keys.pools(listId), ListSerializer(Pool.serializer()), it.items.map(map::pool)) }

    override suspend fun declare(
        listId: String,
        poolId: String,
        amountCents: Long,
        anonymous: Boolean,
        message: String?,
    ): Result<Unit> = apiCall {
        api.friends.declareFriendContribution(
            listId,
            poolId,
            DeclareContributionRequest(amountCents = Math.toIntExact(amountCents), message = message, anonymous = anonymous),
        )
    }.asUnit()

    override suspend fun withdraw(listId: String, poolId: String, contributionId: String): Result<Unit> =
        apiCall { api.pools.withdrawContribution(poolId, contributionId) }.asUnit()

    override suspend fun safetyBriefing(): Result<SafetyBriefing> =
        apiCall { api.pools.getSafetyBriefing(CONTRIBUTOR) }.map(map::safetyBriefing)

    override suspend fun acceptSafetyBriefing(version: String, answerId: String): Result<Unit> = apiCall {
        api.pools.acceptSafetyBriefing(CONTRIBUTOR, AcceptSafetyBriefingRequest(version = version, answerId = answerId))
    }.asUnit()

    private companion object {
        const val CONTRIBUTOR = "contributor"
    }
}
