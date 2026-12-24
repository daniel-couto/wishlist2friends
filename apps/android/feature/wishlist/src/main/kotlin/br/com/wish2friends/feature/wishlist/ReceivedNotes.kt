package br.com.wish2friends.feature.wishlist

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.ConfirmDialog
import br.com.wish2friends.core.designsystem.ReportDialog
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.ReceivedNote
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.formatDay

data class ReceivedNotesActions(
    val onErase: (String) -> Unit = {},
    val onReport: (String, ReportReason, String) -> Unit = { _, _, _ -> },
)

@Composable
internal fun ReceivedNotesSection(ui: ReceivedNotesUi, actions: ReceivedNotesActions) {
    var erasing by remember { mutableStateOf<String?>(null) }
    var reporting by remember { mutableStateOf<String?>(null) }
    erasing?.let { id ->
        ConfirmDialog(
            stringResource(R.string.wishlist_note_erase_confirm),
            stringResource(R.string.wishlist_note_erase),
            onClose = { erasing = null },
            onConfirm = { actions.onErase(id) },
        )
    }
    reporting?.let { id ->
        ReportDialog(stringResource(R.string.wishlist_note_report), onClose = { reporting = null }) { reason, details ->
            reporting = null
            actions.onReport(id, reason, details)
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(stringResource(R.string.wishlist_notes_title), style = MaterialTheme.typography.titleMedium)
        ui.error?.let { Text(actionErrorMessage(it), color = MaterialTheme.colorScheme.error) }
        ui.notes.forEach { note ->
            NoteCard(note, ui.busy, note.id in ui.reported, onErase = { erasing = note.id }, onReport = { reporting = note.id })
        }
    }
}

@Composable
private fun NoteCard(note: ReceivedNote, busy: Boolean, reported: Boolean, onErase: () -> Unit, onReport: () -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(note.message)
            Text(
                stringResource(R.string.wishlist_note_from, note.fromName, note.itemTitle, formatDay(note.deliveredAt)),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.secondary,
            )
            if (reported) Text(stringResource(R.string.wishlist_note_reported), Modifier.testTag("reported-${note.id}"))
            Row {
                TextButton(onClick = onErase, enabled = !busy, modifier = Modifier.testTag("erase-${note.id}")) {
                    Text(stringResource(R.string.wishlist_note_erase))
                }
                if (!reported) {
                    TextButton(onClick = onReport, enabled = !busy, modifier = Modifier.testTag("report-${note.id}")) {
                        Text(stringResource(R.string.wishlist_note_report))
                    }
                }
            }
        }
    }
}
