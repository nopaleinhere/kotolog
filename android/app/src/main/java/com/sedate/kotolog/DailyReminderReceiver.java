package com.sedate.kotolog;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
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
import org.json.JSONArray;
import org.json.JSONObject;

public class DailyReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "kotolog_daily_reminder_v2";
    private static final String LEGACY_CHANNEL_ID = "kotolog_daily_reminder_v1";
    public static final int NOTIFICATION_ID = 1002;
    public static final String ACTION_DAILY_REMINDER = "com.sedate.kotolog.action.DAILY_REMINDER";
    private static final int REQUEST_CODE = 1002;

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
            // Schedule next day first so it keeps repeating reliably
            scheduleFromState(context);
            if (!hasLoggedToday(context)) {
                showReminderNotification(context, false);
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
        JSONObject state = readPersistedState(appContext);
        if (state == null) {
            alarmManager.cancel(pi);
            return;
        }
        JSONObject settings = state.optJSONObject("settings");
        if (settings == null) {
            alarmManager.cancel(pi);
            return;
        }

        String permission = settings.optString("notificationPermission", "denied");
        boolean enabled = settings.optBoolean("dailyReminderEnabled", true);
        if (!"granted".equals(permission) || !enabled) {
            alarmManager.cancel(pi);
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

        long triggerAtMs = cal.getTimeInMillis();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        triggerAtMs,
                        pi
                    );
                } else {
                    alarmManager.setAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        triggerAtMs,
                        pi
                    );
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMs,
                    pi
                );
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
                channel.setDescription("Pengingat harian jika kamu belum mencatat sesi imersi.");
                channel.enableVibration(true);
                channel.setShowBadge(true);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static void showReminderNotification(Context context, boolean isTest) {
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
            NOTIFICATION_ID,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = isTest ? "Tes Pengingat KotoLog" : "Waktunya Imersi di KotoLog!";
        String body = isTest
            ? "Pengingat harian aktif dan siap muncul sesuai jadwal yang kamu pilih."
            : "Belum ada sesi imersi hari ini. Yuk luangkan beberapa menit untuk jaga streak kamu!";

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
            NotificationManagerCompat.from(appContext).notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
            // Ignore if notification permission was revoked
        }
    }
}
