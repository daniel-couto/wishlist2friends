package br.com.wish2friends.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import br.com.wish2friends.core.designsystem.errorMessage
import br.com.wish2friends.core.model.AppError
import kotlinx.serialization.Serializable

@Serializable
data object SignInRoute

fun NavGraphBuilder.authScreens(
    onCreateAccount: () -> Unit,
    onForgotPassword: () -> Unit,
    onTerms: () -> Unit,
    onPrivacy: () -> Unit,
) {
    composable<SignInRoute> {
        val context = LocalContext.current
        val viewModel: SignInViewModel = hiltViewModel()
        val state by viewModel.state.collectAsStateWithLifecycle()
        LifecycleResumeEffect(viewModel) {
            viewModel.loadGoogle()
            onPauseOrDispose { }
        }
        SignInScreen(
            state = state,
            onEmail = viewModel::onEmail,
            onPassword = viewModel::onPassword,
            onSubmit = viewModel::submit,
            onCreateAccount = onCreateAccount,
            onForgotPassword = onForgotPassword,
            google = {
                GoogleSection(
                    state = state,
                    onGoogle = { viewModel.continueWithGoogle { askGoogle(context, it) } },
                    onTerms = onTerms,
                    onPrivacy = onPrivacy,
                )
            },
        )
    }
}

@Composable
fun SignInScreen(
    state: SignInState,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onSubmit: () -> Unit,
    onCreateAccount: () -> Unit,
    onForgotPassword: () -> Unit,
    google: @Composable () -> Unit = {},
) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp, androidx.compose.ui.Alignment.CenterVertically),
    ) {
        Text(stringResource(R.string.auth_title), style = MaterialTheme.typography.headlineMedium)
        Text(stringResource(R.string.auth_subtitle), style = MaterialTheme.typography.bodyMedium)
        OutlinedTextField(
            value = state.email,
            onValueChange = onEmail,
            label = { Text(stringResource(R.string.auth_email)) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            modifier = Modifier.fillMaxWidth().testTag("email"),
        )
        OutlinedTextField(
            value = state.password,
            onValueChange = onPassword,
            label = { Text(stringResource(R.string.auth_password)) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            modifier = Modifier.fillMaxWidth().testTag("password"),
        )
        state.error?.let { error ->
            Text(
                if (error is AppError.Unauthorized) stringResource(R.string.auth_wrong_credentials) else errorMessage(error),
                color = MaterialTheme.colorScheme.error,
            )
        }
        Button(onClick = onSubmit, enabled = state.canSubmit, modifier = Modifier.fillMaxWidth().testTag("submit")) {
            Text(stringResource(if (state.submitting) R.string.auth_submitting else R.string.auth_submit))
        }
        if (state.googleClientId != null) google()
        TextButton(onClick = onForgotPassword) { Text(stringResource(R.string.auth_forgot)) }
        TextButton(onClick = onCreateAccount) { Text(stringResource(R.string.auth_create_account)) }
    }
}
