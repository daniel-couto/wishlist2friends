package br.com.wish2friends.feature.wishlist

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GiftNoteBox
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.ReceivedNote
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.Visibility
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.testing.FakeGiftNotesRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import com.github.takahirom.roborazzi.captureRoboImage
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val fromBia = ReceivedNote("n1", "Caneca azul", "Bia", "Vi e lembrei de você.", "2026-12-23T15:00:00.000Z")

class ReceivedNotesViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val repository = FakeGiftNotesRepository().apply { box.value = GiftNoteBox(emptyList(), listOf(fromBia)) }

    @Test
    fun `reports a note once the server took it`() = runTest {
        val vm = ReceivedNotesViewModel(repository)
        assertEquals(listOf(fromBia), vm.state.value.notes)
        repository.failWith = AppError.Offline
        vm.report("n1", ReportReason.OFFENSIVE, " ")
        assertEquals(emptySet<String>(), vm.state.value.reported)
        assertEquals(AppError.Offline, vm.state.value.error)
        repository.failWith = null
        vm.report("n1", ReportReason.OFFENSIVE, " ")
        assertEquals(setOf("n1"), vm.state.value.reported)
        assertEquals(listOf(Triple("n1", ReportReason.OFFENSIVE, null)), repository.reported)
        vm.erase("n1")
        assertEquals(listOf("n1"), repository.removed)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class ReceivedNotesScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun aReceivedNoteCanBeReportedAndErased() {
        val erased = mutableListOf<String>()
        val reported = mutableListOf<String>()
        compose.setContent {
            W2fTheme(darkTheme = false) {
                MyListsScreen(
                    state = Loadable(listOf(Wishlist("l1", "Meu aniversário", null, Visibility.FRIENDS, 3, false))),
                    notes = ReceivedNotesUi(listOf(fromBia)),
                    onOpenList = {},
                    onRefresh = {},
                    onCreate = {},
                    noteActions = ReceivedNotesActions(onErase = { erased += it }, onReport = { id, _, _ -> reported += id }),
                )
            }
        }
        compose.onRoot().captureRoboImage("src/test/screenshots/received_notes.png")
        compose.onNodeWithTag("erase-n1").performClick()
        assertEquals(emptyList<String>(), erased)
        compose.onNodeWithTag("confirm").performClick()
        assertEquals(listOf("n1"), erased)
        compose.onNodeWithTag("report-n1").performClick()
        compose.onNodeWithTag("send-report").performClick()
        assertEquals(listOf("n1"), reported)
    }

    @Test
    fun notesShowEvenWithoutLists() {
        compose.setContent {
            W2fTheme(darkTheme = false) {
                MyListsScreen(Loadable(emptyList()), ReceivedNotesUi(listOf(fromBia)), {}, {}, {}, ReceivedNotesActions())
            }
        }
        compose.onNodeWithTag("erase-n1").assertIsDisplayed()
    }
}
