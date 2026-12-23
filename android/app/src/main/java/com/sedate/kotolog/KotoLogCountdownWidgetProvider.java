package com.sedate.kotolog;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import java.util.Locale;
import org.json.JSONObject;

public class KotoLogCountdownWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_COUNTDOWN_TOGGLE = "com.sedate.kotolog.widget.COUNTDOWN_TOGGLE";
    public static final String ACTION_COUNTDOWN_RESET = "com.sedate.kotolog.widget.COUNTDOWN_RESET";
    public static final String ACTION_COUNTDOWN_SAVE = "com.sedate.kotolog.widget.COUNTDOWN_SAVE";
    public static final String ACTION_COUNTDOWN_DEC = "com.sedate.kotolog.widget.COUNTDOWN_DEC";
    public static final String ACTION_COUNTDOWN_INC = "com.sedate.kotolog.widget.COUNTDOWN_INC";

    private static final String PREFS_NAME = "kotolog_countdown_widget_prefs";
    private static final String KEY_PRESET_MINUTES = "preset_minutes";
    private static final int DEFAULT_PRESET_MINUTES = 25;
    private static final int MIN_PRESET_MINUTES = 5;
    private static final int MAX_PRESET_MINUTES = 180;
    private static final int STEP_MINUTES = 5;

    private static int getPresetMinutes(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int saved = prefs.getInt(KEY_PRESET_MINUTES, DEFAULT_PRESET_MINUTES);
        return Math.max(MIN_PRESET_MINUTES, Math.min(MAX_PRESET_MINUTES, saved));
    }

    private static void setPresetMinutes(Context context, int minutes) {
        int clamped = Math.max(MIN_PRESET_MINUTES, Math.min(MAX_PRESET_MINUTES, minutes));
        context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_PRESET_MINUTES, clamped)
            .apply();
    }

    public static void requestUpdate(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(appContext);
        if (manager == null) {
            return;
        }
        ComponentName componentName = new ComponentName(appContext, KotoLogCountdownWidgetProvider.class);
        int[] widgetIds = manager.getAppWidgetIds(componentName);
        if (widgetIds != null && widgetIds.length > 0) {
            for (int widgetId : widgetIds) {
                updateAppWidget(appContext, manager, widgetId);
            }
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (context == null || intent == null) {
            return;
        }
        TimerForegroundService.hydrateStaticStateFromPrefs(context);
        String action = intent.getAction();
        if (ACTION_COUNTDOWN_DEC.equals(action)) {
            setPresetMinutes(context, getPresetMinutes(context) - STEP_MINUTES);
            requestUpdate(context);
        } else if (ACTION_COUNTDOWN_INC.equals(action)) {
            setPresetMinutes(context, getPresetMinutes(context) + STEP_MINUTES);
            requestUpdate(context);
        } else if (ACTION_COUNTDOWN_TOGGLE.equals(action)) {
            boolean isCountdownActive =
                TimerForegroundService.isTimerActive()
                    && TimerForegroundService.isCountdownMode()
                    && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;
            int remaining = isCountdownActive
                ? Math.max(
                    0,
                    TimerForegroundService.getLiveCountdownTargetSeconds()
                        - TimerForegroundService.getCurrentLiveElapsedSeconds()
                )
                : 0;
            if (isCountdownActive && remaining > 0) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_TOGGLE_PAUSE)
                );
            } else {
                int presetMinutes = getPresetMinutes(context);
                int targetSeconds = presetMinutes * 60;
                String metaJson = "";
                try {
                    JSONObject meta = new JSONObject();
                    meta.put("timerMode", "countdown");
                    meta.put("countdownTargetSeconds", targetSeconds);
                    meta.put("category", "listening_active");
                    meta.put("media", "anime");
                    metaJson = meta.toString();
                } catch (Exception ignored) {
                    // Fallback empty meta JSON
                }
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_UPDATE)
                        .putExtra(TimerForegroundService.EXTRA_RUNNING, true)
                        .putExtra(TimerForegroundService.EXTRA_ELAPSED_SECONDS, 0)
                        .putExtra(TimerForegroundService.EXTRA_LABEL, "Hitung Mundur • " + presetMinutes + "m")
                        .putExtra(TimerForegroundService.EXTRA_META_JSON, metaJson)
                        .putExtra(TimerForegroundService.EXTRA_IS_COUNTDOWN, true)
                        .putExtra(TimerForegroundService.EXTRA_COUNTDOWN_TARGET_SECONDS, targetSeconds)
                        .putExtra(TimerForegroundService.EXTRA_FROM_WIDGET, true)
                );
            }
        } else if (ACTION_COUNTDOWN_RESET.equals(action)) {
            boolean isCountdownActive =
                TimerForegroundService.isTimerActive()
                    && TimerForegroundService.isCountdownMode()
                    && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;
            if (isCountdownActive) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_RESET)
                );
            }
            requestUpdate(context);
        } else if (ACTION_COUNTDOWN_SAVE.equals(action)) {
            boolean isCountdownActive =
                TimerForegroundService.isTimerActive()
                    && TimerForegroundService.isCountdownMode()
                    && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;
            if (isCountdownActive) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_SAVE)
                );
            }
            requestUpdate(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        TimerForegroundService.hydrateStaticStateFromPrefs(context);
        for (int widgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, widgetId);
        }
    }

    private static void startServiceCommand(Context context, Intent serviceIntent) {
        try {
            ContextCompat.startForegroundService(context.getApplicationContext(), serviceIntent);
        } catch (Exception ignored) {
            // Ignore if OS rejects service launch from background restriction
        }
    }

    private static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
        boolean active = TimerForegroundService.isTimerActive();
        boolean running = TimerForegroundService.isTimerRunning();
        boolean isCountdownActive =
            active
                && TimerForegroundService.isCountdownMode()
                && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;
        int targetSeconds = TimerForegroundService.getLiveCountdownTargetSeconds();
        int presetMinutes = getPresetMinutes(context);

        RemoteViews views =
            new RemoteViews(context.getPackageName(), R.layout.widget_kotolog_countdown);

        if (!isCountdownActive) {
            views.setInt(
                R.id.widget_countdown_icon_bg,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_grey
            );
            views.setTextViewText(R.id.widget_countdown_time, formatSeconds(presetMinutes * 60));
            views.setTextViewText(R.id.widget_countdown_status, "Hitung Mundur • Siap");
            views.setViewVisibility(R.id.widget_countdown_dec_btn, View.VISIBLE);
            views.setViewVisibility(R.id.widget_countdown_inc_btn, View.VISIBLE);
            views.setInt(
                R.id.widget_countdown_toggle_btn,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_red
            );
            views.setImageViewResource(R.id.widget_countdown_toggle_icon, R.drawable.ic_overlay_play);
            views.setViewVisibility(R.id.widget_countdown_reset_btn, View.GONE);
            views.setViewVisibility(R.id.widget_countdown_save_btn, View.GONE);
        } else {
            int currentElapsed = TimerForegroundService.getCurrentLiveElapsedSeconds();
            int remaining = Math.max(0, targetSeconds - currentElapsed);
            String label = TimerForegroundService.getLiveLabel();
            views.setTextViewText(R.id.widget_countdown_time, formatSeconds(remaining));
            views.setViewVisibility(R.id.widget_countdown_dec_btn, View.GONE);
            views.setViewVisibility(R.id.widget_countdown_inc_btn, View.GONE);
            views.setViewVisibility(R.id.widget_countdown_reset_btn, View.VISIBLE);
            views.setViewVisibility(R.id.widget_countdown_save_btn, View.VISIBLE);

            if (remaining == 0) {
                views.setInt(
                    R.id.widget_countdown_icon_bg,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_save
                );
                views.setTextViewText(R.id.widget_countdown_status, label + " • Selesai");
                views.setInt(
                    R.id.widget_countdown_toggle_btn,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_red
                );
                views.setImageViewResource(R.id.widget_countdown_toggle_icon, R.drawable.ic_overlay_play);
            } else if (running) {
                views.setInt(
                    R.id.widget_countdown_icon_bg,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_red
                );
                views.setTextViewText(R.id.widget_countdown_status, label + " • Berjalan");
                views.setInt(
                    R.id.widget_countdown_toggle_btn,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_grey
                );
                views.setImageViewResource(R.id.widget_countdown_toggle_icon, R.drawable.ic_overlay_pause);
            } else {
                views.setInt(
                    R.id.widget_countdown_icon_bg,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_amber
                );
                views.setTextViewText(R.id.widget_countdown_status, label + " • Dijeda");
                views.setInt(
                    R.id.widget_countdown_toggle_btn,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_red
                );
                views.setImageViewResource(R.id.widget_countdown_toggle_icon, R.drawable.ic_overlay_play);
            }
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent openPendingIntent = PendingIntent.getActivity(
            context,
            300 + widgetId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_countdown_icon_bg, openPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_countdown_info, openPendingIntent);

        views.setOnClickPendingIntent(
            R.id.widget_countdown_dec_btn,
            buildActionPendingIntent(context, ACTION_COUNTDOWN_DEC, 310 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_countdown_inc_btn,
            buildActionPendingIntent(context, ACTION_COUNTDOWN_INC, 320 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_countdown_toggle_btn,
            buildActionPendingIntent(context, ACTION_COUNTDOWN_TOGGLE, 330 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_countdown_reset_btn,
            buildActionPendingIntent(context, ACTION_COUNTDOWN_RESET, 340 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_countdown_save_btn,
            buildActionPendingIntent(context, ACTION_COUNTDOWN_SAVE, 350 + widgetId)
        );

        manager.updateAppWidget(widgetId, views);
    }

    private static PendingIntent buildActionPendingIntent(
        Context context,
        String action,
        int requestCode
    ) {
        Intent actionIntent =
            new Intent(context, KotoLogCountdownWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            actionIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static String formatSeconds(int totalSeconds) {
        int safe = Math.max(0, totalSeconds);
        int hours = safe / 3600;
        int minutes = (safe % 3600) / 60;
        int seconds = safe % 60;
        if (hours > 0) {
            return String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds);
        }
        return String.format(Locale.US, "%02d:%02d", minutes, seconds);
    }
}
