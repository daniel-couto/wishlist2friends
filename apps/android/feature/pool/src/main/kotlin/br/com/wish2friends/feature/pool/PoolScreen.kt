package br.com.wish2friends.feature.pool

import android.content.ClipData
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.EmptyState
import br.com.wish2friends.core.designsystem.LoadingBox
import br.com.wish2friends.core.designsystem.MessageBanner
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.model.Contribution
import br.com.wish2friends.core.model.ContributionStatus
import br.com.wish2friends.core.model.Loadable
import br.com.wish2friends.core.model.PixPayment
import br.com.wish2friends.core.model.Pool
import br.com.wish2friends.core.model.SafetyBriefing
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable
data class PoolRoute(val listId: String, val itemId: String)

fun NavGraphBuilder.poolScreens(onBack: () -> Unit) {
    composable<PoolRoute> {
        val viewModel: PoolViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val form by viewModel.form.collectAsStateWithLifecycle()
        val briefing by viewModel.briefing.collectAsStateWithLifecycle()
        PoolScreen(
            state = state,
            form = form,
            briefing = briefing,
            actions = PoolActions(
                onAmount = viewModel::onAmount,
                onMessage = viewModel::onMessage,
                onAnonymous = viewModel::onAnonymous,
                onDeclare = viewModel::declare,
                onWithdraw = viewModel::withdraw,
                onRefresh = viewModel::refresh,
                onBack = onBack,
                briefing = BriefingActions(
                    onOpen = viewModel::openBriefing,
                    onClose = viewModel::closeBriefing,
                    onNext = viewModel::nextStep,
                    onPrevious = viewModel::previousStep,
                    onChoose = viewModel::chooseAnswer,
                    onCheck = viewModel::checkAnswer,
                    onAccept = viewModel::acceptBriefing,
                ),
            ),
        )
    }
}

data class PoolActions(
    val onAmount: (String) -> Unit = {},
    val onMessage: (String) -> Unit = {},
    val onAnonymous: (Boolean) -> Unit = {},
    val onDeclare: () -> Unit = {},
    val onWithdraw: (String) -> Unit = {},
    val onRefresh: () -> Unit = {},
    val onBack: () -> Unit = {},
    val briefing: BriefingActions = BriefingActions(),
)

data class BriefingActions(
    val onOpen: () -> Unit = {},
    val onClose: () -> Unit = {},
    val onNext: () -> Unit = {},
    val onPrevious: () -> Unit = {},
    val onChoose: (String) -> Unit = {},
    val onCheck: () -> Unit = {},
    val onAccept: () -> Unit = {},
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PoolScreen(state: Loadable<Pool>, form: DeclareForm, actions: PoolActions, briefing: BriefingUi? = null) {
    briefing?.let { SafetyBriefingDialog(it, actions.briefing) }
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.pool_title)) },
                navigationIcon = { TextButton(onClick = actions.onBack) { Text(stringResource(R.string.pool_back)) } },
            )
        },
    ) { padding ->
        val pool = state.data
        when {
            state.initialLoading -> LoadingBox(Modifier.padding(padding))
            pool == null -> EmptyState(stringResource(R.string.pool_unavailable), Modifier.padding(padding))
            else -> Column(
                Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                state.error?.let { MessageBanner(errorMessage(it), onRetry = actions.onRefresh) }
                Progress(pool)
                val payment = pool.payment
                if (pool.open && pool.briefingRequired) {
                    Text(stringResource(R.string.pool_briefing_needed))
                    Button(
                        onClick = actions.briefing.onOpen,
                        modifier = Modifier.fillMaxWidth().testTag("open-briefing"),
                    ) { Text(stringResource(R.string.pool_briefing_open)) }
                } else if (pool.open && payment != null) {
                    PayWithPix(payment)
                    DeclareSection(form, actions)
                } else if (pool.open) {
                    Text(stringResource(R.string.pool_no_pix, pool.ownerName))
                } else {
                    Text(stringResource(R.string.pool_closed))
                }
                if (pool.myContributions.isNotEmpty()) MyContributions(pool.myContributions, actions.onWithdraw)
            }
        }
    }
}

@Composable
private fun Progress(pool: Pool) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            stringResource(R.string.pool_progress, pool.confirmed.format(), pool.target.format()),
            style = MaterialTheme.typography.titleMedium,
        )
        LinearProgressIndicator(progress = { pool.progress }, modifier = Modifier.fillMaxWidth())
        Text(stringResource(R.string.pool_declared, pool.declared.format()), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun PayWithPix(payment: PixPayment) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    Column(verticalArrangement = Arrangement.spacedBy(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        if (payment.recentlyChanged) {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)) {
                Text(stringResource(R.string.pool_key_changed), Modifier.padding(12.dp).testTag("key-changed"))
            }
        }
        Text(stringResource(R.string.pool_pay_direct, payment.beneficiaryName), style = MaterialTheme.typography.bodyMedium)
        Text(stringResource(R.string.pool_key, payment.maskedKey), style = MaterialTheme.typography.bodySmall)
        PixQr(payment.brCode, stringResource(R.string.pool_qr_description))
        OutlinedButton(
            onClick = { scope.launch { clipboard.setClipEntry(ClipEntry(ClipData.newPlainText("Pix", payment.brCode))) } },
            modifier = Modifier.testTag("copy-pix"),
        ) { Text(stringResource(R.string.pool_copy)) }
        Text(stringResource(R.string.pool_no_intermediation), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun DeclareSection(form: DeclareForm, actions: PoolActions) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(stringResource(R.string.pool_declare_title), style = MaterialTheme.typography.titleMedium)
        if (form.sent) Text(stringResource(R.string.pool_declared_ok), modifier = Modifier.testTag("declared"))
        OutlinedTextField(
            value = form.amount,
            onValueChange = actions.onAmount,
            label = { Text(stringResource(R.string.pool_amount)) },
            isError = form.invalidAmount,
            supportingText = if (form.invalidAmount) {
                { Text(stringResource(R.string.pool_amount_invalid)) }
            } else {
                null
            },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            modifier = Modifier.fillMaxWidth().testTag("amount"),
        )
        OutlinedTextField(
            value = form.message,
            onValueChange = actions.onMessage,
            label = { Text(stringResource(R.string.pool_message)) },
            modifier = Modifier.fillMaxWidth(),
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = form.anonymous, onCheckedChange = actions.onAnonymous)
            Text(stringResource(R.string.pool_anonymous))
        }
        form.error?.let { Text(errorMessage(it), color = MaterialTheme.colorScheme.error) }
        Button(onClick = actions.onDeclare, enabled = !form.sending, modifier = Modifier.fillMaxWidth().testTag("declare")) {
            Text(stringResource(R.string.pool_declare))
        }
    }
}

@Composable
private fun MyContributions(contributions: List<Contribution>, onWithdraw: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(stringResource(R.string.pool_mine), style = MaterialTheme.typography.titleMedium)
        contributions.forEach { c ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                val status = stringResource(
                    when (c.status) {
                        ContributionStatus.DECLARED -> R.string.pool_status_declared
                        ContributionStatus.CONFIRMED -> R.string.pool_status_confirmed
                        ContributionStatus.REJECTED -> R.string.pool_status_rejected
                    },
                )
                Text("${c.amount.format()} · $status", modifier = Modifier.weight(1f))
                if (c.status == ContributionStatus.DECLARED) {
                    TextButton(onClick = { onWithdraw(c.id) }) { Text(stringResource(R.string.pool_withdraw)) }
                }
            }
        }
    }
}

@Composable
private fun SafetyBriefingDialog(ui: BriefingUi, actions: BriefingActions) {
    val briefing = ui.briefing
    AlertDialog(
        onDismissRequest = actions.onClose,
        modifier = Modifier.testTag("briefing"),
        title = { Text(briefing?.title ?: stringResource(R.string.pool_briefing_loading)) },
        text = {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (briefing != null) {
                    Text(
                        stringResource(R.string.pool_briefing_step, ui.step + 1, ui.total),
                        style = MaterialTheme.typography.labelMedium,
                    )
                    val step = briefing.steps.getOrNull(ui.step)
                    if (step != null) {
                        Text(step.title, style = MaterialTheme.typography.titleMedium)
                        step.paragraphs.forEach { Text(it, style = MaterialTheme.typography.bodyMedium) }
                    } else {
                        Quiz(ui, briefing, actions)
                    }
                }
                ui.error?.let { Text(errorMessage(it), color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            when {
                briefing == null -> Unit
                !ui.onQuiz -> TextButton(onClick = actions.onNext, modifier = Modifier.testTag("briefing-next")) {
                    Text(stringResource(R.string.pool_briefing_next))
                }
                ui.correct -> TextButton(
                    onClick = actions.onAccept,
                    enabled = !ui.sending,
                    modifier = Modifier.testTag("briefing-accept"),
                ) { Text(stringResource(R.string.pool_briefing_accept)) }
                else -> TextButton(
                    onClick = actions.onCheck,
                    enabled = ui.answer != null,
                    modifier = Modifier.testTag("briefing-check"),
                ) { Text(stringResource(R.string.pool_briefing_check)) }
            }
        },
        dismissButton = {
            Row {
                if (ui.step > 0) {
                    TextButton(onClick = actions.onPrevious) { Text(stringResource(R.string.pool_back)) }
                }
                TextButton(onClick = actions.onClose) { Text(stringResource(R.string.pool_briefing_later)) }
            }
        },
    )
}

@Composable
private fun Quiz(ui: BriefingUi, briefing: SafetyBriefing, actions: BriefingActions) {
    Text(briefing.question, style = MaterialTheme.typography.titleMedium)
    Column(Modifier.selectableGroup()) {
        briefing.options.forEach { option ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .selectable(
                        selected = ui.answer == option.id,
                        onClick = { actions.onChoose(option.id) },
                        role = Role.RadioButton,
                    )
                    .padding(vertical = 8.dp)
                    .testTag("option-${option.id}"),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RadioButton(selected = ui.answer == option.id, onClick = null)
                Text(option.text, Modifier.padding(start = 8.dp))
            }
        }
    }
    if (ui.checked) {
        val verdict = stringResource(if (ui.correct) R.string.pool_briefing_right else R.string.pool_briefing_wrong)
        Text(
            "$verdict ${briefing.explanation}",
            color = if (ui.correct) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error,
        )
    }
    if (ui.correct) Text(briefing.acknowledgement, style = MaterialTheme.typography.bodySmall)
}
