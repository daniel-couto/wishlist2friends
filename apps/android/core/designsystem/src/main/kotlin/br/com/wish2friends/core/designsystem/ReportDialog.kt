package br.com.wish2friends.core.designsystem

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.model.ReportReason

/** Asks why something is being reported (ADR-0023). The caller sends it and thanks the person. */
@Composable
fun ReportDialog(title: String, onClose: () -> Unit, onSend: (ReportReason, String) -> Unit) {
    var reason by remember { mutableStateOf(ReportReason.FRAUD) }
    var details by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Column(Modifier.selectableGroup()) {
                    reasons.forEach { (option, label) ->
                        Row(
                            Modifier.fillMaxWidth()
                                .selectable(selected = reason == option, role = Role.RadioButton) { reason = option }
                                .padding(vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            RadioButton(selected = reason == option, onClick = null)
                            Text(stringResource(label), Modifier.padding(start = 8.dp))
                        }
                    }
                }
                OutlinedTextField(
                    value = details,
                    onValueChange = { details = it.take(MAX_DETAILS) },
                    label = { Text(stringResource(R.string.ds_report_details)) },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onSend(reason, details) }, modifier = Modifier.testTag("send-report")) {
                Text(stringResource(R.string.ds_report_send))
            }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.ds_cancel)) } },
    )
}

private const val MAX_DETAILS = 1000

private val reasons = listOf(
    ReportReason.FRAUD to R.string.ds_reason_fraud,
    ReportReason.OFFENSIVE to R.string.ds_reason_offensive,
    ReportReason.SPAM to R.string.ds_reason_spam,
    ReportReason.OTHER to R.string.ds_reason_other,
)
