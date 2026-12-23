package br.com.wish2friends.feature.stores

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.MessageBanner
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.ReportReason
import br.com.wish2friends.core.model.StoreSuggestion
import br.com.wish2friends.core.model.formatDay
import kotlinx.serialization.Serializable

/** [own] says whether the list belongs to the person using the app. */
@Serializable
data class StoresRoute(val listId: String, val itemId: String, val itemTitle: String, val own: Boolean)

fun NavGraphBuilder.storesScreens(onOpenLink: (String) -> Unit, onBack: () -> Unit) {
    composable<StoresRoute> {
        val viewModel: StoresViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val form by viewModel.form.collectAsStateWithLifecycle()
        StoresScreen(
            itemTitle = viewModel.route.itemTitle,
            own = viewModel.route.own,
            state = state,
            form = form,
            actions = StoresActions(
                onOpenForm = viewModel::openForm,
                onCloseForm = viewModel::closeForm,
                onUrl = viewModel::onUrl,
                onPrice = viewModel::onPrice,
                onSuggest = viewModel::suggest,
                onRemove = viewModel::remove,
                onReport = viewModel::report,
                onOpenLink = onOpenLink,
                onRefresh = viewModel::refresh,
                onBack = onBack,
            ),
        )
    }
}

data class StoresActions(
    val onOpenForm: () -> Unit = {},
    val onCloseForm: () -> Unit = {},
    val onUrl: (String) -> Unit = {},
    val onPrice: (String) -> Unit = {},
    val onSuggest: () -> Unit = {},
    val onRemove: (String) -> Unit = {},
    val onReport: (String, ReportReason, String) -> Unit = { _, _, _ -> },
    val onOpenLink: (String) -> Unit = {},
    val onRefresh: () -> Unit = {},
    val onBack: () -> Unit = {},
)

/** "Outras lojas" (ADR-0038): links people suggest for an item. The app presents them as unchecked. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoresScreen(itemTitle: String, own: Boolean, state: Loadable<List<StoreSuggestion>>, form: StoresForm, actions: StoresActions) {
    var dialog by remember { mutableStateOf<StoreDialog?>(null) }
    dialog?.let { StoreDialogs(it, actions, onClose = { dialog = null }) }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.stores_title)) },
                navigationIcon = { TextButton(onClick = actions.onBack) { Text(stringResource(R.string.stores_back)) } },
            )
        },
    ) { padding ->
        PullToRefreshBox(state.refreshing, actions.onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(itemTitle, style = MaterialTheme.typography.titleMedium)
                state.error?.let { MessageBanner(errorMessage(it), onRetry = actions.onRefresh) }
                Text(stringResource(if (own) R.string.stores_owner_lead else R.string.stores_friend_lead))
                CheckYourself()
                if (form.reported) Text(stringResource(R.string.stores_reported), modifier = Modifier.testTag("reported"))
                if (state.data?.isEmpty() == true) Text(stringResource(R.string.stores_empty))
                state.data.orEmpty().forEach { SuggestionCard(it, form.busy, onDialog = { d -> dialog = d }) }
                form.error?.let { Text(actionErrorMessage(it), color = MaterialTheme.colorScheme.error) }
                if (form.open) {
                    SuggestForm(form, actions)
                } else {
                    Button(onClick = actions.onOpenForm, modifier = Modifier.fillMaxWidth().testTag("suggest")) {
                        Text(stringResource(R.string.stores_add))
                    }
                }
            }
        }
    }
}

@Composable
private fun CheckYourself() {
    Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = MaterialTheme.shapes.small) {
        Text(stringResource(R.string.stores_check_yourself), Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun SuggestionCard(suggestion: StoreSuggestion, busy: Boolean, onDialog: (StoreDialog) -> Unit) {
    val price = suggestion.price
    val author = if (suggestion.mine) stringResource(R.string.stores_you) else suggestion.suggestedByName
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(suggestion.host, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text(price?.let { stringResource(R.string.stores_typed_price, it.format()) } ?: stringResource(R.string.stores_no_price))
            Text(
                stringResource(R.string.stores_suggested_by, author, formatDay(suggestion.createdAt)),
                style = MaterialTheme.typography.bodySmall,
            )
            OutlinedButton(
                onClick = { onDialog(StoreDialog.Leave(suggestion)) },
                modifier = Modifier.testTag("open-${suggestion.id}"),
            ) { Text(stringResource(R.string.stores_open)) }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (suggestion.canRemove) {
                    TextButton(onClick = { onDialog(StoreDialog.Remove(suggestion)) }, enabled = !busy) {
                        Text(stringResource(R.string.stores_remove))
                    }
                }
                if (!suggestion.mine) {
                    TextButton(onClick = { onDialog(StoreDialog.Report(suggestion)) }, enabled = !busy) {
                        Text(stringResource(R.string.stores_report))
                    }
                }
            }
        }
    }
}

@Composable
private fun SuggestForm(form: StoresForm, actions: StoresActions) {
    OutlinedTextField(
        value = form.url,
        onValueChange = actions.onUrl,
        label = { Text(stringResource(R.string.stores_url)) },
        supportingText = { Text(stringResource(R.string.stores_url_hint)) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
        modifier = Modifier.fillMaxWidth().testTag("url"),
    )
    OutlinedTextField(
        value = form.price,
        onValueChange = actions.onPrice,
        label = { Text(stringResource(R.string.stores_price)) },
        supportingText = { Text(stringResource(if (form.invalidPrice) R.string.stores_price_invalid else R.string.stores_price_hint)) },
        isError = form.invalidPrice,
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        modifier = Modifier.fillMaxWidth().testTag("price"),
    )
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Button(
            onClick = actions.onSuggest,
            enabled = !form.busy && form.url.isNotBlank(),
            modifier = Modifier.testTag("send"),
        ) { Text(stringResource(R.string.stores_send)) }
        TextButton(onClick = actions.onCloseForm) { Text(stringResource(R.string.stores_cancel)) }
    }
}
