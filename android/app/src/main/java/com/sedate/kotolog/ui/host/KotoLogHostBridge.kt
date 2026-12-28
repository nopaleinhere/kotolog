package com.sedate.kotolog.ui.host

import android.view.ViewGroup
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.viewinterop.AndroidView
import com.lynx.tasm.LynxView
import com.sedate.kotolog.security.DeviceIntegrityReport
import com.sedate.kotolog.ui.security.RootBlockedScreen
import com.sedate.kotolog.ui.theme.KotoLogColors
import com.sedate.kotolog.ui.theme.KotoLogComposeTheme

class KotoLogHostController(initialReport: DeviceIntegrityReport) {
    var statusBarColor by mutableStateOf(KotoLogColors.Background)
        private set
    var navBarColor by mutableStateOf(KotoLogColors.Surface)
        private set
    var integrityReport by mutableStateOf(initialReport)
        private set
    var devBypassed by mutableStateOf(false)
        private set

    fun updateSystemBarColors(statusColorArgb: Int, navColorArgb: Int) {
        statusBarColor = Color(statusColorArgb)
        navBarColor = Color(navColorArgb)
    }

    fun updateIntegrityReport(report: DeviceIntegrityReport) {
        integrityReport = report
        if (report.shouldBlock) {
            devBypassed = false
        }
    }

    internal fun allowDevBypass() {
        if (integrityReport.isDevEnvironment && !integrityReport.shouldBlock) {
            devBypassed = true
        }
    }
}

@Composable
fun KotoLogHostContent(
    lynxView: LynxView,
    controller: KotoLogHostController,
    onCloseApp: () -> Unit,
) {
    val density = LocalDensity.current
    val statusTopDp = with(density) { WindowInsets.statusBars.getTop(density).toDp() }
    val navBottomPx = WindowInsets.navigationBars.getBottom(density)
    val imeBottomPx = WindowInsets.ime.getBottom(density)
    val bottomInsetDp = with(density) { maxOf(navBottomPx, imeBottomPx).toDp() }

    val report = controller.integrityReport
    val showSecurityGate = report.isCompromised && (report.shouldBlock || !controller.devBypassed)

    Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize()) {
            Spacer(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(statusTopDp)
                    .background(controller.statusBarColor),
            )
            AndroidView(
                factory = {
                    (lynxView.parent as? ViewGroup)?.removeView(lynxView)
                    lynxView
                },
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
            )
            Spacer(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(bottomInsetDp)
                    .background(controller.navBarColor),
            )
        }

        AnimatedVisibility(
            visible = showSecurityGate,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            RootBlockedScreen(
                report = report,
                onDevBypass = { controller.allowDevBypass() },
                onCloseApp = onCloseApp,
            )
        }
    }
}

object KotoLogHostBridge {
    @JvmStatic
    fun attachComposeHost(
        activity: AppCompatActivity,
        lynxView: LynxView,
        initialReport: DeviceIntegrityReport,
        onCloseApp: Runnable,
    ): KotoLogHostController {
        val controller = KotoLogHostController(initialReport)
        val composeView = ComposeView(activity).apply {
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)
            setContent {
                KotoLogComposeTheme {
                    KotoLogHostContent(
                        lynxView = lynxView,
                        controller = controller,
                        onCloseApp = { onCloseApp.run() },
                    )
                }
            }
        }
        activity.setContentView(composeView)
        return controller
    }
}
