package br.com.wish2friends.feature.giving

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.GiftCard
import br.com.wish2friends.core.designsystem.MessageBanner
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.GiftIdea
import br.com.wish2friends.core.model.GiftNotices
import br.com.wish2friends.core.model.Money
import br.com.wish2friends.core.model.formatDay
import br.com.wish2friends.core.model.formatWholeReais
import kotlinx.serialization.Serializable

@Serializable
data object GivingRoute

@Serializable
data object ReservationsRoute

/** Where the two screens lead. The app module decides how (ADR-0026). */
data class GivingLinks(
    val onOpenReservations: () -> Unit,
    /** A friend's list, by id. */
    val onOpenList: (String) -> Unit,
    /** A list reached through its share link, by token. */
    val onOpenSharedList: (String) -> Unit,
    val onOpenFriends: () -> Unit,
    val onOpenStore: (String) -> Unit,
    val onBack: () -> Unit,
)

fun NavGraphBuilder.givingScreens(links: GivingLinks) {
    composable<GivingRoute> {
        val viewModel: GivingViewModel = hiltViewModel()
        val ui by viewModel.state.collectAsStateWithLifecycle()
        LifecycleResumeEffect(viewModel) {
            viewModel.refresh()
            onPauseOrDispose { }
        }
        LaunchedEffect(viewModel) { viewModel.reserved.collect { links.onOpenReservations() } }
        GivingScreen(
            ui = ui,
            actions = GivingActions(
                onBudget = viewModel::onBudget,
                onReserve = viewModel::reserve,
                onNotices = viewModel::setNotices,
                onRefresh = viewModel::refresh,
                onOpenReservations = links.onOpenReservations,
                onOpenList = links.onOpenList,
                onOpenStore = links.onOpenStore,
            ),
        )
    }
    reservationsScreen(links)
}

data class GivingActions(
    val onBudget: (Int) -> Unit = {},
    val onReserve: (GiftIdea) -> Unit = {},
    val onNotices: (GiftNotices) -> Unit = {},
    val onRefresh: () -> Unit = {},
    val onOpenReservations: () -> Unit = {},
    val onOpenList: (String) -> Unit = {},
    val onOpenStore: (String) -> Unit = {},
)

/** "Presentear" (ADR-0047 to ADR-0051): reasons to give something without waiting for a birthday. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GivingScreen(ui: GivingUi, actions: GivingActions) {
    Scaffold(topBar = { TopAppBar(title = { Text(stringResource(R.string.giving_title)) }) }) { padding ->
        PullToRefreshBox(ui.refreshing, actions.onRefresh, Modifier.fillMaxSize().padding(padding)) {
            Column(Modifier.fillMaxSize()) {
                (ui.actionError ?: ui.loadError)?.let { MessageBanner(actionErrorMessage(it), onRetry = actions.onRefresh) }
                LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(stringResource(R.string.giving_lead))
                            OutlinedButton(onClick = actions.onOpenReservations, modifier = Modifier.testTag("reservations")) {
                                Text(stringResource(R.string.reservations_title))
                            }
                        }
                    }
                    weeklyWish(ui, actions)
                    priceDrops(ui, actions)
                    ideas(ui, actions)
                    ui.notices?.let { notices -> item { NoticeSettings(notices, ui.busy, actions.onNotices) } }
                }
            }
        }
    }
}

private fun LazyListScope.weeklyWish(ui: GivingUi, actions: GivingActions) {
    val wish = ui.weekly ?: return
    item { SectionTitle(stringResource(R.string.giving_weekly), stringResource(R.string.giving_weekly_help)) }
    item { IdeaCard(wish, "weekly", ui.busy, actions) }
}

private fun LazyListScope.priceDrops(ui: GivingUi, actions: GivingActions) {
    val drops = ui.drops ?: return
    item {
        val help = if (drops.isEmpty()) R.string.giving_no_drops else R.string.giving_drops_help
        SectionTitle(stringResource(R.string.giving_drops), stringResource(help))
    }
    items(drops, key = { "drop-${it.idea.itemId}" }) { IdeaCard(it.idea, "drop", ui.busy, actions, before = it.before, mine = it.mine) }
}

private fun LazyListScope.ideas(ui: GivingUi, actions: GivingActions) {
    item {
        SectionTitle(
            stringResource(R.string.giving_treats, formatWholeReais(ui.budget)),
            stringResource(R.string.giving_treats_help),
        )
    }
    item { BudgetPicker(ui.budget, actions.onBudget) }
    if (ui.ideas?.isEmpty() == true) item { Text(stringResource(R.string.giving_no_ideas), Modifier.testTag("no-ideas")) }
    items(ui.ideas.orEmpty(), key = { "idea-${it.itemId}" }) { IdeaCard(it, "idea", ui.busy, actions) }
}

@Composable
internal fun SectionTitle(title: String, help: String? = null) {
    Column(Modifier.padding(top = 8.dp)) {
        Text(title, style = MaterialTheme.typography.titleLarge)
        if (help != null) {
            Text(help, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.secondary)
        }
    }
}

/** [tag] tells the sections apart, because the same item can show in more than one. */
@Composable
private fun IdeaCard(
    idea: GiftIdea,
    tag: String,
    busy: Boolean,
    actions: GivingActions,
    before: Money? = null,
    mine: Boolean = false,
) {
    val url = idea.price?.url
    GiftCard(idea.title, stringResource(R.string.giving_for_whom, idea.friendName, idea.listTitle), idea.imageUrl) {
        idea.price?.let { PriceLine(it.money, it.checkedAt, before) }
        idea.note?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
        Row(Modifier.horizontalScroll(rememberScrollState())) {
            if (url != null) {
                val store = idea.price?.storeDomain
                TextButton(onClick = { actions.onOpenStore(url) }, modifier = Modifier.testTag("$tag-store-${idea.itemId}")) {
                    Text(if (store != null) stringResource(R.string.giving_see_at, store) else stringResource(R.string.giving_open_store))
                }
            }
            TextButton(onClick = { actions.onOpenList(idea.wishlistId) }) { Text(stringResource(R.string.giving_see_list)) }
        }
        if (mine) {
            Text(stringResource(R.string.giving_already_yours), style = MaterialTheme.typography.bodyMedium)
            OutlinedButton(onClick = actions.onOpenReservations) { Text(stringResource(R.string.reservations_title)) }
        } else {
            Button(
                onClick = { actions.onReserve(idea) },
                enabled = !busy,
                modifier = Modifier.testTag("$tag-reserve-${idea.itemId}"),
            ) { Text(stringResource(R.string.giving_reserve)) }
        }
    }
}

/** Prices change: always say when this one was read, or that the list's owner typed it. */
@Composable
internal fun PriceLine(price: Money, readAt: String?, before: Money? = null) {
    val now = price.format()
    Text(
        if (before != null) stringResource(R.string.giving_was_now, before.format(), now) else now,
        fontWeight = FontWeight.Bold,
    )
    Text(
        if (readAt != null) stringResource(R.string.giving_price_as_of, formatDay(readAt)) else stringResource(R.string.giving_typed_price),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.secondary,
    )
}

@Composable
private fun BudgetPicker(budget: Int, onBudget: (Int) -> Unit) {
    var other by rememberSaveable { mutableStateOf("") }
    val typed = other.toIntOrNull()?.takeIf { it in 1..MAX_BUDGET }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BUDGETS.forEach { value ->
                FilterChip(
                    selected = value == budget,
                    onClick = { onBudget(value) },
                    label = { Text(stringResource(R.string.giving_up_to, formatWholeReais(value))) },
                    modifier = Modifier.testTag("budget-$value"),
                )
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = other,
                onValueChange = { text -> other = text.filter(Char::isDigit).take(MAX_BUDGET.toString().length) },
                label = { Text(stringResource(R.string.giving_other_budget)) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f).testTag("other-budget"),
            )
            OutlinedButton(
                onClick = { typed?.let(onBudget) },
                enabled = typed != null,
                modifier = Modifier.testTag("search"),
            ) { Text(stringResource(R.string.giving_search)) }
        }
    }
}

@Composable
private fun NoticeSettings(notices: GiftNotices, busy: Boolean, onChange: (GiftNotices) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SectionTitle(stringResource(R.string.notices_title))
        NoticeRow(
            stringResource(R.string.notices_price_drops),
            stringResource(R.string.notices_price_drops_hint),
            notices.priceDrops,
            !busy,
            Modifier.testTag("notice-drops"),
        ) { onChange(notices.copy(priceDrops = it)) }
        NoticeRow(
            stringResource(R.string.notices_weekly),
            stringResource(R.string.notices_weekly_hint),
            notices.weeklyWish,
            !busy,
            Modifier.testTag("notice-weekly"),
        ) { onChange(notices.copy(weeklyWish = it)) }
    }
}

@Composable
private fun NoticeRow(
    title: String,
    hint: String,
    checked: Boolean,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    onChange: (Boolean) -> Unit,
) {
    Row(
        modifier.fillMaxWidth()
            .toggleable(checked, enabled = enabled, role = Role.Switch, onValueChange = onChange)
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(title)
            Text(hint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
        }
        Switch(checked = checked, onCheckedChange = null, enabled = enabled)
    }
}
