package com.sedate.kotolog.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.Random
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Lightweight procedural ambient soundscape engine for Focus Mode (KTL-032).
 * Generates soft Lo-Fi jazz chords + beat, rain, gentle cafe murmur, or warm brown noise
 * without bundling large audio assets.
 */
object AmbientSoundPlayer {
    private const val SAMPLE_RATE = 22050
    private const val CHUNK_SAMPLES = 2048

    // Classic 4-bar Lo-Fi progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (frequencies in Hz)
    private val LOFI_CHORDS = arrayOf(
        doubleArrayOf(174.61, 220.00, 261.63, 329.63), // Fmaj7
        doubleArrayOf(164.81, 196.00, 246.94, 293.66), // Em7
        doubleArrayOf(146.83, 174.61, 220.00, 261.63), // Dm7
        doubleArrayOf(130.81, 164.81, 196.00, 246.94)  // Cmaj7
    )
    private val LOFI_BASS = doubleArrayOf(87.31, 82.41, 73.42, 65.41)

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
            "lofi", "rain", "cafe", "brown" -> soundType.trim().lowercase()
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

            // Lo-Fi state (~74 BPM -> 0.8108s per beat, 4 beats per bar = 3.2432s)
            val beatSec = 60.0 / 74.0
            val barSec = beatSec * 4.0
            var sampleIndex = 0L
            var lofiLp = 0.0
            var hatHp = 0.0

            while (playing && !Thread.currentThread().isInterrupted) {
                val vol = currentVolume
                for (i in 0 until CHUNK_SAMPLES) {
                    val white = rng.nextDouble() * 2.0 - 1.0
                    val sample = when (mode) {
                        "lofi" -> {
                            val t = sampleIndex.toDouble() / SAMPLE_RATE.toDouble()
                            sampleIndex += 1L
                            val barIndex = ((t / barSec).toInt()) % LOFI_CHORDS.size
                            val barPos = t % barSec
                            val beatPos = t % beatSec
                            val beatNum = (barPos / beatSec).toInt()

                            // Warm Rhodes electric piano chord pad (gentle wow/vibrato + soft attack/decay)
                            val chord = LOFI_CHORDS[barIndex]
                            val chordEnv = (1.0 - exp(-barPos * 14.0)) * exp(-barPos * 0.55)
                            val wobble = 1.0 + 0.0022 * sin(2.0 * PI * 0.8 * t)
                            var keys = 0.0
                            for (n in chord.indices) {
                                val f = chord[n] * wobble
                                val tone = sin(2.0 * PI * f * t) +
                                    0.24 * sin(2.0 * PI * (f * 2.0) * t) * exp(-barPos * 1.4) +
                                    0.08 * sin(2.0 * PI * (f * 3.0) * t) * exp(-barPos * 2.5)
                                keys += tone
                            }
                            keys *= (0.20 * chordEnv)

                            // Soft sub-bass following root note
                            val bassFreq = LOFI_BASS[barIndex]
                            val bassEnv = (1.0 - exp(-barPos * 22.0)) * exp(-barPos * 0.9)
                            val bass = sin(2.0 * PI * bassFreq * t) * 0.28 * bassEnv

                            // Muted Lo-Fi kick on beats 0 and 2
                            var kick = 0.0
                            if (beatNum == 0 || beatNum == 2) {
                                val kickFreq = 52.0 + 95.0 * exp(-beatPos * 28.0)
                                kick = sin(2.0 * PI * kickFreq * beatPos) * exp(-beatPos * 10.5) * 0.36
                            }

                            // Soft brush snare on beats 1 and 3
                            var snare = 0.0
                            if (beatNum == 1 || beatNum == 3) {
                                val snareEnv = exp(-beatPos * 26.0)
                                snare = (white * 0.55 + sin(2.0 * PI * 185.0 * beatPos) * 0.25) * snareEnv * 0.14
                            }

                            // Subtle dusty vinyl warmth & occasional crackle
                            val hiss = white * 0.012
                            val pop = if (rng.nextInt(4800) == 0) (rng.nextDouble() - 0.5) * 0.14 else 0.0
                            val hatEnv = exp(-(beatPos % (beatSec * 0.5)) * 45.0)
                            hatHp = white - lofiLp
                            val hat = hatHp * hatEnv * 0.032

                            val raw = keys + bass + kick + snare + hat + hiss + pop
                            lofiLp += 0.24 * (raw - lofiLp)
                            lofiLp * 1.15
                        }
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
