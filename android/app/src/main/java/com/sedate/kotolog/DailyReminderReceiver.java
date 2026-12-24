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
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

public class DailyReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "kotolog_daily_reminder_v2";
    private static final String LEGACY_CHANNEL_ID = "kotolog_daily_reminder_v1";
    public static final int NOTIFICATION_ID = 1002;
    public static final int NOTIFICATION_ID_NUDGE = 1003;
    public static final String ACTION_DAILY_REMINDER = "com.sedate.kotolog.action.DAILY_REMINDER";
    public static final String ACTION_RANDOM_NUDGE = "com.sedate.kotolog.action.RANDOM_NUDGE";
    private static final int REQUEST_CODE = 1002;
    private static final int REQUEST_CODE_NUDGE = 1003;
    private static final String PREF_LAST_MSG_INDEX = "kotolog_last_nudge_idx";

    private static final String[][] REMINDER_MESSAGES = new String[][] {
        { "Jaga Streakmu Hari Ini!", "Cuma butuh beberapa menit imersi supaya streak kamu tetap menyala." },
        { "5 Menit Aja Cukup!", "Dengerin 1 klip pendek atau baca beberapa paragraf sekarang yuk." },
        { "Waktunya Nonton Tanpa Sub!", "Buka anime, drama, atau YouTube favoritmu dan catat sesinya di KotoLog." },
        { "Podcast Sambil Santai?", "Isi waktu luang dengan podcast bahasa targetmu — passive listening tetap dihitung!" },
        { "Ada Kalimat Menarik Hari Ini?", "Simpan kosakata atau kalimat i+1 ke Bank Kalimat sebelum lupa." },
        { "Yuk Review Deck Anki!", "Sudah cek kartu hasil sentence mining kamu di AnkiDroid hari ini?" },
        { "Latih Intonasi di Voice Lab", "Rekam 1 take shadowing singkat hari ini biar pelafalan makin natural." },
        { "Cek Misi Dunia Nyata!", "Ada 3 misi harian seru menunggu kamu di halaman Beranda KotoLog." },
        { "Target Mingguan Memanggil", "Satu sesi kecil sekarang bisa langsung mendekatkan target mingguanmu." },
        { "Konsistensi > Sempurna", "Sedikit setiap hari jauh lebih ampuh daripada marathon sekali seminggu." },
        { "Break Sebentar, Imersi Sebentar", "Rehat 10 menit sambil dengerin audio bahasa targetmu? Gas!" },
        { "Jangan Biarkan Hari Ini Kosong", "Catat 1 sesi singkat sekarang biar heatmap tahunanmu tetap berwarna." },
        { "Buka Seri di Pustaka Konten", "Lanjutkan episode atau bab terakhir dengan tombol 1-tap Mulai Timer." },
        { "Micro-Immersion Time!", "Tonton 1 video pendek bahasa target dan rasakan berapa persen yang kamu paham." },
        { "Cek Pace Predictor Kamu", "Penasaran kapan target belajarmu tercapai? Yuk tambah progres hari ini." },
        { "Mode Fokus Siap Dipakai", "Nyalakan Mode Fokus di KotoLog biar sesi membaca atau listening makin dalam." },
        { "Dengar Audiobook Sambil Rebahan", "Telinga tetap kerja walau badan santai. Mulai timer passive listening sekarang!" },
        { "Baca 1 Halaman Manga / Artikel", "Nggak harus tamat hari ini — cukup 1 halaman untuk jaga momentum." },
        { "Momentum Adalah Kunci", "Kamu udah mulai perjalanan ini dengan keren. Jangan sampai kendur hari ini!" },
        { "Uji Telinga Hari Ini", "Coba dengarkan percakapan asli tanpa terjemahan selama 10 menit." },
        { "Kumpul Kata Baru di Bank Kalimat", "Setiap kata baru yang kamu catat hari ini adalah investasi buat bulan depan." },
        { "Sesi Malam yang Tenang", "Sebelum istirahat, tutup hari dengan 10–15 menit imersi santai." },
        { "Lanjutkan Progresmu!", "Hanya satu ketukan untuk memulai timer dan menjaga ritme belajarmu." },
        { "Waktunya Input Seru!", "Belajar bahasa nggak harus kaku — tonton sesuatu yang kamu suka dan catat di KotoLog." }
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
                showReminderNotification(context, false, NOTIFICATION_ID);
            }
            return;
        }
        if (ACTION_RANDOM_NUDGE.equals(action)) {
            scheduleFromState(context);
            if (!hasLoggedToday(context)) {
                showReminderNotification(context, false, NOTIFICATION_ID_NUDGE);
            }
        }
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

    private static String[] pickRandomMessage(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, Context.MODE_PRIVATE);
        int lastIdx = prefs.getInt(PREF_LAST_MSG_INDEX, -1);
        int count = REMINDER_MESSAGES.length;
        int idx = RANDOM.nextInt(count);
        if (count > 1 && idx == lastIdx) {
            idx = (idx + 1 + RANDOM.nextInt(count - 1)) % count;
        }
        prefs.edit().putInt(PREF_LAST_MSG_INDEX, idx).apply();
        return REMINDER_MESSAGES[idx];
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
        int mainHour,
        int mainMinute
    ) {
        PendingIntent nudgePi = buildNudgePendingIntent(appContext);
        long now = System.currentTimeMillis();
        // Random offset between 4 and 14 hours from now
        int delayMinutes = 240 + RANDOM.nextInt(601);
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.add(Calendar.MINUTE, delayMinutes);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        int minuteOfDay = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        // Clamp into friendly daytime/evening window: 09:00 - 21:30
        if (minuteOfDay < 9 * 60) {
            cal.set(Calendar.HOUR_OF_DAY, 9 + RANDOM.nextInt(4));
            cal.set(Calendar.MINUTE, RANDOM.nextInt(60));
        } else if (minuteOfDay > 21 * 60 + 30) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
            cal.set(Calendar.HOUR_OF_DAY, 9 + RANDOM.nextInt(4));
            cal.set(Calendar.MINUTE, RANDOM.nextInt(60));
        }

        // Avoid firing right on top of the main daily reminder (within 60 min)
        int mainMinuteOfDay = mainHour * 60 + mainMinute;
        int adjustedMinuteOfDay = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        if (Math.abs(adjustedMinuteOfDay - mainMinuteOfDay) < 60) {
            cal.add(Calendar.MINUTE, 75);
        }

        if (cal.getTimeInMillis() <= now + 60_000L) {
            cal.add(Calendar.HOUR_OF_DAY, 3);
        }

        scheduleAlarmAt(alarmManager, cal.getTimeInMillis(), nudgePi);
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

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        scheduleAlarmAt(alarmManager, cal.getTimeInMillis(), pi);
        scheduleRandomNudge(appContext, alarmManager, hour, minute);
    }

    private static boolean hasLoggedToday(Context context) {
        JSONObject state = readPersistedState(context);
        if (state == null) {
            return false;
        }
        JSONObject settings = state.optJSONObject("settings");
        int endOfDayHour = settings != null ? settings.optInt("endOfDayHour", 4) : 4;
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
        String todayKey = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(cal.getTimeInMillis()));

        JSONArray logs = state.optJSONArray("logs");
        if (logs == null) {
            return false;
        }
        for (int i = 0; i < logs.length(); i++) {
            JSONObject entry = logs.optJSONObject(i);
            if (entry != null && todayKey.equals(entry.optString("dateKey", ""))) {
                return true;
            }
        }
        return false;
    }

    private static void ensureChannel(Context context) {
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
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Pengingat Imersi Harian",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Pengingat harian & nudge acak jika kamu belum mencatat sesi imersi.");
                channel.enableVibration(true);
                channel.setShowBadge(true);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static void showReminderNotification(Context context, boolean isTest) {
        showReminderNotification(context, isTest, NOTIFICATION_ID);
    }

    public static void showReminderNotification(Context context, boolean isTest, int notificationId) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        if (!NotificationManagerCompat.from(appContext).areNotificationsEnabled()) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(appContext, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        ensureChannel(appContext);

        Intent launchIntent = new Intent(appContext, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent contentIntent = PendingIntent.getActivity(
            appContext,
            notificationId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String[] msg = pickRandomMessage(appContext);
        String title = isTest ? "[Tes] " + msg[0] : msg[0];
        String body = msg[1];

        NotificationCompat.Builder builder = new NotificationCompat.Builder(appContext, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(Color.parseColor("#38BDF8"))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        try {
            NotificationManagerCompat.from(appContext).notify(notificationId, builder.build());
        } catch (SecurityException ignored) {
            // Ignore if notification permission was revoked
        }
    }
}
