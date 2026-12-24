package br.com.wish2friends.feature.auth

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import java.security.SecureRandom
import java.util.Base64

/** [nonce] goes inside the token, so the server can tell that it was made for this attempt. */
data class GoogleRequest(val clientId: String, val nonce: String)

sealed interface GoogleAnswer {
    data class Token(val idToken: String) : GoogleAnswer

    data object Cancelled : GoogleAnswer

    data object Failed : GoogleAnswer
}

private const val NONCE_BYTES = 32

internal fun newNonce(): String {
    val bytes = ByteArray(NONCE_BYTES).also(SecureRandom()::nextBytes)
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
}

/** Shows Google's account chooser through Credential Manager. [context] must be the activity's. */
internal suspend fun askGoogle(context: Context, request: GoogleRequest): GoogleAnswer {
    val option = GetSignInWithGoogleOption.Builder(request.clientId).setNonce(request.nonce).build()
    return try {
        val credential = CredentialManager.create(context)
            .getCredential(context, GetCredentialRequest.Builder().addCredentialOption(option).build())
            .credential
        if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            GoogleAnswer.Token(GoogleIdTokenCredential.createFrom(credential.data).idToken)
        } else {
            GoogleAnswer.Failed
        }
    } catch (_: GetCredentialCancellationException) {
        GoogleAnswer.Cancelled
    } catch (_: GetCredentialException) {
        GoogleAnswer.Failed
    } catch (_: GoogleIdTokenParsingException) {
        GoogleAnswer.Failed
    }
}
