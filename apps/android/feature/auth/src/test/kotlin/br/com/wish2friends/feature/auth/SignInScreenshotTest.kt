package br.com.wish2friends.feature.auth

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import br.com.wish2friends.core.designsystem.W2fTheme
import br.com.wish2friends.core.model.AppError
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class SignInScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun offersGoogleWhenTheServerDoes() {
        var clicks = 0
        val state = SignInState(googleClientId = "web-client", googleError = AppError.Rejected("account_not_linked", null))
        compose.setContent { W2fTheme(darkTheme = false) { Screen(state) { clicks++ } } }
        compose.onNodeWithTag("google").performClick()
        assertEquals(1, clicks)
        compose.onRoot().captureRoboImage("src/test/screenshots/sign_in_google.png")
    }

    @Test
    fun hidesGoogleWhenTheServerDoesNotOfferIt() {
        compose.setContent { W2fTheme(darkTheme = false) { Screen(SignInState()) {} } }
        compose.onNodeWithTag("google").assertDoesNotExist()
    }

    @Composable
    private fun Screen(state: SignInState, onGoogle: () -> Unit) {
        SignInScreen(
            state = state,
            onEmail = {},
            onPassword = {},
            onSubmit = {},
            onCreateAccount = {},
            onForgotPassword = {},
            google = { GoogleSection(state = state, onGoogle = onGoogle, onTerms = {}, onPrivacy = {}) },
        )
    }
}
