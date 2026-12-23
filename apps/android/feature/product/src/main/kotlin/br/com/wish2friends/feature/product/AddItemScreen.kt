package br.com.wish2friends.feature.product

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.ProductCard
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.CatalogMatch
import br.com.wish2friends.core.model.Priority
import br.com.wish2friends.core.model.ProductSuggestion
import coil3.compose.AsyncImage

data class AddItemActions(
    val onText: (String) -> Unit = {},
    val onReadLink: () -> Unit = {},
    val onPick: (ProductSuggestion) -> Unit = {},
    val onDescribe: () -> Unit = {},
    val onEdit: ((ItemForm) -> ItemForm) -> Unit = {},
    val onSave: () -> Unit = {},
    val onCloseForm: () -> Unit = {},
    val onBack: () -> Unit = {},
)

/** Adds an item to a list from the catalog, a store link or the person's own words (ADR-0041). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddItemScreen(state: AddItemState, actions: AddItemActions) {
    val form = state.form
    BackHandler(enabled = form != null, onBack = actions.onCloseForm)
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(titleFor(form))) },
                navigationIcon = {
                    TextButton(onClick = if (form == null) actions.onBack else actions.onCloseForm) {
                        Text(stringResource(R.string.product_back))
                    }
                },
            )
        },
    ) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            state.error?.let { Text(actionErrorMessage(it), color = MaterialTheme.colorScheme.error, modifier = Modifier.testTag("error")) }
            if (form == null) SearchSection(state, actions) else FormSection(form, state.saving, actions)
        }
    }
}

private fun titleFor(form: ItemForm?): Int = when {
    form == null -> R.string.product_new_item
    form.personal -> R.string.product_personal_title
    else -> R.string.product_check_title
}

@Composable
private fun SearchSection(state: AddItemState, actions: AddItemActions) {
    OutlinedTextField(
        value = state.text,
        onValueChange = actions.onText,
        enabled = !state.reading,
        label = { Text(stringResource(R.string.product_search_label)) },
        supportingText = { Text(stringResource(R.string.product_search_hint)) },
        modifier = Modifier.fillMaxWidth().testTag("product"),
    )
    SearchStatus(state)
    if (!state.reading) {
        state.suggestions.forEach { suggestion ->
            ProductCard(
                title = suggestion.title,
                imageUrl = suggestion.imageUrl,
                subtitle = listOfNotNull(suggestion.brand, suggestion.storeDomain).joinToString(" · "),
                // Variants differ at the end of the name: never cut it.
                titleMaxLines = Int.MAX_VALUE,
                modifier = Modifier
                    .clickable(role = Role.Button) { actions.onPick(suggestion) }
                    .testTag("suggestion-${suggestion.productId}"),
            )
        }
    }
    if (state.link != null) {
        Button(onClick = actions.onReadLink, enabled = !state.reading, modifier = Modifier.fillMaxWidth().testTag("read")) {
            Text(stringResource(R.string.product_read_link))
        }
    }
    OutlinedButton(onClick = actions.onDescribe, enabled = !state.reading, modifier = Modifier.fillMaxWidth().testTag("personal")) {
        Text(stringResource(R.string.product_use_personal))
    }
}

@Composable
private fun SearchStatus(state: AddItemState) {
    val count = state.suggestions.size
    val status = when {
        state.reading -> stringResource(R.string.product_reading)
        count > 0 -> pluralStringResource(R.plurals.product_suggestions_found, count, count)
        state.nothingFound -> stringResource(R.string.product_nothing_found)
        else -> return
    }
    Text(status, modifier = Modifier.testTag("status").semantics { liveRegion = LiveRegionMode.Polite })
}

@Composable
private fun FormSection(form: ItemForm, saving: Boolean, actions: AddItemActions) {
    Text(stringResource(helpFor(form)), style = MaterialTheme.typography.bodyMedium)
    form.imageUrl?.let { AsyncImage(model = it, contentDescription = null, modifier = Modifier.size(128.dp)) }
    form.match?.let { match ->
        if (match.needsConfirmation) {
            SameProductQuestion(match, form.sameProduct) { same -> actions.onEdit { it.copy(sameProduct = same) } }
        } else {
            Text(stringResource(R.string.product_known), style = MaterialTheme.typography.bodySmall)
        }
    }
    ItemFields(form, actions.onEdit)
    Button(
        onClick = actions.onSave,
        enabled = !saving && form.title.isNotBlank(),
        modifier = Modifier.fillMaxWidth().testTag("save"),
    ) { Text(stringResource(R.string.product_save)) }
}

private fun helpFor(form: ItemForm): Int = when {
    form.personal -> R.string.product_personal_help
    form.storeNotRead -> R.string.product_picked_no_price
    form.title.isBlank() -> R.string.product_fill_help
    else -> R.string.product_check_help
}

@Composable
private fun ItemFields(form: ItemForm, onEdit: ((ItemForm) -> ItemForm) -> Unit) {
    OutlinedTextField(
        value = form.title,
        onValueChange = { value -> onEdit { it.copy(title = value) } },
        label = { Text(stringResource(R.string.product_name)) },
        modifier = Modifier.fillMaxWidth().testTag("title"),
    )
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
            value = form.price,
            onValueChange = { value -> onEdit { it.copy(price = value) } },
            label = { Text(stringResource(R.string.product_price, form.currency)) },
            isError = form.invalidPrice,
            supportingText = errorText(form.invalidPrice, R.string.product_price_invalid),
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            modifier = Modifier.weight(1f).testTag("price"),
        )
        OutlinedTextField(
            value = form.quantity,
            onValueChange = { value -> onEdit { it.copy(quantity = value) } },
            label = { Text(stringResource(R.string.product_quantity)) },
            isError = form.invalidQuantity,
            supportingText = errorText(form.invalidQuantity, R.string.product_quantity_invalid),
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.weight(1f).testTag("quantity"),
        )
    }
    Text(stringResource(R.string.product_priority), style = MaterialTheme.typography.labelLarge)
    Row(Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        priorities.forEach { (priority, label) ->
            FilterChip(
                selected = form.priority == priority,
                onClick = { onEdit { it.copy(priority = priority) } },
                label = { Text(stringResource(label)) },
            )
        }
    }
    OutlinedTextField(
        value = form.note,
        onValueChange = { value -> onEdit { it.copy(note = value) } },
        label = { Text(stringResource(R.string.product_note)) },
        modifier = Modifier.fillMaxWidth().testTag("note"),
    )
}

private val priorities = listOf(
    Priority.HIGH to R.string.product_priority_high,
    Priority.MEDIUM to R.string.product_priority_medium,
    Priority.LOW to R.string.product_priority_low,
)

private fun errorText(show: Boolean, message: Int): (@Composable () -> Unit)? = if (show) {
    { Text(stringResource(message)) }
} else {
    null
}

@Composable
private fun SameProductQuestion(match: CatalogMatch, answer: Boolean?, onAnswer: (Boolean) -> Unit) {
    Card(Modifier.fillMaxWidth().testTag("same-product")) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.product_similar), style = MaterialTheme.typography.titleSmall)
            ProductCard(title = match.title, imageUrl = match.imageUrl, titleMaxLines = Int.MAX_VALUE)
            Text(stringResource(R.string.product_same_question))
            Column(Modifier.selectableGroup()) {
                AnswerRow(R.string.product_same_yes, answer == true) { onAnswer(true) }
                AnswerRow(R.string.product_same_no, answer == false) { onAnswer(false) }
            }
        }
    }
}

@Composable
private fun AnswerRow(label: Int, selected: Boolean, onSelect: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().selectable(selected = selected, role = Role.RadioButton, onClick = onSelect).padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(selected = selected, onClick = null)
        Text(stringResource(label), Modifier.padding(start = 8.dp))
    }
}
