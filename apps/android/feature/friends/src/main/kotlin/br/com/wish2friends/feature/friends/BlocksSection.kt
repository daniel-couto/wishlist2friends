package br.com.wish2friends.feature.friends

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.ConfirmDialog
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.BlockedPerson
import br.com.wish2friends.core.model.formatDay

/** Says what a block does before doing it. */
@Composable
internal fun BlockDialog(name: String, onClose: () -> Unit, onBlock: () -> Unit) = ConfirmDialog(
    question = stringResource(R.string.friends_block_confirm, name),
    confirmLabel = stringResource(R.string.friends_block),
    onClose = onClose,
    onConfirm = onBlock,
)

/** Shows only when there is someone to unblock. */
internal fun LazyListScope.blockedPeople(ui: BlocksUi, onUnblock: (String) -> Unit) {
    if (ui.people.isEmpty()) return
    item {
        Column(Modifier.padding(top = 16.dp)) {
            Text(stringResource(R.string.friends_blocked_title), style = MaterialTheme.typography.titleMedium)
            Text(stringResource(R.string.friends_blocked_hint), style = MaterialTheme.typography.bodySmall)
            ui.error?.let { Text(actionErrorMessage(it), color = MaterialTheme.colorScheme.error) }
        }
    }
    items(ui.people, key = { "blocked-${it.userId}" }) { BlockedCard(it, ui.busy, onUnblock) }
}

@Composable
private fun BlockedCard(person: BlockedPerson, busy: Boolean, onUnblock: (String) -> Unit) {
    var asking by rememberSaveable(person.userId) { mutableStateOf(false) }
    if (asking) {
        ConfirmDialog(
            question = stringResource(R.string.friends_unblock_confirm, person.name),
            confirmLabel = stringResource(R.string.friends_unblock),
            onClose = { asking = false },
            onConfirm = { onUnblock(person.userId) },
        )
    }
    Card(Modifier.fillMaxWidth()) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(person.name, style = MaterialTheme.typography.titleSmall)
                Text(
                    stringResource(R.string.friends_blocked_since, formatDay(person.blockedAt)),
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            OutlinedButton(onClick = { asking = true }, enabled = !busy, modifier = Modifier.testTag("unblock-${person.userId}")) {
                Text(stringResource(R.string.friends_unblock))
            }
        }
    }
}
