package com.sedate.kotolog;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import java.util.Locale;
import org.json.JSONObject;

public class KotoLogTimerWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_TOGGLE = "com.sedate.kotolog.widget.TIMER_TOGGLE";
    public static final String ACTION_WIDGET_RESET = "com.sedate.kotolog.widget.TIMER_RESET";
    public static final String ACTION_WIDGET_SAVE = "com.sedate.kotolog.widget.TIMER_SAVE";
    public static final String ACTION_WIDGET_SWITCH_MODE = "com.sedate.kotolog.widget.TIMER_SWITCH_MODE";
    public static final String ACTION_WIDGET_MODE_STOPWATCH = "com.sedate.kotolog.widget.TIMER_MODE_STOPWATCH";
    public static final String ACTION_WIDGET_MODE_COUNTDOWN = "com.sedate.kotolog.widget.TIMER_MODE_COUNTDOWN";
    public static final String ACTION_WIDGET_DEC = "com.sedate.kotolog.widget.TIMER_DEC";
    public static final String ACTION_WIDGET_INC = "com.sedate.kotolog.widget.TIMER_INC";

    private static final String PREFS_NAME = "kotolog_timer_widget_prefs";
    private static final String KEY_WIDGET_MODE = "widget_mode";
    private static final String KEY_PRESET_MINUTES = "preset_minutes";
    private static final String MODE_STOPWATCH = "stopwatch";
    private static final String MODE_COUNTDOWN = "countdown";
    private static final int DEFAULT_PRESET_MINUTES = 25;
    private static final int MIN_PRESET_MINUTES = 5;
    private static final int MAX_PRESET_MINUTES = 180;
    private static final int STEP_MINUTES = 5;

    private static SharedPreferences getPrefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private static boolean isCountdownPreference(Context context) {
        return MODE_COUNTDOWN.equals(getPrefs(context).getString(KEY_WIDGET_MODE, MODE_STOPWATCH));
    }

    private static void setCountdownPreference(Context context, boolean countdown) {
        getPrefs(context)
            .edit()
            .putString(KEY_WIDGET_MODE, countdown ? MODE_COUNTDOWN : MODE_STOPWATCH)
            .apply();
    }

    private static int getPresetMinutes(Context context) {
        int saved = getPrefs(context).getInt(KEY_PRESET_MINUTES, DEFAULT_PRESET_MINUTES);
        return Math.max(MIN_PRESET_MINUTES, Math.min(MAX_PRESET_MINUTES, saved));
    }

    private static void setPresetMinutes(Context context, int minutes) {
        int clamped = Math.max(MIN_PRESET_MINUTES, Math.min(MAX_PRESET_MINUTES, minutes));
        getPrefs(context).edit().putInt(KEY_PRESET_MINUTES, clamped).apply();
    }

    private static String getSelectedLanguageCode(Context context) {
        try {
            SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(
                KotoLogNavigationModule.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            String raw = prefs.getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject json = new JSONObject(raw);
                String code = json.optString("selectedLanguage", "ja");
                if (code != null && !code.isEmpty()) {
                    return code;
                }
            }
        } catch (Exception ignored) {
            // Fallback to default language code
        }
        return "ja";
    }

    private static String getLanguageLabel(String code) {
        if ("en".equals(code)) return "Inggris";
        if ("ko".equals(code)) return "Korea";
        if ("zh".equals(code)) return "Mandarin";
        if ("es".equals(code)) return "Spanyol";
        if ("de".equals(code)) return "Jerman";
        if ("fr".equals(code)) return "Prancis";
        if ("ar".equals(code)) return "Arab";
        return "Jepang";
    }

    private static int getLanguageAccentColor(String code) {
        if ("en".equals(code)) return Color.parseColor("#60A5FA");
        if ("ko".equals(code)) return Color.parseColor("#A78BFA");
        if ("zh".equals(code)) return Color.parseColor("#F87171");
        if ("es".equals(code)) return Color.parseColor("#FBBF24");
        if ("de".equals(code)) return Color.parseColor("#34D399");
        if ("fr".equals(code)) return Color.parseColor("#F472B6");
        if ("ar".equals(code)) return Color.parseColor("#2DD4BF");
        return Color.parseColor("#38BDF8");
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
        TimerForegroundService.hydrateStaticStateFromPrefs(context);
        String action = intent.getAction();
        boolean active = TimerForegroundService.isTimerActive();
        boolean isCountdownActive =
            active
                && TimerForegroundService.isCountdownMode()
                && TimerForegroundService.getLiveCountdownTargetSeconds() > 0;

        if (ACTION_WIDGET_SWITCH_MODE.equals(action)) {
            if (!active) {
                setCountdownPreference(context, !isCountdownPreference(context));
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_MODE_STOPWATCH.equals(action)) {
            if (!active) {
                setCountdownPreference(context, false);
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_MODE_COUNTDOWN.equals(action)) {
            if (!active) {
                setCountdownPreference(context, true);
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_DEC.equals(action)) {
            if (!active) {
                setPresetMinutes(context, getPresetMinutes(context) - STEP_MINUTES);
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_INC.equals(action)) {
            if (!active) {
                setPresetMinutes(context, getPresetMinutes(context) + STEP_MINUTES);
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_TOGGLE.equals(action)) {
            int remaining = isCountdownActive
                ? Math.max(
                    0,
                    TimerForegroundService.getLiveCountdownTargetSeconds()
                        - TimerForegroundService.getCurrentLiveElapsedSeconds()
                )
                : 0;
            if (active && (!isCountdownActive || remaining > 0)) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_TOGGLE_PAUSE)
                );
            } else {
                boolean wantCountdown = isCountdownActive || isCountdownPreference(context);
                int presetMinutes = getPresetMinutes(context);
                int targetSeconds = wantCountdown ? presetMinutes * 60 : 0;
                String label = wantCountdown
                    ? "Hitung Mundur • " + presetMinutes + "m"
                    : "Active Listening • Anime";
                String metaJson = "";
                try {
                    JSONObject meta = new JSONObject();
                    meta.put("timerMode", wantCountdown ? MODE_COUNTDOWN : MODE_STOPWATCH);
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
                        .putExtra(TimerForegroundService.EXTRA_LABEL, label)
                        .putExtra(TimerForegroundService.EXTRA_META_JSON, metaJson)
                        .putExtra(TimerForegroundService.EXTRA_IS_COUNTDOWN, wantCountdown)
                        .putExtra(TimerForegroundService.EXTRA_COUNTDOWN_TARGET_SECONDS, targetSeconds)
                        .putExtra(TimerForegroundService.EXTRA_FROM_WIDGET, true)
                );
            }
        } else if (ACTION_WIDGET_RESET.equals(action)) {
            if (active) {
                startServiceCommand(
                    context,
                    new Intent(context, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_RESET)
                );
            }
            requestUpdate(context);
        } else if (ACTION_WIDGET_SAVE.equals(action)) {
            if (active) {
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
        boolean wantCountdown = isCountdownPreference(context);
        int presetMinutes = getPresetMinutes(context);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_kotolog_timer);

        String langCode = getSelectedLanguageCode(context);
        views.setTextViewText(R.id.widget_timer_lang_badge, getLanguageLabel(langCode));
        views.setTextColor(R.id.widget_timer_lang_badge, getLanguageAccentColor(langCode));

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
            views.setViewVisibility(R.id.widget_timer_idle_bar, View.VISIBLE);
            views.setInt(
                R.id.widget_timer_mode_stopwatch,
                "setBackgroundResource",
                wantCountdown ? android.R.color.transparent : R.drawable.bg_widget_segment_active
            );
            views.setTextColor(
                R.id.widget_timer_mode_stopwatch,
                Color.parseColor(wantCountdown ? "#94A3B8" : "#FFFFFF")
            );
            views.setInt(
                R.id.widget_timer_mode_countdown,
                "setBackgroundResource",
                wantCountdown ? R.drawable.bg_widget_segment_active : android.R.color.transparent
            );
            views.setTextColor(
                R.id.widget_timer_mode_countdown,
                Color.parseColor(wantCountdown ? "#FFFFFF" : "#94A3B8")
            );
            if (wantCountdown) {
                views.setTextViewText(R.id.widget_timer_static, formatSeconds(presetMinutes * 60));
                views.setTextViewText(R.id.widget_timer_status, "Hitung Mundur • Siap");
                views.setViewVisibility(R.id.widget_timer_step_group, View.VISIBLE);
            } else {
                views.setTextViewText(R.id.widget_timer_static, "00:00");
                views.setTextViewText(R.id.widget_timer_status, "Stopwatch • Siap");
                views.setViewVisibility(R.id.widget_timer_step_group, View.GONE);
            }
            views.setInt(
                R.id.widget_timer_toggle_btn,
                "setBackgroundResource",
                R.drawable.bg_overlay_circle_red
            );
            views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
            views.setViewVisibility(R.id.widget_timer_reset_btn, View.GONE);
            views.setViewVisibility(R.id.widget_timer_save_btn, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_timer_idle_bar, View.VISIBLE);
            views.setInt(
                R.id.widget_timer_mode_stopwatch,
                "setBackgroundResource",
                isCountdownActive ? android.R.color.transparent : R.drawable.bg_widget_segment_disabled
            );
            views.setTextColor(
                R.id.widget_timer_mode_stopwatch,
                Color.parseColor(isCountdownActive ? "#475569" : "#64748B")
            );
            views.setInt(
                R.id.widget_timer_mode_countdown,
                "setBackgroundResource",
                isCountdownActive ? R.drawable.bg_widget_segment_disabled : android.R.color.transparent
            );
            views.setTextColor(
                R.id.widget_timer_mode_countdown,
                Color.parseColor(isCountdownActive ? "#64748B" : "#475569")
            );
            views.setViewVisibility(R.id.widget_timer_step_group, View.GONE);
            views.setViewVisibility(R.id.widget_timer_reset_btn, View.VISIBLE);
            views.setViewVisibility(R.id.widget_timer_save_btn, View.VISIBLE);

            if (isCountdownActive) {
                int currentElapsed = TimerForegroundService.getCurrentLiveElapsedSeconds();
                int remaining = Math.max(0, countdownTarget - currentElapsed);
                views.setChronometer(
                    R.id.widget_timer_chronometer,
                    SystemClock.elapsedRealtime(),
                    null,
                    false
                );
                views.setViewVisibility(R.id.widget_timer_chronometer, View.GONE);
                views.setViewVisibility(R.id.widget_timer_static, View.VISIBLE);
                views.setTextViewText(R.id.widget_timer_static, formatSeconds(remaining));
                if (remaining == 0) {
                    views.setInt(
                        R.id.widget_timer_icon_bg,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_save
                    );
                    views.setTextViewText(R.id.widget_timer_status, label + " • Selesai");
                    views.setInt(
                        R.id.widget_timer_toggle_btn,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_red
                    );
                    views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
                } else if (running) {
                    views.setInt(
                        R.id.widget_timer_icon_bg,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_red
                    );
                    views.setTextViewText(R.id.widget_timer_status, label + " • Berjalan");
                    views.setInt(
                        R.id.widget_timer_toggle_btn,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_grey
                    );
                    views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_pause);
                } else {
                    views.setInt(
                        R.id.widget_timer_icon_bg,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_amber
                    );
                    views.setTextViewText(R.id.widget_timer_status, label + " • Dijeda");
                    views.setInt(
                        R.id.widget_timer_toggle_btn,
                        "setBackgroundResource",
                        R.drawable.bg_overlay_circle_red
                    );
                    views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
                }
            } else if (running) {
                long base = startElapsedMs - (long) accumulatedSeconds * 1000L;
                views.setInt(
                    R.id.widget_timer_icon_bg,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_red
                );
                views.setChronometerCountDown(R.id.widget_timer_chronometer, false);
                views.setChronometer(R.id.widget_timer_chronometer, base, null, true);
                views.setViewVisibility(R.id.widget_timer_chronometer, View.VISIBLE);
                views.setViewVisibility(R.id.widget_timer_static, View.GONE);
                views.setTextViewText(R.id.widget_timer_status, label + " • Berjalan");
                views.setInt(
                    R.id.widget_timer_toggle_btn,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_grey
                );
                views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_pause);
            } else {
                int currentElapsed = TimerForegroundService.getCurrentLiveElapsedSeconds();
                views.setInt(
                    R.id.widget_timer_icon_bg,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_amber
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
                views.setTextViewText(R.id.widget_timer_static, formatSeconds(currentElapsed));
                views.setTextViewText(R.id.widget_timer_status, label + " • Dijeda");
                views.setInt(
                    R.id.widget_timer_toggle_btn,
                    "setBackgroundResource",
                    R.drawable.bg_overlay_circle_red
                );
                views.setImageViewResource(R.id.widget_timer_toggle_icon, R.drawable.ic_overlay_play);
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
            200 + widgetId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_timer_icon_bg, openPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_timer_info, openPendingIntent);

        views.setOnClickPendingIntent(
            R.id.widget_timer_dec_btn,
            buildActionPendingIntent(context, ACTION_WIDGET_DEC, 240 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_timer_inc_btn,
            buildActionPendingIntent(context, ACTION_WIDGET_INC, 250 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_timer_mode_stopwatch,
            buildActionPendingIntent(context, ACTION_WIDGET_MODE_STOPWATCH, 260 + widgetId)
        );
        views.setOnClickPendingIntent(
            R.id.widget_timer_mode_countdown,
            buildActionPendingIntent(context, ACTION_WIDGET_MODE_COUNTDOWN, 270 + widgetId)
        );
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
