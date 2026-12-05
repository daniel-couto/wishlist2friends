package app.wishlist2friends.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.wishlist2friends.core.data.repository.SessionRepository
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.model.toAppError
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SignInState(
    val email: String = "",
    val password: String = "",
    val submitting: Boolean = false,
    val error: AppError? = null,
) {
    val canSubmit: Boolean get() = !submitting && email.contains('@') && password.isNotEmpty()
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
        _state.update { it.copy(submitting = true, error = null) }
        viewModelScope.launch {
            val result = session.signIn(current.email, current.password)
            // On success the app leaves this screen because signedIn changes.
            _state.update { it.copy(submitting = false, error = result.exceptionOrNull()?.toAppError(), password = "") }
        }
    }
}
