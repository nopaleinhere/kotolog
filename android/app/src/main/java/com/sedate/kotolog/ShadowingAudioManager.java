package com.sedate.kotolog;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.os.Build;
import androidx.core.content.ContextCompat;
import java.io.File;

public final class ShadowingAudioManager {
    public interface StatusListener {
        void onStatus(
            boolean hasMicPermission,
            boolean hasRecording,
            boolean isRecording,
            boolean isPlaying,
            int durationSeconds,
            String message
        );
    }

    private static MediaRecorder recorder = null;
    private static MediaPlayer player = null;
    private static boolean recording = false;
    private static boolean playing = false;

    private ShadowingAudioManager() {}

    public static boolean hasPermission(Context context) {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;
    }

    private static File getTakeFile(Context context) {
        File dir = new File(context.getFilesDir(), "shadowing");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return new File(dir, "latest_take.m4a");
    }

    public static boolean hasRecording(Context context) {
        File f = getTakeFile(context);
        return f.exists() && f.length() > 0;
    }

    public static int getRecordingDurationSeconds(Context context) {
        File f = getTakeFile(context);
        if (!f.exists() || f.length() == 0) {
            return 0;
        }
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(f.getAbsolutePath());
            String raw = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            if (raw != null) {
                long ms = Long.parseLong(raw);
                if (ms > 0L) {
                    return Math.max(1, (int) Math.round(ms / 1000.0));
                }
            }
            return 1;
        } catch (Throwable t) {
            return 1;
        } finally {
            try {
                retriever.release();
            } catch (Throwable ignored) {
                // Safe release
            }
        }
    }

    public static void emitStatus(Context context, StatusListener listener, String message) {
        if (listener == null) return;
        int durationSec = 0;
        if (playing && player != null) {
            try {
                int ms = player.getDuration();
                if (ms > 0) {
                    durationSec = Math.max(1, (int) Math.round(ms / 1000.0));
                }
            } catch (Throwable ignored) {
                durationSec = 0;
            }
        }
        if (durationSec <= 0 && !recording) {
            durationSec = getRecordingDurationSeconds(context);
        }
        listener.onStatus(
            hasPermission(context),
            hasRecording(context),
            recording,
            playing,
            durationSec,
            message != null ? message : ""
        );
    }

    public static void startRecording(Context context, StatusListener listener) {
        if (!hasPermission(context)) {
            emitStatus(context, listener, "Izinkan mikrofon terlebih dahulu.");
            return;
        }
        stopPlayback(context, null);
        stopRecording(context, null);
        try {
            File target = getTakeFile(context);
            if (target.exists()) {
                //noinspection ResultOfMethodCallIgnored
                target.delete();
            }
            MediaRecorder r = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                ? new MediaRecorder(context)
                : new MediaRecorder();
            r.setAudioSource(MediaRecorder.AudioSource.MIC);
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            r.setAudioEncodingBitRate(96000);
            r.setAudioSamplingRate(44100);
            r.setOutputFile(target.getAbsolutePath());
            r.prepare();
            r.start();
            recorder = r;
            recording = true;
            emitStatus(context, listener, "Merekam suara...");
        } catch (Throwable t) {
            releaseRecorder();
            emitStatus(context, listener, "Gagal memulai rekaman audio.");
        }
    }

    public static void stopRecording(Context context, StatusListener listener) {
        if (recorder != null) {
            try {
                recorder.stop();
            } catch (Throwable ignored) {
                // Short recordings may throw RuntimeException on stop
            }
            releaseRecorder();
            if (listener != null) {
                emitStatus(context, listener, "Rekaman tersimpan secara lokal.");
            }
        } else if (listener != null) {
            emitStatus(context, listener, "");
        }
    }

    public static void playRecording(Context context, StatusListener listener) {
        stopRecording(context, null);
        stopPlayback(context, null);
        File target = getTakeFile(context);
        if (!target.exists() || target.length() == 0) {
            emitStatus(context, listener, "Belum ada rekaman shadowing.");
            return;
        }
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setDataSource(target.getAbsolutePath());
            mp.setOnCompletionListener(m -> {
                releasePlayer();
                emitStatus(context, listener, "Pemutaran selesai.");
            });
            mp.prepare();
            mp.start();
            player = mp;
            playing = true;
            emitStatus(context, listener, "Memutar rekaman kamu...");
        } catch (Throwable t) {
            releasePlayer();
            emitStatus(context, listener, "Gagal memutar rekaman.");
        }
    }

    public static void stopPlayback(Context context, StatusListener listener) {
        if (player != null) {
            try {
                if (player.isPlaying()) {
                    player.stop();
                }
            } catch (Throwable ignored) {
                // Safe stop
            }
            releasePlayer();
            if (listener != null) {
                emitStatus(context, listener, "Pemutaran dihentikan.");
            }
        } else if (listener != null) {
            emitStatus(context, listener, "");
        }
    }

    public static void deleteRecording(Context context, StatusListener listener) {
        stopPlayback(context, null);
        File target = getTakeFile(context);
        if (target.exists()) {
            //noinspection ResultOfMethodCallIgnored
            target.delete();
        }
        emitStatus(context, listener, "Rekaman dihapus.");
    }

    public static void release() {
        releaseRecorder();
        releasePlayer();
    }

    private static void releaseRecorder() {
        if (recorder != null) {
            try {
                recorder.release();
            } catch (Throwable ignored) {
                // Ignore release error
            }
            recorder = null;
        }
        recording = false;
    }

    private static void releasePlayer() {
        if (player != null) {
            try {
                player.release();
            } catch (Throwable ignored) {
                // Ignore release error
            }
            player = null;
        }
        playing = false;
    }
}
