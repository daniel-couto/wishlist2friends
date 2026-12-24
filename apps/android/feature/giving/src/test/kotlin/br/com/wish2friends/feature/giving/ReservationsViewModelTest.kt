package br.com.wish2friends.feature.giving

import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.MyReservation
import br.com.wish2friends.core.model.MyReservations
import br.com.wish2friends.core.model.RemovedReservation
import br.com.wish2friends.core.model.ReservedGift
import br.com.wish2friends.core.model.WrittenNote
import br.com.wish2friends.core.testing.FakeGiftNotesRepository
import br.com.wish2friends.core.testing.FakeReservationsRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

internal fun reservation(id: String, title: String?, purchased: Boolean = false, friend: Boolean = true) = MyReservation(
    itemId = id,
    ownerName = "Ana",
    quantity = 1,
    purchased = purchased,
    gift = title?.let {
        ReservedGift(
            title = it,
            listTitle = "Para casa",
            friendWishlistId = if (friend) "l1" else null,
            shareToken = if (friend) null else "tok",
            url = "https://loja.example/$id",
            imageUrl = null,
            note = null,
            price = Money(4500),
            priceReadAt = "2026-12-23T15:00:00.000Z",
        )
    },
)

internal fun note(id: String, itemId: String?, deliveredAt: String? = null) = WrittenNote(
    id = id,
    itemId = itemId,
    itemTitle = "Caneca",
    toName = "Ana",
    message = if (deliveredAt == null) "Porque sim!" else null,
    deliveredAt = deliveredAt,
)

internal val sampleReservations = MyReservations(
    items = listOf(
        reservation("i1", "Caneca azul"),
        reservation("i2", "Livro de receitas", purchased = true),
        reservation("i3", null),
    ),
    removed = listOf(RemovedReservation("r1", "Caio", "Mochila", purchased = true)),
)

class ReservationsViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val reservations = FakeReservationsRepository().apply { saved.value = sampleReservations }
    private val notes = FakeGiftNotesRepository()

    private fun viewModel() = ReservationsViewModel(reservations, notes).apply { refresh() }

    private fun box(vararg written: WrittenNote) = GiftNoteBox(written.toList(), emptyList())

    @Test
    fun `notes without a card of their own still show`() = runTest {
        notes.box.value = box(note("n1", "i1"), note("n2", null), note("n3", "i3"), note("n4", null, "2026-12-23T15:00:00.000Z"))
        val ui = viewModel().state.value.data!!
        assertEquals("n1", ui.noteFor("i1")?.id)
        assertEquals(listOf("n2", "n3"), ui.looseNotes.map { it.id })
    }

    @Test
    fun `unknown notes are not shown as no notes`() = runTest {
        notes.failWith = AppError.Offline
        val state = viewModel().state.value
        assertEquals(sampleReservations, state.data?.reservations)
        assertNull(state.data?.notes)
        assertEquals(AppError.Offline, state.error)
    }

    @Test
    fun `marks as bought, gives up and dismisses`() = runTest {
        val vm = viewModel()
        vm.setPurchased("i1", true)
        vm.cancel("i3")
        vm.dismiss("r1")
        assertEquals(listOf("i1" to true), reservations.purchased)
        assertEquals(listOf("i3"), reservations.cancelled)
        assertEquals(listOf("r1"), reservations.dismissed)
    }

    @Test
    fun `an empty note or one with a link is not sent`() = runTest {
        val vm = viewModel()
        vm.openNote("i1", "Ana")
        vm.onNote("   ")
        vm.saveNote()
        assertEquals(NoteProblem.EMPTY, vm.form.value.draft?.problem)
        vm.onNote("veja WWW.golpe.example")
        vm.saveNote()
        assertEquals(NoteProblem.LINK, vm.form.value.draft?.problem)
        assertEquals(emptyList<Pair<String, String>>(), notes.written)
        vm.onNote(" Porque sim! ")
        vm.saveNote()
        assertEquals(listOf("i1" to "Porque sim!"), notes.written)
        assertNull(vm.form.value.draft)
    }

    @Test
    fun `changing a note starts from its text, and a failure keeps the draft`() = runTest {
        notes.box.value = box(note("n1", "i1"))
        val vm = viewModel()
        vm.openNote("i1", "Ana")
        assertEquals("Porque sim!", vm.form.value.draft?.text)
        vm.onNote("x".repeat(400))
        assertEquals(300, vm.form.value.draft?.text?.length)
        notes.failWith = AppError.Offline
        vm.saveNote()
        assertEquals(300, vm.form.value.draft?.text?.length)
        assertEquals(AppError.Offline, vm.form.value.error)
    }
}
