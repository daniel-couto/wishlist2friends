package app.wishlist2friends.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Same tokens as the web app (apps/web/src/app/globals.css), so both clients read as one product.
private val Accent = Color(0xFFB4235A)
private val AccentDark = Color(0xFFF472A6)

private val LightColors = lightColorScheme(
    primary = Accent,
    onPrimary = Color.White,
    secondary = Color(0xFF57534E),
    background = Color(0xFFFBFAF8),
    surface = Color.White,
)

private val DarkColors = darkColorScheme(
    primary = AccentDark,
    onPrimary = Color(0xFF1C1917),
    secondary = Color(0xFFB8B2AD),
    background = Color(0xFF141210),
    surface = Color(0xFF1F1C1A),
)

@Composable
fun W2fTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = if (darkTheme) DarkColors else LightColors, content = content)
}
