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
import com.sedate.kotolog.storage.KotoLogStorage;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public class KotoLogWidgetProvider extends AppWidgetProvider {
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
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int widgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, widgetId);
        }
    }

    private static void updateAppWidget(
        Context context,
        AppWidgetManager manager,
        int widgetId
    ) {
        WidgetSummary summary = loadSummary(context);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_kotolog);
        views.setTextViewText(
            R.id.widget_lang_badge,
            KotoLogTimerWidgetProvider.getLanguageLabel(summary.selectedLanguage)
        );
        views.setTextColor(
            R.id.widget_lang_badge,
            KotoLogTimerWidgetProvider.getLanguageAccentColor(summary.selectedLanguage)
        );
        views.setTextViewText(R.id.widget_today_value, formatDuration(summary.todayMinutes));
        views.setTextViewText(R.id.widget_goal_text, "/ " + formatDuration(summary.dailyGoalMinutes));
        views.setTextViewText(R.id.widget_percent_text, summary.dailyPercent + "%");
        views.setTextViewText(R.id.widget_total_text, "Total " + formatDuration(summary.totalMinutes));
        views.setTextViewText(R.id.widget_streak_text, summary.streak + " hari");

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
        views.setOnClickPendingIntent(R.id.widget_root, launchPendingIntent);
        views.setOnClickPendingIntent(R.id.widget_cta_btn, launchPendingIntent);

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

    private static String formatDuration(int totalMinutes) {
        int safe = Math.max(0, totalMinutes);
        int hours = safe / 60;
        int mins = safe % 60;
        if (hours == 0) {
            return mins + "m";
        }
        if (mins == 0) {
            return hours + "j";
        }
        return hours + "j " + mins + "m";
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
