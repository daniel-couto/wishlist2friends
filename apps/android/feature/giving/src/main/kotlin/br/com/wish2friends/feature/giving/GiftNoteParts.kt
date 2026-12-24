package br.com.wish2friends.feature.giving

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.GIFT_NOTE_MAX
import br.com.wish2friends.core.model.WrittenNote
import br.com.wish2friends.core.model.formatDay

/** A note this person wrote. Delivering shows it, and who gave, to the friend: it always asks first. */
@Composable
internal fun WrittenNoteBlock(
    note: WrittenNote,
    canDeliver: Boolean,
    busy: Boolean,
    actions: NoteActions,
    onConfirm: (Confirmation) -> Unit,
) {
    val deliveredAt = note.deliveredAt
    if (deliveredAt != null) {
        Text(stringResource(R.string.notes_delivered, formatDay(deliveredAt)), style = MaterialTheme.typography.bodyMedium)
        return
    }
    Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = MaterialTheme.shapes.small) {
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(stringResource(R.string.notes_yours), style = MaterialTheme.typography.labelLarge)
            Text(note.message.orEmpty())
            Text(
                stringResource(if (canDeliver) R.string.notes_secret else R.string.notes_deliver_later, note.toName),
                style = MaterialTheme.typography.bodySmall,
            )
            WrittenNoteButtons(note, canDeliver, busy, actions, onConfirm)
        }
    }
}

@Composable
private fun WrittenNoteButtons(
    note: WrittenNote,
    canDeliver: Boolean,
    busy: Boolean,
    actions: NoteActions,
    onConfirm: (Confirmation) -> Unit,
) {
    val itemId = note.itemId
    val deliver = stringResource(R.string.notes_deliver)
    val remove = stringResource(R.string.notes_remove)
    val deliverQuestion = stringResource(R.string.notes_deliver_confirm, note.toName)
    val removeQuestion = stringResource(R.string.notes_remove_confirm)
    if (canDeliver) {
        Button(
            onClick = { onConfirm(Confirmation(deliverQuestion, deliver) { actions.onDeliver(note.id) }) },
            enabled = !busy,
            modifier = Modifier.testTag("deliver-${note.id}"),
        ) { Text(deliver) }
    }
    Row(Modifier.horizontalScroll(rememberScrollState())) {
        if (itemId != null) {
            TextButton(onClick = { actions.onOpen(itemId, note.toName) }, enabled = !busy) { Text(stringResource(R.string.notes_edit)) }
        }
        TextButton(
            onClick = { onConfirm(Confirmation(removeQuestion, remove) { actions.onRemove(note.id) }) },
            enabled = !busy,
        ) { Text(remove) }
    }
}

@Composable
internal fun NoteDialog(draft: NoteDraft, busy: Boolean, error: AppError?, actions: NoteActions) {
    val problem = when (draft.problem) {
        NoteProblem.EMPTY -> stringResource(R.string.notes_empty)
        NoteProblem.LINK -> stringResource(R.string.notes_no_links)
        null -> error?.let { actionErrorMessage(it) }
    }
    AlertDialog(
        onDismissRequest = actions.onClose,
        title = { Text(stringResource(R.string.notes_label, draft.toName)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.notes_hint, draft.toName))
                OutlinedTextField(
                    value = draft.text,
                    onValueChange = actions.onText,
                    isError = problem != null,
                    supportingText = { Text(problem ?: stringResource(R.string.notes_count, draft.text.length, GIFT_NOTE_MAX)) },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth().testTag("note-text"),
                )
            }
        },
        confirmButton = {
            TextButton(onClick = actions.onSave, enabled = !busy, modifier = Modifier.testTag("save-note")) {
                Text(stringResource(R.string.notes_save))
            }
        },
        dismissButton = { TextButton(onClick = actions.onClose) { Text(stringResource(R.string.notes_cancel)) } },
    )
}
