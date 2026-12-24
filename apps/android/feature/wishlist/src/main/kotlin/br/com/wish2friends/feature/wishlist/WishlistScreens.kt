package br.com.wish2friends.feature.wishlist

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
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
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.designsystem.otherStoresLabel
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.Wishlist
import br.com.wish2friends.core.model.WishlistDetail
import br.com.wish2friends.core.model.WishlistItem
import kotlinx.serialization.Serializable

@Serializable
data object MyListsRoute

@Serializable
data class MyListRoute(val id: String)

fun NavGraphBuilder.wishlistScreens(
    onOpenList: (String) -> Unit,
    onAddItem: (listId: String) -> Unit,
    onOpenStores: (listId: String, item: WishlistItem) -> Unit,
    onBack: () -> Unit,
) {
    composable<MyListsRoute> {
        val viewModel: MyListsViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val notesViewModel: ReceivedNotesViewModel = hiltViewModel()
        val notes by notesViewModel.state.collectAsStateWithLifecycle()
        MyListsScreen(
            state = state,
            notes = notes,
            onOpenList = onOpenList,
            onRefresh = {
                viewModel.refresh()
                notesViewModel.refresh()
            },
            onCreate = viewModel::create,
            noteActions = ReceivedNotesActions(notesViewModel::erase, notesViewModel::report),
        )
    }
    composable<MyListRoute> {
        val viewModel: MyListViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val storeCounts by viewModel.storeCounts.collectAsStateWithLifecycle()
        MyListScreen(
            state = state,
            storeCounts = storeCounts,
            onRefresh = viewModel::refresh,
            onAddItem = { onAddItem(viewModel.listId) },
            onOpenStores = { onOpenStores(viewModel.listId, it) },
            onBack = onBack,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyListsScreen(
    state: Loadable<List<Wishlist>>,
    notes: ReceivedNotesUi,
    onOpenList: (String) -> Unit,
    onRefresh: () -> Unit,
    onCreate: (String) -> Unit,
    noteActions: ReceivedNotesActions,
) {
    var creating by rememberSaveable { mutableStateOf(false) }
    Scaffold(
        topBar = { TopAppBar(title = { Text(stringResource(R.string.wishlist_my_lists)) }) },
        floatingActionButton = {
            ExtendedFloatingActionButton(onClick = { creating = true }, modifier = Modifier.testTag("new-list")) {
                Text(stringResource(R.string.wishlist_new_list))
            }
        },
    ) { padding ->
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = onRefresh, modifier = Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                state.error?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val lists = state.data
                when {
                    lists == null && state.refreshing -> LoadingBox()
                    lists.isNullOrEmpty() && notes.notes.isEmpty() -> EmptyState(stringResource(R.string.wishlist_empty))
                    else -> LazyColumn(
                        // Room at the end so that the button never covers the last row.
                        contentPadding = PaddingValues(start = 16.dp, top = 16.dp, end = 16.dp, bottom = 88.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (notes.notes.isNotEmpty()) item { ReceivedNotesSection(notes, noteActions) }
                        if (lists.isNullOrEmpty()) item { Text(stringResource(R.string.wishlist_empty)) }
                        items(lists.orEmpty(), key = { it.id }) { list ->
                            ListRow(list, Modifier.clickable { onOpenList(list.id) })
                        }
                    }
                }
            }
        }
    }
    if (creating) {
        CreateListDialog(
            onDismiss = { creating = false },
            onCreate = {
                onCreate(it)
                creating = false
            },
        )
    }
}

@Composable
private fun ListRow(list: Wishlist, modifier: Modifier = Modifier) {
    val visibility = stringResource(
        when (list.visibility) {
            br.com.wish2friends.core.model.Visibility.PRIVATE -> R.string.wishlist_visibility_private
            br.com.wish2friends.core.model.Visibility.FRIENDS -> R.string.wishlist_visibility_friends
            br.com.wish2friends.core.model.Visibility.LINK -> R.string.wishlist_visibility_link
        },
    )
    val count = pluralStringResource(R.plurals.wishlist_item_count, list.itemCount, list.itemCount)
    ProductCard(title = list.title, imageUrl = null, subtitle = "$count · $visibility", modifier = modifier)
}

@Composable
private fun CreateListDialog(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var title by rememberSaveable { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.wishlist_new_list)) },
        text = {
            OutlinedTextField(
                value = title,
                onValueChange = { title = it.take(MAX_TITLE) },
                label = { Text(stringResource(R.string.wishlist_list_title)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().testTag("list-title"),
            )
        },
        confirmButton = {
            TextButton(onClick = { onCreate(title) }, enabled = title.isNotBlank()) {
                Text(stringResource(R.string.wishlist_create))
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.wishlist_cancel)) } },
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyListScreen(
    state: Loadable<WishlistDetail>,
    storeCounts: Map<String, Int>,
    onRefresh: () -> Unit,
    onAddItem: () -> Unit,
    onOpenStores: (WishlistItem) -> Unit,
    onBack: () -> Unit,
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(state.data?.wishlist?.title.orEmpty()) },
                navigationIcon = { TextButton(onClick = onBack) { Text(stringResource(R.string.wishlist_back)) } },
            )
        },
        floatingActionButton = {
            if (state.data != null) {
                ExtendedFloatingActionButton(onClick = onAddItem, modifier = Modifier.testTag("add-item")) {
                    Text(stringResource(R.string.wishlist_add_item))
                }
            }
        },
    ) { padding ->
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = onRefresh, modifier = Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                state.error?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val detail = state.data
                when {
                    detail == null && state.refreshing -> LoadingBox()
                    detail == null -> EmptyState(stringResource(R.string.wishlist_unavailable))
                    else -> LazyColumn(
                        // Room at the end so that the button never covers the last row.
                        contentPadding = PaddingValues(start = 16.dp, top = 16.dp, end = 16.dp, bottom = 88.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (detail.wishlist.suspended) {
                            item {
                                Text(stringResource(R.string.wishlist_suspended), color = MaterialTheme.colorScheme.error)
                            }
                        }
                        if (detail.items.isEmpty()) {
                            item { Text(stringResource(R.string.wishlist_no_items)) }
                        }
                        items(detail.items, key = { it.id }) { item ->
                            MyItemRow(item, storeCounts[item.id] ?: 0) { onOpenStores(item) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MyItemRow(item: WishlistItem, stores: Int, onOpenStores: () -> Unit) {
    Column {
        ProductCard(
            title = item.title,
            imageUrl = item.imageUrl,
            subtitle = listOfNotNull(item.price?.format(), item.storeDomain).joinToString(" · ").ifEmpty { null },
        )
        TextButton(onClick = onOpenStores, modifier = Modifier.testTag("stores-${item.id}")) { Text(otherStoresLabel(stores)) }
    }
}

private const val MAX_TITLE = 120
