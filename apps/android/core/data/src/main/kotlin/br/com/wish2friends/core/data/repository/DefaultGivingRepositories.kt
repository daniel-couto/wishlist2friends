package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.data.cache.SnapshotStore
import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.network.ApiClient
import br.com.wish2friends.core.network.generated.models.ReportRequest
import br.com.wish2friends.core.network.generated.models.SetPurchasedRequest
import br.com.wish2friends.core.network.generated.models.WriteGiftNote
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import br.com.wish2friends.core.network.generated.models.GiftNotices as ApiGiftNotices

@Singleton
class DefaultGivingRepository @Inject internal constructor(
    private val api: ApiClient,
    private val map: GivingMappers,
) : GivingRepository {
    override suspend fun ideas(maxReais: Int): Result<List<GiftIdea>> =
        apiCall { api.giving.listGiftIdeas(maxReais * CENTS) }.map { it.items.map(map::idea) }

    override suspend fun priceDrops(): Result<List<PriceDrop>> =
        apiCall { api.giving.listPriceDrops() }.map { it.items.map(map::drop) }

    override suspend fun weeklyWish(): Result<GiftIdea?> = apiCall { api.giving.getWeeklyWish() }.map { it.item?.let(map::idea) }

    override suspend fun notices(): Result<GiftNotices> =
        apiCall { api.giving.getGiftNotices() }.map { GiftNotices(it.priceDrops, it.weeklyWish) }

    override suspend fun setNotices(notices: GiftNotices): Result<Unit> = apiCall {
        api.giving.setGiftNotices(ApiGiftNotices(priceDrops = notices.priceDrops, weeklyWish = notices.weeklyWish))
    }.asUnit()

    private companion object {
        const val CENTS = 100
    }
}

@Singleton
class DefaultReservationsRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: GivingMappers,
) : ReservationsRepository {
    override fun observe(): Flow<MyReservations?> = cache.observe(KEY, MyReservations.serializer())

    override suspend fun refresh(): Result<Unit> = apiCall { api.reservations.listMyReservations() }
        .map { cache.put(KEY, MyReservations.serializer(), map.reservations(it)) }

    override suspend fun setPurchased(itemId: String, purchased: Boolean): Result<Unit> =
        apiCall { api.reservations.setReservationPurchased(itemId, SetPurchasedRequest(purchased = purchased)) }.asUnit()

    override suspend fun cancel(itemId: String): Result<Unit> = apiCall { api.reservations.cancelMyReservation(itemId) }.asUnit()

    override suspend fun dismissRemoved(id: String): Result<Unit> =
        apiCall { api.reservations.dismissRemovedReservation(id) }.asUnit()

    private companion object {
        const val KEY = "my-reservations"
    }
}

@Singleton
class DefaultGiftNotesRepository @Inject internal constructor(
    private val api: ApiClient,
    private val cache: SnapshotStore,
    private val map: GivingMappers,
) : GiftNotesRepository {
    override fun observe(): Flow<GiftNoteBox?> = cache.observe(KEY, GiftNoteBox.serializer())

    override suspend fun refresh(): Result<Unit> = apiCall { api.giving.listGiftNotes() }
        .map { cache.put(KEY, GiftNoteBox.serializer(), map.notes(it)) }

    override suspend fun write(itemId: String, message: String): Result<Unit> =
        apiCall { api.giving.writeGiftNote(itemId, WriteGiftNote(message = message)) }.asUnit()

    override suspend fun deliver(noteId: String): Result<Unit> = apiCall { api.giving.deliverGiftNote(noteId) }.asUnit()

    override suspend fun remove(noteId: String): Result<Unit> = apiCall { api.giving.removeGiftNote(noteId) }.asUnit()

    override suspend fun report(noteId: String, reason: ReportReason, details: String?): Result<Unit> =
        apiCall { api.moderation.reportGiftNote(noteId, ReportRequest(reason = reason.toApi(), details = details)) }.asUnit()

    private companion object {
        const val KEY = "gift-notes"
    }
}
