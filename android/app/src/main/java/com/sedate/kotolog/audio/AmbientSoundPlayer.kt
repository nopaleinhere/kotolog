package com.sedate.kotolog.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.Random
import kotlin.concurrent.thread
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Lightweight procedural ambient soundscape engine for Focus Mode (KTL-032).
 * Generates soft rain, gentle cafe murmur, or warm brown noise without bundling large audio assets.
 */
object AmbientSoundPlayer {
    private const val SAMPLE_RATE = 22050
    private const val CHUNK_SAMPLES = 2048

    @Volatile
    private var playing = false

    @Volatile
    private var currentType = "off"

    @Volatile
    private var currentVolume = 0.5f

    private var workerThread: Thread? = null

    @Synchronized
    fun start(soundType: String?, volume: Float) {
        val normalized = when (soundType?.trim()?.lowercase()) {
            "rain", "cafe", "brown" -> soundType.trim().lowercase()
            else -> "off"
        }
        currentVolume = max(0f, min(1f, volume))
        if (normalized == "off" || currentVolume <= 0.001f) {
            stop()
            return
        }
        val alreadySame = playing && currentType == normalized && workerThread?.isAlive == true
        currentType = normalized
        if (alreadySame) {
            return
        }
        stop()
        currentType = normalized
        playing = true
        workerThread = thread(start = true, isDaemon = true, name = "kotolog-ambient") {
            runLoop(normalized)
        }
    }

    @Synchronized
    fun stop() {
        playing = false
        currentType = "off"
        val t = workerThread
        workerThread = null
        if (t != null && t !== Thread.currentThread()) {
            try {
                t.interrupt()
                t.join(120)
            } catch (_: InterruptedException) {
                // Ignore
            }
        }
    }

    private fun runLoop(mode: String) {
        var track: AudioTrack? = null
        try {
            val minBuf = AudioTrack.getMinBufferSize(
                SAMPLE_RATE,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            ).coerceAtLeast(CHUNK_SAMPLES * 2)

            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build()
            val format = AudioFormat.Builder()
                .setSampleRate(SAMPLE_RATE)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build()

            track = AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(minBuf * 2)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()

            track.play()

            val rng = Random()
            val pcm = ShortArray(CHUNK_SAMPLES)
            var brown = 0.0
            var rainLp = 0.0
            var cafeLp1 = 0.0
            var cafeLp2 = 0.0
            var phase = 0.0

            while (playing && !Thread.currentThread().isInterrupted) {
                val vol = currentVolume
                for (i in 0 until CHUNK_SAMPLES) {
                    val white = rng.nextDouble() * 2.0 - 1.0
                    val sample = when (mode) {
                        "brown" -> {
                            brown = (brown + 0.025 * white) / 1.025
                            brown * 3.1
                        }
                        "rain" -> {
                            rainLp = rainLp + 0.18 * (white - rainLp)
                            val shimmer = 0.06 * white
                            val drop = if (rng.nextInt(1800) == 0) (rng.nextDouble() - 0.5) * 0.5 else 0.0
                            (rainLp * 0.95 + shimmer + drop) * 0.85
                        }
                        else -> { // cafe murmur
                            cafeLp1 = cafeLp1 + 0.06 * (white - cafeLp1)
                            cafeLp2 = cafeLp2 + 0.015 * (cafeLp1 - cafeLp2)
                            phase += 0.00022
                            val swell = 0.65 + 0.35 * sin(phase) * cos(phase * 0.37)
                            (cafeLp2 * 4.2 * swell + cafeLp1 * 0.45) * 0.72
                        }
                    }
                    val scaled = (sample * vol * 16000.0).toInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                    pcm[i] = scaled.toShort()
                }
                val written = track.write(pcm, 0, pcm.size)
                if (written < 0) break
            }
        } catch (_: Throwable) {
            // Best-effort ambient audio playback
        } finally {
            try {
                track?.stop()
            } catch (_: Exception) {
                // Ignore
            }
            try {
                track?.release()
            } catch (_: Exception) {
                // Ignore
            }
        }
    }
}
