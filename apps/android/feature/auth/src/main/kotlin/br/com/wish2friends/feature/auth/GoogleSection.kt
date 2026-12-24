package br.com.wish2friends.feature.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import br.com.wish2friends.core.designsystem.actionErrorMessage
import br.com.wish2friends.core.model.AppError

/** The Google button with the notice the website shows: the first sign-in creates the account. */
@Composable
internal fun GoogleSection(state: SignInState, onGoogle: () -> Unit, onTerms: () -> Unit, onPrivacy: () -> Unit) {
    Column(
        Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(stringResource(R.string.auth_or), style = MaterialTheme.typography.bodyMedium)
        OutlinedButton(onClick = onGoogle, enabled = !state.busy, modifier = Modifier.fillMaxWidth().testTag("google")) {
            Image(painterResource(R.drawable.auth_google_mark), contentDescription = null)
            Spacer(Modifier.width(12.dp))
            Text(stringResource(if (state.googlePending) R.string.auth_google_pending else R.string.auth_google))
        }
        state.googleError?.let { Text(googleErrorMessage(it), color = MaterialTheme.colorScheme.error) }
        Text(googleNotice(onTerms, onPrivacy), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun googleNotice(onTerms: () -> Unit, onPrivacy: () -> Unit): AnnotatedString {
    val link = TextLinkStyles(SpanStyle(color = MaterialTheme.colorScheme.primary, textDecoration = TextDecoration.Underline))
    val intro = stringResource(R.string.auth_google_notice)
    val terms = stringResource(R.string.auth_google_terms)
    val and = stringResource(R.string.auth_google_notice_and)
    val privacy = stringResource(R.string.auth_google_privacy)
    return buildAnnotatedString {
        append(intro)
        withLink(LinkAnnotation.Clickable("terms", link) { onTerms() }) { append(terms) }
        append(and)
        withLink(LinkAnnotation.Clickable("privacy", link) { onPrivacy() }) { append(privacy) }
        append(".")
    }
}

@Composable
private fun googleErrorMessage(error: AppError): String = when {
    error == AppError.Offline || error == AppError.RateLimited -> actionErrorMessage(error)
    error is AppError.Rejected && error.code == "account_not_linked" -> stringResource(R.string.auth_google_not_linked)
    error is AppError.Rejected && error.code == "EMAIL_NOT_VERIFIED" -> stringResource(R.string.auth_google_not_verified)
    else -> stringResource(R.string.auth_google_failed)
}
