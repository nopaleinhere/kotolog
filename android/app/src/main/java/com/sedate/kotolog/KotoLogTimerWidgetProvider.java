package com.sedate.kotolog;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import java.util.Locale;

public class KotoLogTimerWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_TOGGLE = "com.sedate.kotolog.widget.TIMER_TOGGLE";
    public static final String ACTION_WIDGET_RESET = "com.sedate.kotolog.widget.TIMER_RESET";
    public static final String ACTION_WIDGET_SAVE = "com.sedate.kotolog.widget.TIMER_SAVE";

    public static void requestUpdate(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(appContext);
        if (manager == null) {
            return;
        }
        ComponentName componentName = new ComponentName(appContext, KotoLogTimerWidgetProvider.class);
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
        String action = intent.getAction();
        if (ACTION_WIDGET_TOGGLE.equals(action)) {
            if (TimerForegroundService.isTimerActive()) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_TOGGLE_PAUSE)
                );
            } else {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_UPDATE)
                        .putExtra(TimerForegroundService.EXTRA_RUNNING, true)
                        .putExtra(TimerForegroundService.EXTRA_ELAPSED_SECONDS, 0)
                        .putExtra(TimerForegroundService.EXTRA_LABEL, "Active Listening • Anime")
                        .putExtra(TimerForegroundService.EXTRA_FROM_WIDGET, true)
                );
            }
        } else if (ACTION_WIDGET_RESET.equals(action)) {
            if (TimerForegroundService.isTimerActive()) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_RESET)
                );
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_SAVE.equals(action)) {
            if (TimerForegroundService.isTimerActive()) {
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

    private static void updateAppWidget(
        Context context,
        AppWidgetManager manager,
        int widgetId
    ) {
        boolean active = TimerForegroundService.isTimerActive();
        boolean running = TimerForegroundService.isTimerRunning();
        int accumulatedSeconds = TimerForegroundService.getLiveAccumulatedSeconds();
        long startElapsedMs = TimerForegroundService.getLiveStartElapsedRealtimeMs();
        String label = TimerForegroundService.getLiveLabel();
        boolean isCountdownActive =
            TimerForegroundService.isCountdownMode()
                && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;
        int countdownTarget = TimerForegroundService.getLiveCountdownTargetSeconds();

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_kotolog_timer);

        if (!active) {
            views.setInt(
                R.id.widget_timer_icon_bg,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_grey
            );
            views.setChronometerCountDown(R.id.widget_timer_chronometer, false);
            views.setChronometer(
                R.id.widget_timer_chronometer,
                SystemClock.elapsedRealtime(),
                null,
                false
            );
            views.setViewVisibility(R.id.widget_timer_chronometer, View.GONE);
            views.setViewVisibility(R.id.widget_timer_static, View.VISIBLE);
            views.setTextViewText(R.id.widget_timer_static, "00:00");
            views.setTextViewText(R.id.widget_timer_status, "Siap fokus • Ketuk ▶");
            views.setInt(
                R.id.widget_timer_toggle_btn,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_red
            );
            views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
            views.setViewVisibility(R.id.widget_timer_reset_btn, View.GONE);
            views.setViewVisibility(R.id.widget_timer_save_btn, View.GONE);
        } else if (running) {
            views.setInt(
                R.id.widget_timer_icon_bg,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_red
            );
            if (isCountdownActive) {
                int remainingAtStart = Math.max(0, countdownTarget - accumulatedSeconds);
                long base = startElapsedMs + (long) remainingAtStart * 1000L;
                if (base > SystemClock.elapsedRealtime()) {
                    views.setChronometerCountDown(R.id.widget_timer_chronometer, true);
                    views.setChronometer(R.id.widget_timer_chronometer, base, null, true);
                    views.setViewVisibility(R.id.widget_timer_chronometer, View.VISIBLE);
                    views.setViewVisibility(R.id.widget_timer_static, View.GONE);
                    views.setTextViewText(R.id.widget_timer_status, label + " • Hitung Mundur");
                } else {
                    views.setChronometerCountDown(R.id.widget_timer_chronometer, true);
                    views.setChronometer(
                        R.id.widget_timer_chronometer,
                        SystemClock.elapsedRealtime(),
                        null,
                        false
                    );
                    views.setViewVisibility(R.id.widget_timer_chronometer, View.GONE);
                    views.setViewVisibility(R.id.widget_timer_static, View.VISIBLE);
                    views.setTextViewText(R.id.widget_timer_static, "00:00");
                    views.setTextViewText(R.id.widget_timer_status, label + " • Selesai");
                }
            } else {
                long base = startElapsedMs - (long) accumulatedSeconds * 1000L;
                views.setChronometerCountDown(R.id.widget_timer_chronometer, false);
                views.setChronometer(R.id.widget_timer_chronometer, base, null, true);
                views.setViewVisibility(R.id.widget_timer_chronometer, View.VISIBLE);
                views.setViewVisibility(R.id.widget_timer_static, View.GONE);
                views.setTextViewText(R.id.widget_timer_status, label + " • Berjalan");
            }
            views.setInt(
                R.id.widget_timer_toggle_btn,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_grey
            );
            views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_pause);
            views.setViewVisibility(R.id.widget_timer_reset_btn, View.VISIBLE);
            views.setViewVisibility(R.id.widget_timer_save_btn, View.VISIBLE);
        } else {
            int currentElapsed = TimerForegroundService.getCurrentLiveElapsedSeconds();
            int displaySeconds = isCountdownActive
                ? Math.max(0, countdownTarget - currentElapsed)
                : currentElapsed;
            views.setInt(
                R.id.widget_timer_icon_bg,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_amber
            );
            views.setChronometerCountDown(R.id.widget_timer_chronometer, isCountdownActive);
            views.setChronometer(
                R.id.widget_timer_chronometer,
                SystemClock.elapsedRealtime(),
                null,
                false
            );
            views.setViewVisibility(R.id.widget_timer_chronometer, View.GONE);
            views.setViewVisibility(R.id.widget_timer_static, View.VISIBLE);
            views.setTextViewText(R.id.widget_timer_static, formatSeconds(displaySeconds));
            views.setTextViewText(
                R.id.widget_timer_status,
                label + (isCountdownActive ? " • Mundur Dijeda" : " • Dijeda")
            );
            views.setInt(
                R.id.widget_timer_toggle_btn,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_red
            );
            views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
            views.setViewVisibility(R.id.widget_timer_reset_btn, View.VISIBLE);
            views.setViewVisibility(R.id.widget_timer_save_btn, View.VISIBLE);
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent openPendingIntent = PendingIntent.getActivity(
            context,
            200 + widgetId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_timer_icon_bg, openPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_timer_info, openPendingIntent);

        views.setOnClickPendingIntent(
            R.id.widget_timer_toggle_btn,
            buildActionPendingIntent(context, ACTION_WIDGET_TOGGLE, 210 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_timer_reset_btn,
            buildActionPendingIntent(context, ACTION_WIDGET_RESET, 220 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_timer_save_btn,
            buildActionPendingIntent(context, ACTION_WIDGET_SAVE, 230 + widgetId)
        );

        manager.updateAppWidget(widgetId, views);
    }

    private static PendingIntent buildActionPendingIntent(
        Context context,
        String action,
        int requestCode
    ) {
        Intent actionIntent = new Intent(context, KotoLogTimerWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            actionIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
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
