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
import com.sedate.kotolog.notifications.AdaptiveNotificationScheduler;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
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
    private static final String PREF_DAILY_CLOSING_IDX = "kotolog_daily_closing_idx";

    private static final String[] DAILY_CLOSING_LINES = new String[] {
        "Sedikit setiap hari membangun kefasihan jangka panjang.",
        "Konsistensi hari ini adalah hadiah untuk dirimu bulan depan.",
        "Nikmati prosesnya — pilih konten yang paling kamu suka.",
        "Satu sesi singkat jauh lebih baik daripada hari yang kosong.",
        "Momentum yang sudah kamu bangun layak untuk terus dijaga."
    };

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

    public static void recordAppOpen(Context context) {
        AdaptiveNotificationScheduler.recordAppOpen(context);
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

    private static Calendar localCalendar(long timeMs) {
        Calendar cal = Calendar.getInstance(TimeZone.getDefault(), Locale.getDefault());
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

        long nextNudgeMs = AdaptiveNotificationScheduler.computeNextNudgeTriggerMs(
            appContext,
            state,
            endOfDayHour,
            hour,
            minute
        );
        scheduleAlarmAt(alarmManager, nextNudgeMs, nudgePi);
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
        fmt.setTimeZone(TimeZone.getDefault());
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
        fmt.setTimeZone(TimeZone.getDefault());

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
        return getTodayMinutes(state, getTodayDateKey(state)) > 0;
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

    public static void showReminderNotification(Context context, boolean isTest) {
        showDailyReminderNotification(context, isTest);
    }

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

        String[] msg = AdaptiveNotificationScheduler.pickContextualNudge(appContext);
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
