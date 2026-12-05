package app.wishlist2friends.feature.auth

import app.cash.turbine.test
import app.wishlist2friends.core.model.AppError
import app.wishlist2friends.core.testing.FakeSessionRepository
import app.wishlist2friends.core.testing.MainDispatcherRule
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
}
