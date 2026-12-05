package app.wishlist2friends

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import kotlinx.serialization.Serializable

@Serializable
data object AccountRoute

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
            TextButton(onClick = { onOpenWeb("conta") }) { Text(stringResource(R.string.account_manage_on_web)) }
            TextButton(onClick = { onOpenWeb("privacidade") }) { Text(stringResource(R.string.account_privacy)) }
            TextButton(onClick = { onOpenWeb("termos") }) { Text(stringResource(R.string.account_terms)) }
            TextButton(onClick = { onOpenWeb("excluir-conta") }) { Text(stringResource(R.string.account_delete)) }
            OutlinedButton(onClick = onSignOut, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.nav_sign_out)) }
        }
    }
}
