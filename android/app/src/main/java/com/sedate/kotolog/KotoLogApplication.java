package com.sedate.kotolog;

import android.app.Application;
import android.util.Log;
import com.datadog.android.Datadog;
import com.datadog.android.DatadogSite;
import com.datadog.android.core.configuration.Configuration;
import com.datadog.android.ndk.NdkCrashReports;
import com.datadog.android.privacy.TrackingConsent;
import com.datadog.android.rum.Rum;
import com.datadog.android.rum.RumConfiguration;
import com.facebook.drawee.backends.pipeline.Fresco;
import com.google.firebase.FirebaseApp;
import com.lynx.service.image.LynxImageService;
import com.lynx.service.log.LynxLogService;
import com.lynx.tasm.LynxEnv;
import com.lynx.tasm.service.LynxServiceCenter;

public class KotoLogApplication extends Application {
    private static final String TAG = "KotoLogApp";
    private static volatile boolean firebaseInitialized = false;

    public static boolean isFirebaseInitialized() {
        return firebaseInitialized;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        initializeDatadogCrashReporting();

        try {
            FirebaseApp app = FirebaseApp.initializeApp(this);
            firebaseInitialized = (app != null);
            Log.d(
                TAG,
                "Environment=" + BuildConfig.APP_ENV + ", firebaseInitialized=" + firebaseInitialized
            );
        } catch (Throwable t) {
            firebaseInitialized = false;
            Log.w(TAG, "Firebase not configured for env=" + BuildConfig.APP_ENV + ": " + t.getMessage());
        }

        TimerForegroundService.hydrateStaticStateFromPrefs(this);
        Fresco.initialize(this);
        LynxServiceCenter.inst().registerService(LynxImageService.getInstance());
        LynxServiceCenter.inst().registerService(LynxLogService.INSTANCE);
        LynxEnv.inst().init(this, null, new KotoLogTemplateProvider(this), null);
    }

    private void initializeDatadogCrashReporting() {
        if (!"production".equals(BuildConfig.APP_ENV) || !"release".equals(BuildConfig.BUILD_TYPE)) {
            Log.i(TAG, "Datadog crash reporting disabled: production release builds only.");
            return;
        }

        String clientToken = BuildConfig.DATADOG_CLIENT_TOKEN.trim();
        String rumApplicationId = BuildConfig.DATADOG_RUM_APPLICATION_ID.trim();

        if (clientToken.isEmpty() && rumApplicationId.isEmpty()) {
            Log.i(TAG, "Datadog crash reporting disabled: configuration is not set.");
            return;
        }

        if (clientToken.isEmpty() || rumApplicationId.isEmpty()) {
            Log.e(
                TAG,
                "Datadog crash reporting disabled: both DATADOG_CLIENT_TOKEN and " +
                    "DATADOG_RUM_APPLICATION_ID are required."
            );
            return;
        }

        Configuration datadogConfiguration = new Configuration.Builder(
            clientToken,
            BuildConfig.APP_ENV,
            BuildConfig.FLAVOR
        )
            .useSite(DatadogSite.US5)
            .setCrashReportsEnabled(true)
            .build();
        Datadog.initialize(this, datadogConfiguration, TrackingConsent.GRANTED);

        RumConfiguration rumConfiguration = new RumConfiguration.Builder(rumApplicationId)
            .setSessionSampleRate(100f)
            .setTelemetrySampleRate(0f)
            .disableUserInteractionTracking()
            .useViewTrackingStrategy(null)
            .trackLongTasks(0L)
            .trackNonFatalAnrs(false)
            .trackBackgroundEvents(false)
            .trackFrustrations(false)
            .trackAnonymousUser(false)
            .build();
        Rum.enable(rumConfiguration);
        NdkCrashReports.enable();

        Log.i(TAG, "Datadog crash reporting enabled for env=" + BuildConfig.APP_ENV);
    }
}
