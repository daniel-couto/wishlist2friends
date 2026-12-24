package br.com.wish2friends.core.designsystem

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource

/** A question before something that cannot be undone. Closes itself before running [onConfirm]. */
@Composable
fun ConfirmDialog(question: String, confirmLabel: String, onClose: () -> Unit, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        text = { Text(question) },
        confirmButton = {
            TextButton(
                onClick = {
                    onClose()
                    onConfirm()
                },
                modifier = Modifier.testTag("confirm"),
            ) { Text(confirmLabel) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.ds_cancel)) } },
    )
}
