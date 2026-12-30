package com.sedate.kotolog;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import com.sedate.kotolog.services.KotoLogTileService;
import com.sedate.kotolog.storage.KotoLogStorage;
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

    private static final String LIVE_TIMER_PREFS = "kotolog_live_timer_prefs";
    private static final String KEY_ACTIVE = "active";
    private static final String KEY_RUNNING = "running";
    private static final String KEY_ACCUMULATED_SEC = "accumulated_sec";
    private static final String KEY_START_ELAPSED_MS = "start_elapsed_ms";
    private static final String KEY_START_WALL_MS = "start_wall_ms";
    private static final String KEY_LABEL = "label";
    private static final String KEY_META_JSON = "meta_json";
    private static final String KEY_IS_COUNTDOWN = "is_countdown";
    private static final String KEY_COUNTDOWN_TARGET_SEC = "countdown_target_sec";

    public static final String ACTION_UPDATE = "com.sedate.kotolog.action.TIMER_UPDATE";
    public static final String ACTION_RESTORE = "com.sedate.kotolog.action.TIMER_RESTORE";
    public static final String ACTION_STOP = "com.sedate.kotolog.action.TIMER_STOP";
    public static final String ACTION_TOGGLE_PAUSE = "com.sedate.kotolog.action.TIMER_TOGGLE_PAUSE";
    public static final String ACTION_RESET = "com.sedate.kotolog.action.TIMER_RESET";
    public static final String ACTION_SAVE = "com.sedate.kotolog.action.TIMER_SAVE";
    public static final String ACTION_APP_FOREGROUND = "com.sedate.kotolog.action.APP_FOREGROUND";
    public static final String ACTION_APP_BACKGROUND = "com.sedate.kotolog.action.APP_BACKGROUND";

    public static final String EXTRA_RUNNING = "extra_running";
    public static final String EXTRA_ELAPSED_SECONDS = "extra_elapsed_seconds";
    public static final String EXTRA_LABEL = "extra_label";
    public static final String EXTRA_META_JSON = "extra_meta_json";
    public static final String EXTRA_IS_COUNTDOWN = "extra_is_countdown";
    public static final String EXTRA_COUNTDOWN_TARGET_SECONDS = "extra_countdown_target_seconds";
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
    private static volatile boolean liveCountdownMode = false;
    private static volatile int liveCountdownTargetSeconds = 0;

    private static boolean parseCountdownMode(String metaJson) {
        if (metaJson == null || metaJson.isEmpty()) {
            return false;
        }
        try {
            JSONObject obj = new JSONObject(metaJson);
            return "countdown".equals(obj.optString("timerMode", "stopwatch"))
                && obj.optInt("countdownTargetSeconds", 0) > 0;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static int parseCountdownTargetSeconds(String metaJson) {
        if (metaJson == null || metaJson.isEmpty()) {
            return 0;
        }
        try {
            JSONObject obj = new JSONObject(metaJson);
            return Math.max(0, obj.optInt("countdownTargetSeconds", 0));
        } catch (Exception ignored) {
            return 0;
        }
    }

    public static void setActionListener(ActionListener listener) {
        actionListenerRef = new WeakReference<>(listener);
    }

    public static void clearActionListener(ActionListener expected) {
        if (actionListenerRef.get() == expected) {
            actionListenerRef = new WeakReference<>(null);
        }
    }

    public static void hydrateStaticStateFromPrefs(Context context) {
        if (context == null) {
            return;
        }
        SharedPreferences prefs = KotoLogStorage.prefs(context, LIVE_TIMER_PREFS);
        boolean active = prefs.getBoolean(KEY_ACTIVE, false);
        if (!active) {
            liveActive = false;
            liveRunning = false;
            liveAccumulatedSeconds = 0;
            liveStartElapsedRealtimeMs = 0L;
            liveCountdownMode = false;
            liveCountdownTargetSeconds = 0;
            return;
        }
        boolean running = prefs.getBoolean(KEY_RUNNING, false);
        int acc = Math.max(0, prefs.getInt(KEY_ACCUMULATED_SEC, 0));
        long savedElapsedMs = prefs.getLong(KEY_START_ELAPSED_MS, 0L);
        long savedWallMs = prefs.getLong(KEY_START_WALL_MS, 0L);
        String label = prefs.getString(KEY_LABEL, "Sesi Imersi");
        String metaJson = prefs.getString(KEY_META_JSON, "");

        long nowElapsed = SystemClock.elapsedRealtime();
        long resolvedStartElapsed = nowElapsed;
        if (running) {
            if (savedElapsedMs > 0L && nowElapsed >= savedElapsedMs) {
                resolvedStartElapsed = savedElapsedMs;
            } else if (savedWallMs > 0L) {
                long wallDeltaMs = Math.max(0L, System.currentTimeMillis() - savedWallMs);
                resolvedStartElapsed = nowElapsed - wallDeltaMs;
            }
        }

        liveActive = true;
        liveRunning = running;
        liveAccumulatedSeconds = acc;
        liveStartElapsedRealtimeMs = resolvedStartElapsed;
        liveLabel = (label == null || label.trim().isEmpty()) ? "Sesi Imersi" : label;
        boolean prefCountdown = prefs.contains(KEY_IS_COUNTDOWN)
            ? prefs.getBoolean(KEY_IS_COUNTDOWN, false)
            : parseCountdownMode(metaJson);
        int prefTarget = prefs.contains(KEY_COUNTDOWN_TARGET_SEC)
            ? Math.max(0, prefs.getInt(KEY_COUNTDOWN_TARGET_SEC, 0))
            : parseCountdownTargetSeconds(metaJson);
        liveCountdownMode = prefCountdown && prefTarget > 0;
        liveCountdownTargetSeconds = prefTarget;
    }

    public static String getActiveTimerSnapshotJson(Context context) {
        if (context == null) {
            return null;
        }
        hydrateStaticStateFromPrefs(context);
        if (!liveActive) {
            return null;
        }
        SharedPreferences prefs = KotoLogStorage.prefs(context, LIVE_TIMER_PREFS);
        String metaJson = prefs.getString(KEY_META_JSON, "");
        try {
            JSONObject obj = (metaJson != null && !metaJson.isEmpty())
                ? new JSONObject(metaJson)
                : new JSONObject();
            obj.put("active", true);
            obj.put("running", liveRunning);
            obj.put("elapsedSeconds", getCurrentLiveElapsedSeconds());
            obj.put("label", liveLabel);
            return obj.toString();
        } catch (Exception ignored) {
            return null;
        }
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

    public static boolean isCountdownMode() {
        return liveCountdownMode;
    }

    public static int getLiveCountdownTargetSeconds() {
        return liveCountdownTargetSeconds;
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
    private boolean stoppedExplicitly = false;
    private boolean appInForeground = true;
    private boolean isRunning = false;
    private int accumulatedSeconds = 0;
    private long startElapsedRealtimeMs = 0L;
    private long startWallTimeMs = 0L;
    private String currentLabel = "Sesi Imersi";
    private String currentMetaJson = "";
    private boolean countdownMode = false;
    private int countdownTargetSeconds = 0;
    private boolean countdownBellPlayed = false;
    private final Handler countdownTickHandler = new Handler(Looper.getMainLooper());
    private boolean canUsePromotedLiveUpdate() {
        if (Build.VERSION.SDK_INT < 36) {
            return false;
        }
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager == null) {
                return false;
            }
            Method m = manager.getClass().getMethod("canPostPromotedNotifications");
            Object result = m.invoke(manager);
            return Boolean.TRUE.equals(result);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean wasBackgroundMediaPlaying = false;

    private boolean isSmartAutoPauseEnabled() {
        try {
            String raw = KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
                .getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject state = new JSONObject(raw);
                JSONObject settings = state.optJSONObject("settings");
                return settings != null && settings.optBoolean("smartAutoPauseEnabled", false);
            }
        } catch (Exception ignored) {
            // Fall back to disabled
        }
        return false;
    }

    private boolean isDeviceInPhoneCall() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return false;
            int mode = am.getMode();
            return mode == AudioManager.MODE_IN_CALL
                || mode == AudioManager.MODE_RINGTONE
                || mode == AudioManager.MODE_IN_COMMUNICATION;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean checkAndApplySmartAutoPause() {
        if (!isRunning || !isSmartAutoPauseEnabled()) {
            wasBackgroundMediaPlaying = false;
            return false;
        }
        boolean shouldPause = isDeviceInPhoneCall();
        if (!shouldPause) {
            KotoLogMediaListenerService.DetectedSession session =
                KotoLogMediaListenerService.queryActiveSession(this);
            boolean playingNow = session != null && session.active && session.isPlaying;
            if (wasBackgroundMediaPlaying && !playingNow) {
                shouldPause = true;
            }
            wasBackgroundMediaPlaying = playingNow;
        }
        if (shouldPause) {
            int elapsed = getCurrentElapsedSeconds();
            accumulatedSeconds = elapsed;
            isRunning = false;
            wasBackgroundMediaPlaying = false;
            persistLiveTimerToPrefs(true);
            stopCountdownTicker();
            refreshNotificationQuietly();
            syncLiveSnapshotAndWidget();
            notifyActionListener("toggle", elapsed);
            return true;
        }
        return false;
    }

    private final Runnable countdownTickRunnable = new Runnable() {
        @Override
        public void run() {
            boolean isCountdownActive = countdownMode && countdownTargetSeconds > 0;
            boolean shouldTick = timerActive && isRunning && (isCountdownActive || canUsePromotedLiveUpdate() || isSmartAutoPauseEnabled());
            if (!shouldTick) {
                return;
            }
            if (checkAndApplySmartAutoPause()) {
                return;
            }
            if (isCountdownActive) {
                int remaining = Math.max(0, countdownTargetSeconds - getCurrentElapsedSeconds());
                if (remaining <= 0) {
                    if (!countdownBellPlayed) {
                        countdownBellPlayed = true;
                        accumulatedSeconds = countdownTargetSeconds;
                        isRunning = false;
                        persistLiveTimerToPrefs(true);
                        BellSoundPlayer.playIfEnabled(TimerForegroundService.this, true);
                    }
                    refreshNotificationQuietly();
                    syncLiveSnapshotAndWidget();
                    return;
                }
                countdownBellPlayed = false;
                refreshNotificationQuietly();
                syncLiveSnapshotAndWidget();
            } else {
                refreshNotificationQuietly();
            }
            long elapsedSinceStartMs = Math.max(0L, SystemClock.elapsedRealtime() - startElapsedRealtimeMs);
            long delayMs = 1000L - (elapsedSinceStartMs % 1000L);
            if (delayMs < 120L) {
                delayMs += 1000L;
            }
            countdownTickHandler.postDelayed(this, delayMs);
        }
    };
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

        if (ACTION_STOP.equals(action)) {
            stopCountdownTicker();
            stoppedExplicitly = true;
            timerActive = false;
            isRunning = false;
            accumulatedSeconds = 0;
            clearLiveTimerPrefs(true);
            cancelKeepAliveWakeup();
            hideOverlay();
            syncLiveSnapshotAndWidget();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        // Restored by Android (START_STICKY with null intent) or keep-alive alarm after Recents swipe
        if (intent == null || ACTION_RESTORE.equals(action)) {
            if (restoreStateFromPrefs()) {
                stoppedExplicitly = false;
                appInForeground = false;
                showOrUpdateNotification();
                syncOverlay();
                syncLiveSnapshotAndWidget();
                return START_STICKY;
            } else {
                stoppedExplicitly = true;
                hideOverlay();
                stopForeground(STOP_FOREGROUND_REMOVE);
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        if (ACTION_APP_FOREGROUND.equals(action)) {
            if (!timerActive) {
                restoreStateFromPrefs();
            }
            appInForeground = true;
            syncOverlay();
            syncLiveSnapshotAndWidget();
            return timerActive ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_APP_BACKGROUND.equals(action)) {
            if (!timerActive) {
                restoreStateFromPrefs();
            }
            appInForeground = false;
            if (timerActive) {
                persistLiveTimerToPrefs(false);
                showOrUpdateNotification();
            }
            syncOverlay();
            syncLiveSnapshotAndWidget();
            return timerActive ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_TOGGLE_PAUSE.equals(action)) {
            if (!timerActive) {
                restoreStateFromPrefs();
            }
            handleTogglePause();
            return START_STICKY;
        }

        if (ACTION_RESET.equals(action)) {
            handleReset();
            return START_NOT_STICKY;
        }

        if (ACTION_SAVE.equals(action)) {
            if (!timerActive) {
                restoreStateFromPrefs();
            }
            handleSave();
            return START_NOT_STICKY;
        }

        boolean fromWidget = intent.getBooleanExtra(EXTRA_FROM_WIDGET, false);
        if (fromWidget) {
            appInForeground = false;
        }

        boolean incomingRunning = intent.getBooleanExtra(EXTRA_RUNNING, false);
        int incomingElapsed = Math.max(0, intent.getIntExtra(EXTRA_ELAPSED_SECONDS, 0));
        String label = intent.getStringExtra(EXTRA_LABEL);
        String metaJson = intent.getStringExtra(EXTRA_META_JSON);

        boolean incomingCountdownMode;
        int incomingCountdownTarget;
        if (intent.hasExtra(EXTRA_IS_COUNTDOWN) || intent.hasExtra(EXTRA_COUNTDOWN_TARGET_SECONDS)) {
            incomingCountdownTarget = Math.max(0, intent.getIntExtra(EXTRA_COUNTDOWN_TARGET_SECONDS, 0));
            incomingCountdownMode =
                intent.getBooleanExtra(EXTRA_IS_COUNTDOWN, false) && incomingCountdownTarget > 0;
        } else if (metaJson != null && !metaJson.isEmpty()) {
            incomingCountdownMode = parseCountdownMode(metaJson);
            incomingCountdownTarget = parseCountdownTargetSeconds(metaJson);
        } else {
            incomingCountdownMode = countdownMode;
            incomingCountdownTarget = countdownTargetSeconds;
        }

        boolean alreadySameRunning =
            timerActive
            && isRunning
            && incomingRunning
            && countdownMode == incomingCountdownMode
            && countdownTargetSeconds == incomingCountdownTarget
            && Math.abs(getCurrentElapsedSeconds() - incomingElapsed) <= 2;

        stoppedExplicitly = false;
        timerActive = true;
        isRunning = incomingRunning;
        countdownMode = incomingCountdownMode;
        countdownTargetSeconds = incomingCountdownTarget;
        if (!alreadySameRunning) {
            accumulatedSeconds = incomingElapsed;
            startElapsedRealtimeMs = SystemClock.elapsedRealtime();
            startWallTimeMs = System.currentTimeMillis();
            if (incomingCountdownMode && incomingElapsed < incomingCountdownTarget) {
                countdownBellPlayed = false;
            }
        }
        currentLabel = (label == null || label.trim().isEmpty()) ? "Sesi Imersi" : label;
        if (metaJson != null && !metaJson.isEmpty()) {
            currentMetaJson = metaJson;
        }

        persistLiveTimerToPrefs(false);
        showOrUpdateNotification();
        syncOverlay();
        syncLiveSnapshotAndWidget();
        syncCountdownTicker();
        if (fromWidget && actionListenerRef.get() != null) {
            if (incomingCountdownMode) {
                notifyActionListener("start_countdown", countdownTargetSeconds);
            } else {
                notifyActionListener("start_stopwatch", 0);
            }
        }
        return START_STICKY;
    }

    private boolean restoreStateFromPrefs() {
        SharedPreferences prefs = KotoLogStorage.prefs(this, LIVE_TIMER_PREFS);
        boolean active = prefs.getBoolean(KEY_ACTIVE, false);
        if (!active) {
            return false;
        }
        boolean running = prefs.getBoolean(KEY_RUNNING, false);
        int acc = Math.max(0, prefs.getInt(KEY_ACCUMULATED_SEC, 0));
        long savedElapsedMs = prefs.getLong(KEY_START_ELAPSED_MS, 0L);
        long savedWallMs = prefs.getLong(KEY_START_WALL_MS, 0L);
        String label = prefs.getString(KEY_LABEL, "Sesi Imersi");
        String metaJson = prefs.getString(KEY_META_JSON, "");

        long nowElapsed = SystemClock.elapsedRealtime();
        long nowWall = System.currentTimeMillis();
        long resolvedStartElapsed = nowElapsed;
        long resolvedStartWall = nowWall;

        if (running) {
            if (savedElapsedMs > 0L && nowElapsed >= savedElapsedMs) {
                resolvedStartElapsed = savedElapsedMs;
                resolvedStartWall = savedWallMs > 0L ? savedWallMs : (nowWall - (nowElapsed - savedElapsedMs));
            } else if (savedWallMs > 0L) {
                long wallDelta = Math.max(0L, nowWall - savedWallMs);
                resolvedStartElapsed = nowElapsed - wallDelta;
                resolvedStartWall = savedWallMs;
            }
        }

        timerActive = true;
        isRunning = running;
        accumulatedSeconds = acc;
        startElapsedRealtimeMs = resolvedStartElapsed;
        startWallTimeMs = resolvedStartWall;
        currentLabel = (label == null || label.trim().isEmpty()) ? "Sesi Imersi" : label;
        currentMetaJson = metaJson != null ? metaJson : "";
        boolean prefCountdown = prefs.contains(KEY_IS_COUNTDOWN)
            ? prefs.getBoolean(KEY_IS_COUNTDOWN, false)
            : parseCountdownMode(currentMetaJson);
        int prefTarget = prefs.contains(KEY_COUNTDOWN_TARGET_SEC)
            ? Math.max(0, prefs.getInt(KEY_COUNTDOWN_TARGET_SEC, 0))
            : parseCountdownTargetSeconds(currentMetaJson);
        countdownMode = prefCountdown && prefTarget > 0;
        countdownTargetSeconds = prefTarget;
        return true;
    }

    private void persistLiveTimerToPrefs(boolean synchronous) {
        SharedPreferences.Editor editor = KotoLogStorage.prefs(this, LIVE_TIMER_PREFS)
            .edit()
            .putBoolean(KEY_ACTIVE, timerActive)
            .putBoolean(KEY_RUNNING, isRunning)
            .putInt(KEY_ACCUMULATED_SEC, accumulatedSeconds)
            .putLong(KEY_START_ELAPSED_MS, startElapsedRealtimeMs)
            .putLong(KEY_START_WALL_MS, startWallTimeMs)
            .putString(KEY_LABEL, currentLabel)
            .putString(KEY_META_JSON, currentMetaJson)
            .putBoolean(KEY_IS_COUNTDOWN, countdownMode)
            .putInt(KEY_COUNTDOWN_TARGET_SEC, countdownTargetSeconds);
        if (synchronous) {
            editor.commit();
        } else {
            editor.apply();
        }
    }

    private void clearLiveTimerPrefs(boolean synchronous) {
        SharedPreferences.Editor editor = KotoLogStorage.prefs(this, LIVE_TIMER_PREFS)
            .edit()
            .clear();
        if (synchronous) {
            editor.commit();
        } else {
            editor.apply();
        }
    }

    private boolean isSavedTimerActiveInPrefs() {
        return KotoLogStorage.prefs(this, LIVE_TIMER_PREFS).getBoolean(KEY_ACTIVE, false);
    }

    private PendingIntent buildRestoreAlarmIntent() {
        Intent restoreIntent = new Intent(this, TimerForegroundService.class).setAction(ACTION_RESTORE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return PendingIntent.getForegroundService(
                this,
                99,
                restoreIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
        }
        return PendingIntent.getService(
            this,
            99,
            restoreIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void scheduleKeepAliveWakeup() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                long triggerAt = SystemClock.elapsedRealtime() + 450L;
                am.setWindow(
                    AlarmManager.ELAPSED_REALTIME_WAKEUP,
                    triggerAt,
                    500L,
                    buildRestoreAlarmIntent()
                );
            }
        } catch (Exception ignored) {
            // Ignore if AlarmManager scheduling is restricted
        }
    }

    private void cancelKeepAliveWakeup() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                am.cancel(buildRestoreAlarmIntent());
            }
        } catch (Exception ignored) {
            // Ignore
        }
    }

    private void handleTogglePause() {
        int elapsed = getCurrentElapsedSeconds();
        isRunning = !isRunning;
        accumulatedSeconds = elapsed;
        startElapsedRealtimeMs = SystemClock.elapsedRealtime();
        startWallTimeMs = System.currentTimeMillis();
        persistLiveTimerToPrefs(false);
        showOrUpdateNotification();
        syncOverlay();
        syncLiveSnapshotAndWidget();
        notifyActionListener("toggle", elapsed);
    }

    private void handleReset() {
        stopCountdownTicker();
        stoppedExplicitly = true;
        timerActive = false;
        isRunning = false;
        accumulatedSeconds = 0;
        clearLiveTimerPrefs(true);
        cancelKeepAliveWakeup();
        hideOverlay();
        syncLiveSnapshotAndWidget();
        notifyActionListener("reset", 0);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void handleSave() {
        stopCountdownTicker();
        int elapsed = getCurrentElapsedSeconds();
        String savedMetaSnapshot = currentMetaJson;
        stoppedExplicitly = true;
        timerActive = false;
        isRunning = false;
        accumulatedSeconds = 0;
        clearLiveTimerPrefs(true);
        cancelKeepAliveWakeup();
        hideOverlay();
        syncLiveSnapshotAndWidget();
        ActionListener listener = actionListenerRef.get();
        if (listener != null) {
            listener.onTimerNotificationAction("save", elapsed);
        } else if (elapsed > 0) {
            persistLogDirectly(elapsed, savedMetaSnapshot);
            KotoLogWidgetProvider.requestUpdate(this);
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void persistLogDirectly(int elapsedSeconds, String metaSnapshotJson) {
        if (elapsedSeconds <= 0) {
            return;
        }
        try {
            SharedPreferences prefs = KotoLogStorage.prefs(
                this,
                KotoLogNavigationModule.PREFS_NAME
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

            String defaultLang = state.optString("selectedLanguage", "ja");
            String category = "listening_active";
            String media = "anime";
            String language = (defaultLang != null && !defaultLang.isEmpty()) ? defaultLang : "ja";
            String title = "";
            String activity = "";
            String notes = "";

            if (metaSnapshotJson != null && !metaSnapshotJson.isEmpty()) {
                try {
                    JSONObject meta = new JSONObject(metaSnapshotJson);
                    category = meta.optString("category", category);
                    media = meta.optString("media", media);
                    language = meta.optString("language", language);
                    title = meta.optString("title", "").trim();
                    activity = meta.optString("activity", "").trim();
                    notes = meta.optString("notes", "").trim();
                } catch (Exception ignoredMeta) {
                    // Use fallback defaults if meta JSON fails to parse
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
            entry.put("category", category);
            entry.put("media", media);
            entry.put("language", language);
            entry.put("durationMinutes", minutes);
            entry.put("createdAt", createdAt);
            entry.put("dateKey", dateKey);
            if (!title.isEmpty()) {
                entry.put("title", title);
            }
            if (!activity.isEmpty()) {
                entry.put("activity", activity);
            }
            if (!notes.isEmpty()) {
                entry.put("notes", notes);
            }

            JSONArray updatedLogs = new JSONArray();
            updatedLogs.put(entry);
            for (int i = 0; i < logs.length(); i++) {
                updatedLogs.put(logs.get(i));
            }
            state.put("logs", updatedLogs);

            prefs.edit()
                .putString(KotoLogNavigationModule.STATE_KEY, state.toString())
                .commit();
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
        liveCountdownMode = countdownMode;
        liveCountdownTargetSeconds = countdownTargetSeconds;
        KotoLogTimerWidgetProvider.requestUpdate(this);
        KotoLogTileService.requestTileUpdate(this);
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
                currentLabel,
                countdownMode,
                countdownTargetSeconds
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
        if (timerActive || isSavedTimerActiveInPrefs()) {
            if (!timerActive) {
                restoreStateFromPrefs();
            }
            appInForeground = false;
            persistLiveTimerToPrefs(true);
            showOrUpdateNotification();
            syncOverlay();
            syncLiveSnapshotAndWidget();
            scheduleKeepAliveWakeup();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        stopCountdownTicker();
        hideOverlay();
        if (!stoppedExplicitly && isSavedTimerActiveInPrefs()) {
            scheduleKeepAliveWakeup();
        } else {
            timerActive = false;
            isRunning = false;
            accumulatedSeconds = 0;
            syncLiveSnapshotAndWidget();
        }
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
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent openIntent = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent togglePendingIntent = buildServiceActionIntent(ACTION_TOGGLE_PAUSE, 1);
        PendingIntent resetPendingIntent = buildServiceActionIntent(ACTION_RESET, 2);
        PendingIntent savePendingIntent = buildServiceActionIntent(ACTION_SAVE, 3);
        Context resCtx = LocaleHelper.localizedContext(this);
        String toggleLabel = resCtx.getString(isRunning ? R.string.timer_action_pause : R.string.timer_action_resume);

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
        syncCountdownTicker();
    }

    private void refreshNotificationQuietly() {
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager == null) {
                return;
            }
            Intent launchIntent = new Intent(this, MainActivity.class);
            launchIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
            );
            PendingIntent openIntent = PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            PendingIntent togglePendingIntent = buildServiceActionIntent(ACTION_TOGGLE_PAUSE, 1);
            PendingIntent resetPendingIntent = buildServiceActionIntent(ACTION_RESET, 2);
            PendingIntent savePendingIntent = buildServiceActionIntent(ACTION_SAVE, 3);
            Context resCtx = LocaleHelper.localizedContext(this);
            String toggleLabel = resCtx.getString(isRunning ? R.string.timer_action_pause : R.string.timer_action_resume);

            Notification notification = buildTimerNotification(
                openIntent,
                toggleLabel,
                togglePendingIntent,
                resetPendingIntent,
                savePendingIntent
            );
            manager.notify(NOTIFICATION_ID, notification);
        } catch (Exception ignored) {
            // Ignore notification manager transient errors
        }
    }

    private void syncCountdownTicker() {
        countdownTickHandler.removeCallbacks(countdownTickRunnable);
        boolean isCountdownActive = countdownMode && countdownTargetSeconds > 0;
        if (!timerActive || !isRunning) {
            return;
        }
        boolean shouldTick = (isCountdownActive && countdownTargetSeconds - getCurrentElapsedSeconds() > 0)
            || canUsePromotedLiveUpdate()
            || isSmartAutoPauseEnabled();
        if (shouldTick) {
            long elapsedSinceStartMs = Math.max(0L, SystemClock.elapsedRealtime() - startElapsedRealtimeMs);
            long delayMs = 1000L - (elapsedSinceStartMs % 1000L);
            if (delayMs < 120L) {
                delayMs += 1000L;
            }
            countdownTickHandler.postDelayed(countdownTickRunnable, delayMs);
        }
    }

    private void stopCountdownTicker() {
        countdownTickHandler.removeCallbacks(countdownTickRunnable);
    }

    private Notification buildTimerNotification(
        PendingIntent openIntent,
        String toggleLabel,
        PendingIntent togglePendingIntent,
        PendingIntent resetPendingIntent,
        PendingIntent savePendingIntent
    ) {
        Context resCtx = LocaleHelper.localizedContext(this);
        String actionResetLabel = resCtx.getString(R.string.timer_action_reset);
        String actionSaveLabel = resCtx.getString(R.string.timer_action_save);
        int currentElapsed = getCurrentElapsedSeconds();
        boolean isCountdownActive = countdownMode && countdownTargetSeconds > 0;
        int remainingAtStart = Math.max(0, countdownTargetSeconds - accumulatedSeconds);
        int currentRemaining = Math.max(0, countdownTargetSeconds - currentElapsed);
        String pausedTime = formatSeconds(isCountdownActive ? currentRemaining : currentElapsed);

        RemoteViews views = new RemoteViews(getPackageName(), R.layout.notification_timer);
        views.setTextViewText(R.id.notification_timer_label, currentLabel);

        if (isRunning) {
            if (isCountdownActive) {
                // Render countdown explicitly via TextView (updated every second by countdownTickHandler)
                // to avoid OEM SystemUI RemoteViews Chronometer clamping future base timestamps to 00:00
                views.setChronometer(
                    R.id.notification_timer_chronometer,
                    SystemClock.elapsedRealtime(),
                    null,
                    false
                );
                views.setViewVisibility(R.id.notification_timer_chronometer, View.GONE);
                views.setViewVisibility(R.id.notification_timer_paused, View.VISIBLE);
                views.setTextViewText(R.id.notification_timer_paused, formatSeconds(currentRemaining));
                if (currentRemaining > 0) {
                    views.setTextViewText(R.id.notification_timer_status, resCtx.getString(R.string.timer_status_countdown));
                    views.setTextColor(R.id.notification_timer_status, Color.parseColor("#10B981"));
                } else {
                    views.setTextViewText(R.id.notification_timer_status, resCtx.getString(R.string.timer_status_done));
                    views.setTextColor(R.id.notification_timer_status, Color.parseColor("#38BDF8"));
                }
            } else {
                long base = startElapsedRealtimeMs - (long) accumulatedSeconds * 1000L;
                views.setChronometerCountDown(R.id.notification_timer_chronometer, false);
                views.setChronometer(R.id.notification_timer_chronometer, base, null, true);
                views.setViewVisibility(R.id.notification_timer_chronometer, View.VISIBLE);
                views.setViewVisibility(R.id.notification_timer_paused, View.GONE);
                views.setTextViewText(R.id.notification_timer_status, resCtx.getString(R.string.timer_status_running));
                views.setTextColor(R.id.notification_timer_status, Color.parseColor("#10B981"));
            }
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
            views.setTextViewText(R.id.notification_timer_status, resCtx.getString(R.string.timer_status_paused));
            views.setTextColor(R.id.notification_timer_status, Color.parseColor("#F59E0B"));
        }

        String contentTitle;
        if (isRunning) {
            if (isCountdownActive) {
                contentTitle = resCtx.getString(
                    currentRemaining > 0
                        ? R.string.timer_title_countdown_running
                        : R.string.timer_title_countdown_done
                );
            } else {
                contentTitle = resCtx.getString(R.string.timer_title_running);
            }
        } else {
            contentTitle = resCtx.getString(
                isCountdownActive ? R.string.timer_title_countdown_paused : R.string.timer_title_paused
            ) + " • " + pausedTime;
        }

        // On Android 16 (API 36+), promoted Live Updates with a status bar chip MUST use a standard
        // notification template (no custom RemoteViews / DecoratedCustomViewStyle).
        // If promotion permission is not granted, fall back to the rich custom RemoteViews timer.
        if (canUsePromotedLiveUpdate()) {
            int displaySeconds = isCountdownActive ? currentRemaining : currentElapsed;
            String liveTime = formatSeconds(displaySeconds);
            String shortChipText;
            String liveTitle;
            if (!isRunning) {
                shortChipText = resCtx.getString(R.string.timer_chip_paused);
                liveTitle = liveTime + " • " + resCtx.getString(
                    isCountdownActive ? R.string.timer_title_countdown_paused : R.string.timer_title_paused
                );
            } else if (isCountdownActive && currentRemaining <= 0) {
                shortChipText = resCtx.getString(R.string.timer_chip_done);
                liveTitle = "00:00 • " + resCtx.getString(R.string.timer_title_countdown_done);
            } else {
                shortChipText = formatCompactChipTime(displaySeconds);
                liveTitle = liveTime + " • " + resCtx.getString(
                    isCountdownActive ? R.string.timer_sub_countdown : R.string.timer_title_running
                );
            }

            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setColor(Color.parseColor("#38BDF8"))
                .setContentTitle(liveTitle)
                .setContentText(currentLabel)
                .setSubText(
                    resCtx.getString(
                        isRunning
                            ? (isCountdownActive ? R.string.timer_sub_countdown : R.string.timer_sub_running)
                            : R.string.timer_sub_paused
                    )
                )
                .setContentIntent(openIntent)
                .setOngoing(true)
                .setAutoCancel(false)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setRequestPromotedOngoing(true)
                .setShortCriticalText(shortChipText)
                .setOnlyAlertOnce(true)
                .setCategory(
                    isCountdownActive
                        ? NotificationCompat.CATEGORY_PROGRESS
                        : NotificationCompat.CATEGORY_STOPWATCH
                )
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .addAction(0, toggleLabel, togglePendingIntent)
                .addAction(0, actionResetLabel, resetPendingIntent)
                .addAction(0, actionSaveLabel, savePendingIntent);

            if (isRunning) {
                builder.setShowWhen(true).setUsesChronometer(true);
                if (isCountdownActive) {
                    builder
                        .setChronometerCountDown(true)
                        .setWhen(System.currentTimeMillis() + (long) currentRemaining * 1000L)
                        .setProgress(
                            countdownTargetSeconds,
                            Math.min(currentElapsed, countdownTargetSeconds),
                            false
                        );
                } else {
                    builder
                        .setChronometerCountDown(false)
                        .setWhen(System.currentTimeMillis() - (long) currentElapsed * 1000L);
                }
            } else {
                builder.setUsesChronometer(false).setShowWhen(false);
            }

            return builder.build();
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setColor(Color.parseColor("#38BDF8"))
            .setContentTitle(contentTitle)
            .setContentText(currentLabel)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(views)
            .setCustomBigContentView(views)
            .setContentIntent(openIntent)
            .setOngoing(true)
            .setAutoCancel(false)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setRequestPromotedOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(
                isCountdownActive
                    ? NotificationCompat.CATEGORY_PROGRESS
                    : NotificationCompat.CATEGORY_STOPWATCH
            )
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, toggleLabel, togglePendingIntent)
            .addAction(0, actionResetLabel, resetPendingIntent)
            .addAction(0, actionSaveLabel, savePendingIntent);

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
            Context resCtx = LocaleHelper.localizedContext(this);
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                resCtx.getString(R.string.notif_channel_timer_name),
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription(resCtx.getString(R.string.notif_channel_timer_desc));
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

    private static String formatCompactChipTime(int totalSeconds) {
        int safe = Math.max(0, totalSeconds);
        int hours = safe / 3600;
        int minutes = (safe % 3600) / 60;
        int seconds = safe % 60;
        if (hours > 0) {
            return String.format(Locale.US, "%dj%02dm", hours, minutes);
        }
        return String.format(Locale.US, "%02d:%02d", minutes, seconds);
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
