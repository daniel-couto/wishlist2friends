package app.wishlist2friends.feature.wishlist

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
import app.wishlist2friends.core.designsystem.EmptyState
import app.wishlist2friends.core.designsystem.LoadingBox
import app.wishlist2friends.core.designsystem.MessageBanner
import app.wishlist2friends.core.designsystem.ProductCard
import app.wishlist2friends.core.designsystem.errorMessage
import app.wishlist2friends.core.model.Loadable
import app.wishlist2friends.core.model.Wishlist
import app.wishlist2friends.core.model.WishlistDetail
import kotlinx.serialization.Serializable

@Serializable
data object MyListsRoute

@Serializable
data class MyListRoute(val id: String)

fun NavGraphBuilder.wishlistScreens(onOpenList: (String) -> Unit, onBack: () -> Unit) {
    composable<MyListsRoute> {
        val viewModel: MyListsViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        MyListsScreen(state, onOpenList, viewModel::refresh, viewModel::create)
    }
    composable<MyListRoute> {
        val viewModel: MyListViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        MyListScreen(state, viewModel::refresh, onBack)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyListsScreen(
    state: Loadable<List<Wishlist>>,
    onOpenList: (String) -> Unit,
    onRefresh: () -> Unit,
    onCreate: (String) -> Unit,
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
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = onRefresh, modifier = Modifier.fillMaxSize()) {
            Column(Modifier.fillMaxSize()) {
                state.error?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val lists = state.data
                when {
                    lists == null && state.refreshing -> LoadingBox()
                    lists.isNullOrEmpty() -> EmptyState(stringResource(R.string.wishlist_empty))
                    else -> LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(padding),
                    ) {
                        items(lists, key = { it.id }) { list ->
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
            app.wishlist2friends.core.model.Visibility.PRIVATE -> R.string.wishlist_visibility_private
            app.wishlist2friends.core.model.Visibility.FRIENDS -> R.string.wishlist_visibility_friends
            app.wishlist2friends.core.model.Visibility.LINK -> R.string.wishlist_visibility_link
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
fun MyListScreen(state: Loadable<WishlistDetail>, onRefresh: () -> Unit, onBack: () -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(state.data?.wishlist?.title.orEmpty()) },
                navigationIcon = { TextButton(onClick = onBack) { Text(stringResource(R.string.wishlist_back)) } },
            )
        },
    ) { padding ->
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = onRefresh, modifier = Modifier.fillMaxSize()) {
            Column(Modifier.fillMaxSize()) {
                state.error?.let { MessageBanner(errorMessage(it), onRetry = onRefresh) }
                val detail = state.data
                when {
                    detail == null && state.refreshing -> LoadingBox()
                    detail == null -> EmptyState(stringResource(R.string.wishlist_unavailable))
                    else -> LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(padding),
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
                            ProductCard(
                                title = item.title,
                                imageUrl = item.imageUrl,
                                subtitle = listOfNotNull(item.price?.format(), item.storeDomain).joinToString(" · "),
                            )
                        }
                    }
                }
            }
        }
    }
}

private const val MAX_TITLE = 120
