package br.com.wish2friends

import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.serialization.Serializable

@Serializable
data object AccountRoute

/**
 * The website's feedback form, told that the person came from the app (ADR-0037). The page has
 * no native screen yet; the version helps match a bug report to a release.
 */
internal val FEEDBACK_PATH =
    "feedback?de=%2Fconta&plataforma=android&versao=" + Uri.encode(BuildConfig.VERSION_NAME)

/**
 * Account tab. Data export, Pix details and account deletion live on the website; Google Play
 * accepts an in-app link to the deletion page (ADR-0029), so the app links there.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountScreen(onOpenWeb: (String) -> Unit, onSignOut: () -> Unit) {
    Scaffold(topBar = { TopAppBar(title = { Text(stringResource(R.string.account_title)) }) }) { padding ->
        Column(
            Modifier.padding(padding).padding(16.dp).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(stringResource(R.string.account_web_hint), style = MaterialTheme.typography.bodyMedium)
            TextButton(onClick = { onOpenWeb(FEEDBACK_PATH) }) { Text(stringResource(R.string.account_feedback)) }
            TextButton(onClick = { onOpenWeb("conta") }) { Text(stringResource(R.string.account_manage_on_web)) }
            TextButton(onClick = { onOpenWeb("privacidade") }) { Text(stringResource(R.string.account_privacy)) }
            TextButton(onClick = { onOpenWeb("termos") }) { Text(stringResource(R.string.account_terms)) }
            TextButton(onClick = { onOpenWeb("excluir-conta") }) { Text(stringResource(R.string.account_delete)) }
            OutlinedButton(onClick = onSignOut, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.nav_sign_out)) }
            DeveloperSignature(Modifier.align(Alignment.CenterHorizontally).padding(top = 24.dp))
        }
    }
}

/**
 * Developer endorsement from the DC Works brand kit (docs/brand/dc-works). Discreet on purpose: the
 * app keeps its own name, icon and colours. The monogram has a light and a dark variant
 * (drawable-nodpi / drawable-night-nodpi).
 */
@Composable
private fun DeveloperSignature(modifier: Modifier = Modifier) {
    val description = stringResource(R.string.account_developed_by_description)
    Row(
        modifier.semantics(mergeDescendants = true) { contentDescription = description },
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val muted = MaterialTheme.colorScheme.onSurfaceVariant
        Text(
            stringResource(R.string.account_developed_by),
            style = MaterialTheme.typography.labelSmall,
            color = muted,
        )
        Image(
            painterResource(R.drawable.dcworks_monogram),
            contentDescription = null,
            modifier = Modifier.height(14.dp).aspectRatio(221f / 120f),
        )
        Text(
            stringResource(R.string.account_developer_name),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = muted,
        )
    }
}
