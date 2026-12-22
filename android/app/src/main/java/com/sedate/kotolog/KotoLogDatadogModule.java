package com.sedate.kotolog;

import android.content.Context;
import android.util.Log;
import com.datadog.android.rum.GlobalRumMonitor;
import com.datadog.android.rum.RumActionType;
import com.lynx.jsbridge.LynxMethod;
import com.lynx.jsbridge.LynxModule;
import java.util.Collections;
import java.util.Set;

public class KotoLogDatadogModule extends LynxModule {
    private static final String TAG = "KotoLogDatadog";
    private static final Set<String> ALLOWED_VIEWS = Set.of(
        "dashboard",
        "track",
        "history",
        "stats",
        "profile",
        "edit_profile",
        "achievements",
        "onboarding",
        "language_picker",
        "focus_mode"
    );
    private static final Set<String> ALLOWED_ACTIONS = Set.of(
        "immersion_start",
        "immersion_save",
        "onboarding_complete",
        "language_change"
    );

    private static String activeViewName;
    private static boolean activityResumed;

    public KotoLogDatadogModule(Context context) {
        super(context);
    }

    @LynxMethod
    public void trackView(String viewName) {
        if (viewName == null || !ALLOWED_VIEWS.contains(viewName)) {
            Log.w(TAG, "Ignoring unapproved Datadog view name.");
            return;
        }
        synchronized (KotoLogDatadogModule.class) {
            if (viewName.equals(activeViewName)) {
                return;
            }
            stopActiveView();
            activeViewName = viewName;
            startActiveView();
        }
    }

    @LynxMethod
    public void trackAction(String actionName) {
        if (actionName == null || !ALLOWED_ACTIONS.contains(actionName)) {
            Log.w(TAG, "Ignoring unapproved Datadog action name.");
            return;
        }
        synchronized (KotoLogDatadogModule.class) {
            if (activityResumed && activeViewName != null && KotoLogApplication.isDatadogInitialized()) {
                GlobalRumMonitor.get().addAction(
                    RumActionType.CUSTOM,
                    actionName,
                    Collections.emptyMap()
                );
            }
        }
    }

    public static synchronized void onActivityResumed() {
        if (activityResumed) {
            return;
        }
        activityResumed = true;
        startActiveView();
    }

    public static synchronized void onActivityPaused() {
        stopActiveView();
        activityResumed = false;
    }

    private static void startActiveView() {
        if (activityResumed && activeViewName != null && KotoLogApplication.isDatadogInitialized()) {
            GlobalRumMonitor.get().startView(
                activeViewName,
                activeViewName,
                Collections.emptyMap()
            );
        }
    }

    private static void stopActiveView() {
        if (activityResumed && activeViewName != null && KotoLogApplication.isDatadogInitialized()) {
            GlobalRumMonitor.get().stopView(activeViewName, Collections.emptyMap());
        }
    }
}
