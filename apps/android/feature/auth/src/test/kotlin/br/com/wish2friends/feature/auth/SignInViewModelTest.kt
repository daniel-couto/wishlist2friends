package br.com.wish2friends.feature.auth

import app.cash.turbine.test
import br.com.wish2friends.core.model.AppError
import br.com.wish2friends.core.testing.FakeSessionRepository
import br.com.wish2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class SignInViewModelTest {
    @get:Rule
    val main = MainDispatcherRule()

    private val session = FakeSessionRepository()

    @Test
    fun `cannot submit without an e-mail and a password`() {
        val viewModel = SignInViewModel(session)
        assertFalse(viewModel.state.value.canSubmit)
        viewModel.onEmail("ana@example.com")
        assertFalse(viewModel.state.value.canSubmit)
        viewModel.onPassword("secret")
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `signs in and clears the password`() = runTest {
        val viewModel = SignInViewModel(session)
        viewModel.onEmail(" ana@example.com ")
        viewModel.onPassword("secret")
        viewModel.submit()

        assertTrue(session.signedIn.value)
        assertEquals("ana@example.com", session.lastEmail)
        assertEquals("", viewModel.state.value.password)
    }

    @Test
    fun `shows the error when the API refuses`() = runTest {
        session.failWith = AppError.Unauthorized
        val viewModel = SignInViewModel(session)
        viewModel.onEmail("ana@example.com")
        viewModel.onPassword("wrong")

        viewModel.state.test {
            assertEquals(null, awaitItem().error)
            viewModel.submit()
            // Unconfined dispatcher: submitting and the result can arrive in one emission.
            val last = expectMostRecentItem()
            assertEquals(AppError.Unauthorized, last.error)
            assertFalse(last.submitting)
        }
    }

    @Test
    fun `offers Google only when the server does`() {
        val viewModel = SignInViewModel(session)
        viewModel.loadGoogle()
        assertNull(viewModel.state.value.googleClientId)

        session.clientId = "web-client"
        viewModel.loadGoogle()
        assertEquals("web-client", viewModel.state.value.googleClientId)
    }

    @Test
    fun `sends the token from Google with the nonce of that request`() {
        val viewModel = withGoogle()
        lateinit var asked: GoogleRequest
        viewModel.continueWithGoogle {
            asked = it
            GoogleAnswer.Token("id-token")
        }

        assertEquals("web-client", asked.clientId)
        assertEquals(listOf("id-token" to asked.nonce), session.googleTokens)
        assertTrue(session.signedIn.value)
        assertFalse(viewModel.state.value.busy)
    }

    @Test
    fun `each attempt has its own nonce`() {
        val viewModel = withGoogle()
        val nonces = mutableListOf<String>()
        repeat(2) {
            viewModel.continueWithGoogle { request ->
                nonces += request.nonce
                GoogleAnswer.Cancelled
            }
        }
        assertEquals(2, nonces.toSet().size)
        assertTrue(nonces.all { it.length >= 32 })
    }

    @Test
    fun `closing the account chooser is not an error`() {
        val viewModel = withGoogle()
        viewModel.continueWithGoogle { GoogleAnswer.Cancelled }
        assertNull(viewModel.state.value.googleError)
        assertFalse(viewModel.state.value.busy)
        assertTrue(session.googleTokens.isEmpty())
    }

    @Test
    fun `shows why the server refused the Google account`() {
        val viewModel = withGoogle()
        val refused = AppError.Rejected("account_not_linked", null)
        session.failWith = refused
        viewModel.continueWithGoogle { GoogleAnswer.Token("id-token") }
        assertEquals(refused, viewModel.state.value.googleError)
        assertFalse(session.signedIn.value)
    }

    private fun withGoogle(): SignInViewModel {
        session.clientId = "web-client"
        return SignInViewModel(session).also { it.loadGoogle() }
    }
}
