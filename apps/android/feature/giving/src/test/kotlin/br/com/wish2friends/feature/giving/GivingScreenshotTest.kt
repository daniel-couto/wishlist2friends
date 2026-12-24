package br.com.wish2friends.feature.giving

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.PriceDrop
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Taller than a phone, so that a whole page fits in one picture. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h1700dp-xhdpi")
class GivingScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    private val links = GivingLinks({}, {}, {}, {}, {}, {})

    @Test
    fun ideasForGiving() {
        val reserved = mutableListOf<String>()
        var notices = GiftNotices(priceDrops = false, weeklyWish = true)
        val book = idea("i2", "Livro de receitas", 8990)
        val ui = GivingUi(
            budget = 50,
            ideas = listOf(idea("i1", "Caneca azul", 4500, url = null)),
            drops = listOf(PriceDrop(book, Money(11990), mine = true)),
            weekly = idea("i3", "Quebra-cabeça de mil peças", 7990),
            notices = notices,
        )
        compose.setContent {
            W2fTheme(darkTheme = false) {
                GivingScreen(ui, GivingActions(onReserve = { reserved += it.itemId }, onNotices = { notices = it }))
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/giving.png")
        compose.onNodeWithTag("idea-reserve-i1").performClick()
        compose.onNodeWithTag("drop-reserve-i2").assertDoesNotExist()
        compose.onNodeWithTag("notice-drops").performClick()
        assertEquals(listOf("i1"), reserved)
        assertEquals(GiftNotices(priceDrops = true, weeklyWish = true), notices)
    }

    @Test
    fun deliveringANoteAsksFirst() {
        val delivered = mutableListOf<String>()
        val ui = ReservationsUi(sampleReservations, listOf(note("n1", "i1"), note("n2", "i2")))
        compose.setContent {
            W2fTheme(darkTheme = false) {
                ReservationsScreen(
                    state = Loadable(ui),
                    form = ReservationsForm(),
                    links = links,
                    actions = ReservationsActions(note = NoteActions(onDeliver = { delivered += it })),
                )
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/reservations.png")
        // Only a gift marked as bought can be delivered.
        compose.onNodeWithTag("deliver-n1").assertDoesNotExist()
        compose.onNodeWithTag("deliver-n2").performClick()
        assertEquals(emptyList<String>(), delivered)
        compose.onNodeWithTag("confirm").performClick()
        assertEquals(listOf("n2"), delivered)
    }

    @Test
    fun writingIsOfferedOnlyWhenTheNotesAreKnown() {
        compose.setContent {
            W2fTheme(darkTheme = false) {
                ReservationsScreen(Loadable(ReservationsUi(sampleReservations, null)), ReservationsForm(), links, ReservationsActions())
            }
        }
        compose.onNodeWithTag("bought-i1").assertIsDisplayed()
        compose.onNodeWithTag("write-i1").assertDoesNotExist()
    }

    @Test
    fun aNoteWithALinkSaysWhy() {
        var saves = 0
        val draft = NoteDraft("i1", "Ana", "veja www.golpe.example", NoteProblem.LINK)
        compose.setContent {
            W2fTheme(darkTheme = false) {
                ReservationsScreen(
                    state = Loadable(ReservationsUi(sampleReservations, emptyList())),
                    form = ReservationsForm(draft = draft),
                    links = links,
                    actions = ReservationsActions(note = NoteActions(onSave = { saves++ })),
                )
            }
        }
        compose.onNodeWithTag("note-text").assertIsDisplayed()
        compose.onNodeWithText("O bilhete não pode ter links.").assertIsDisplayed()
        // One editor at a time, in place of its own card's button only.
        compose.onNodeWithTag("write-i1").assertDoesNotExist()
        compose.onNodeWithTag("write-i2").assertIsDisplayed()
        compose.onNodeWithTag("save-note").performClick()
        assertEquals(1, saves)
    }
}
