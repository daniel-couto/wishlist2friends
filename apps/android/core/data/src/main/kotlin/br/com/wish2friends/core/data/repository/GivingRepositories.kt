package br.com.wish2friends.core.data.repository

import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.model.ReportReason
import kotlinx.coroutines.flow.Flow

/** Ideas for giving without an occasion. Never saved on the device: old prices and stock would mislead (ADR-0051). */
interface GivingRepository {
    /** What friends want for up to [maxReais], in an order that changes daily. */
    suspend fun ideas(maxReais: Int): Result<List<GiftIdea>>

    suspend fun priceDrops(): Result<List<PriceDrop>>

    /** Null when no friend has anything open. */
    suspend fun weeklyWish(): Result<GiftIdea?>

    suspend fun notices(): Result<GiftNotices>

    suspend fun setNotices(notices: GiftNotices): Result<Unit>
}

/** "Minhas reservas" (ADR-0046), offline first: people open it inside a store. */
interface ReservationsRepository {
    fun observe(): Flow<MyReservations?>

    suspend fun refresh(): Result<Unit>

    suspend fun setPurchased(itemId: String, purchased: Boolean): Result<Unit>

    /** Works even when the list is no longer visible to this person. */
    suspend fun cancel(itemId: String): Result<Unit>

    suspend fun dismissRemoved(id: String): Result<Unit>
}

/** The note that goes with a gift, shown to the friend only after delivery (ADR-0049). */
interface GiftNotesRepository {
    fun observe(): Flow<GiftNoteBox?>

    suspend fun refresh(): Result<Unit>

    /** Writes or changes the note for an item this person reserved. */
    suspend fun write(itemId: String, message: String): Result<Unit>

    /** The gift was delivered: the friend sees the note and who gave. Cannot be undone. */
    suspend fun deliver(noteId: String): Result<Unit>

    /** Takes back an undelivered note, or erases a received one. */
    suspend fun remove(noteId: String): Result<Unit>

    suspend fun report(noteId: String, reason: ReportReason, details: String?): Result<Unit>
}
