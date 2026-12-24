package br.com.wish2friends.feature.giving

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.ConfirmDialog
import br.com.wish2friends.core.designsystem.GiftCard
import br.com.wish2friends.core.designsystem.LoadingBox
import br.com.wish2friends.core.designsystem.MessageBanner
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.MyReservation
import br.com.wish2friends.core.model.RemovedReservation
import br.com.wish2friends.core.model.ReservedGift
import br.com.wish2friends.core.model.WrittenNote

data class ReservationsActions(
    val onRefresh: () -> Unit = {},
    val onPurchased: (String, Boolean) -> Unit = { _, _ -> },
    val onCancel: (String) -> Unit = {},
    val onDismiss: (String) -> Unit = {},
    val note: NoteActions = NoteActions(),
)

data class NoteActions(
    val onOpen: (itemId: String, toName: String) -> Unit = { _, _ -> },
    val onText: (String) -> Unit = {},
    val onSave: () -> Unit = {},
    val onClose: () -> Unit = {},
    val onDeliver: (String) -> Unit = {},
    val onRemove: (String) -> Unit = {},
)

internal fun NavGraphBuilder.reservationsScreen(links: GivingLinks) {
    composable<ReservationsRoute> {
        val viewModel: ReservationsViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val form by viewModel.form.collectAsStateWithLifecycle()
        LifecycleResumeEffect(viewModel) {
            viewModel.refresh()
            onPauseOrDispose { }
        }
        ReservationsScreen(
            state = state,
            form = form,
            links = links,
            actions = ReservationsActions(
                onRefresh = viewModel::refresh,
                onPurchased = viewModel::setPurchased,
                onCancel = viewModel::cancel,
                onDismiss = viewModel::dismiss,
                note = NoteActions(
                    onOpen = viewModel::openNote,
                    onText = viewModel::onNote,
                    onSave = viewModel::saveNote,
                    onClose = viewModel::closeNote,
                    onDeliver = viewModel::deliver,
                    onRemove = viewModel::removeNote,
                ),
            ),
        )
    }
}

/** A step to confirm, with the question already written. */
internal data class Confirmation(val question: String, val label: String, val onConfirm: () -> Unit)

/** "Minhas reservas" (ADR-0046) and the note that goes with each gift (ADR-0049). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReservationsScreen(state: Loadable<ReservationsUi>, form: ReservationsForm, links: GivingLinks, actions: ReservationsActions) {
    var confirming by remember { mutableStateOf<Confirmation?>(null) }
    confirming?.let { ConfirmDialog(it.question, it.label, onClose = { confirming = null }, onConfirm = it.onConfirm) }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.reservations_title)) },
                navigationIcon = { TextButton(onClick = links.onBack) { Text(stringResource(R.string.giving_back)) } },
            )
        },
    ) { padding ->
        PullToRefreshBox(state.refreshing, actions.onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                // With a note open, its card shows the error.
                form.error?.takeIf { form.draft == null }?.let { MessageBanner(actionErrorMessage(it)) }
                state.error?.let { MessageBanner(errorMessage(it), onRetry = actions.onRefresh) }
                val ui = state.data
                if (state.initialLoading) {
                    LoadingBox()
                } else if (ui != null) {
                    ReservationsList(ui, form, links, actions, onConfirm = { confirming = it })
                }
            }
        }
    }
}

@Composable
private fun ReservationsList(
    ui: ReservationsUi,
    form: ReservationsForm,
    links: GivingLinks,
    actions: ReservationsActions,
    onConfirm: (Confirmation) -> Unit,
) {
    val (bought, toBuy) = ui.reservations.items.partition { it.purchased }
    val card: @Composable (MyReservation) -> Unit = { ReservationCard(it, ui, form, links, actions, onConfirm) }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text(stringResource(R.string.reservations_lead)) }
        removed(ui.reservations.removed, form.busy, actions.onDismiss)
        looseNotes(ui.looseNotes, form, actions.note, onConfirm)
        if (ui.reservations.items.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(R.string.reservations_empty))
                    OutlinedButton(onClick = links.onOpenFriends) { Text(stringResource(R.string.reservations_see_friends)) }
                }
            }
        }
        if (toBuy.isNotEmpty()) item { SectionTitle(stringResource(R.string.reservations_to_buy)) }
        items(toBuy, key = { it.itemId }) { card(it) }
        if (bought.isNotEmpty()) item { SectionTitle(stringResource(R.string.reservations_bought)) }
        items(bought, key = { it.itemId }) { card(it) }
    }
}

private fun LazyListScope.removed(removed: List<RemovedReservation>, busy: Boolean, onDismiss: (String) -> Unit) {
    if (removed.isEmpty()) return
    item { SectionTitle(stringResource(R.string.reservations_removed_title)) }
    items(removed, key = { "removed-${it.id}" }) { item ->
        GiftCard(item.itemTitle, stringResource(R.string.reservations_removed_item, item.ownerName), imageUrl = null) {
            if (item.purchased) Text(stringResource(R.string.reservations_removed_bought))
            OutlinedButton(onClick = { onDismiss(item.id) }, enabled = !busy, modifier = Modifier.testTag("dismiss-${item.id}")) {
                Text(stringResource(R.string.reservations_dismiss))
            }
        }
    }
}

private fun LazyListScope.looseNotes(
    notes: List<WrittenNote>,
    form: ReservationsForm,
    actions: NoteActions,
    onConfirm: (Confirmation) -> Unit,
) {
    if (notes.isEmpty()) return
    item { SectionTitle(stringResource(R.string.notes_loose_title), stringResource(R.string.notes_loose_help)) }
    items(notes, key = { "note-${it.id}" }) { note ->
        GiftCard(note.itemTitle, stringResource(R.string.notes_to_whom, note.toName), imageUrl = null) {
            val draft = form.draft?.takeIf { it.itemId == note.itemId }
            if (draft != null) {
                NoteEditor(draft, form.busy, form.error, actions)
            } else {
                WrittenNoteBlock(note, canDeliver = true, busy = form.busy, actions = actions, onConfirm = onConfirm)
            }
        }
    }
}

@Composable
private fun ReservationCard(
    reservation: MyReservation,
    ui: ReservationsUi,
    form: ReservationsForm,
    links: GivingLinks,
    actions: ReservationsActions,
    onConfirm: (Confirmation) -> Unit,
) {
    val id = reservation.itemId
    val busy = form.busy
    val gift = reservation.gift
    val cancelLabel = stringResource(R.string.reservations_cancel)
    val question = gift?.let { stringResource(R.string.reservations_cancel_confirm, it.title) }
        ?: stringResource(R.string.reservations_unavailable_cancel)
    GiftCard(
        title = gift?.title ?: stringResource(R.string.reservations_unavailable),
        subtitle = gift?.let { stringResource(R.string.giving_for_whom, reservation.ownerName, it.listTitle) }
            ?: stringResource(R.string.reservations_unavailable_help, reservation.ownerName),
        imageUrl = gift?.imageUrl,
    ) {
        if (gift != null) GiftDetails(gift, reservation.quantity, links)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val onBought = { actions.onPurchased(id, !reservation.purchased) }
            val tag = Modifier.testTag("bought-$id")
            if (reservation.purchased) {
                OutlinedButton(onBought, tag, enabled = !busy) { Text(stringResource(R.string.reservations_unmark_bought)) }
            } else {
                Button(onBought, tag, enabled = !busy) { Text(stringResource(R.string.reservations_bought)) }
            }
            TextButton(
                onClick = { onConfirm(Confirmation(question, cancelLabel) { actions.onCancel(id) }) },
                enabled = !busy,
                modifier = Modifier.testTag("cancel-$id"),
            ) { Text(cancelLabel) }
        }
        if (gift != null) ReservationNote(reservation, gift, ui, form, actions.note, onConfirm)
    }
}

@Composable
private fun GiftDetails(gift: ReservedGift, quantity: Int, links: GivingLinks) {
    if (quantity > 1) Text(stringResource(R.string.reservations_quantity, quantity))
    gift.price?.let { PriceLine(it, gift.priceReadAt) }
    gift.note?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
    Row(Modifier.horizontalScroll(rememberScrollState())) {
        gift.url?.let { url -> TextButton(onClick = { links.onOpenStore(url) }) { Text(stringResource(R.string.giving_open_store)) } }
        val openList = gift.friendWishlistId?.let { listId -> { links.onOpenList(listId) } }
            ?: gift.shareToken?.let { token -> { links.onOpenSharedList(token) } }
        if (openList != null) TextButton(onClick = openList) { Text(stringResource(R.string.giving_see_list)) }
    }
}

/** Notes are between friends: through a share link there is no way to write one. */
@Composable
private fun ReservationNote(
    reservation: MyReservation,
    gift: ReservedGift,
    ui: ReservationsUi,
    form: ReservationsForm,
    actions: NoteActions,
    onConfirm: (Confirmation) -> Unit,
) {
    val note = ui.noteFor(reservation.itemId)
    val draft = form.draft?.takeIf { it.itemId == reservation.itemId }
    if (draft != null) {
        NoteEditor(draft, form.busy, form.error, actions)
    } else if (note != null) {
        WrittenNoteBlock(note, canDeliver = reservation.purchased, busy = form.busy, actions = actions, onConfirm = onConfirm)
    } else if (ui.notes != null && gift.friendWishlistId != null) {
        OutlinedButton(
            onClick = { actions.onOpen(reservation.itemId, reservation.ownerName) },
            enabled = !form.busy,
            modifier = Modifier.testTag("write-${reservation.itemId}"),
        ) { Text(stringResource(R.string.notes_write)) }
    }
}
