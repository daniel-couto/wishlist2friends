package app.wishlist2friends.feature.pool

import android.content.ClipData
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
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import app.wishlist2friends.core.designsystem.EmptyState
import app.wishlist2friends.core.designsystem.LoadingBox
import app.wishlist2friends.core.designsystem.MessageBanner
import app.wishlist2friends.core.designsystem.errorMessage
import app.wishlist2friends.core.model.Contribution
import app.wishlist2friends.core.model.ContributionStatus
import app.wishlist2friends.core.model.Loadable
import app.wishlist2friends.core.model.PixPayment
import app.wishlist2friends.core.model.Pool
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable
data class PoolRoute(val listId: String, val itemId: String)

fun NavGraphBuilder.poolScreens(onBack: () -> Unit) {
    composable<PoolRoute> {
        val viewModel: PoolViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        val form by viewModel.form.collectAsStateWithLifecycle()
        PoolScreen(
            state = state,
            form = form,
            actions = PoolActions(
                onAmount = viewModel::onAmount,
                onMessage = viewModel::onMessage,
                onAnonymous = viewModel::onAnonymous,
                onDeclare = viewModel::declare,
                onWithdraw = viewModel::withdraw,
                onRefresh = viewModel::refresh,
                onBack = onBack,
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
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PoolScreen(state: Loadable<Pool>, form: DeclareForm, actions: PoolActions) {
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
                if (pool.open && payment != null) {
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
