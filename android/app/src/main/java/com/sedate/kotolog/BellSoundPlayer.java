package com.sedate.kotolog;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import org.json.JSONObject;

public final class BellSoundPlayer {
    private BellSoundPlayer() {}

    public static boolean isTimerSoundEnabled(Context context) {
        if (context == null) {
            return true;
        }
        try {
            String raw = context.getApplicationContext()
                .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw == null || raw.isEmpty()) {
                return true;
            }
            JSONObject root = new JSONObject(raw);
            JSONObject settings = root.optJSONObject("settings");
            if (settings != null && settings.has("timerSoundEnabled")) {
                return settings.optBoolean("timerSoundEnabled", true);
            }
        } catch (Exception ignored) {
            // Default to enabled when persisted settings cannot be parsed
        }
        return true;
    }

    public static void playIfEnabled(Context context, boolean doubleStrike) {
        if (isTimerSoundEnabled(context)) {
            play(context, doubleStrike);
        }
    }

    public static void play(Context context, boolean doubleStrike) {
        if (context == null) {
            return;
        }
        try {
            AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            if (am == null || am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) {
                return;
            }
            Thread audioThread = new Thread(() -> playCkringBell(doubleStrike), "kotolog-bell");
            audioThread.setDaemon(true);
            audioThread.start();
        } catch (RuntimeException ignored) {
            // Ignore if audio service is unavailable
        }
    }

    private static void playCkringBell(boolean doubleStrike) {
        final int sampleRate = 44100;
        final int durationMs = doubleStrike ? 950 : 650;
        final int totalSamples = (sampleRate * durationMs) / 1000;
        final double[] strikeStartsSec =
            doubleStrike ? new double[] { 0.0, 0.24 } : new double[] { 0.0 };
        final double[] freqs = new double[] { 2349.32, 4698.63, 6480.0, 9200.0 };
        final double[] amps = new double[] { 0.58, 0.28, 0.14, 0.09 };
        final double[] decays = new double[] { 5.2, 8.5, 13.0, 26.0 };

        double[] mix = new double[totalSamples];
        double maxAbs = 0.0;
        for (int i = 0; i < totalSamples; i++) {
            double t = (double) i / sampleRate;
            double value = 0.0;
            for (double startSec : strikeStartsSec) {
                double dt = t - startSec;
                if (dt < 0.0) continue;
                double attack = dt < 0.0015 ? (dt / 0.0015) : 1.0;
                double strike = 0.0;
                for (int h = 0; h < freqs.length; h++) {
                    strike += amps[h] * Math.exp(-decays[h] * dt) * Math.sin(2.0 * Math.PI * freqs[h] * dt);
                }
                value += attack * strike;
            }
            int tailStart = totalSamples - (sampleRate * 25) / 1000;
            if (i > tailStart) {
                value *= Math.max(0.0, (double) (totalSamples - i) / (totalSamples - tailStart));
            }
            mix[i] = value;
            double absVal = Math.abs(value);
            if (absVal > maxAbs) maxAbs = absVal;
        }

        short[] pcm = new short[totalSamples];
        double norm = maxAbs > 0.0001 ? (30000.0 / maxAbs) : 0.0;
        for (int i = 0; i < totalSamples; i++) {
            int s = (int) Math.round(mix[i] * norm);
            if (s > Short.MAX_VALUE) s = Short.MAX_VALUE;
            if (s < Short.MIN_VALUE) s = Short.MIN_VALUE;
            pcm[i] = (short) s;
        }

        AudioTrack track = null;
        try {
            int bufferBytes = pcm.length * 2;
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            AudioFormat format = new AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
            track = new AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufferBytes)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build();
            track.write(pcm, 0, pcm.length);
            track.play();
            Thread.sleep(durationMs + 120L);
        } catch (Throwable ignored) {
            // Ignore playback failure on restricted audio hardware
        } finally {
            if (track != null) {
                try {
                    track.stop();
                } catch (Exception ignored) {
                    // Ignore stop errors
                }
                try {
                    track.release();
                } catch (Exception ignored) {
                    // Ignore release errors
                }
            }
        }
    }
}
