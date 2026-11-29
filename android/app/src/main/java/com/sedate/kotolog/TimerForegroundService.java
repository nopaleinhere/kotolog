package com.sedate.kotolog;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import java.lang.ref.WeakReference;
import java.lang.reflect.Method;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

public class TimerForegroundService extends Service {
    private static final String TAG = "KotoLogTimer";
    public static final String CHANNEL_ID = "kotolog_timer_live_v2";
    public static final int NOTIFICATION_ID = 1001;

    public static final String ACTION_UPDATE = "com.sedate.kotolog.action.TIMER_UPDATE";
    public static final String ACTION_STOP = "com.sedate.kotolog.action.TIMER_STOP";
    public static final String ACTION_TOGGLE_PAUSE = "com.sedate.kotolog.action.TIMER_TOGGLE_PAUSE";
    public static final String ACTION_RESET = "com.sedate.kotolog.action.TIMER_RESET";
    public static final String ACTION_SAVE = "com.sedate.kotolog.action.TIMER_SAVE";
    public static final String ACTION_APP_FOREGROUND = "com.sedate.kotolog.action.APP_FOREGROUND";
    public static final String ACTION_APP_BACKGROUND = "com.sedate.kotolog.action.APP_BACKGROUND";

    public static final String EXTRA_RUNNING = "extra_running";
    public static final String EXTRA_ELAPSED_SECONDS = "extra_elapsed_seconds";
    public static final String EXTRA_LABEL = "extra_label";
    public static final String EXTRA_FROM_WIDGET = "extra_from_widget";

    public interface ActionListener {
        void onTimerNotificationAction(String action, int elapsedSeconds);
    }

    private static volatile WeakReference<ActionListener> actionListenerRef = new WeakReference<>(null);
    private static volatile boolean liveActive = false;
    private static volatile boolean liveRunning = false;
    private static volatile int liveAccumulatedSeconds = 0;
    private static volatile long liveStartElapsedRealtimeMs = 0L;
    private static volatile String liveLabel = "Sesi Imersi";

    public static void setActionListener(ActionListener listener) {
        actionListenerRef = new WeakReference<>(listener);
    }

    public static boolean isTimerActive() {
        return liveActive;
    }

    public static boolean isTimerRunning() {
        return liveRunning;
    }

    public static int getLiveAccumulatedSeconds() {
        return liveAccumulatedSeconds;
    }

    public static long getLiveStartElapsedRealtimeMs() {
        return liveStartElapsedRealtimeMs;
    }

    public static String getLiveLabel() {
        return liveLabel;
    }

    public static int getCurrentLiveElapsedSeconds() {
        if (!liveActive) {
            return 0;
        }
        if (!liveRunning) {
            return liveAccumulatedSeconds;
        }
        long deltaSeconds = Math.max(
            0L,
            (SystemClock.elapsedRealtime() - liveStartElapsedRealtimeMs) / 1000L
        );
        return liveAccumulatedSeconds + (int) deltaSeconds;
    }

    private boolean timerActive = false;
    private boolean appInForeground = true;
    private boolean isRunning = false;
    private int accumulatedSeconds = 0;
    private long startElapsedRealtimeMs = 0L;
    private String currentLabel = "Sesi Imersi";
    private TimerOverlayController overlayController;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        overlayController = new TimerOverlayController(this, new TimerOverlayController.Callback() {
            @Override
            public void onTogglePause() {
                handleTogglePause();
            }

            @Override
            public void onSave() {
                handleSave();
            }
        });
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (intent == null || ACTION_STOP.equals(action)) {
            timerActive = false;
            hideOverlay();
            syncLiveSnapshotAndWidget();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_APP_FOREGROUND.equals(action)) {
            appInForeground = true;
            syncOverlay();
            syncLiveSnapshotAndWidget();
            return timerActive ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_APP_BACKGROUND.equals(action)) {
            appInForeground = false;
            syncOverlay();
            syncLiveSnapshotAndWidget();
            return timerActive ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_PAUSE.equals(action)) {
            handleTogglePause();
            return START_STICKY;
        }

        if (ACTION_RESET.equals(action)) {
            handleReset();
            return START_NOT_STICKY;
        }

        if (ACTION_SAVE.equals(action)) {
            handleSave();
            return START_NOT_STICKY;
        }

        boolean fromWidget = intent.getBooleanExtra(EXTRA_FROM_WIDGET, false);
        if (fromWidget) {
            appInForeground = false;
        }
        timerActive = true;
        isRunning = intent.getBooleanExtra(EXTRA_RUNNING, false);
        accumulatedSeconds = Math.max(0, intent.getIntExtra(EXTRA_ELAPSED_SECONDS, 0));
        startElapsedRealtimeMs = SystemClock.elapsedRealtime();
        String label = intent.getStringExtra(EXTRA_LABEL);
        currentLabel = (label == null || label.trim().isEmpty()) ? "Sesi Imersi" : label;

        showOrUpdateNotification();
        syncOverlay();
        syncLiveSnapshotAndWidget();
        if (fromWidget && actionListenerRef.get() != null) {
            notifyActionListener("toggle", 0);
        }
        return START_STICKY;
    }

    private void handleTogglePause() {
        int elapsed = getCurrentElapsedSeconds();
        isRunning = !isRunning;
        accumulatedSeconds = elapsed;
        startElapsedRealtimeMs = SystemClock.elapsedRealtime();
        showOrUpdateNotification();
        syncOverlay();
        syncLiveSnapshotAndWidget();
        notifyActionListener("toggle", elapsed);
    }

    private void handleReset() {
        timerActive = false;
        isRunning = false;
        accumulatedSeconds = 0;
        hideOverlay();
        syncLiveSnapshotAndWidget();
        notifyActionListener("reset", 0);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void handleSave() {
        int elapsed = getCurrentElapsedSeconds();
        timerActive = false;
        isRunning = false;
        accumulatedSeconds = 0;
        hideOverlay();
        syncLiveSnapshotAndWidget();
        ActionListener listener = actionListenerRef.get();
        if (listener != null) {
            listener.onTimerNotificationAction("save", elapsed);
        } else if (elapsed > 0) {
            persistLogDirectly(elapsed);
            KotoLogWidgetProvider.requestUpdate(this);
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void persistLogDirectly(int elapsedSeconds) {
        if (elapsedSeconds <= 0) {
            return;
        }
        try {
            SharedPreferences prefs = getSharedPreferences(
                KotoLogNavigationModule.PREFS_NAME,
                MODE_PRIVATE
            );
            String raw = prefs.getString(KotoLogNavigationModule.STATE_KEY, "");
            JSONObject state = (raw != null && !raw.isEmpty()) ? new JSONObject(raw) : new JSONObject();

            int endOfDayHour = 4;
            JSONObject settings = state.optJSONObject("settings");
            if (settings != null) {
                int parsed = settings.optInt("endOfDayHour", 4);
                if (parsed >= 0 && parsed <= 12) {
                    endOfDayHour = parsed;
                }
            }

            JSONArray logs = state.optJSONArray("logs");
            if (logs == null) {
                logs = new JSONArray();
            }

            int minutes = Math.max(1, Math.round(elapsedSeconds / 60.0f));
            Date now = new Date();

            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            isoFmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            String createdAt = isoFmt.format(now);

            Calendar cal = Calendar.getInstance();
            cal.setTime(now);
            if (endOfDayHour > 0) {
                cal.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
            }
            SimpleDateFormat dayFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            String dateKey = dayFmt.format(cal.getTime());

            JSONObject entry = new JSONObject();
            entry.put("id", "log-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 6));
            entry.put("category", "listening_active");
            entry.put("media", "anime");
            entry.put("durationMinutes", minutes);
            entry.put("createdAt", createdAt);
            entry.put("dateKey", dateKey);

            JSONArray updatedLogs = new JSONArray();
            updatedLogs.put(entry);
            for (int i = 0; i < logs.length(); i++) {
                updatedLogs.put(logs.get(i));
            }
            state.put("logs", updatedLogs);

            prefs.edit()
                .putString(KotoLogNavigationModule.STATE_KEY, state.toString())
                .apply();
        } catch (Exception ignored) {
            // Keep service shutdown safe even if JSON storage cannot be updated
        }
    }

    private void syncLiveSnapshotAndWidget() {
        liveActive = timerActive;
        liveRunning = isRunning;
        liveAccumulatedSeconds = accumulatedSeconds;
        liveStartElapsedRealtimeMs = startElapsedRealtimeMs;
        liveLabel = currentLabel;
        KotoLogTimerWidgetProvider.requestUpdate(this);
    }

    private void syncOverlay() {
        if (overlayController == null) {
            return;
        }
        if (timerActive && !appInForeground) {
            overlayController.showOrUpdate(
                isRunning,
                accumulatedSeconds,
                startElapsedRealtimeMs,
                currentLabel
            );
        } else {
            overlayController.hide();
        }
    }

    private void hideOverlay() {
        if (overlayController != null) {
            overlayController.hide();
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (timerActive) {
            appInForeground = false;
            syncOverlay();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        timerActive = false;
        isRunning = false;
        accumulatedSeconds = 0;
        hideOverlay();
        syncLiveSnapshotAndWidget();
        super.onDestroy();
    }

    private int getCurrentElapsedSeconds() {
        if (!isRunning) {
            return accumulatedSeconds;
        }
        long deltaSeconds = Math.max(0L, (SystemClock.elapsedRealtime() - startElapsedRealtimeMs) / 1000L);
        return accumulatedSeconds + (int) deltaSeconds;
    }

    private void notifyActionListener(String action, int elapsedSeconds) {
        ActionListener listener = actionListenerRef.get();
        if (listener != null) {
            listener.onTimerNotificationAction(action, elapsedSeconds);
        }
    }

    private void showOrUpdateNotification() {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent togglePendingIntent = buildServiceActionIntent(ACTION_TOGGLE_PAUSE, 1);
        PendingIntent resetPendingIntent = buildServiceActionIntent(ACTION_RESET, 2);
        PendingIntent savePendingIntent = buildServiceActionIntent(ACTION_SAVE, 3);
        String toggleLabel = isRunning ? "Jeda" : "Lanjut";

        Notification notification = buildTimerNotification(
            openIntent,
            toggleLabel,
            togglePendingIntent,
            resetPendingIntent,
            savePendingIntent
        );
        logPromotionDiagnostics(notification);

        int fgsType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            : 0;
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgsType);
    }

    private Notification buildTimerNotification(
        PendingIntent openIntent,
        String toggleLabel,
        PendingIntent togglePendingIntent,
        PendingIntent resetPendingIntent,
        PendingIntent savePendingIntent
    ) {
        String pausedTime = formatSeconds(accumulatedSeconds);
        RemoteViews views = new RemoteViews(getPackageName(), R.layout.notification_timer);
        views.setTextViewText(R.id.notification_timer_label, currentLabel);

        if (isRunning) {
            long base = SystemClock.elapsedRealtime() - (long) accumulatedSeconds * 1000L;
            views.setChronometer(R.id.notification_timer_chronometer, base, null, true);
            views.setViewVisibility(R.id.notification_timer_chronometer, View.VISIBLE);
            views.setViewVisibility(R.id.notification_timer_paused, View.GONE);
            views.setTextViewText(R.id.notification_timer_status, "● BERJALAN");
            views.setTextColor(R.id.notification_timer_status, Color.parseColor("#10B981"));
        } else {
            views.setChronometer(
                R.id.notification_timer_chronometer,
                SystemClock.elapsedRealtime(),
                null,
                false
            );
            views.setViewVisibility(R.id.notification_timer_chronometer, View.GONE);
            views.setViewVisibility(R.id.notification_timer_paused, View.VISIBLE);
            views.setTextViewText(R.id.notification_timer_paused, pausedTime);
            views.setTextViewText(R.id.notification_timer_status, "● DIJEDA");
            views.setTextColor(R.id.notification_timer_status, Color.parseColor("#F59E0B"));
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(Color.parseColor("#38BDF8"))
            .setContentTitle(
                isRunning
                    ? "Timer Berjalan"
                    : "Timer Dijeda • " + pausedTime
            )
            .setContentText(currentLabel)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(views)
            .setCustomBigContentView(views)
            .setContentIntent(openIntent)
            .setOngoing(isRunning)
            .setRequestPromotedOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, toggleLabel, togglePendingIntent)
            .addAction(0, "Reset", resetPendingIntent)
            .addAction(0, "Simpan", savePendingIntent);

        builder
            .setUsesChronometer(false)
            .setShowWhen(false);

        return builder.build();
    }

    private void logPromotionDiagnostics(Notification notification) {
        Object canPost = null;
        Object hasCharacteristics = null;
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                Method m = manager.getClass().getMethod("canPostPromotedNotifications");
                canPost = m.invoke(manager);
            }
        } catch (Throwable t) {
            canPost = "unavailable(" + t.getClass().getSimpleName() + ")";
        }

        try {
            Method m = notification.getClass().getMethod("hasPromotableCharacteristics");
            hasCharacteristics = m.invoke(notification);
        } catch (Throwable t) {
            hasCharacteristics = "unavailable(" + t.getClass().getSimpleName() + ")";
        }

        Log.d(
            TAG,
            "Notification promotion check: isRunning="
                + isRunning
                + ", canPostPromotedNotifications="
                + canPost
                + ", hasPromotableCharacteristics="
                + hasCharacteristics
        );
    }

    private PendingIntent buildServiceActionIntent(String action, int requestCode) {
        Intent actionIntent = new Intent(this, TimerForegroundService.class).setAction(action);
        return PendingIntent.getService(
            this,
            requestCode,
            actionIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Timer Imersi",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("Menampilkan timer imersi yang sedang berjalan di status bar & notification bar.");
            channel.setShowBadge(true);
            channel.enableVibration(false);
            channel.setSound(null, null);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private static String formatSeconds(int totalSeconds) {
        int hours = totalSeconds / 3600;
        int minutes = (totalSeconds % 3600) / 60;
        int seconds = totalSeconds % 60;
        if (hours > 0) {
            return String.format(Locale.US, "%02d:%02d:%02d", hours, minutes, seconds);
        }
        return String.format(Locale.US, "%02d:%02d", minutes, seconds);
    }
}
