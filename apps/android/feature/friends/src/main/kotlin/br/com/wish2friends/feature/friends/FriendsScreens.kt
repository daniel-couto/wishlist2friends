package br.com.wish2friends.feature.friends

import android.content.Intent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.EmptyState
import br.com.wish2friends.core.designsystem.LoadingBox
import br.com.wish2friends.core.designsystem.MessageBanner
import br.com.wish2friends.core.designsystem.ProductCard
import br.com.wish2friends.core.designsystem.ReportDialog
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.designsystem.otherStoresLabel
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.Friend
import br.com.wish2friends.core.model.FriendItem
import br.com.wish2friends.core.model.FriendWishlists
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.WishlistItem
import kotlinx.serialization.Serializable

@Serializable
data object FriendsRoute

@Serializable
data class FriendListsRoute(val userId: String)

@Serializable
data class FriendWishlistRoute(val id: String)

/** [onOpenPool] is null while pools are left out of the app (ADR-0044): their button does not show. */
fun NavGraphBuilder.friendsScreens(
    onOpenFriend: (String) -> Unit,
    onOpenList: (String) -> Unit,
    onOpenPool: ((listId: String, itemId: String) -> Unit)?,
    onOpenStores: (listId: String, item: WishlistItem) -> Unit,
    onBack: () -> Unit,
) {
    friendsHome(onOpenFriend)
    friendListsScreen(onOpenList, onBack)
    composable<FriendWishlistRoute> {
        val viewModel: FriendWishlistViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val actionError by viewModel.actionError.collectAsStateWithLifecycle()
        val reported by viewModel.reported.collectAsStateWithLifecycle()
        FriendWishlistScreen(
            state = state,
            actionError = actionError,
            reported = reported,
            onRefresh = viewModel::refresh,
            onReserve = viewModel::reserve,
            onCancel = viewModel::cancel,
            onOpenPool = onOpenPool?.let { open -> { itemId -> open(viewModel.listId, itemId) } },
            onOpenStores = { item -> onOpenStores(viewModel.listId, item) },
            onReport = viewModel::report,
            onBack = onBack,
        )
    }
}

private fun NavGraphBuilder.friendsHome(onOpenFriend: (String) -> Unit) {
    composable<FriendsRoute> {
        val viewModel: FriendsViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val inviteError by viewModel.inviteError.collectAsStateWithLifecycle()
        val requestsViewModel: FriendRequestsViewModel = hiltViewModel()
        val requests by requestsViewModel.state.collectAsStateWithLifecycle()
        val blocksViewModel: BlocksViewModel = hiltViewModel()
        val blocks by blocksViewModel.state.collectAsStateWithLifecycle()
        val context = LocalContext.current
        val chooserTitle = stringResource(R.string.friends_invite_chooser)
        val inviteText = stringResource(R.string.friends_invite_text)
        val requestText = stringResource(R.string.friends_request_link_text)
        val share = { text: String ->
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            context.startActivity(Intent.createChooser(send, chooserTitle))
        }
        LaunchedEffect(viewModel) { viewModel.inviteLinks.collect { link -> share("$inviteText $link") } }
        FriendsScreen(
            state = state,
            requests = requests,
            inviteError = inviteError,
            onOpenFriend = onOpenFriend,
            onRefresh = {
                viewModel.refresh()
                requestsViewModel.refresh()
                blocksViewModel.refresh()
            },
            onInvite = viewModel::invite,
            requestActions = FriendRequestActions(
                onApprove = requestsViewModel::approve,
                onDecline = requestsViewModel::decline,
                onBlock = requestsViewModel::block,
                onCreateLink = requestsViewModel::createLink,
                onTurnOffLink = requestsViewModel::turnOffLink,
                onShareLink = { link -> share("$requestText $link") },
            ),
            blocks = blocks,
            onUnblock = blocksViewModel::unblock,
        )
    }
}

private fun NavGraphBuilder.friendListsScreen(onOpenList: (String) -> Unit, onBack: () -> Unit) {
    composable<FriendListsRoute> {
        val viewModel: FriendListsViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val removed by viewModel.removed.collectAsStateWithLifecycle()
        val removeError by viewModel.removeError.collectAsStateWithLifecycle()
        LaunchedEffect(removed) { if (removed) onBack() }
        FriendListsScreen(
            state = state,
            removeError = removeError,
            onOpenList = onOpenList,
            onRefresh = viewModel::refresh,
            onRemoveFriend = viewModel::removeFriend,
            onBlockFriend = viewModel::blockFriend,
            onBack = onBack,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FriendsScreen(
    state: Loadable<List<Friend>>,
    requests: FriendRequestsUi,
    inviteError: AppError?,
    onOpenFriend: (String) -> Unit,
    onRefresh: () -> Unit,
    onInvite: () -> Unit,
    requestActions: FriendRequestActions,
    blocks: BlocksUi = BlocksUi(),
    onUnblock: (String) -> Unit = {},
) {
    Scaffold(
        topBar = { TopAppBar(title = { Text(stringResource(R.string.friends_title)) }) },
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = onInvite, modifier = Modifier.testTag("invite")) {
                Text(stringResource(R.string.friends_invite))
            }
        },
    ) { padding ->
        PullToRefreshBox(state.refreshing, onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                (inviteError ?: state.error)?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val friends = state.data
                when {
                    state.initialLoading -> LoadingBox()
                    else -> LazyColumn(
                        // Room at the end so that the button never covers the last row.
                        contentPadding = PaddingValues(start = 16.dp, top = 16.dp, end = 16.dp, bottom = 88.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        friendRequests(requests, requestActions)
                        if (friends.isNullOrEmpty()) item { Text(stringResource(R.string.friends_empty)) }
                        items(friends.orEmpty(), key = { it.userId }) { friend ->
                            ProductCard(title = friend.name, imageUrl = null, modifier = Modifier.clickable { onOpenFriend(friend.userId) })
                        }
                        item { RequestLinkCard(requests, requestActions) }
                        blockedPeople(blocks, onUnblock)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FriendListsScreen(
    state: Loadable<FriendWishlists>,
    removeError: AppError?,
    onOpenList: (String) -> Unit,
    onRefresh: () -> Unit,
    onRemoveFriend: () -> Unit,
    onBlockFriend: () -> Unit,
    onBack: () -> Unit,
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(state.data?.ownerName.orEmpty()) },
                navigationIcon = { TextButton(onClick = onBack) { Text(stringResource(R.string.friends_back)) } },
                actions = { FriendOptions(state.data?.ownerName.orEmpty(), onRemoveFriend, onBlockFriend) },
            )
        },
    ) { padding ->
        PullToRefreshBox(state.refreshing, onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                removeError?.let { MessageBanner(actionErrorMessage(it)) }
                state.error?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val lists = state.data?.lists
                when {
                    state.initialLoading -> LoadingBox()
                    lists.isNullOrEmpty() -> EmptyState(stringResource(R.string.friends_no_lists))
                    else -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(lists, key = { it.id }) { list ->
                            ProductCard(
                                title = list.title,
                                imageUrl = null,
                                subtitle = pluralStringResource(R.plurals.friends_item_count, list.itemCount, list.itemCount),
                                modifier = Modifier.clickable { onOpenList(list.id) },
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Ending the friendship and blocking, both asking first. */
@Composable
private fun FriendOptions(name: String, onRemove: () -> Unit, onBlock: () -> Unit) {
    var open by remember { mutableStateOf(false) }
    var removing by remember { mutableStateOf(false) }
    var blocking by remember { mutableStateOf(false) }
    if (removing) RemoveFriendDialog(name, { removing = false }, onRemove)
    if (blocking) BlockDialog(name, { blocking = false }, onBlock)
    Box {
        TextButton(onClick = { open = true }, modifier = Modifier.testTag("friend-options")) {
            Text(stringResource(R.string.friends_options))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            DropdownMenuItem(
                text = { Text(stringResource(R.string.friends_remove)) },
                onClick = {
                    open = false
                    removing = true
                },
                modifier = Modifier.testTag("remove-friend"),
            )
            DropdownMenuItem(
                text = { Text(stringResource(R.string.friends_block)) },
                onClick = {
                    open = false
                    blocking = true
                },
                modifier = Modifier.testTag("block-friend"),
            )
        }
    }
}

@Composable
private fun RemoveFriendDialog(name: String, onClose: () -> Unit, onRemove: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(stringResource(R.string.friends_remove_confirm, name)) },
        text = { Text(stringResource(R.string.friends_remove_help)) },
        confirmButton = {
            TextButton(
                onClick = {
                    onClose()
                    onRemove()
                },
                modifier = Modifier.testTag("confirm-remove"),
            ) { Text(stringResource(R.string.friends_remove)) }
        },
        dismissButton = { TextButton(onClick = onClose) { Text(stringResource(R.string.friends_cancel)) } },
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FriendWishlistScreen(
    state: Loadable<FriendWishlistUi>,
    actionError: AppError?,
    reported: Boolean,
    onRefresh: () -> Unit,
    onReserve: (String) -> Unit,
    onCancel: (String) -> Unit,
    onOpenPool: ((String) -> Unit)?,
    onOpenStores: (WishlistItem) -> Unit,
    onReport: (ReportReason, String) -> Unit,
    onBack: () -> Unit,
) {
    val ui = state.data
    var reporting by remember { mutableStateOf(false) }
    if (reporting) {
        ReportDialog(stringResource(R.string.friends_report), onClose = { reporting = false }) { reason, details ->
            reporting = false
            onReport(reason, details)
        }
    }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(ui?.list?.title.orEmpty()) },
                navigationIcon = { TextButton(onClick = onBack) { Text(stringResource(R.string.friends_back)) } },
            )
        },
    ) { padding ->
        PullToRefreshBox(state.refreshing, onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                (actionError ?: state.error)?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                when {
                    state.initialLoading -> LoadingBox()
                    ui == null -> EmptyState(stringResource(R.string.friends_list_unavailable))
                    else -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        item {
                            Text(
                                stringResource(R.string.friends_list_hint, ui.list.ownerName),
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                        items(ui.list.items, key = { it.item.id }) { entry ->
                            FriendItemRow(entry, entry.item.id in ui.itemsWithPool, onReserve, onCancel, onOpenPool)
                            TextButton(onClick = { onOpenStores(entry.item) }, modifier = Modifier.testTag("stores-${entry.item.id}")) {
                                Text(otherStoresLabel(ui.storeCounts[entry.item.id] ?: 0))
                            }
                        }
                        item { ReportRow(reported, onReport = { reporting = true }) }
                    }
                }
            }
        }
    }
}

@Composable
private fun ReportRow(reported: Boolean, onReport: () -> Unit) {
    if (reported) {
        Text(stringResource(R.string.friends_reported), modifier = Modifier.testTag("reported"))
    } else {
        TextButton(onClick = onReport, modifier = Modifier.testTag("report-list")) { Text(stringResource(R.string.friends_report)) }
    }
}

@Composable
private fun FriendItemRow(
    entry: FriendItem,
    hasPool: Boolean,
    onReserve: (String) -> Unit,
    onCancel: (String) -> Unit,
    onOpenPool: ((String) -> Unit)?,
) {
    val id = entry.item.id
    Column {
        ProductCard(
            title = entry.item.title,
            imageUrl = entry.item.imageUrl,
            subtitle = listOfNotNull(
                entry.item.price?.format(),
                when {
                    entry.reservedByMe -> stringResource(R.string.friends_reserved_by_me)
                    !entry.canReserve -> stringResource(R.string.friends_reserved)
                    else -> null
                },
            ).joinToString(" · ").ifEmpty { null },
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
            when {
                entry.reservedByMe -> TextButton(onClick = { onCancel(id) }, modifier = Modifier.testTag("cancel-$id")) {
                    Text(stringResource(R.string.friends_cancel_reservation))
                }
                entry.canReserve -> OutlinedButton(onClick = { onReserve(id) }, modifier = Modifier.testTag("reserve-$id")) {
                    Text(stringResource(R.string.friends_reserve))
                }
            }
            if (hasPool && onOpenPool != null) {
                OutlinedButton(onClick = { onOpenPool(id) }, modifier = Modifier.testTag("pool-$id")) {
                    Text(stringResource(R.string.friends_pool))
                }
            }
        }
    }
}
