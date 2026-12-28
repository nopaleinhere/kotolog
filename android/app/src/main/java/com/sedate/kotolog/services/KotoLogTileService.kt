package com.sedate.kotolog.services

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.sedate.kotolog.MainActivity
import com.sedate.kotolog.R
import com.sedate.kotolog.TimerForegroundService
import java.util.Locale

/**
 * Quick Settings Tile for launching KotoLog or jumping straight into an active immersion timer.
 */
class KotoLogTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        syncTileState()
    }

    override fun onClick() {
        super.onClick()
        TimerForegroundService.hydrateStaticStateFromPrefs(this)
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            if (!TimerForegroundService.isTimerActive()) {
                action = MainActivity.ACTION_SHORTCUT_START_TIMER
            }
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP,
            )
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val pi = PendingIntent.getActivity(
                this,
                REQUEST_CODE_TILE,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            startActivityAndCollapse(pi)
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(launchIntent)
        }
    }

    private fun syncTileState() {
        val tile = qsTile ?: return
        TimerForegroundService.hydrateStaticStateFromPrefs(this)

        tile.icon = Icon.createWithResource(this, R.drawable.ic_stat_timer)
        tile.label = "KotoLog"

        if (TimerForegroundService.isTimerActive()) {
            val isRunning = TimerForegroundService.isTimerRunning()
            val elapsed = TimerForegroundService.getCurrentLiveElapsedSeconds()
            val isCountdown = TimerForegroundService.isCountdownMode()
            val target = TimerForegroundService.getLiveCountdownTargetSeconds()
            val displaySec = if (isCountdown && target > 0) {
                (target - elapsed).coerceAtLeast(0)
            } else {
                elapsed
            }
            val formatted = formatSeconds(displaySec)
            tile.state = if (isRunning) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = if (isRunning) "Berjalan • $formatted" else "Dijeda • $formatted"
            }
        } else {
            tile.state = Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = "Mulai Timer"
            }
        }
        tile.updateTile()
    }

    private fun formatSeconds(totalSeconds: Int): String {
        val safe = totalSeconds.coerceAtLeast(0)
        val hours = safe / 3600
        val minutes = (safe % 3600) / 60
        val seconds = safe % 60
        return if (hours > 0) {
            String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds)
        } else {
            String.format(Locale.US, "%02d:%02d", minutes, seconds)
        }
    }

    companion object {
        private const val REQUEST_CODE_TILE = 2001

        @JvmStatic
        fun requestTileUpdate(context: Context?) {
            if (context == null) return
            try {
                val appContext = context.applicationContext
                requestListeningState(
                    appContext,
                    ComponentName(appContext, KotoLogTileService::class.java),
                )
            } catch (_: Exception) {
                // Ignore if system refuses tile listening request
            }
        }
    }
}
