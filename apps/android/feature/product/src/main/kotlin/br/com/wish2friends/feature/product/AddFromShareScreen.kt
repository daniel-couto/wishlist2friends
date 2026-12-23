package br.com.wish2friends.feature.product

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.ProductCard
import kotlinx.serialization.Serializable

@Serializable
data class AddFromShareRoute(val url: String)

@Serializable
data class AddItemRoute(val listId: String)

fun NavGraphBuilder.productScreens(onDone: () -> Unit) {
    composable<AddItemRoute> {
        val viewModel: AddItemViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        LaunchedEffect(state.saved) { if (state.saved) onDone() }
        AddItemScreen(
            state,
            AddItemActions(
                onText = viewModel::onText,
                onReadLink = viewModel::readLink,
                onPick = viewModel::pick,
                onDescribe = viewModel::describe,
                onEdit = viewModel::edit,
                onSave = viewModel::save,
                onCloseForm = viewModel::closeForm,
                onBack = onDone,
            ),
        )
    }
    composable<AddFromShareRoute> {
        val viewModel: AddFromShareViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        AddFromShareScreen(state, viewModel::select, viewModel::add, onDone)
    }
}

@Composable
fun AddFromShareScreen(state: AddFromShareState, onSelect: (String) -> Unit, onAdd: () -> Unit, onDone: () -> Unit) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(stringResource(R.string.product_add_title), style = MaterialTheme.typography.headlineSmall)
        val preview = state.preview
        ProductCard(
            title = preview?.title ?: state.url,
            imageUrl = preview?.imageUrl,
            subtitle = when {
                state.loadingPreview -> stringResource(R.string.product_reading)
                preview != null -> listOfNotNull(preview.price?.format(), preview.storeDomain).joinToString(" · ")
                else -> stringResource(R.string.product_preview_failed)
            },
        )
        if (state.queued) {
            Text(stringResource(R.string.product_queued), modifier = Modifier.testTag("queued"))
            Button(onClick = onDone, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.product_done)) }
            return@Column
        }
        Text(stringResource(R.string.product_choose_list), style = MaterialTheme.typography.titleMedium)
        if (state.lists.isEmpty()) {
            Text(stringResource(R.string.product_no_lists))
        }
        state.lists.forEach { list ->
            Row(
                Modifier.fillMaxWidth()
                    .selectable(selected = list.id == state.selectedListId, role = Role.RadioButton) { onSelect(list.id) }
                    .padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RadioButton(selected = list.id == state.selectedListId, onClick = null)
                Text(list.title, modifier = Modifier.padding(start = 8.dp))
            }
        }
        Button(onClick = onAdd, enabled = state.canAdd, modifier = Modifier.fillMaxWidth().testTag("add")) {
            Text(stringResource(R.string.product_add))
        }
        TextButton(onClick = onDone, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.product_cancel)) }
    }
}
