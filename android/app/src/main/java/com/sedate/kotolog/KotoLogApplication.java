package com.sedate.kotolog;

import android.app.Application;
import android.util.Log;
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
}
