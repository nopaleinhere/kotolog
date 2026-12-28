package com.sedate.kotolog;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public class DailyReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "kotolog_daily_reminder_v2";
    public static final String CHANNEL_ID_RANDOM = "kotolog_random_nudge_v1";
    private static final String LEGACY_CHANNEL_ID = "kotolog_daily_reminder_v1";

    public static final int NOTIFICATION_ID = 1002;
    public static final int NOTIFICATION_ID_NUDGE = 1003;
    public static final String ACTION_DAILY_REMINDER = "com.sedate.kotolog.action.DAILY_REMINDER";
    public static final String ACTION_RANDOM_NUDGE = "com.sedate.kotolog.action.RANDOM_NUDGE";

    private static final int REQUEST_CODE = 1002;
    private static final int REQUEST_CODE_NUDGE = 1003;
    private static final int REQUEST_CODE_START_TIMER = 1004;

    private static final String PREF_RECENT_NUDGE_KEYS = "kotolog_recent_nudge_keys";
    private static final String PREF_APP_OPEN_TIMESTAMPS = "kotolog_app_open_ts";
    private static final String PREF_DAILY_CLOSING_IDX = "kotolog_daily_closing_idx";
    private static final int MAX_RECENT_NUDGE_KEYS = 5;
    private static final int MAX_APP_OPEN_TIMESTAMPS = 40;
    private static final long APP_OPEN_THROTTLE_MS = 10L * 60L * 1000L;
    private static final long SEVEN_DAYS_MS = 7L * 24L * 60L * 60L * 1000L;

    // Concise, casual random nudges grouped by local time-of-day
    private static final String[][] MORNING_NUDGES = new String[][] {
        { "Pagi Produktif!", "Otak masih segar — cocok banget buat 10 menit active listening atau baca berita." },
        { "Audio Pagi Sambil Siap-siap", "Putar podcast bahasa targetmu saat sarapan atau perjalanan pagi ini." },
        { "Mulai Hari dengan 1 Klip", "Cuma 5 menit di pagi hari bisa bikin momentum belajarmu lancar seharian." },
        { "Cek Review Anki Pagi Ini", "Bersihin antrean kartu SRS pagi-pagi bikin sisa harimu lebih ringan." },
        { "Morning Micro-Immersion!", "Baca 1 artikel pendek atau postingan native sebelum aktivitas utama dimulai." },
        { "Pemanasan Telinga Pagi", "Dengarkan 1 video pendek bahasa target untuk membangunkan fokus bahasamu." },
        { "Jaga Ritme dari Pagi", "Catat 1 sesi singkat pagi ini biar target harianmu langsung punya start keren." },
        { "3 Kalimat Pagi Hari", "Ucapkan rencana hari ini dalam bahasa targetmu sambil minum kopi atau teh." }
    };

    private static final String[][] MIDDAY_NUDGES = new String[][] {
        { "Break Siang? Imersi Bentar!", "Sambil istirahat makan, tonton 1 klip YouTube singkat bahasa target yuk." },
        { "Review Cepat Jam Siang", "5 menit review kartu atau Bank Kalimat cukup untuk menyegarkan ingatan." },
        { "Rehat Tanpa Scroll Kosong", "Ganti feed biasa dengan komentar atau meme native di bahasa targetmu." },
        { "Micro-Session Tengah Hari", "Dengerin 1 segmen podcast sambil santai sebelum lanjut aktivitas siang." },
        { "Cari 1 Kalimat Keren", "Temukan 1 frasa baru di jam istirahat lalu simpan ke Bank Kalimat." },
        { "Refresh Otak dengan Bahasa", "Baca 1 halaman manga atau cerita pendek untuk jeda yang produktif." },
        { "Jeda 10 Menit Produktif", "Tutup mata sebentar dan nikmati audio santai dalam bahasa targetmu." },
        { "Cek Misi Dunia Nyata!", "Siapa tahu ada 1 misi ringan yang bisa langsung selesai di jam istirahat ini." }
    };

    private static final String[][] AFTERNOON_NUDGES = new String[][] {
        { "Sore yang Pas Buat Shadowing", "Latih intonasi dan pelafalan 1 take singkat di Shadowing Voice Lab." },
        { "Waktunya Nonton Tanpa Sub!", "Buka anime, drama, atau YouTube favoritmu dan catat sesinya di KotoLog." },
        { "Telinga Sudah Siap?", "Sore adalah waktu bagus untuk mengulang materi atau mendengarkan dialog cepat." },
        { "Lanjutkan Seri di Pustaka", "Buka Pustaka Konten dan lanjutkan episode terakhir dengan 1-tap Mulai Timer." },
        { "Konsolidasi Sore Hari", "Buka 3–5 frasa di Bank Kalimat lalu dengarkan pengucapan TTS-nya." },
        { "Uji Pemahaman Sore Ini", "Coba dengarkan 1 klip native tanpa pause dan ukur berapa persen yang paham." },
        { "Audio Pasif Sore Santai", "Putar audiobook atau podcast favorit sambil beres-beres atau olahraga sore." },
        { "Satu Sesi Menuju Target!", "Tambahkan 15 menit sekarang agar target harian & mingguanmu makin dekat." }
    };

    private static final String[][] EVENING_NUDGES = new String[][] {
        { "Sesi Malam yang Tenang", "Sebelum istirahat, tutup hari dengan 10–15 menit imersi santai." },
        { "Waktunya Extensive Immersion", "Nikmati anime, drama, atau buku favoritmu tanpa tekanan sebelum tidur." },
        { "Jangan Biarkan Hari Ini Kosong", "Catat 1 sesi singkat sekarang biar heatmap tahunanmu tetap berwarna." },
        { "Review Malam Penguat Memori", "Tinjau sebentar kosakata baru hari ini — otak menguncinya saat kamu tidur." },
        { "Tulis 2 Kalimat Refleksi", "Ceritakan momen terbaik hari ini dalam bahasa target di catatan atau jurnal." },
        { "Dengar Audiobook Sambil Rebahan", "Telinga tetap kerja walau badan santai. Mulai timer passive listening sekarang!" },
        { "Tutup Hari dengan Streak Aman", "Tinggal 1 sesi pendek untuk memastikan streak belajarmu tetap menyala." },
        { "Chill & Input Malam", "Pilih konten ringan yang kamu suka dan nikmati bahasanya secara alami." }
    };

    private static final String[][] GENERAL_NUDGES = new String[][] {
        { "Jaga Streakmu Hari Ini!", "Cuma butuh beberapa menit imersi supaya streak kamu tetap menyala." },
        { "5 Menit Aja Cukup!", "Dengerin 1 klip pendek atau baca beberapa paragraf sekarang yuk." },
        { "Ada Kalimat Menarik Hari Ini?", "Simpan kosakata atau kalimat i+1 ke Bank Kalimat sebelum lupa." },
        { "Yuk Review Deck Anki!", "Sudah cek kartu hasil sentence mining kamu di AnkiDroid hari ini?" },
        { "Konsistensi > Sempurna", "Sedikit setiap hari jauh lebih ampuh daripada marathon sekali seminggu." },
        { "Target Mingguan Memanggil", "Satu sesi kecil sekarang bisa langsung mendekatkan target mingguanmu." },
        { "Mode Fokus Siap Dipakai", "Nyalakan Mode Fokus di KotoLog biar sesi membaca atau listening makin dalam." },
        { "Cek Pace Predictor Kamu", "Penasaran kapan target belajarmu tercapai? Yuk tambah progres hari ini." },
        { "Baca 1 Halaman Manga / Artikel", "Nggak harus tamat hari ini — cukup 1 halaman untuk jaga momentum." },
        { "Momentum Adalah Kunci", "Kamu udah mulai perjalanan ini dengan keren. Jangan sampai kendur hari ini!" },
        { "Kumpul Kata Baru", "Setiap kata baru yang kamu catat hari ini adalah investasi buat bulan depan." },
        { "Waktunya Input Seru!", "Belajar bahasa nggak harus kaku — tonton sesuatu yang kamu suka dan catat." },
        { "Latih Intonasi Sejenak", "Ucapkan keras 3 kalimat favoritmu hari ini agar lidah makin terbiasa." },
        { "Pahami 1 Lagu Favorit", "Dengarkan 1 lagu sambil mengikuti lirik aslinya — seru dan tetap efektif." },
        { "Micro-Immersion Time!", "Tonton 1 video pendek bahasa target dan rasakan berapa persen yang kamu paham." },
        { "Ubah 5 Pikiran Spontan", "Coba ucapkan apa yang sedang kamu pikirkan sekarang dalam bahasa targetmu." }
    };

    private static final String[] DAILY_CLOSING_LINES = new String[] {
        "Sedikit setiap hari membangun kefasihan jangka panjang.",
        "Konsistensi hari ini adalah hadiah untuk dirimu bulan depan.",
        "Nikmati prosesnya — pilih konten yang paling kamu suka.",
        "Satu sesi singkat jauh lebih baik daripada hari yang kosong.",
        "Momentum yang sudah kamu bangun layak untuk terus dijaga."
    };

    private static final Random RANDOM = new Random();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) {
            return;
        }
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            scheduleFromState(context);
            return;
        }
        if (ACTION_DAILY_REMINDER.equals(action)) {
            scheduleFromState(context);
            if (!hasLoggedToday(context)) {
                showDailyReminderNotification(context, false);
            }
            return;
        }
        if (ACTION_RANDOM_NUDGE.equals(action)) {
            scheduleFromState(context);
            if (!hasLoggedToday(context)) {
                showRandomNudgeNotification(context);
            }
        }
    }

    /**
     * Records app open timestamps (throttled to 1 entry per 10 minutes) so random nudge
     * scheduling adapts to the user's real activity rhythm in their local timezone.
     */
    public static void recordAppOpen(Context context) {
        if (context == null) {
            return;
        }
        try {
            SharedPreferences prefs = context.getApplicationContext()
                .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE);
            long now = System.currentTimeMillis();
            JSONArray arr = readJsonArrayPref(prefs, PREF_APP_OPEN_TIMESTAMPS);
            if (arr.length() > 0) {
                long lastTs = arr.optLong(arr.length() - 1, 0L);
                if (now - lastTs < APP_OPEN_THROTTLE_MS) {
                    return;
                }
            }
            arr.put(now);
            JSONArray trimmed = new JSONArray();
            int start = Math.max(0, arr.length() - MAX_APP_OPEN_TIMESTAMPS);
            for (int i = start; i < arr.length(); i++) {
                long ts = arr.optLong(i, 0L);
                if (ts > 0L) {
                    trimmed.put(ts);
                }
            }
            prefs.edit().putString(PREF_APP_OPEN_TIMESTAMPS, trimmed.toString()).apply();
        } catch (Exception ignored) {
            // Best-effort behavioral telemetry (local only)
        }
    }

    private static JSONArray readJsonArrayPref(SharedPreferences prefs, String key) {
        try {
            String raw = prefs.getString(key, "[]");
            if (raw != null && !raw.isEmpty()) {
                return new JSONArray(raw);
            }
        } catch (Exception ignored) {
            // Return empty array on parse issue
        }
        return new JSONArray();
    }

    private static PendingIntent buildPendingIntent(Context context) {
        Intent intent = new Intent(context.getApplicationContext(), DailyReminderReceiver.class)
            .setAction(ACTION_DAILY_REMINDER);
        return PendingIntent.getBroadcast(
            context.getApplicationContext(),
            REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent buildNudgePendingIntent(Context context) {
        Intent intent = new Intent(context.getApplicationContext(), DailyReminderReceiver.class)
            .setAction(ACTION_RANDOM_NUDGE);
        return PendingIntent.getBroadcast(
            context.getApplicationContext(),
            REQUEST_CODE_NUDGE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static JSONObject readPersistedState(Context context) {
        try {
            String raw = context.getApplicationContext()
                .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw != null && !raw.isEmpty()) {
                return new JSONObject(raw);
            }
        } catch (Exception ignored) {
            // Return null if state is missing or malformed
        }
        return null;
    }

    private static TimeZone getLocalTimeZone() {
        return TimeZone.getDefault();
    }

    private static Calendar localCalendar(long timeMs) {
        Calendar cal = Calendar.getInstance(getLocalTimeZone(), Locale.getDefault());
        cal.setTimeInMillis(timeMs);
        return cal;
    }

    private static String getLanguageLabel(String code) {
        if ("ja".equals(code)) return "Jepang";
        if ("en".equals(code)) return "Inggris";
        if ("ko".equals(code)) return "Korea";
        if ("zh".equals(code)) return "Mandarin";
        if ("de".equals(code)) return "Jerman";
        if ("fr".equals(code)) return "Prancis";
        if ("es".equals(code)) return "Spanyol";
        if ("id".equals(code)) return "Indonesia";
        return "Bahasa Target";
    }

    /**
     * Human circadian cognitive & spaced language-acquisition weights per local hour (0..23).
     * Sleep window (22:00 - 07:29) is excluded (weight 0).
     */
    private static double getLearningScienceHourWeight(int hour) {
        if (hour < 8 || hour >= 22) return 0.0;
        if (hour >= 8 && hour <= 10) return 1.40; // Morning prefrontal alertness peak
        if (hour == 11) return 1.00;
        if (hour >= 12 && hour <= 13) return 1.15; // Midday micro-immersion / SRS review
        if (hour >= 14 && hour <= 15) return 0.65; // Post-lunch circadian dip
        if (hour >= 16 && hour <= 18) return 1.30; // Late afternoon consolidation & shadowing
        if (hour >= 19 && hour <= 21) return 1.45; // Evening extensive immersion & pre-sleep lock-in
        return 0.80;
    }

    /**
     * Computes a smoothed 24-hour user activity histogram combining local app opens
     * and logged immersion session timestamps (converted to the user's current local timezone).
     */
    private static double[] buildUserHourHistogram(Context appContext, JSONObject state) {
        double[] raw = new double[24];
        SharedPreferences prefs = appContext.getSharedPreferences(
            KotoLogNavigationModule.PREFS_NAME,
            Context.MODE_PRIVATE
        );

        JSONArray opens = readJsonArrayPref(prefs, PREF_APP_OPEN_TIMESTAMPS);
        for (int i = 0; i < opens.length(); i++) {
            long ts = opens.optLong(i, 0L);
            if (ts > 0L) {
                Calendar c = localCalendar(ts);
                raw[c.get(Calendar.HOUR_OF_DAY)] += 1.0;
            }
        }

        if (state != null) {
            JSONArray logs = state.optJSONArray("logs");
            if (logs != null) {
                int limit = Math.min(logs.length(), 60);
                for (int i = logs.length() - limit; i < logs.length(); i++) {
                    JSONObject entry = logs.optJSONObject(i);
                    if (entry == null) continue;
                    String createdAt = entry.optString("createdAt", "");
                    long parsedMs = parseIsoTimestampMs(createdAt);
                    if (parsedMs > 0L) {
                        Calendar c = localCalendar(parsedMs);
                        raw[c.get(Calendar.HOUR_OF_DAY)] += 1.5; // Slightly higher weight for real study sessions
                    }
                }
            }
        }

        // Smooth across adjacent hours (h-1, h, h+1)
        double[] smoothed = new double[24];
        for (int h = 0; h < 24; h++) {
            double prev = raw[(h + 23) % 24] * 0.25;
            double curr = raw[h] * 0.50;
            double next = raw[(h + 1) % 24] * 0.25;
            smoothed[h] = prev + curr + next;
        }
        return smoothed;
    }

    private static long parseIsoTimestampMs(String iso) {
        if (iso == null || iso.isEmpty()) return 0L;
        String[] patterns = new String[] {
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'"
        };
        for (String pattern : patterns) {
            try {
                SimpleDateFormat sdf = new SimpleDateFormat(pattern, Locale.US);
                sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
                Date d = sdf.parse(iso);
                if (d != null) return d.getTime();
            } catch (Exception ignored) {
                // Try next pattern
            }
        }
        return 0L;
    }

    private static int countRecentAppOpens(Context appContext, long nowMs) {
        SharedPreferences prefs = appContext.getSharedPreferences(
            KotoLogNavigationModule.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        JSONArray opens = readJsonArrayPref(prefs, PREF_APP_OPEN_TIMESTAMPS);
        int count = 0;
        long cutoff = nowMs - SEVEN_DAYS_MS;
        for (int i = 0; i < opens.length(); i++) {
            if (opens.optLong(i, 0L) >= cutoff) {
                count++;
            }
        }
        return count;
    }

    private static int countRecentActiveDays(JSONObject state, int endOfDayHour, long nowMs) {
        if (state == null) return 0;
        JSONArray logs = state.optJSONArray("logs");
        if (logs == null) return 0;
        Set<String> validKeys = new HashSet<>();
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setTimeZone(getLocalTimeZone());
        for (int d = 0; d < 7; d++) {
            Calendar cal = localCalendar(nowMs);
            cal.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
            cal.add(Calendar.DAY_OF_YEAR, -d);
            validKeys.add(fmt.format(cal.getTime()));
        }
        Set<String> hitDays = new HashSet<>();
        for (int i = 0; i < logs.length(); i++) {
            JSONObject entry = logs.optJSONObject(i);
            if (entry == null) continue;
            String dk = entry.optString("dateKey", "");
            if (validKeys.contains(dk)) {
                hitDays.add(dk);
            }
        }
        return hitDays.size();
    }

    private static String[] pickContextualRandomNudge(Context context) {
        Calendar cal = localCalendar(System.currentTimeMillis());
        int hour = cal.get(Calendar.HOUR_OF_DAY);

        String bucketName;
        String[][] primaryPool;
        if (hour >= 7 && hour < 11) {
            bucketName = "m";
            primaryPool = MORNING_NUDGES;
        } else if (hour >= 11 && hour < 15) {
            bucketName = "d";
            primaryPool = MIDDAY_NUDGES;
        } else if (hour >= 15 && hour < 18) {
            bucketName = "a";
            primaryPool = AFTERNOON_NUDGES;
        } else {
            bucketName = "e";
            primaryPool = EVENING_NUDGES;
        }

        List<String> keys = new ArrayList<>();
        List<String[]> messages = new ArrayList<>();
        for (int i = 0; i < primaryPool.length; i++) {
            keys.add(bucketName + i);
            messages.add(primaryPool[i]);
        }
        // Mix in general pool so content feels fresh across weeks
        for (int i = 0; i < GENERAL_NUDGES.length; i++) {
            keys.add("g" + i);
            messages.add(GENERAL_NUDGES[i]);
        }

        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE);
        JSONArray recent = readJsonArrayPref(prefs, PREF_RECENT_NUDGE_KEYS);
        Set<String> recentSet = new HashSet<>();
        for (int i = 0; i < recent.length(); i++) {
            recentSet.add(recent.optString(i, ""));
        }

        List<Integer> candidates = new ArrayList<>();
        for (int i = 0; i < keys.size(); i++) {
            if (!recentSet.contains(keys.get(i))) {
                candidates.add(i);
            }
        }
        int chosenIdx = candidates.isEmpty()
            ? RANDOM.nextInt(messages.size())
            : candidates.get(RANDOM.nextInt(candidates.size()));

        JSONArray nextRecent = new JSONArray();
        nextRecent.put(keys.get(chosenIdx));
        for (int i = 0; i < recent.length() && nextRecent.length() < MAX_RECENT_NUDGE_KEYS; i++) {
            String k = recent.optString(i, "");
            if (!k.isEmpty() && !k.equals(keys.get(chosenIdx))) {
                nextRecent.put(k);
            }
        }
        prefs.edit().putString(PREF_RECENT_NUDGE_KEYS, nextRecent.toString()).apply();

        return messages.get(chosenIdx);
    }

    private static String pickDailyClosingLine(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE);
        int prev = prefs.getInt(PREF_DAILY_CLOSING_IDX, -1);
        int next = (prev + 1) % DAILY_CLOSING_LINES.length;
        prefs.edit().putInt(PREF_DAILY_CLOSING_IDX, next).apply();
        return DAILY_CLOSING_LINES[next];
    }

    private static void scheduleAlarmAt(AlarmManager alarmManager, long triggerAtMs, PendingIntent pi) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
        } catch (SecurityException ignored) {
            try {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } catch (Exception ignoredAgain) {
                // Ignore if OS blocks alarm scheduling
            }
        }
    }

    private static void scheduleRandomNudge(
        Context appContext,
        AlarmManager alarmManager,
        JSONObject state,
        int endOfDayHour,
        int mainHour,
        int mainMinute
    ) {
        PendingIntent nudgePi = buildNudgePendingIntent(appContext);
        long now = System.currentTimeMillis();

        int activeDays7d = countRecentActiveDays(state, endOfDayHour, now);
        int appOpens7d = countRecentAppOpens(appContext, now);

        // Adaptive interval based on how active the user already is:
        // - High activity (>=5 active days or >=14 opens): lighter cadence (10–18h)
        // - Medium activity (2–4 active days or 5–13 opens): balanced cadence (6–12h)
        // - Low activity (0–1 active days and <5 opens): supportive cadence (4–8h)
        int minDelayHours;
        int maxDelayHours;
        if (activeDays7d >= 5 || appOpens7d >= 14) {
            minDelayHours = 10;
            maxDelayHours = 18;
        } else if (activeDays7d >= 2 || appOpens7d >= 5) {
            minDelayHours = 6;
            maxDelayHours = 12;
        } else {
            minDelayHours = 4;
            maxDelayHours = 8;
        }

        double[] userHist = buildUserHourHistogram(appContext, state);
        double maxUser = 0.0;
        for (double v : userHist) {
            if (v > maxUser) maxUser = v;
        }

        int mainMinuteOfDay = mainHour * 60 + mainMinute;
        List<Long> candidateTimes = new ArrayList<>();
        List<Double> candidateWeights = new ArrayList<>();

        Calendar cursor = localCalendar(now + minDelayHours * 3600_000L);
        cursor.set(Calendar.MINUTE, 0);
        cursor.set(Calendar.SECOND, 0);
        cursor.set(Calendar.MILLISECOND, 0);
        long windowEnd = now + maxDelayHours * 3600_000L + 6L * 3600_000L; // allow spilling past sleep hours

        while (cursor.getTimeInMillis() <= windowEnd) {
            int hour = cursor.get(Calendar.HOUR_OF_DAY);
            double scienceWeight = getLearningScienceHourWeight(hour);
            if (scienceWeight > 0.0) {
                int minute = RANDOM.nextInt(56);
                Calendar candidate = localCalendar(cursor.getTimeInMillis());
                candidate.set(Calendar.MINUTE, minute);
                int minOfDay = candidate.get(Calendar.HOUR_OF_DAY) * 60 + minute;

                // Strictly keep within 07:30 - 21:45 local time and avoid ±60m around daily reminder
                boolean inFriendlyWindow = minOfDay >= 7 * 60 + 30 && minOfDay <= 21 * 60 + 45;
                boolean clearOfDaily = Math.abs(minOfDay - mainMinuteOfDay) >= 60;

                if (inFriendlyWindow && clearOfDaily && candidate.getTimeInMillis() > now + 60_000L) {
                    double userNorm = maxUser > 0.0 ? (userHist[hour] / maxUser) : 0.5;
                    double combinedWeight = 0.60 * (0.25 + userNorm) + 0.40 * scienceWeight;
                    candidateTimes.add(candidate.getTimeInMillis());
                    candidateWeights.add(combinedWeight);
                }
            }
            cursor.add(Calendar.HOUR_OF_DAY, 1);
        }

        long triggerAtMs;
        if (!candidateTimes.isEmpty()) {
            double totalWeight = 0.0;
            for (double w : candidateWeights) {
                totalWeight += w;
            }
            double pick = RANDOM.nextDouble() * totalWeight;
            double acc = 0.0;
            triggerAtMs = candidateTimes.get(candidateTimes.size() - 1);
            for (int i = 0; i < candidateTimes.size(); i++) {
                acc += candidateWeights.get(i);
                if (pick <= acc) {
                    triggerAtMs = candidateTimes.get(i);
                    break;
                }
            }
        } else {
            Calendar fallback = localCalendar(now + (minDelayHours + 2) * 3600_000L);
            fallback.set(Calendar.HOUR_OF_DAY, 10 + RANDOM.nextInt(9));
            fallback.set(Calendar.MINUTE, RANDOM.nextInt(55));
            fallback.set(Calendar.SECOND, 0);
            fallback.set(Calendar.MILLISECOND, 0);
            if (fallback.getTimeInMillis() <= now + 60_000L) {
                fallback.add(Calendar.DAY_OF_YEAR, 1);
            }
            triggerAtMs = fallback.getTimeInMillis();
        }

        scheduleAlarmAt(alarmManager, triggerAtMs, nudgePi);
    }

    public static void scheduleFromState(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        AlarmManager alarmManager = (AlarmManager) appContext.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) {
            return;
        }

        PendingIntent pi = buildPendingIntent(appContext);
        PendingIntent nudgePi = buildNudgePendingIntent(appContext);
        JSONObject state = readPersistedState(appContext);
        if (state == null) {
            alarmManager.cancel(pi);
            alarmManager.cancel(nudgePi);
            return;
        }
        JSONObject settings = state.optJSONObject("settings");
        if (settings == null) {
            alarmManager.cancel(pi);
            alarmManager.cancel(nudgePi);
            return;
        }

        String permission = settings.optString("notificationPermission", "denied");
        boolean enabled = settings.optBoolean("dailyReminderEnabled", true);
        if (!"granted".equals(permission) || !enabled) {
            alarmManager.cancel(pi);
            alarmManager.cancel(nudgePi);
            return;
        }

        int endOfDayHour = settings.optInt("endOfDayHour", 4);
        String timeStr = settings.optString("notificationTime", "20:00");
        int hour = 20;
        int minute = 0;
        try {
            String[] parts = timeStr.split(":");
            if (parts.length == 2) {
                hour = Math.max(0, Math.min(23, Integer.parseInt(parts[0].trim())));
                minute = Math.max(0, Math.min(59, Integer.parseInt(parts[1].trim())));
            }
        } catch (Exception ignored) {
            hour = 20;
            minute = 0;
        }

        Calendar cal = localCalendar(System.currentTimeMillis());
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        scheduleAlarmAt(alarmManager, cal.getTimeInMillis(), pi);
        scheduleRandomNudge(appContext, alarmManager, state, endOfDayHour, hour, minute);
    }

    private static String getTodayDateKey(JSONObject state) {
        int endOfDayHour = 4;
        if (state != null) {
            JSONObject settings = state.optJSONObject("settings");
            if (settings != null) {
                endOfDayHour = settings.optInt("endOfDayHour", 4);
            }
        }
        Calendar cal = localCalendar(System.currentTimeMillis());
        cal.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setTimeZone(getLocalTimeZone());
        return fmt.format(new Date(cal.getTimeInMillis()));
    }

    private static int getTodayMinutes(JSONObject state, String todayKey) {
        if (state == null) return 0;
        JSONArray logs = state.optJSONArray("logs");
        if (logs == null) return 0;
        int total = 0;
        for (int i = 0; i < logs.length(); i++) {
            JSONObject entry = logs.optJSONObject(i);
            if (entry != null && todayKey.equals(entry.optString("dateKey", ""))) {
                total += entry.optInt("durationMinutes", 0);
            }
        }
        return total;
    }

    private static int computeCurrentStreak(JSONObject state) {
        if (state == null) return 0;
        JSONArray logs = state.optJSONArray("logs");
        if (logs == null || logs.length() == 0) return 0;
        Set<String> activeDays = new HashSet<>();
        for (int i = 0; i < logs.length(); i++) {
            JSONObject entry = logs.optJSONObject(i);
            if (entry != null) {
                String dk = entry.optString("dateKey", "");
                if (!dk.isEmpty()) {
                    activeDays.add(dk);
                }
            }
        }
        int endOfDayHour = 4;
        JSONObject settings = state.optJSONObject("settings");
        if (settings != null) {
            endOfDayHour = settings.optInt("endOfDayHour", 4);
        }
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setTimeZone(getLocalTimeZone());

        Calendar cal = localCalendar(System.currentTimeMillis());
        cal.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
        String todayKey = fmt.format(cal.getTime());
        if (!activeDays.contains(todayKey)) {
            cal.add(Calendar.DAY_OF_YEAR, -1);
        }

        int streak = 0;
        while (streak < 3650) {
            String key = fmt.format(cal.getTime());
            if (!activeDays.contains(key)) {
                break;
            }
            streak++;
            cal.add(Calendar.DAY_OF_YEAR, -1);
        }
        return streak;
    }

    private static boolean hasLoggedToday(Context context) {
        JSONObject state = readPersistedState(context);
        if (state == null) {
            return false;
        }
        String todayKey = getTodayDateKey(state);
        return getTodayMinutes(state, todayKey) > 0;
    }

    private static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                return;
            }
            if (nm.getNotificationChannel(LEGACY_CHANNEL_ID) != null) {
                nm.deleteNotificationChannel(LEGACY_CHANNEL_ID);
            }
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel daily = new NotificationChannel(
                    CHANNEL_ID,
                    "Pengingat Imersi Harian",
                    NotificationManager.IMPORTANCE_HIGH
                );
                daily.setDescription("Ringkasan harian terstruktur & aksi cepat mulai timer.");
                daily.enableVibration(true);
                daily.setShowBadge(true);
                nm.createNotificationChannel(daily);
            }
            if (nm.getNotificationChannel(CHANNEL_ID_RANDOM) == null) {
                NotificationChannel random = new NotificationChannel(
                    CHANNEL_ID_RANDOM,
                    "Sapaan Imersi Acak",
                    NotificationManager.IMPORTANCE_DEFAULT
                );
                random.setDescription("Pengingat ringan adaptif sesuai pola aktif dan ritme belajar.");
                random.enableVibration(false);
                random.setShowBadge(false);
                nm.createNotificationChannel(random);
            }
        }
    }

    private static boolean canPostNotifications(Context appContext) {
        if (!NotificationManagerCompat.from(appContext).areNotificationsEnabled()) {
            return false;
        }
        return !(Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(appContext, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED);
    }

    /**
     * Compatibility entry point used by KotoLogNavigationModule test notification action.
     */
    public static void showReminderNotification(Context context, boolean isTest) {
        showDailyReminderNotification(context, isTest);
    }

    /**
     * Aesthetic, structured daily reminder with personalized summary, streak, progress,
     * and quick "Mulai Timer" action button.
     */
    public static void showDailyReminderNotification(Context context, boolean isTest) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        if (!canPostNotifications(appContext)) {
            return;
        }
        ensureChannels(appContext);

        JSONObject state = readPersistedState(appContext);
        String userName = "Pejuang Imersi";
        String langCode = "ja";
        int dailyGoalMinutes = 30;
        if (state != null) {
            String rawName = state.optString("userName", "").trim();
            if (!rawName.isEmpty()) {
                userName = rawName;
            }
            String rawLang = state.optString("selectedLanguage", "ja");
            if (!rawLang.isEmpty()) {
                langCode = rawLang;
            }
            dailyGoalMinutes = Math.max(5, state.optInt("dailyGoalMinutes", 30));
        }

        String todayKey = getTodayDateKey(state);
        int todayMinutes = getTodayMinutes(state, todayKey);
        int streak = computeCurrentStreak(state);
        String langLabel = getLanguageLabel(langCode);

        String title = streak > 0
            ? "Jaga Streak " + streak + " Harimu, " + userName
            : "Waktunya Imersi, " + userName;
        if (isTest) {
            title = "[Tes] " + title;
        }

        String progressLine = todayMinutes > 0
            ? "Progres hari ini • " + todayMinutes + " / " + dailyGoalMinutes + " menit"
            : "Belum ada sesi hari ini • Target " + dailyGoalMinutes + " menit";
        String streakLine = streak > 0
            ? "Streak aktif • " + streak + " hari berturut-turut"
            : "Yuk mulai streak barumu hari ini";
        String summaryContent = progressLine + " • " + langLabel;

        NotificationCompat.InboxStyle inboxStyle = new NotificationCompat.InboxStyle()
            .setBigContentTitle(isTest ? "[Tes] Ringkasan Imersi Hari Ini" : "Ringkasan Imersi Hari Ini")
            .addLine("Bahasa aktif • " + langLabel)
            .addLine(progressLine)
            .addLine(streakLine)
            .addLine(pickDailyClosingLine(appContext))
            .setSummaryText("It's Sedate Time • KotoLog");

        Intent launchIntent = new Intent(appContext, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent contentIntent = PendingIntent.getActivity(
            appContext,
            NOTIFICATION_ID,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent startTimerIntent = new Intent(appContext, MainActivity.class)
            .setAction(MainActivity.ACTION_SHORTCUT_START_TIMER)
            .addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
            );
        PendingIntent startTimerPi = PendingIntent.getActivity(
            appContext,
            REQUEST_CODE_START_TIMER,
            startTimerIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(appContext, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(Color.parseColor("#38BDF8"))
            .setSubText("Pengingat Harian")
            .setContentTitle(title)
            .setContentText(summaryContent)
            .setStyle(inboxStyle)
            .addAction(R.drawable.ic_stat_timer, "Mulai Timer", startTimerPi)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        try {
            NotificationManagerCompat.from(appContext).notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
            // Ignore if notification permission was revoked
        }
    }

    /**
     * Concise as-is random nudge notification adapted to time-of-day and user rhythm.
     */
    public static void showRandomNudgeNotification(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        if (!canPostNotifications(appContext)) {
            return;
        }
        ensureChannels(appContext);

        Intent launchIntent = new Intent(appContext, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent contentIntent = PendingIntent.getActivity(
            appContext,
            NOTIFICATION_ID_NUDGE,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String[] msg = pickContextualRandomNudge(appContext);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(appContext, CHANNEL_ID_RANDOM)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(Color.parseColor("#38BDF8"))
            .setContentTitle(msg[0])
            .setContentText(msg[1])
            .setStyle(new NotificationCompat.BigTextStyle().bigText(msg[1]))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        try {
            NotificationManagerCompat.from(appContext).notify(NOTIFICATION_ID_NUDGE, builder.build());
        } catch (SecurityException ignored) {
            // Ignore if notification permission was revoked
        }
    }
}
