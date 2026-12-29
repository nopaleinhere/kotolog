package com.sedate.kotolog.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import com.sedate.kotolog.R
import kotlin.math.max
import kotlin.math.min

/**
 * Plays real recorded external ambient audio resources bundled in `res/raw/`
 * using Android [MediaPlayer] with seamless looping and smooth volume control.
 */
object AmbientSoundPlayer {
    private var mediaPlayer: MediaPlayer? = null
    private var currentType: String = "off"

    @Synchronized
    fun start(context: Context, soundType: String?, volume: Float) {
        val normalized = when (soundType?.trim()?.lowercase()) {
            "lofi", "rain", "cafe", "brown" -> soundType.trim().lowercase()
            else -> "off"
        }
        val clampedVol = max(0f, min(1f, volume))
        if (normalized == "off" || clampedVol <= 0.001f) {
            stop()
            return
        }

        val existing = mediaPlayer
        if (existing != null && currentType == normalized) {
            try {
                existing.setVolume(clampedVol, clampedVol)
                if (!existing.isPlaying) {
                    existing.start()
                }
                return
            } catch (_: IllegalStateException) {
                stop()
            }
        }

        val resId = when (normalized) {
            "lofi" -> R.raw.ambient_lofi
            "rain" -> R.raw.ambient_rain
            "cafe" -> R.raw.ambient_cafe
            "brown" -> R.raw.ambient_brown
            else -> return
        }

        stop()
        try {
            val afd = context.applicationContext.resources.openRawResourceFd(resId) ?: return
            val player = MediaPlayer()
            player.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )
            afd.use {
                player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
            }
            player.isLooping = true
            player.setVolume(clampedVol, clampedVol)
            player.prepare()
            player.start()
            mediaPlayer = player
            currentType = normalized
        } catch (_: Throwable) {
            stop()
        }
    }

    @Synchronized
    fun stop() {
        currentType = "off"
        val player = mediaPlayer
        mediaPlayer = null
        if (player != null) {
            try {
                if (player.isPlaying) {
                    player.stop()
                }
            } catch (_: Exception) {
                // Ignore stop errors
            }
            try {
                player.release()
            } catch (_: Exception) {
                // Ignore release errors
            }
        }
    }
}
