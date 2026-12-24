package br.com.wish2friends.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import br.com.wish2friends.core.data.repository.SessionRepository
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SignInState(
    val email: String = "",
    val password: String = "",
    val submitting: Boolean = false,
    val error: AppError? = null,
    /** Null hides the Google button. */
    val googleClientId: String? = null,
    val googlePending: Boolean = false,
    val googleError: AppError? = null,
) {
    val busy: Boolean get() = submitting || googlePending
    val canSubmit: Boolean get() = !busy && email.contains('@') && password.isNotEmpty()
}

@HiltViewModel
class SignInViewModel @Inject constructor(private val session: SessionRepository) : ViewModel() {
    private val _state = MutableStateFlow(SignInState())
    val state: StateFlow<SignInState> = _state.asStateFlow()

    fun onEmail(value: String) = _state.update { it.copy(email = value.trim(), error = null) }

    fun onPassword(value: String) = _state.update { it.copy(password = value, error = null) }

    fun submit() {
        val current = _state.value
        if (!current.canSubmit) return
        _state.update { it.copy(submitting = true, error = null, googleError = null) }
        viewModelScope.launch {
            val result = session.signIn(current.email, current.password)
            // On success the app leaves this screen because signedIn changes.
            _state.update { it.copy(submitting = false, error = result.exceptionOrNull()?.toAppError(), password = "") }
        }
    }

    /** Asks the server whether to offer Google; called again when the app comes back, until it gets an answer. */
    fun loadGoogle() {
        if (_state.value.googleClientId != null) return
        viewModelScope.launch {
            session.googleClientId().onSuccess { id -> _state.update { it.copy(googleClientId = id) } }
        }
    }

    /** [askGoogle] shows Google's account chooser; it needs the activity, so the screen provides it. */
    fun continueWithGoogle(askGoogle: suspend (GoogleRequest) -> GoogleAnswer) {
        val current = _state.value
        val clientId = current.googleClientId
        if (clientId == null || current.busy) return
        _state.update { it.copy(googlePending = true, error = null, googleError = null) }
        viewModelScope.launch {
            val request = GoogleRequest(clientId, newNonce())
            val error = when (val answer = askGoogle(request)) {
                is GoogleAnswer.Token -> session.signInWithGoogle(answer.idToken, request.nonce).exceptionOrNull()?.toAppError()
                GoogleAnswer.Cancelled -> null
                GoogleAnswer.Failed -> AppError.Unexpected(null)
            }
            _state.update { it.copy(googlePending = false, googleError = error) }
        }
    }
}
