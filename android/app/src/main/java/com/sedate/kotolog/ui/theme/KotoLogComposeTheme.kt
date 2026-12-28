package com.sedate.kotolog.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object KotoLogColors {
    val Background = Color(0xFF0B0F17)
    val Surface = Color(0xFF131A26)
    val SurfaceBorder = Color(0xFF243044)
    val Primary = Color(0xFF38BDF8)
    val OnPrimary = Color(0xFF081018)
    val TextPrimary = Color(0xFFF8FAFC)
    val TextSecondary = Color(0xFF94A3B8)
    val Error = Color(0xFFF87171)
    val ErrorContainer = Color(0xFF2A1418)
    val ErrorBorder = Color(0xFF5C262E)
    val Warning = Color(0xFFFBBF24)
    val Emerald = Color(0xFF34D399)
}

private val KotoLogDarkColorScheme = darkColorScheme(
    primary = KotoLogColors.Primary,
    onPrimary = KotoLogColors.OnPrimary,
    background = KotoLogColors.Background,
    onBackground = KotoLogColors.TextPrimary,
    surface = KotoLogColors.Surface,
    onSurface = KotoLogColors.TextPrimary,
    error = KotoLogColors.Error,
    onError = KotoLogColors.TextPrimary,
    errorContainer = KotoLogColors.ErrorContainer,
)

@Composable
fun KotoLogComposeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KotoLogDarkColorScheme,
        content = content,
    )
}
