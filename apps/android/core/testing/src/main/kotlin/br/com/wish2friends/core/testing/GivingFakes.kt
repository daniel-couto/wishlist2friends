package br.com.wish2friends.core.testing

import br.com.wish2friends.core.data.repository.GiftNotesRepository
import br.com.wish2friends.core.data.repository.GivingRepository
import br.com.wish2friends.core.data.repository.ReservationsRepository
import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.PriceDrop
import br.com.wish2friends.core.model.ReportReason
import kotlinx.coroutines.flow.MutableStateFlow

class FakeGivingRepository : FakeBase(), GivingRepository {
    var ideas: Map<Int, List<GiftIdea>> = emptyMap()
    var drops: List<PriceDrop> = emptyList()
    var weekly: GiftIdea? = null
    var savedNotices = GiftNotices(priceDrops = false, weeklyWish = false)

    override suspend fun ideas(maxReais: Int) = outcome { ideas[maxReais].orEmpty() }

    override suspend fun priceDrops() = outcome { drops }

    override suspend fun weeklyWish() = outcome { weekly }

    override suspend fun notices() = outcome { savedNotices }

    override suspend fun setNotices(notices: GiftNotices) = outcome { savedNotices = notices }
}

class FakeReservationsRepository : FakeBase(), ReservationsRepository {
    val saved = MutableStateFlow<MyReservations?>(null)
    val purchased = mutableListOf<Pair<String, Boolean>>()
    val cancelled = mutableListOf<String>()
    val dismissed = mutableListOf<String>()

    override fun observe() = saved

    override suspend fun refresh() = outcome { }

    override suspend fun setPurchased(itemId: String, purchased: Boolean) = outcome {
        this.purchased += itemId to purchased
    }

    override suspend fun cancel(itemId: String) = outcome { cancelled += itemId }

    override suspend fun dismissRemoved(id: String) = outcome { dismissed += id }
}

class FakeGiftNotesRepository : FakeBase(), GiftNotesRepository {
    val box = MutableStateFlow<GiftNoteBox?>(null)
    val written = mutableListOf<Pair<String, String>>()
    val delivered = mutableListOf<String>()
    val removed = mutableListOf<String>()
    val reported = mutableListOf<Triple<String, ReportReason, String?>>()

    override fun observe() = box

    override suspend fun refresh() = outcome { }

    override suspend fun write(itemId: String, message: String) = outcome { written += itemId to message }

    override suspend fun deliver(noteId: String) = outcome { delivered += noteId }

    override suspend fun remove(noteId: String) = outcome { removed += noteId }

    override suspend fun report(noteId: String, reason: ReportReason, details: String?) =
        outcome { reported += Triple(noteId, reason, details) }
}
