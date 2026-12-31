package com.sedate.kotolog;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Locale;

public final class ShadowingAudioManager {
    private static final int SAMPLE_RATE = 16000;
    private static final int CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO;
    private static final int AUDIO_ENCODING = AudioFormat.ENCODING_PCM_16BIT;
    private static final int BYTES_PER_SECOND = SAMPLE_RATE * 2;

    public interface StatusListener {
        void onStatus(
            boolean hasMicPermission,
            boolean hasRecording,
            boolean isRecording,
            boolean isPlaying,
            int durationSeconds,
            String message,
            String transcript,
            boolean isTranscribing
        );
    }

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static AudioRecord audioRecord = null;
    private static Thread recordingThread = null;
    private static MediaPlayer player = null;
    private static SpeechRecognizer speechRecognizer = null;
    private static ParcelFileDescriptor audioSourcePfd = null;
    private static volatile boolean recording = false;
    private static boolean playing = false;
    private static boolean transcribing = false;
    private static String latestTranscript = "";
    private static String activeLanguageCode = "ja";

    private ShadowingAudioManager() {}

    public static boolean hasPermission(Context context) {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;
    }

    private static File getShadowingDir(Context context) {
        File dir = new File(context.getFilesDir(), "shadowing");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    private static File getPcmFile(Context context) {
        return new File(getShadowingDir(context), "latest_take.pcm");
    }

    private static File getTakeFile(Context context) {
        return new File(getShadowingDir(context), "latest_take.wav");
    }

    public static boolean hasRecording(Context context) {
        File f = getTakeFile(context);
        return f.exists() && f.length() > 44L;
    }

    public static int getRecordingDurationSeconds(Context context) {
        File f = getTakeFile(context);
        if (!f.exists() || f.length() <= 44L) {
            return 0;
        }
        long pcmBytes = Math.max(0L, f.length() - 44L);
        if (pcmBytes > 0L) {
            return Math.max(1, (int) Math.round((double) pcmBytes / BYTES_PER_SECOND));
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

    private static String mapBcp47(String languageCode) {
        if (languageCode == null) return "ja-JP";
        switch (languageCode.trim().toLowerCase(Locale.US)) {
            case "en":
                return "en-US";
            case "ko":
                return "ko-KR";
            case "zh":
                return "zh-CN";
            case "es":
                return "es-ES";
            case "de":
                return "de-DE";
            case "fr":
                return "fr-FR";
            case "ar":
                return "ar-SA";
            case "ja":
            default:
                return "ja-JP";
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
            message != null ? message : "",
            latestTranscript != null ? latestTranscript : "",
            transcribing
        );
    }

    public static void startRecording(
        Context context,
        String languageCode,
        StatusListener listener
    ) {
        if (!hasPermission(context)) {
            emitStatus(context, listener, "Izinkan mikrofon terlebih dahulu.");
            return;
        }
        cancelTranscription();
        stopPlayback(context, null);
        stopRecordingInternal();

        activeLanguageCode = (languageCode != null && !languageCode.trim().isEmpty())
            ? languageCode.trim().toLowerCase(Locale.US)
            : "ja";
        latestTranscript = "";
        transcribing = false;

        try {
            File pcmFile = getPcmFile(context);
            File wavFile = getTakeFile(context);
            if (pcmFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                pcmFile.delete();
            }
            if (wavFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                wavFile.delete();
            }

            int minBuffer = AudioRecord.getMinBufferSize(
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_ENCODING
            );
            int bufferSize = Math.max(minBuffer > 0 ? minBuffer * 2 : 4096, 4096);
            AudioRecord ar = new AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_ENCODING,
                bufferSize
            );
            if (ar.getState() != AudioRecord.STATE_INITIALIZED) {
                ar.release();
                emitStatus(context, listener, "Mikrofon tidak dapat diinisialisasi.");
                return;
            }

            audioRecord = ar;
            recording = true;
            ar.startRecording();

            final int readBufSize = bufferSize;
            final AudioRecord activeRecord = ar;
            recordingThread = new Thread(() -> {
                byte[] buffer = new byte[readBufSize];
                try (FileOutputStream fos = new FileOutputStream(pcmFile)) {
                    while (recording) {
                        int read = activeRecord.read(buffer, 0, buffer.length);
                        if (read > 0) {
                            fos.write(buffer, 0, read);
                        }
                    }
                    fos.flush();
                } catch (Throwable ignored) {
                    // Best-effort PCM capture
                }
            }, "ktl-shadowing-rec");
            recordingThread.start();

            emitStatus(context, listener, "Merekam suara...");
        } catch (Throwable t) {
            stopRecordingInternal();
            emitStatus(context, listener, "Gagal memulai rekaman audio.");
        }
    }

    public static void stopRecording(Context context, StatusListener listener) {
        if (!recording && audioRecord == null) {
            if (listener != null) {
                emitStatus(context, listener, "");
            }
            return;
        }

        stopRecordingInternal();

        File pcmFile = getPcmFile(context);
        File wavFile = getTakeFile(context);
        boolean wroteWav = false;
        if (pcmFile.exists() && pcmFile.length() > 0L) {
            wroteWav = writeWavFromPcm(pcmFile, wavFile);
        }

        if (!wroteWav) {
            transcribing = false;
            if (listener != null) {
                emitStatus(context, listener, "Rekaman terlalu pendek. Coba lagi.");
            }
            return;
        }

        boolean canTranscribe =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && SpeechRecognizer.isRecognitionAvailable(context);
        if (canTranscribe) {
            transcribing = true;
            if (listener != null) {
                emitStatus(context, listener, "Rekaman tersimpan. Memproses transkrip...");
            }
            startFileTranscription(context.getApplicationContext(), pcmFile, activeLanguageCode, listener);
        } else {
            transcribing = false;
            if (listener != null) {
                emitStatus(context, listener, "Rekaman tersimpan secara lokal.");
            }
        }
    }

    private static void stopRecordingInternal() {
        recording = false;
        AudioRecord ar = audioRecord;
        audioRecord = null;
        if (ar != null) {
            try {
                if (ar.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                    ar.stop();
                }
            } catch (Throwable ignored) {
                // Safe stop
            }
        }
        Thread t = recordingThread;
        recordingThread = null;
        if (t != null) {
            try {
                t.join(1200);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        if (ar != null) {
            try {
                ar.release();
            } catch (Throwable ignored) {
                // Safe release
            }
        }
    }

    private static boolean writeWavFromPcm(File pcmFile, File wavFile) {
        long pcmLen = pcmFile.length();
        if (pcmLen <= 0L) return false;
        long totalDataLen = pcmLen + 36L;
        long byteRate = BYTES_PER_SECOND;
        byte[] header = new byte[44];

        header[0] = 'R';
        header[1] = 'I';
        header[2] = 'F';
        header[3] = 'F';
        header[4] = (byte) (totalDataLen & 0xff);
        header[5] = (byte) ((totalDataLen >> 8) & 0xff);
        header[6] = (byte) ((totalDataLen >> 16) & 0xff);
        header[7] = (byte) ((totalDataLen >> 24) & 0xff);
        header[8] = 'W';
        header[9] = 'A';
        header[10] = 'V';
        header[11] = 'E';
        header[12] = 'f';
        header[13] = 'm';
        header[14] = 't';
        header[15] = ' ';
        header[16] = 16;
        header[17] = 0;
        header[18] = 0;
        header[19] = 0;
        header[20] = 1;
        header[21] = 0;
        header[22] = 1;
        header[23] = 0;
        header[24] = (byte) (SAMPLE_RATE & 0xff);
        header[25] = (byte) ((SAMPLE_RATE >> 8) & 0xff);
        header[26] = (byte) ((SAMPLE_RATE >> 16) & 0xff);
        header[27] = (byte) ((SAMPLE_RATE >> 24) & 0xff);
        header[28] = (byte) (byteRate & 0xff);
        header[29] = (byte) ((byteRate >> 8) & 0xff);
        header[30] = (byte) ((byteRate >> 16) & 0xff);
        header[31] = (byte) ((byteRate >> 24) & 0xff);
        header[32] = 2;
        header[33] = 0;
        header[34] = 16;
        header[35] = 0;
        header[36] = 'd';
        header[37] = 'a';
        header[38] = 't';
        header[39] = 'a';
        header[40] = (byte) (pcmLen & 0xff);
        header[41] = (byte) ((pcmLen >> 8) & 0xff);
        header[42] = (byte) ((pcmLen >> 16) & 0xff);
        header[43] = (byte) ((pcmLen >> 24) & 0xff);

        try (FileInputStream fis = new FileInputStream(pcmFile);
             FileOutputStream fos = new FileOutputStream(wavFile)) {
            fos.write(header, 0, 44);
            byte[] buf = new byte[4096];
            int len;
            while ((len = fis.read(buf)) != -1) {
                fos.write(buf, 0, len);
            }
            fos.flush();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private static void startFileTranscription(
        Context appContext,
        File pcmFile,
        String languageCode,
        StatusListener listener
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            transcribing = false;
            return;
        }
        MAIN_HANDLER.post(() -> {
            cancelTranscription();
            try {
                ParcelFileDescriptor pfd = ParcelFileDescriptor.open(
                    pcmFile,
                    ParcelFileDescriptor.MODE_READ_ONLY
                );
                audioSourcePfd = pfd;
                SpeechRecognizer sr = SpeechRecognizer.createSpeechRecognizer(appContext);
                speechRecognizer = sr;
                transcribing = true;

                sr.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {}

                    @Override
                    public void onBeginningOfSpeech() {}

                    @Override
                    public void onRmsChanged(float rmsdB) {}

                    @Override
                    public void onBufferReceived(byte[] buffer) {}

                    @Override
                    public void onEndOfSpeech() {}

                    @Override
                    public void onError(int error) {
                        transcribing = false;
                        cleanupRecognizer();
                        emitStatus(
                            appContext,
                            listener,
                            latestTranscript.isEmpty()
                                ? "Rekaman tersimpan secara lokal."
                                : "Transkrip suara siap dilihat."
                        );
                    }

                    @Override
                    public void onResults(Bundle results) {
                        String text = extractBestResult(results);
                        if (!text.isEmpty()) {
                            latestTranscript = text;
                        }
                        transcribing = false;
                        cleanupRecognizer();
                        emitStatus(
                            appContext,
                            listener,
                            latestTranscript.isEmpty()
                                ? "Rekaman tersimpan secara lokal."
                                : "Transkrip suara siap dilihat."
                        );
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {
                        String text = extractBestResult(partialResults);
                        if (!text.isEmpty()) {
                            latestTranscript = text;
                            emitStatus(appContext, listener, "Memproses transkrip suara...");
                        }
                    }

                    @Override
                    public void onEvent(int eventType, Bundle params) {}
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                );
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, mapBcp47(languageCode));
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, pfd);
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1);
                intent.putExtra(
                    RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING,
                    AudioFormat.ENCODING_PCM_16BIT
                );
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, SAMPLE_RATE);

                sr.startListening(intent);
            } catch (Throwable t) {
                transcribing = false;
                cleanupRecognizer();
                emitStatus(appContext, listener, "Rekaman tersimpan secara lokal.");
            }
        });
    }

    private static String extractBestResult(Bundle bundle) {
        if (bundle == null) return "";
        ArrayList<String> matches = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches != null && !matches.isEmpty() && matches.get(0) != null) {
            return matches.get(0).trim();
        }
        return "";
    }

    private static void cancelTranscription() {
        transcribing = false;
        cleanupRecognizer();
    }

    private static void cleanupRecognizer() {
        SpeechRecognizer sr = speechRecognizer;
        speechRecognizer = null;
        if (sr != null) {
            try {
                sr.cancel();
            } catch (Throwable ignored) {
                // Safe cancel
            }
            try {
                sr.destroy();
            } catch (Throwable ignored) {
                // Safe destroy
            }
        }
        ParcelFileDescriptor pfd = audioSourcePfd;
        audioSourcePfd = null;
        if (pfd != null) {
            try {
                pfd.close();
            } catch (Throwable ignored) {
                // Safe close
            }
        }
    }

    public static void playRecording(Context context, StatusListener listener) {
        playRecording(context, 1.0f, null, listener);
    }

    public static void playRecording(
        Context context,
        float speed,
        String fileName,
        StatusListener listener
    ) {
        if (recording) {
            stopRecordingInternal();
        }
        stopPlayback(context, null);
        File target = resolveTakeFile(context, fileName);
        if (target == null || !target.exists() || target.length() <= 44L) {
            emitStatus(context, listener, "Belum ada rekaman shadowing.");
            return;
        }
        float safeSpeed = Math.max(0.5f, Math.min(2.0f, speed));
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setDataSource(target.getAbsolutePath());
            mp.setOnCompletionListener(m -> {
                releasePlayer();
                emitStatus(context, listener, "Pemutaran selesai.");
            });
            mp.prepare();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && Math.abs(safeSpeed - 1.0f) > 0.01f) {
                try {
                    mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(safeSpeed));
                } catch (Throwable ignored) {
                    // Fallback to normal speed on unsupported devices
                }
            }
            mp.start();
            player = mp;
            playing = true;
            emitStatus(context, listener, "Memutar rekaman kamu...");
        } catch (Throwable t) {
            releasePlayer();
            emitStatus(context, listener, "Gagal memutar rekaman.");
        }
    }

    private static File resolveTakeFile(Context context, String fileName) {
        if (fileName == null || fileName.trim().isEmpty()) {
            return getTakeFile(context);
        }
        String safe = fileName.trim();
        if (!safe.matches("fav_[a-zA-Z0-9_-]+\\.wav")) {
            return null;
        }
        return new File(getShadowingDir(context), safe);
    }

    public static boolean saveFavoriteTake(Context context, String fileName) {
        File src = getTakeFile(context);
        File dst = resolveTakeFile(context, fileName);
        if (!src.exists() || src.length() <= 44L || dst == null) {
            return false;
        }
        try (FileInputStream in = new FileInputStream(src);
             FileOutputStream out = new FileOutputStream(dst)) {
            byte[] buf = new byte[4096];
            int len;
            while ((len = in.read(buf)) > 0) {
                out.write(buf, 0, len);
            }
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    public static boolean deleteFavoriteTake(Context context, String fileName) {
        File dst = resolveTakeFile(context, fileName);
        if (dst == null || !dst.exists()) {
            return false;
        }
        return dst.delete();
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
        cancelTranscription();
        stopPlayback(context, null);
        latestTranscript = "";
        File wav = getTakeFile(context);
        if (wav.exists()) {
            //noinspection ResultOfMethodCallIgnored
            wav.delete();
        }
        File pcm = getPcmFile(context);
        if (pcm.exists()) {
            //noinspection ResultOfMethodCallIgnored
            pcm.delete();
        }
        emitStatus(context, listener, "Rekaman dihapus.");
    }

    public static void release() {
        cancelTranscription();
        stopRecordingInternal();
        releasePlayer();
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
