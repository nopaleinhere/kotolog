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
import androidx.core.content.ContextCompat;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class AnkiDroidBridge {
    public static final String ANKIDROID_PACKAGE = "com.ichi2.anki";
    public static final String PERMISSION_READ_WRITE_DATABASE =
        "com.ichi2.anki.permission.READ_WRITE_DATABASE";

    private static final Uri DECKS_URI = Uri.parse("content://com.ichi2.anki.flashcards/decks");
    private static final Uri MODELS_URI = Uri.parse("content://com.ichi2.anki.flashcards/models");
    private static final Uri NOTES_URI = Uri.parse("content://com.ichi2.anki.flashcards/notes");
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

    public static void addNote(
        Activity activity,
        String front,
        String back,
        String deckName,
        String tagsCsv,
        ResultCallback callback
    ) {
        String safeFront = front != null ? front.trim() : "";
        String safeBack = back != null ? back.trim() : "";
        String safeDeck = deckName != null && !deckName.trim().isEmpty()
            ? deckName.trim()
            : "KotoLog";
        String safeTags = tagsCsv != null ? tagsCsv.replace(",", " ").trim() : "kotolog";

        if (safeFront.isEmpty()) {
            MAIN_HANDLER.post(() -> callback.onResult(
                false,
                "invalid",
                "Isi kalimat atau kosakata pada bagian Depan terlebih dahulu."
            ));
            return;
        }

        if (!isInstalled(activity)) {
            MAIN_HANDLER.post(() -> {
                launchShareFallback(activity, safeFront, safeBack, safeDeck);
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
            try {
                ContentResolver resolver = appContext.getContentResolver();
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
                values.put("flds", safeFront + "\u001f" + safeBack);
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

                MAIN_HANDLER.post(() -> callback.onResult(
                    true,
                    "added",
                    "Berhasil dikirim ke deck " + safeDeck + "!"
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
            }
        });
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
                        ? c.getString(nameIdx).toLowerCase()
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
