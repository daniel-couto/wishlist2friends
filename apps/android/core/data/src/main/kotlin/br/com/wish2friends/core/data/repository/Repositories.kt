package br.com.wish2friends.core.data.repository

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

    /** The client id to ask Google's ID token for; null when this server does not offer Google in the app. */
    suspend fun googleClientId(): Result<String?>

    /** The first time, this creates the account (ADR-0043). */
    suspend fun signInWithGoogle(idToken: String, nonce: String): Result<Unit>

    suspend fun signOut()

    suspend fun me(): Result<Me>
}

interface WishlistRepository {
    fun observeMyLists(): Flow<List<Wishlist>?>

    suspend fun refreshMyLists(): Result<Unit>

    fun observeMyList(id: String): Flow<WishlistDetail?>

    suspend fun refreshMyList(id: String): Result<Unit>

    suspend fun createList(title: String): Result<Wishlist>

    suspend fun addItem(listId: String, item: NewItem): Result<Unit>
}

interface ProductRepository {
    suspend fun preview(url: String): Result<ProductPreview>

    /** Known products whose name matches what is being typed, best match first. */
    suspend fun search(query: String): Result<List<ProductSuggestion>>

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

/**
 * Friendship requests through the reusable link (ADR-0040). They carry other people's e-mails, so
 * they stay in memory and are never written to the offline cache.
 */
interface FriendRequestsRepository {
    val waiting: StateFlow<List<FriendRequest>>

    suspend fun refresh(): Result<Unit>

    suspend fun approve(id: String): Result<Unit>

    suspend fun decline(id: String): Result<Unit>

    /** Declines and blocks who asked. They are not told. */
    suspend fun block(id: String): Result<Unit>

    /** The active link, or null when there is none. */
    suspend fun link(): Result<RequestLink?>

    /** Creates the link; an older one stops working. */
    suspend fun createLink(): Result<RequestLink>

    suspend fun turnOffLink(): Result<Unit>
}

/**
 * "Outras lojas" (ADR-0038). [own] says whether the list belongs to the person: the API has one
 * path for the owner and another for friends.
 */
interface StoresRepository {
    fun observe(listId: String): Flow<List<StoreSuggestion>?>

    suspend fun refresh(listId: String, own: Boolean): Result<Unit>

    suspend fun suggest(listId: String, own: Boolean, itemId: String, url: String, priceCents: Long?): Result<Unit>

    suspend fun remove(listId: String, own: Boolean, suggestionId: String): Result<Unit>

    suspend fun report(listId: String, own: Boolean, suggestionId: String, reason: ReportReason, details: String?): Result<Unit>
}

/** What a person can do about someone or something unwelcome (ADR-0023, ADR-0044). */
interface ModerationRepository {
    /** People this person blocked: in memory only, never in the offline cache. */
    val blocked: StateFlow<List<BlockedPerson>>

    suspend fun refreshBlocked(): Result<Unit>

    /** Ends the friendship and keeps the two from becoming friends again. They are not told. */
    suspend fun blockFriend(userId: String): Result<Unit>

    /** Lets the person ask for friendship again; it does not bring the friendship back. */
    suspend fun unblock(userId: String): Result<Unit>

    /** Ends the friendship on both sides, at once. Only a new request that this person approves restores it. */
    suspend fun removeFriend(userId: String): Result<Unit>

    suspend fun reportFriendWishlist(listId: String, reason: ReportReason, details: String?): Result<Unit>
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
