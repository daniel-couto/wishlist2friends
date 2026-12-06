package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendInvite
import br.com.wish2friends.core.model.FriendWishlist
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Me
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.ProductPreview
import br.com.wish2friends.core.model.SafetyBriefing
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.StateFlow

/*
 * Reads are offline first: observe*() emits what was saved on the device (null when nothing was)
 * and refresh*() fetches from the API and saves. A failed refresh leaves the saved copy in place.
 * Writes go straight to the API and fail with AppException.
 */

interface SessionRepository {
    val signedIn: StateFlow<Boolean>

    suspend fun signIn(email: String, password: String): Result<Unit>

    suspend fun signOut()

    suspend fun me(): Result<Me>
}

interface WishlistRepository {
    fun observeMyLists(): Flow<List<Wishlist>?>

    suspend fun refreshMyLists(): Result<Unit>

    fun observeMyList(id: String): Flow<WishlistDetail?>

    suspend fun refreshMyList(id: String): Result<Unit>

    suspend fun createList(title: String): Result<Wishlist>
}

interface ProductRepository {
    suspend fun preview(url: String): Result<ProductPreview>

    /** Queues the item; it is sent when there is a connection, even if the app is closed. */
    fun queueAdd(listId: String, url: String, title: String?)
}

interface FriendsRepository {
    fun observeFriends(): Flow<List<Friend>?>

    suspend fun refreshFriends(): Result<Unit>

    suspend fun createInvite(): Result<FriendInvite>

    fun observeFriendLists(userId: String): Flow<FriendWishlists?>

    suspend fun refreshFriendLists(userId: String): Result<Unit>

    fun observeFriendWishlist(id: String): Flow<FriendWishlist?>

    suspend fun refreshFriendWishlist(id: String): Result<Unit>

    suspend fun reserve(listId: String, itemId: String, quantity: Int): Result<Unit>

    suspend fun cancelReservation(listId: String, itemId: String): Result<Unit>
}

interface PoolRepository {
    fun observePools(listId: String): Flow<List<Pool>?>

    suspend fun refreshPools(listId: String): Result<Unit>

    suspend fun declare(listId: String, poolId: String, amountCents: Long, anonymous: Boolean, message: String?): Result<Unit>

    suspend fun withdraw(listId: String, poolId: String, contributionId: String): Result<Unit>

    /** The contributor safety briefing, to finish before the Pix key shows. */
    suspend fun safetyBriefing(): Result<SafetyBriefing>

    /** Records that the person finished the briefing with the right answer (stored with date and version). */
    suspend fun acceptSafetyBriefing(version: String, answerId: String): Result<Unit>
}
