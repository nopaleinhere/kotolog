package com.sedate.kotolog;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.File;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

public final class AnkiDroidBridge {
    public static final String ANKIDROID_PACKAGE = "com.ichi2.anki";
    public static final String PERMISSION_READ_WRITE_DATABASE =
        "com.ichi2.anki.permission.READ_WRITE_DATABASE";

    private static final Uri DECKS_URI = Uri.parse("content://com.ichi2.anki.flashcards/decks");
    private static final Uri MODELS_URI = Uri.parse("content://com.ichi2.anki.flashcards/models");
    private static final Uri NOTES_URI = Uri.parse("content://com.ichi2.anki.flashcards/notes");
    private static final Uri MEDIA_URI = Uri.parse("content://com.ichi2.anki.flashcards/media");
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    public interface ResultCallback {
        void onResult(boolean ok, String status, String message);
    }

    private AnkiDroidBridge() {}

    public static boolean isInstalled(Context context) {
        try {
            context.getPackageManager().getPackageInfo(ANKIDROID_PACKAGE, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        } catch (Throwable t) {
            return false;
        }
    }

    public static boolean hasPermission(Context context) {
        return ContextCompat.checkSelfPermission(context, PERMISSION_READ_WRITE_DATABASE)
            == PackageManager.PERMISSION_GRANTED;
    }

    public static boolean openAnkiDroid(Activity activity) {
        try {
            Intent launch = activity.getPackageManager().getLaunchIntentForPackage(ANKIDROID_PACKAGE);
            if (launch == null) {
                return false;
            }
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(launch);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    public static Locale mapLocale(String languageCode) {
        if (languageCode == null) return Locale.JAPAN;
        switch (languageCode.trim().toLowerCase(Locale.US)) {
            case "en":
                return Locale.US;
            case "ko":
                return Locale.KOREA;
            case "zh":
                return Locale.SIMPLIFIED_CHINESE;
            case "es":
                return new Locale("es", "ES");
            case "de":
                return Locale.GERMANY;
            case "fr":
                return Locale.FRANCE;
            case "ar":
                return new Locale("ar", "SA");
            case "ja":
            default:
                return Locale.JAPAN;
        }
    }

    private static String resolveEffectiveLanguageCode(String languageCode, String text) {
        String normalized = languageCode != null ? languageCode.trim().toLowerCase(Locale.US) : "ja";
        if (normalized.isEmpty()) normalized = "ja";
        if (text != null) {
            for (int i = 0; i < text.length(); i++) {
                char c = text.charAt(i);
                if ((c >= '\u3040' && c <= '\u30FF')) {
                    return "ja";
                }
                if ((c >= '\uAC00' && c <= '\uD7AF') || (c >= '\u1100' && c <= '\u11FF')) {
                    return "ko";
                }
                if (c >= '\u0600' && c <= '\u06FF') {
                    return "ar";
                }
            }
        }
        return normalized;
    }

    private static void applyVoiceProfile(TextToSpeech tts, String effectiveLang) {
        float rate;
        float pitch;
        switch (effectiveLang) {
            case "en":
                rate = 0.98f;
                pitch = 0.98f;
                break;
            case "ko":
                rate = 0.95f;
                pitch = 1.02f;
                break;
            case "zh":
                rate = 0.93f;
                pitch = 1.06f;
                break;
            case "es":
                rate = 0.97f;
                pitch = 1.00f;
                break;
            case "de":
                rate = 0.94f;
                pitch = 0.94f;
                break;
            case "fr":
                rate = 0.96f;
                pitch = 1.03f;
                break;
            case "ar":
                rate = 0.92f;
                pitch = 0.93f;
                break;
            case "ja":
            default:
                rate = 0.95f;
                pitch = 1.04f;
                break;
        }
        try {
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
        } catch (Throwable ignored) {
            // Keep default rate/pitch if engine rejects custom values
        }
    }

    private static boolean configureTtsForLanguage(
        TextToSpeech tts,
        String languageCode,
        String text
    ) {
        String effectiveLang = resolveEffectiveLanguageCode(languageCode, text);
        Locale targetLocale = mapLocale(effectiveLang);
        String targetLang = targetLocale.getLanguage();
        String targetCountry = targetLocale.getCountry();

        boolean voiceApplied = false;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices != null && !voices.isEmpty()) {
                Voice bestVoice = null;
                int bestScore = Integer.MIN_VALUE;
                for (Voice v : voices) {
                    if (v == null || v.getLocale() == null) continue;
                    String vLang = v.getLocale().getLanguage();
                    if (vLang == null || !vLang.equalsIgnoreCase(targetLang)) continue;
                    Set<String> features = v.getFeatures();
                    if (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
                        continue;
                    }
                    int score = 0;
                    String vCountry = v.getLocale().getCountry();
                    if (targetCountry != null && !targetCountry.isEmpty()
                        && vCountry != null && vCountry.equalsIgnoreCase(targetCountry)) {
                        score += 100;
                    }
                    if (!v.isNetworkConnectionRequired()) {
                        score += 30;
                    }
                    int quality = v.getQuality();
                    if (quality >= Voice.QUALITY_HIGH) {
                        score += 20;
                    } else if (quality >= Voice.QUALITY_NORMAL) {
                        score += 10;
                    }
                    String name = v.getName();
                    if (name != null && name.toLowerCase(Locale.US).contains(targetLang.toLowerCase(Locale.US))) {
                        score += 5;
                    }
                    if (score > bestScore) {
                        bestScore = score;
                        bestVoice = v;
                    }
                }
                if (bestVoice != null) {
                    int setRes = tts.setVoice(bestVoice);
                    if (setRes == TextToSpeech.SUCCESS) {
                        voiceApplied = true;
                    }
                }
            }
        } catch (Throwable ignored) {
            // Fall back to setLanguage below
        }

        if (!voiceApplied) {
            int langRes = tts.setLanguage(targetLocale);
            if (langRes == TextToSpeech.LANG_MISSING_DATA
                || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                Locale langOnly = new Locale(targetLang);
                int fallbackRes = tts.setLanguage(langOnly);
                if (fallbackRes == TextToSpeech.LANG_MISSING_DATA
                    || fallbackRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    return false;
                }
            }
        }

        applyVoiceProfile(tts, effectiveLang);
        return true;
    }

    public static void previewPronunciation(Context context, String text, String languageCode) {
        String safeText = text != null ? text.trim() : "";
        if (safeText.isEmpty()) return;
        Context appContext = context.getApplicationContext();

        MAIN_HANDLER.post(() -> {
            AtomicReference<TextToSpeech> ttsRef = new AtomicReference<>(null);
            TextToSpeech tts = new TextToSpeech(appContext, status -> {
                TextToSpeech instance = ttsRef.get();
                if (instance == null) return;
                if (status != TextToSpeech.SUCCESS) {
                    safeShutdown(instance);
                    return;
                }
                try {
                    if (!configureTtsForLanguage(instance, languageCode, safeText)) {
                        safeShutdown(instance);
                        return;
                    }
                    instance.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {}

                        @Override
                        public void onDone(String utteranceId) {
                            safeShutdown(instance);
                        }

                        @Override
                        public void onError(String utteranceId) {
                            safeShutdown(instance);
                        }
                    });
                    instance.speak(safeText, TextToSpeech.QUEUE_FLUSH, null, "kotolog_preview");
                } catch (Throwable t) {
                    safeShutdown(instance);
                }
            });
            ttsRef.set(tts);
        });
    }

    public static void addNote(
        Activity activity,
        String front,
        String back,
        String deckName,
        String tagsCsv,
        String languageCode,
        boolean includeAudio,
        String speechText,
        ResultCallback callback
    ) {
        String safeFront = front != null ? front.trim() : "";
        String safeBack = back != null ? back.trim() : "";
        String plainSpeech = speechText != null && !speechText.trim().isEmpty()
            ? speechText.trim()
            : safeFront.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim();
        String safeDeck = deckName != null && !deckName.trim().isEmpty()
            ? deckName.trim()
            : "KotoLog";
        String safeTags = tagsCsv != null ? tagsCsv.replace(",", " ").trim() : "kotolog";

        if (plainSpeech.isEmpty() || safeFront.isEmpty()) {
            MAIN_HANDLER.post(() -> callback.onResult(
                false,
                "invalid",
                "Isi kalimat atau kosakata pada bagian Depan terlebih dahulu."
            ));
            return;
        }

        if (!isInstalled(activity)) {
            MAIN_HANDLER.post(() -> {
                launchShareFallback(activity, plainSpeech, safeBack.replaceAll("<[^>]*>", " ").trim(), safeDeck);
                callback.onResult(
                    true,
                    "shared_fallback",
                    "AnkiDroid belum terpasang. Kartu dibuka lewat menu Bagikan."
                );
            });
            return;
        }

        if (!hasPermission(activity)) {
            MAIN_HANDLER.post(() -> callback.onResult(
                false,
                "permission_required",
                "Izinkan akses database AnkiDroid terlebih dahulu."
            ));
            return;
        }

        Context appContext = activity.getApplicationContext();
        EXECUTOR.execute(() -> {
            File tempAudio = null;
            boolean audioAttached = false;
            String frontField = safeFront;
            try {
                ContentResolver resolver = appContext.getContentResolver();

                String audioSlotHtml = "";
                if (includeAudio) {
                    tempAudio = synthesizeAudioFile(appContext, plainSpeech, languageCode);
                    if (tempAudio != null && tempAudio.exists() && tempAudio.length() > 0) {
                        String ankiMediaName = uploadMediaToAnki(appContext, resolver, tempAudio);
                        if (ankiMediaName != null && !ankiMediaName.isEmpty()) {
                            audioSlotHtml =
                                "<style>"
                                + ".ktl-audio{margin:16px auto 0 auto;text-align:center;}"
                                + ".ktl-audio a.replay-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;"
                                + "width:48px!important;height:48px!important;border-radius:999px!important;"
                                + "background:var(--ktl-accent-bg,rgba(56,189,248,0.14))!important;"
                                + "border:1.5px solid var(--ktl-accent-border,rgba(56,189,248,0.42))!important;"
                                + "box-shadow:0 4px 14px rgba(2,132,199,0.16)!important;text-decoration:none!important;"
                                + "padding:0!important;margin:0!important;box-sizing:border-box!important;transition:transform 0.12s ease!important;}"
                                + ".ktl-audio a.replay-button:active{transform:scale(0.93)!important;}"
                                + ".ktl-audio a.replay-button svg{width:22px!important;height:22px!important;display:block!important;margin:0 0 0 2px!important;}"
                                + ".ktl-audio a.replay-button svg circle{fill:transparent!important;stroke:none!important;}"
                                + ".ktl-audio a.replay-button svg path{fill:var(--ktl-accent,#0284c7)!important;stroke:none!important;}"
                                + ".nightMode .ktl-audio a.replay-button svg path{fill:var(--ktl-accent,#38bdf8)!important;}"
                                + "</style>"
                                + "<div class=\"ktl-audio\">[sound:" + ankiMediaName + "]</div>";
                            audioAttached = true;
                        }
                    }
                }
                if (safeFront.contains("<!--AUDIO_SLOT-->")) {
                    frontField = safeFront.replace("<!--AUDIO_SLOT-->", audioSlotHtml);
                } else if (!audioSlotHtml.isEmpty()) {
                    frontField = safeFront + audioSlotHtml;
                }

                long deckId = resolveOrCreateDeckId(resolver, safeDeck);
                long modelId = resolveBasicModelId(resolver);
                if (modelId <= 0) {
                    MAIN_HANDLER.post(() -> callback.onResult(
                        false,
                        "error",
                        "Model kartu Basic di AnkiDroid tidak ditemukan. Buka AnkiDroid sekali lalu coba lagi."
                    ));
                    return;
                }

                ContentValues values = new ContentValues();
                values.put("mid", modelId);
                values.put("flds", frontField + "\u001f" + safeBack);
                values.put("tags", safeTags);

                Uri noteUri = resolver.insert(NOTES_URI, values);
                if (noteUri == null) {
                    MAIN_HANDLER.post(() -> callback.onResult(
                        false,
                        "error",
                        "Gagal menyimpan kartu ke AnkiDroid."
                    ));
                    return;
                }

                if (deckId > 0) {
                    try {
                        long noteId = ContentUris.parseId(noteUri);
                        Uri cardsUri = Uri.withAppendedPath(noteUri, "cards");
                        try (Cursor c = resolver.query(cardsUri, new String[]{"ord"}, null, null, null)) {
                            if (c != null && c.moveToFirst()) {
                                int ord = c.getInt(0);
                                Uri cardUri = Uri.parse(
                                    "content://com.ichi2.anki.flashcards/notes/" + noteId + "/cards/" + ord
                                );
                                ContentValues cardValues = new ContentValues();
                                cardValues.put("deck_id", deckId);
                                resolver.update(cardUri, cardValues, null, null);
                            }
                        }
                    } catch (Throwable ignored) {
                        // Note is already inserted in default deck if card deck move fails
                    }
                }

                final boolean withAudio = audioAttached;
                MAIN_HANDLER.post(() -> callback.onResult(
                    true,
                    withAudio ? "added_with_audio" : "added",
                    withAudio
                        ? "Berhasil dikirim ke deck " + safeDeck + " beserta audio pengucapan!"
                        : "Berhasil dikirim ke deck " + safeDeck + "!"
                ));
            } catch (Throwable t) {
                MAIN_HANDLER.post(() -> {
                    launchShareFallback(activity, safeFront, safeBack, safeDeck);
                    callback.onResult(
                        true,
                        "shared_fallback",
                        "Akses langsung ke AnkiDroid dibatasi. Kartu dibuka lewat menu Bagikan."
                    );
                });
            } finally {
                if (tempAudio != null && tempAudio.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempAudio.delete();
                }
            }
        });
    }

    private static File synthesizeAudioFile(Context appContext, String text, String languageCode) {
        try {
            File dir = new File(appContext.getCacheDir(), "anki_audio");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            String baseName = "kotolog_" + System.currentTimeMillis() + ".wav";
            File output = new File(dir, baseName);

            CountDownLatch latch = new CountDownLatch(1);
            AtomicBoolean success = new AtomicBoolean(false);
            AtomicReference<TextToSpeech> ttsRef = new AtomicReference<>(null);

            MAIN_HANDLER.post(() -> {
                TextToSpeech tts = new TextToSpeech(appContext, status -> {
                    TextToSpeech instance = ttsRef.get();
                    if (status != TextToSpeech.SUCCESS || instance == null) {
                        safeShutdown(instance);
                        latch.countDown();
                        return;
                    }
                    try {
                        if (!configureTtsForLanguage(instance, languageCode, text)) {
                            safeShutdown(instance);
                            latch.countDown();
                            return;
                        }
                        String utteranceId = "kotolog_anki_" + System.currentTimeMillis();
                        instance.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override
                            public void onStart(String id) {}

                            @Override
                            public void onDone(String id) {
                                success.set(true);
                                safeShutdown(instance);
                                latch.countDown();
                            }

                            @Override
                            public void onError(String id) {
                                safeShutdown(instance);
                                latch.countDown();
                            }
                        });
                        int res = instance.synthesizeToFile(text, null, output, utteranceId);
                        if (res != TextToSpeech.SUCCESS) {
                            safeShutdown(instance);
                            latch.countDown();
                        }
                    } catch (Throwable t) {
                        safeShutdown(instance);
                        latch.countDown();
                    }
                });
                ttsRef.set(tts);
            });

            latch.await(4500, TimeUnit.MILLISECONDS);
            if (success.get() && output.exists() && output.length() > 0) {
                return output;
            }
            if (output.exists()) {
                //noinspection ResultOfMethodCallIgnored
                output.delete();
            }
            return null;
        } catch (Throwable t) {
            return null;
        }
    }

    private static String uploadMediaToAnki(
        Context appContext,
        ContentResolver resolver,
        File audioFile
    ) {
        try {
            String authority = appContext.getPackageName() + ".fileprovider";
            Uri fileUri = FileProvider.getUriForFile(appContext, authority, audioFile);
            appContext.grantUriPermission(
                ANKIDROID_PACKAGE,
                fileUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            );
            ContentValues cv = new ContentValues();
            cv.put("file_uri", fileUri.toString());
            cv.put("preferred_name", audioFile.getName());
            cv.put("mime_type", "audio");
            Uri inserted = resolver.insert(MEDIA_URI, cv);
            if (inserted != null) {
                String last = inserted.getLastPathSegment();
                if (last != null && !last.trim().isEmpty()) {
                    return last.trim();
                }
                return audioFile.getName();
            }
            return null;
        } catch (Throwable t) {
            return null;
        }
    }

    private static void safeShutdown(TextToSpeech tts) {
        if (tts != null) {
            try {
                tts.shutdown();
            } catch (Throwable ignored) {
                // Safe shutdown
            }
        }
    }

    private static long resolveOrCreateDeckId(ContentResolver resolver, String deckName) {
        try (Cursor c = resolver.query(DECKS_URI, new String[]{"deck_id", "deck_name"}, null, null, null)) {
            if (c != null) {
                int idIdx = c.getColumnIndex("deck_id");
                int nameIdx = c.getColumnIndex("deck_name");
                while (c.moveToNext()) {
                    if (nameIdx >= 0 && deckName.equalsIgnoreCase(c.getString(nameIdx))) {
                        return idIdx >= 0 ? c.getLong(idIdx) : 1L;
                    }
                }
            }
        } catch (Throwable ignored) {
            // Try creating deck below
        }

        try {
            ContentValues cv = new ContentValues();
            cv.put("deck_name", deckName);
            Uri inserted = resolver.insert(DECKS_URI, cv);
            if (inserted != null) {
                return ContentUris.parseId(inserted);
            }
        } catch (Throwable ignored) {
            // Fall back to default deck
        }
        return 1L;
    }

    private static long resolveBasicModelId(ContentResolver resolver) {
        long fallbackId = -1L;
        try (Cursor c = resolver.query(MODELS_URI, new String[]{"_id", "name", "field_names"}, null, null, null)) {
            if (c != null) {
                int idIdx = c.getColumnIndex("_id");
                int nameIdx = c.getColumnIndex("name");
                int fieldsIdx = c.getColumnIndex("field_names");
                while (c.moveToNext()) {
                    long id = idIdx >= 0 ? c.getLong(idIdx) : -1L;
                    if (id <= 0) continue;
                    if (fallbackId <= 0) fallbackId = id;
                    String name = nameIdx >= 0 && c.getString(nameIdx) != null
                        ? c.getString(nameIdx).toLowerCase(Locale.US)
                        : "";
                    String fields = fieldsIdx >= 0 && c.getString(fieldsIdx) != null
                        ? c.getString(fieldsIdx)
                        : "";
                    int fieldCount = fields.isEmpty() ? 0 : fields.split("\u001f").length;
                    if (name.contains("basic") && fieldCount >= 2) {
                        return id;
                    }
                }
            }
        } catch (Throwable ignored) {
            // Return fallback
        }
        return fallbackId;
    }

    private static void launchShareFallback(Activity activity, String front, String back, String deckName) {
        try {
            StringBuilder sb = new StringBuilder();
            sb.append(front);
            if (!back.isEmpty()) {
                sb.append("\n\n").append(back);
            }
            sb.append("\n\nDeck: ").append(deckName);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_SUBJECT, "KotoLog Flashcard — " + deckName);
            send.putExtra(Intent.EXTRA_TEXT, sb.toString());
            activity.startActivity(Intent.createChooser(send, "Bagikan Kartu Anki"));
        } catch (Throwable ignored) {
            // No share target available
        }
    }
}
