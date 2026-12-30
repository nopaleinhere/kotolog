package com.sedate.kotolog;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.Toast;
import com.sedate.kotolog.storage.KotoLogStorage;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

public class KotoLogWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_QUICK_LOG_15M =
        "com.sedate.kotolog.widget.QUICK_LOG_15M";
    public static final String PENDING_WIDGET_LOGS_KEY =
        "kotolog:pending_widget_logs:v1";
    private static final int DEFAULT_DAILY_GOAL_MINUTES = 60;
    private static final int DEFAULT_END_OF_DAY_HOUR = 4;

    private static final int[] DAY_IDS = {
        R.id.widget_day_0,
        R.id.widget_day_1,
        R.id.widget_day_2,
        R.id.widget_day_3,
        R.id.widget_day_4,
        R.id.widget_day_5,
        R.id.widget_day_6,
    };

    public static void requestUpdate(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(appContext);
        if (manager == null) {
            return;
        }
        ComponentName componentName = new ComponentName(appContext, KotoLogWidgetProvider.class);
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
        if (context != null && intent != null && ACTION_WIDGET_QUICK_LOG_15M.equals(intent.getAction())) {
            appendQuickLog15m(context.getApplicationContext());
            requestUpdate(context.getApplicationContext());
            Context resCtx = LocaleHelper.localizedContext(context.getApplicationContext());
            Toast.makeText(
                context.getApplicationContext(),
                resCtx.getString(R.string.widget_quick_log_toast),
                Toast.LENGTH_SHORT
            ).show();
        }
    }

    public static String consumePendingWidgetLogsJson(Context context) {
        if (context == null) {
            return "";
        }
        SharedPreferences prefs = KotoLogStorage.prefs(
            context.getApplicationContext(),
            KotoLogNavigationModule.PREFS_NAME
        );
        String pending = prefs.getString(PENDING_WIDGET_LOGS_KEY, "");
        if (pending != null && !pending.isEmpty()) {
            prefs.edit().remove(PENDING_WIDGET_LOGS_KEY).apply();
            return pending;
        }
        return "";
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int widgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, widgetId);
        }
    }

    private static void appendQuickLog15m(Context context) {
        try {
            SharedPreferences prefs = KotoLogStorage.prefs(
                context,
                KotoLogNavigationModule.PREFS_NAME
            );
            String raw = prefs.getString(KotoLogNavigationModule.STATE_KEY, "");
            JSONObject state = (raw != null && !raw.isEmpty())
                ? new JSONObject(raw)
                : new JSONObject();

            String language = state.optString("selectedLanguage", "ja");
            if (language == null || language.isEmpty()) language = "ja";
            String category = state.optString("selectedCategory", "listening_active");
            if (category == null || category.isEmpty()) category = "listening_active";
            String media = state.optString("selectedMedia", "anime");
            if (media == null || media.isEmpty()) media = "anime";

            int endOfDayHour = DEFAULT_END_OF_DAY_HOUR;
            JSONObject settings = state.optJSONObject("settings");
            if (settings != null) {
                int parsed = settings.optInt("endOfDayHour", DEFAULT_END_OF_DAY_HOUR);
                if (parsed >= 0 && parsed <= 12) {
                    endOfDayHour = parsed;
                }
            }

            Calendar effectiveToday = Calendar.getInstance();
            if (endOfDayHour > 0) {
                effectiveToday.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
            }
            String dateKey = new SimpleDateFormat("yyyy-MM-dd", Locale.US)
                .format(effectiveToday.getTime());

            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            isoFmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            String createdAt = isoFmt.format(new Date());

            JSONObject entry = new JSONObject();
            entry.put("id", "wql-" + UUID.randomUUID().toString().substring(0, 8));
            entry.put("language", language);
            entry.put("category", category);
            entry.put("media", media);
            entry.put("durationMinutes", 15);
            entry.put("dateKey", dateKey);
            entry.put("createdAt", createdAt);
            entry.put("source", "quick_log");
            entry.put("verifiedLiveMinutes", 0);

            JSONArray logs = state.optJSONArray("logs");
            JSONArray nextLogs = new JSONArray();
            nextLogs.put(entry);
            if (logs != null) {
                for (int i = 0; i < logs.length(); i++) {
                    nextLogs.put(logs.get(i));
                }
            }
            state.put("logs", nextLogs);

            String pendingRaw = prefs.getString(PENDING_WIDGET_LOGS_KEY, "");
            JSONArray pendingArr = (pendingRaw != null && !pendingRaw.isEmpty())
                ? new JSONArray(pendingRaw)
                : new JSONArray();
            JSONArray nextPending = new JSONArray();
            nextPending.put(entry);
            for (int i = 0; i < pendingArr.length(); i++) {
                nextPending.put(pendingArr.get(i));
            }

            prefs.edit()
                .putString(KotoLogNavigationModule.STATE_KEY, state.toString())
                .putString(PENDING_WIDGET_LOGS_KEY, nextPending.toString())
                .apply();
        } catch (Exception ignored) {
            // Safe no-op if persisted JSON cannot be updated
        }
    }

    private static String getLocalizedLanguageLabel(Context resCtx, String code) {
        if ("ja".equals(code)) return resCtx.getString(R.string.lang_ja);
        if ("en".equals(code)) return resCtx.getString(R.string.lang_en);
        if ("ko".equals(code)) return resCtx.getString(R.string.lang_ko);
        if ("zh".equals(code)) return resCtx.getString(R.string.lang_zh);
        if ("de".equals(code)) return resCtx.getString(R.string.lang_de);
        if ("fr".equals(code)) return resCtx.getString(R.string.lang_fr);
        if ("es".equals(code)) return resCtx.getString(R.string.lang_es);
        if ("id".equals(code)) return resCtx.getString(R.string.lang_id);
        return resCtx.getString(R.string.lang_default);
    }

    private static void updateAppWidget(
        Context context,
        AppWidgetManager manager,
        int widgetId
    ) {
        Context resCtx = LocaleHelper.localizedContext(context);
        WidgetSummary summary = loadSummary(context);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_kotolog);
        views.setTextViewText(R.id.widget_today_label, resCtx.getString(R.string.widget_today_label));
        views.setTextViewText(R.id.widget_cta_text, resCtx.getString(R.string.widget_cta_start));
        views.setTextViewText(R.id.widget_quicklog_text, resCtx.getString(R.string.widget_quick_log_15m));
        views.setTextViewText(
            R.id.widget_lang_badge,
            getLocalizedLanguageLabel(resCtx, summary.selectedLanguage)
        );
        views.setTextColor(
            R.id.widget_lang_badge,
            KotoLogTimerWidgetProvider.getLanguageAccentColor(summary.selectedLanguage)
        );
        views.setTextViewText(R.id.widget_today_value, formatDuration(resCtx, summary.todayMinutes));
        views.setTextViewText(R.id.widget_goal_text, "/ " + formatDuration(resCtx, summary.dailyGoalMinutes));
        views.setTextViewText(R.id.widget_percent_text, summary.dailyPercent + "%");
        views.setTextViewText(
            R.id.widget_total_text,
            resCtx.getString(R.string.widget_total_prefix, formatDuration(resCtx, summary.totalMinutes))
        );
        views.setTextViewText(
            R.id.widget_streak_text,
            resCtx.getString(R.string.widget_streak_days, summary.streak)
        );

        boolean goalDone = summary.dailyPercent >= 100;
        views.setViewVisibility(R.id.widget_progress_bar, goalDone ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_progress_bar_done, goalDone ? View.VISIBLE : View.GONE);
        views.setProgressBar(R.id.widget_progress_bar, 100, summary.dailyPercent, false);
        views.setProgressBar(R.id.widget_progress_bar_done, 100, 100, false);
        views.setTextColor(
            R.id.widget_percent_text,
            Color.parseColor(goalDone ? "#34D399" : "#38BDF8")
        );

        boolean streakLit = summary.streak > 0;
        views.setInt(
            R.id.widget_streak_pill,
            "setBackgroundResource",
            streakLit ? R.drawable.bg_widget_streak_lit : R.drawable.bg_widget_streak_idle
        );
        views.setTextColor(
            R.id.widget_streak_text,
            Color.parseColor(streakLit ? "#FBBF24" : "#CBD5E1")
        );

        for (int i = 0; i < DAY_IDS.length; i++) {
            int mins = summary.last7DaysMinutes[i];
            int bgRes;
            if (mins <= 0) {
                bgRes = R.drawable.bg_widget_day_empty;
            } else if (mins < summary.dailyGoalMinutes) {
                bgRes = R.drawable.bg_widget_day_partial;
            } else if (i == DAY_IDS.length - 1) {
                bgRes = R.drawable.bg_widget_day_today_done;
            } else {
                bgRes = R.drawable.bg_widget_day_done;
            }
            views.setInt(DAY_IDS[i], "setBackgroundResource", bgRes);
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        PendingIntent launchPendingIntent = PendingIntent.getActivity(
            context,
            100 + widgetId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent startTimerIntent = new Intent(context, MainActivity.class)
            .setAction(MainActivity.ACTION_SHORTCUT_START_TIMER)
            .addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
            );
        PendingIntent startTimerPendingIntent = PendingIntent.getActivity(
            context,
            200 + widgetId,
            startTimerIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent quickLogIntent = new Intent(context, KotoLogWidgetProvider.class)
            .setAction(ACTION_WIDGET_QUICK_LOG_15M);
        PendingIntent quickLogPendingIntent = PendingIntent.getBroadcast(
            context,
            300 + widgetId,
            quickLogIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        views.setOnClickPendingIntent(R.id.widget_root, launchPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_cta_btn, startTimerPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_quicklog_btn, quickLogPendingIntent);

        manager.updateAppWidget(widgetId, views);
    }

    private static WidgetSummary loadSummary(Context context) {
        int dailyGoalMinutes = DEFAULT_DAILY_GOAL_MINUTES;
        int endOfDayHour = DEFAULT_END_OF_DAY_HOUR;
        String selectedLanguage = "ja";
        Map<String, Integer> dailyTotalsForLang = new HashMap<>();
        Map<String, Integer> dailyTotalsGlobalStreak = new HashMap<>();
        int totalMinutes = 0;

        try {
            SharedPreferences prefs = KotoLogStorage.prefs(
                context,
                KotoLogNavigationModule.PREFS_NAME
            );
            String raw = prefs.getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject state = new JSONObject(raw);
                String parsedLang = state.optString("selectedLanguage", "ja");
                if (parsedLang != null && !parsedLang.isEmpty()) {
                    selectedLanguage = parsedLang;
                }
                int parsedGoal = state.optInt("dailyGoalMinutes", DEFAULT_DAILY_GOAL_MINUTES);
                if (parsedGoal > 0) {
                    dailyGoalMinutes = parsedGoal;
                }
                JSONObject goalsByLang = state.optJSONObject("dailyGoalsByLanguage");
                if (goalsByLang != null) {
                    int langGoal = goalsByLang.optInt(selectedLanguage, 0);
                    if (langGoal > 0) {
                        dailyGoalMinutes = langGoal;
                    }
                }
                JSONObject settings = state.optJSONObject("settings");
                if (settings != null) {
                    int parsedEndHour = settings.optInt("endOfDayHour", DEFAULT_END_OF_DAY_HOUR);
                    if (parsedEndHour >= 0 && parsedEndHour <= 12) {
                        endOfDayHour = parsedEndHour;
                    }
                }
                JSONArray logs = state.optJSONArray("logs");
                if (logs != null) {
                    for (int i = 0; i < logs.length(); i++) {
                        JSONObject log = logs.optJSONObject(i);
                        if (log == null) {
                            continue;
                        }
                        int duration = Math.max(0, log.optInt("durationMinutes", 0));
                        String dateKey = log.optString("dateKey", "");
                        String logLang = log.optString("language", "");
                        if (logLang == null || logLang.isEmpty()) {
                            logLang = "ja";
                        }
                        String source = log.optString("source", "");
                        if (duration > 0 && !dateKey.isEmpty() && !"quick_log".equals(source)) {
                            Integer prevStreak = dailyTotalsGlobalStreak.get(dateKey);
                            dailyTotalsGlobalStreak.put(dateKey, (prevStreak != null ? prevStreak : 0) + duration);
                        }
                        if (selectedLanguage.equals(logLang)) {
                            totalMinutes += duration;
                            if (duration > 0 && !dateKey.isEmpty()) {
                                Integer prev = dailyTotalsForLang.get(dateKey);
                                dailyTotalsForLang.put(dateKey, (prev != null ? prev : 0) + duration);
                            }
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // Render safe default metrics if persisted JSON is empty or invalid
        }

        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        Calendar effectiveToday = Calendar.getInstance();
        if (endOfDayHour > 0) {
            effectiveToday.add(Calendar.HOUR_OF_DAY, -endOfDayHour);
        }
        String todayKey = fmt.format(effectiveToday.getTime());

        Integer todayBoxed = dailyTotalsForLang.get(todayKey);
        int todayMinutes = todayBoxed != null ? todayBoxed : 0;
        int dailyPercent = Math.min(
            100,
            Math.max(0, Math.round((todayMinutes * 100.0f) / dailyGoalMinutes))
        );

        int[] last7DaysMinutes = new int[7];
        for (int i = 0; i < 7; i++) {
            Calendar dayCal = (Calendar) effectiveToday.clone();
            dayCal.add(Calendar.DAY_OF_MONTH, i - 6);
            String key = fmt.format(dayCal.getTime());
            Integer mins = dailyTotalsForLang.get(key);
            last7DaysMinutes[i] = mins != null ? mins : 0;
        }

        Integer todayStreakBoxed = dailyTotalsGlobalStreak.get(todayKey);
        int todayStreakMinutes = todayStreakBoxed != null ? todayStreakBoxed : 0;
        Calendar streakCursor = (Calendar) effectiveToday.clone();
        if (todayStreakMinutes <= 0) {
            streakCursor.add(Calendar.DAY_OF_MONTH, -1);
        }
        int streak = 0;
        while (true) {
            String key = fmt.format(streakCursor.getTime());
            Integer mins = dailyTotalsGlobalStreak.get(key);
            if (mins == null || mins <= 0) {
                break;
            }
            streak++;
            streakCursor.add(Calendar.DAY_OF_MONTH, -1);
        }

        return new WidgetSummary(
            selectedLanguage,
            todayMinutes,
            dailyGoalMinutes,
            totalMinutes,
            dailyPercent,
            streak,
            last7DaysMinutes
        );
    }

    private static String formatDuration(Context resCtx, int totalMinutes) {
        int safe = Math.max(0, totalMinutes);
        int hours = safe / 60;
        int mins = safe % 60;
        if (hours == 0) {
            return resCtx.getString(R.string.widget_duration_min, mins);
        }
        if (mins == 0) {
            return resCtx.getString(R.string.widget_duration_hr, hours);
        }
        return resCtx.getString(R.string.widget_duration_hr_min, hours, mins);
    }

    private static final class WidgetSummary {
        final String selectedLanguage;
        final int todayMinutes;
        final int dailyGoalMinutes;
        final int totalMinutes;
        final int dailyPercent;
        final int streak;
        final int[] last7DaysMinutes;

        WidgetSummary(
            String selectedLanguage,
            int todayMinutes,
            int dailyGoalMinutes,
            int totalMinutes,
            int dailyPercent,
            int streak,
            int[] last7DaysMinutes
        ) {
            this.selectedLanguage = selectedLanguage;
            this.todayMinutes = todayMinutes;
            this.dailyGoalMinutes = dailyGoalMinutes;
            this.totalMinutes = totalMinutes;
            this.dailyPercent = dailyPercent;
            this.streak = streak;
            this.last7DaysMinutes = last7DaysMinutes;
        }
    }
}
