package br.com.wish2friends.feature.friends

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.FriendRequest
import br.com.wish2friends.core.model.RequestLink
import br.com.wish2friends.core.model.formatDay

data class FriendRequestActions(
    val onApprove: (String) -> Unit = {},
    val onDecline: (String) -> Unit = {},
    val onBlock: (String) -> Unit = {},
    val onCreateLink: () -> Unit = {},
    val onTurnOffLink: () -> Unit = {},
    val onShareLink: (String) -> Unit = {},
)

/** Requests that came through the reusable link, above the friends (ADR-0040). */
internal fun LazyListScope.friendRequests(ui: FriendRequestsUi, actions: FriendRequestActions) {
    ui.error?.let { error ->
        item { Text(actionErrorMessage(error), color = MaterialTheme.colorScheme.error) }
    }
    if (ui.waiting.isEmpty()) return
    item {
        Text(stringResource(R.string.friends_requests_title), style = MaterialTheme.typography.titleMedium)
        Text(stringResource(R.string.friends_requests_hint), style = MaterialTheme.typography.bodySmall)
    }
    items(ui.waiting, key = { "request-${it.id}" }) { RequestCard(it, ui.busy, actions) }
}

/** Approving takes two steps: the first shows who to check with, the second makes them friends. */
@Composable
private fun RequestCard(request: FriendRequest, busy: Boolean, actions: FriendRequestActions) {
    var checking by rememberSaveable(request.id) { mutableStateOf(false) }
    var blocking by rememberSaveable(request.id) { mutableStateOf(false) }
    if (blocking) BlockDialog(request.name, onClose = { blocking = false }, onBlock = { actions.onBlock(request.id) })
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(request.name, style = MaterialTheme.typography.titleSmall)
            Text(request.email, style = MaterialTheme.typography.bodyMedium)
            if (checking) {
                Text(stringResource(R.string.friends_check_title, request.name), fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.friends_check))
                Text(stringResource(R.string.friends_check_why), style = MaterialTheme.typography.bodySmall)
                Button(
                    onClick = { actions.onApprove(request.id) },
                    enabled = !busy,
                    modifier = Modifier.testTag("confirm-${request.id}"),
                ) { Text(stringResource(R.string.friends_check_confirm)) }
                TextButton(onClick = { checking = false }) { Text(stringResource(R.string.friends_check_back)) }
            } else {
                Text(
                    stringResource(R.string.friends_requested_on, formatDay(request.createdAt)),
                    style = MaterialTheme.typography.bodySmall,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { checking = true }, enabled = !busy, modifier = Modifier.testTag("approve-${request.id}")) {
                        Text(stringResource(R.string.friends_approve))
                    }
                    TextButton(
                        onClick = { actions.onDecline(request.id) },
                        enabled = !busy,
                        modifier = Modifier.testTag("decline-${request.id}"),
                    ) { Text(stringResource(R.string.friends_decline)) }
                    TextButton(
                        onClick = { blocking = true },
                        enabled = !busy,
                        modifier = Modifier.testTag("block-${request.id}"),
                    ) { Text(stringResource(R.string.friends_block)) }
                }
            }
        }
    }
}

@Composable
internal fun RequestLinkCard(ui: FriendRequestsUi, actions: FriendRequestActions) {
    if (!ui.linkKnown) return
    Card(Modifier.fillMaxWidth().padding(top = 16.dp)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.friends_link_title), style = MaterialTheme.typography.titleMedium)
            Text(stringResource(R.string.friends_link_help), style = MaterialTheme.typography.bodyMedium)
            if (ui.link == null) {
                OutlinedButton(onClick = actions.onCreateLink, enabled = !ui.busy, modifier = Modifier.testTag("create-link")) {
                    Text(stringResource(R.string.friends_link_create))
                }
            } else {
                ActiveLink(ui.link, ui.busy, actions)
            }
        }
    }
}

private enum class LinkChange { REPLACE, TURN_OFF }

@Composable
private fun ActiveLink(link: RequestLink, busy: Boolean, actions: FriendRequestActions) {
    var change by rememberSaveable { mutableStateOf<LinkChange?>(null) }
    Text(stringResource(R.string.friends_link_until, formatDay(link.expiresAt)), style = MaterialTheme.typography.bodySmall)
    Button(onClick = { actions.onShareLink(link.url) }, modifier = Modifier.testTag("share-link")) {
        Text(stringResource(R.string.friends_link_share))
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        TextButton(onClick = { change = LinkChange.REPLACE }, enabled = !busy) { Text(stringResource(R.string.friends_link_replace)) }
        TextButton(onClick = { change = LinkChange.TURN_OFF }, enabled = !busy, modifier = Modifier.testTag("turn-off")) {
            Text(stringResource(R.string.friends_link_turn_off))
        }
    }
    when (change) {
        LinkChange.REPLACE -> ConfirmDialog(
            R.string.friends_link_replace,
            R.string.friends_link_replace_confirm,
            onClose = { change = null },
            onConfirm = actions.onCreateLink,
        )
        LinkChange.TURN_OFF -> ConfirmDialog(
            R.string.friends_link_turn_off,
            R.string.friends_link_turn_off_confirm,
            onClose = { change = null },
            onConfirm = actions.onTurnOffLink,
        )
        null -> Unit
    }
}

@Composable
private fun ConfirmDialog(action: Int, message: Int, onClose: () -> Unit, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        text = { Text(stringResource(message)) },
        confirmButton = {
            TextButton(
                onClick = {
                    onClose()
                    onConfirm()
                },
                modifier = Modifier.testTag("confirm-change"),
            ) { Text(stringResource(action)) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.friends_back)) } },
    )
}
