package br.com.wish2friends.feature.stores

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.ReportDialog
import br.com.wish2friends.core.model.StoreSuggestion

/** A step that needs a second look before it happens. */
sealed interface StoreDialog {
    val suggestion: StoreSuggestion

    data class Leave(override val suggestion: StoreSuggestion) : StoreDialog

    data class Remove(override val suggestion: StoreSuggestion) : StoreDialog

    data class Report(override val suggestion: StoreSuggestion) : StoreDialog
}

@Composable
internal fun StoreDialogs(dialog: StoreDialog, actions: StoresActions, onClose: () -> Unit) {
    val suggestion = dialog.suggestion
    when (dialog) {
        is StoreDialog.Leave -> LeaveDialog(suggestion, onClose) {
            onClose()
            actions.onOpenLink(suggestion.url)
        }
        is StoreDialog.Remove -> RemoveDialog(suggestion, onClose) {
            onClose()
            actions.onRemove(suggestion.id)
        }
        is StoreDialog.Report -> ReportDialog(stringResource(R.string.stores_report), onClose) { reason, details ->
            onClose()
            actions.onReport(suggestion.id, reason, details)
        }
    }
}

/** Before opening a link someone suggested: where it goes, who sent it, what to check. */
@Composable
private fun LeaveDialog(suggestion: StoreSuggestion, onClose: () -> Unit, onGo: () -> Unit) {
    val author = if (suggestion.mine) stringResource(R.string.stores_you) else suggestion.suggestedByName
    AlertDialog(
        onDismissRequest = onClose,
        modifier = Modifier.testTag("leave"),
        title = { Text(stringResource(R.string.stores_leave_title)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.stores_leave_destination))
                Text(suggestion.host, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(suggestion.url, style = MaterialTheme.typography.bodySmall)
                Text(stringResource(R.string.stores_leave_who, author))
                Text(stringResource(R.string.stores_leave_tip_address))
                Text(stringResource(R.string.stores_leave_tip_price))
                Text(stringResource(R.string.stores_leave_tip_doubt))
            }
        },
        confirmButton = {
            TextButton(onClick = onGo, modifier = Modifier.testTag("go")) { Text(stringResource(R.string.stores_leave_go)) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.stores_back)) } },
    )
}

@Composable
private fun RemoveDialog(suggestion: StoreSuggestion, onClose: () -> Unit, onRemove: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(R.string.stores_remove_confirm)) },
        text = { Text(suggestion.host) },
        confirmButton = { TextButton(onClick = onRemove) { Text(stringResource(R.string.stores_remove)) } },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.stores_cancel)) } },
    )
}
