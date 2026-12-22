package com.sedate.kotolog;

import android.Manifest;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InputMethodManager;
import android.widget.LinearLayout;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.lynx.react.bridge.JavaOnlyArray;
import com.lynx.tasm.LynxView;
import com.lynx.tasm.LynxViewBuilder;
import com.lynx.tasm.TemplateData;
import com.lynx.xelement.XElementBehaviors;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends AppCompatActivity
    implements KotoLogNavigationModule.Listener, TimerForegroundService.ActionListener {
    public static final String ACTION_SHORTCUT_START_TIMER = "com.sedate.kotolog.action.SHORTCUT_START_TIMER";
    private static final String KEY_NOTIF_PERM_ASKED = "notif_perm_asked";

    private LinearLayout rootLayout;
    private View statusBarSpacer;
    private View navBarSpacer;
    private LynxView lynxView;
    private boolean awaitingNotificationSettings = false;
    private boolean awaitingOverlaySettings = false;
    private boolean awaitingBatterySettings = false;
    private boolean awaitingDndSettings = false;
    private boolean focusDndApplied = false;
    private int savedInterruptionFilter = NotificationManager.INTERRUPTION_FILTER_ALL;
    private boolean timerActive = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final ActivityResultLauncher<String> notificationPermissionLauncher =
        registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            isGranted -> sendNotificationPermissionEvent(Boolean.TRUE.equals(isGranted))
        );

    private final OnBackPressedCallback backCallback = new OnBackPressedCallback(false) {
        @Override
        public void handleOnBackPressed() {
            if (lynxView != null) {
                lynxView.sendGlobalEvent("onBackPress", new JavaOnlyArray());
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);

        KotoLogNavigationModule.setListener(this);
        TimerForegroundService.setActionListener(this);
        getOnBackPressedDispatcher().addCallback(this, backCallback);

        rootLayout = new LinearLayout(this);
        rootLayout.setOrientation(LinearLayout.VERTICAL);
        rootLayout.setBackgroundColor(Color.parseColor("#0B0F17"));
        rootLayout.setFocusable(true);
        rootLayout.setFocusableInTouchMode(true);

        statusBarSpacer = new View(this);
        statusBarSpacer.setBackgroundColor(Color.parseColor("#0B0F17"));
        rootLayout.addView(
            statusBarSpacer,
            new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0)
        );

        LynxViewBuilder builder = new LynxViewBuilder();
        builder.addBehaviors(new XElementBehaviors().create());
        builder.setTemplateProvider(new KotoLogTemplateProvider(this));
        builder.registerModule("KotoLogNavigation", KotoLogNavigationModule.class);
        builder.registerModule("KotoLogDatadog", KotoLogDatadogModule.class);

        lynxView = builder.build(this);
        LinearLayout.LayoutParams lynxParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1.0f
        );
        rootLayout.addView(lynxView, lynxParams);

        navBarSpacer = new View(this);
        navBarSpacer.setBackgroundColor(Color.parseColor("#131A26"));
        rootLayout.addView(
            navBarSpacer,
            new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0)
        );

        ViewCompat.setOnApplyWindowInsetsListener(rootLayout, (v, windowInsets) -> {
            Insets insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            v.setPadding(insets.left, 0, insets.right, 0);

            ViewGroup.LayoutParams topLp = statusBarSpacer.getLayoutParams();
            if (topLp.height != insets.top) {
                topLp.height = insets.top;
                statusBarSpacer.setLayoutParams(topLp);
            }

            ViewGroup.LayoutParams botLp = navBarSpacer.getLayoutParams();
            if (botLp.height != insets.bottom) {
                botLp.height = insets.bottom;
                navBarSpacer.setLayoutParams(botLp);
            }

            return WindowInsetsCompat.CONSUMED;
        });

        setContentView(rootLayout);
        String savedState = getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, MODE_PRIVATE)
            .getString(KotoLogNavigationModule.STATE_KEY, "");
        String activeTimerSnapshot = TimerForegroundService.getActiveTimerSnapshotJson(this);
        if (activeTimerSnapshot != null && !activeTimerSnapshot.isEmpty()) {
            timerActive = true;
        }
        Map<String, Object> globalProps = new HashMap<>();
        globalProps.put("overlayPermissionGranted", isOverlayPermissionGranted());
        globalProps.put("batteryOptimizationIgnored", isBatteryOptimizationIgnored());
        globalProps.put("dndPermissionGranted", isDndPermissionGranted());
        globalProps.put("activeAppIcon", getActiveAppIconKey());
        globalProps.put("deviceManufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
        globalProps.put("deviceBrand", Build.BRAND != null ? Build.BRAND : "");
        globalProps.put("deviceModel", Build.MODEL != null ? Build.MODEL : "");
        globalProps.put("deviceDisplay", Build.DISPLAY != null ? Build.DISPLAY : "");
        globalProps.put("sdkInt", Build.VERSION.SDK_INT);
        globalProps.put("appVersion", BuildConfig.VERSION_NAME);
        globalProps.put("appEnv", BuildConfig.APP_ENV);
        globalProps.put("firebaseInitialized", KotoLogApplication.isFirebaseInitialized());
        Intent launchIntent = getIntent();
        if (launchIntent != null && ACTION_SHORTCUT_START_TIMER.equals(launchIntent.getAction())) {
            globalProps.put("initialShortcutAction", "start_timer");
        }
        if (savedState != null && !savedState.isEmpty()) {
            globalProps.put("persistedState", savedState);
        }
        if (activeTimerSnapshot != null && !activeTimerSnapshot.isEmpty()) {
            globalProps.put("activeLiveTimer", activeTimerSnapshot);
        }
        lynxView.updateGlobalProps(TemplateData.fromMap(globalProps));
        lynxView.renderTemplateUrl("main.lynx.bundle", "");
    }

    @Override
    public void onCanGoBackChanged(boolean canGoBack) {
        runOnUiThread(() -> backCallback.setEnabled(canGoBack));
    }

    @Override
    public void onExitApp() {
        runOnUiThread(() -> {
            backCallback.setEnabled(false);
            finish();
        });
    }

    @Override
    public void onSystemBarsChanged(String statusBarColor, String navigationBarColor, boolean isLight) {
        runOnUiThread(() -> {
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
            controller.setAppearanceLightStatusBars(isLight);
            controller.setAppearanceLightNavigationBars(isLight);
            try {
                int parsedStatus = Color.parseColor(statusBarColor);
                int parsedNav = Color.parseColor(navigationBarColor);
                if (rootLayout != null) {
                    rootLayout.setBackgroundColor(parsedStatus);
                }
                if (statusBarSpacer != null) {
                    statusBarSpacer.setBackgroundColor(parsedStatus);
                }
                if (navBarSpacer != null) {
                    navBarSpacer.setBackgroundColor(parsedNav);
                }
                getWindow().setStatusBarColor(parsedStatus);
                getWindow().setNavigationBarColor(parsedNav);
            } catch (IllegalArgumentException ignored) {
                // Keep existing window bar colors if parsing fails
            }
        });
    }

    private boolean isNotificationPermissionGranted() {
        boolean notificationsEnabled = NotificationManagerCompat.from(this).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED
                && notificationsEnabled;
        }
        return notificationsEnabled;
    }

    private void sendNotificationPermissionEvent(boolean granted) {
        if (lynxView != null) {
            JavaOnlyArray args = new JavaOnlyArray();
            args.pushString(granted ? "granted" : "denied");
            lynxView.sendGlobalEvent("onNotificationPermissionResult", args);
        }
    }

    private void openAppNotificationSettings() {
        awaitingNotificationSettings = true;
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        startActivity(intent);
    }

    @Override
    public void onRequestNotificationPermission() {
        runOnUiThread(() -> {
            if (isNotificationPermissionGranted()) {
                sendNotificationPermissionEvent(true);
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                boolean askedBefore = getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, MODE_PRIVATE)
                    .getBoolean(KEY_NOTIF_PERM_ASKED, false);
                if (askedBefore && !ActivityCompat.shouldShowRequestPermissionRationale(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                )) {
                    openAppNotificationSettings();
                } else {
                    getSharedPreferences(KotoLogNavigationModule.PREFS_NAME, MODE_PRIVATE)
                        .edit()
                        .putBoolean(KEY_NOTIF_PERM_ASKED, true)
                        .apply();
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS);
                }
            } else {
                openAppNotificationSettings();
            }
        });
    }

    private boolean isOverlayPermissionGranted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return Settings.canDrawOverlays(this);
        }
        return true;
    }

    private void sendOverlayPermissionEvent(boolean granted) {
        if (lynxView != null) {
            JavaOnlyArray args = new JavaOnlyArray();
            args.pushString(granted ? "granted" : "denied");
            lynxView.sendGlobalEvent("onOverlayPermissionResult", args);
        }
    }

    @Override
    public void onRequestOverlayPermission() {
        runOnUiThread(() -> {
            if (isOverlayPermissionGranted()) {
                sendOverlayPermissionEvent(true);
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                awaitingOverlaySettings = true;
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName())
                    );
                    startActivity(intent);
                } catch (Exception ignored) {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
                    } catch (Exception ignoredAgain) {
                        awaitingOverlaySettings = false;
                        sendOverlayPermissionEvent(false);
                    }
                }
            } else {
                sendOverlayPermissionEvent(true);
            }
        });
    }

    private boolean isBatteryOptimizationIgnored() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        }
        return true;
    }

    private void sendBatteryOptimizationEvent(boolean granted) {
        if (lynxView != null) {
            JavaOnlyArray args = new JavaOnlyArray();
            args.pushString(granted ? "granted" : "denied");
            lynxView.sendGlobalEvent("onBatteryOptimizationResult", args);
        }
    }

    @Override
    public void onRequestBatteryOptimizationExemption() {
        runOnUiThread(() -> {
            if (isBatteryOptimizationIgnored()) {
                sendBatteryOptimizationEvent(true);
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                awaitingBatterySettings = true;
                try {
                    Intent intent = new Intent(
                        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:" + getPackageName())
                    );
                    startActivity(intent);
                } catch (Exception ignored) {
                    try {
                        Intent details = new Intent(
                            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + getPackageName())
                        );
                        startActivity(details);
                    } catch (Exception ignoredAgain) {
                        awaitingBatterySettings = false;
                        sendBatteryOptimizationEvent(false);
                    }
                }
            } else {
                sendBatteryOptimizationEvent(true);
            }
        });
    }

    private boolean isDndPermissionGranted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        }
        return true;
    }

    private void sendDndPermissionEvent(boolean granted) {
        if (lynxView != null) {
            JavaOnlyArray args = new JavaOnlyArray();
            args.pushString(granted ? "granted" : "denied");
            lynxView.sendGlobalEvent("onDndPermissionResult", args);
        }
    }

    @Override
    public void onRequestDndPermission() {
        runOnUiThread(() -> {
            if (isDndPermissionGranted()) {
                sendDndPermissionEvent(true);
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                awaitingDndSettings = true;
                try {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
                } catch (Exception ignored) {
                    awaitingDndSettings = false;
                    sendDndPermissionEvent(false);
                }
            } else {
                sendDndPermissionEvent(true);
            }
        });
    }

    private void restoreFocusDndIfNeeded() {
        if (!focusDndApplied) {
            return;
        }
        focusDndApplied = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                    nm.setInterruptionFilter(savedInterruptionFilter);
                }
            } catch (SecurityException | IllegalArgumentException ignored) {
                // Ignore if permission was revoked while active
            }
        }
    }

    @Override
    public void onSetFocusModeDnd(boolean active) {
        runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                return;
            }
            if (!active) {
                restoreFocusDndIfNeeded();
                return;
            }
            if (focusDndApplied) {
                return;
            }
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                    savedInterruptionFilter = nm.getCurrentInterruptionFilter();
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
                    focusDndApplied = true;
                }
            } catch (SecurityException | IllegalArgumentException ignored) {
                focusDndApplied = false;
            }
        });
    }

    @Override
    public void onPlayTimerSound(String kind) {
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null || am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) {
                return;
            }
            final boolean isComplete = "complete".equals(kind);
            Thread audioThread = new Thread(() -> playCkringBell(isComplete), "kotolog-bell");
            audioThread.setDaemon(true);
            audioThread.start();
        } catch (RuntimeException ignored) {
            // Ignore if audio service is unavailable
        }
    }

    private void playCkringBell(boolean doubleStrike) {
        final int sampleRate = 44100;
        final int durationMs = doubleStrike ? 950 : 650;
        final int totalSamples = (sampleRate * durationMs) / 1000;
        final double[] strikeStartsSec = doubleStrike ? new double[] { 0.0, 0.24 } : new double[] { 0.0 };
        final double[] freqs = new double[] { 2349.32, 4698.63, 6480.0, 9200.0 };
        final double[] amps = new double[] { 0.58, 0.28, 0.14, 0.09 };
        final double[] decays = new double[] { 5.2, 8.5, 13.0, 26.0 };

        double[] mix = new double[totalSamples];
        double maxAbs = 0.0;
        for (int i = 0; i < totalSamples; i++) {
            double t = (double) i / sampleRate;
            double value = 0.0;
            for (double startSec : strikeStartsSec) {
                double dt = t - startSec;
                if (dt < 0.0) continue;
                // Very fast metallic attack (1.5ms) for crisp "ckring!" chime
                double attack = dt < 0.0015 ? (dt / 0.0015) : 1.0;
                double strike = 0.0;
                for (int h = 0; h < freqs.length; h++) {
                    strike += amps[h] * Math.exp(-decays[h] * dt) * Math.sin(2.0 * Math.PI * freqs[h] * dt);
                }
                value += attack * strike;
            }
            // Gentle fade-out on final 25ms to prevent click
            int tailStart = totalSamples - (sampleRate * 25) / 1000;
            if (i > tailStart) {
                value *= Math.max(0.0, (double) (totalSamples - i) / (totalSamples - tailStart));
            }
            mix[i] = value;
            double absVal = Math.abs(value);
            if (absVal > maxAbs) maxAbs = absVal;
        }

        short[] pcm = new short[totalSamples];
        double norm = maxAbs > 0.0001 ? (30000.0 / maxAbs) : 0.0;
        for (int i = 0; i < totalSamples; i++) {
            int s = (int) Math.round(mix[i] * norm);
            if (s > Short.MAX_VALUE) s = Short.MAX_VALUE;
            if (s < Short.MIN_VALUE) s = Short.MIN_VALUE;
            pcm[i] = (short) s;
        }

        AudioTrack track = null;
        try {
            int bufferBytes = pcm.length * 2;
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            AudioFormat format = new AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
            track = new AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufferBytes)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build();
            track.write(pcm, 0, pcm.length);
            track.play();
            Thread.sleep(durationMs + 120L);
        } catch (Throwable ignored) {
            // Ignore playback failure on restricted audio hardware
        } finally {
            if (track != null) {
                try {
                    track.stop();
                } catch (Exception ignored) {
                    // Ignore stop errors
                }
                try {
                    track.release();
                } catch (Exception ignored) {
                    // Ignore release errors
                }
            }
        }
    }

    @Override
    public void onHideKeyboard() {
        runOnUiThread(() -> {
            try {
                View focused = getCurrentFocus();
                View target = focused != null ? focused : rootLayout;
                if (focused != null) {
                    focused.clearFocus();
                }
                if (rootLayout != null) {
                    rootLayout.requestFocus();
                }
                if (target != null) {
                    InputMethodManager imm =
                        (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                    if (imm != null) {
                        imm.hideSoftInputFromWindow(target.getWindowToken(), 0);
                    }
                }
            } catch (Exception ignored) {
                // Ignore if window token is not attached
            }
        });
    }

    private String getAliasClassForIcon(String iconKey) {
        if ("light".equals(iconKey)) return getPackageName() + ".MainActivityLight";
        if ("midnight".equals(iconKey)) return getPackageName() + ".MainActivityMidnight";
        if ("sakura".equals(iconKey)) return getPackageName() + ".MainActivitySakura";
        return getPackageName() + ".MainActivityDefault";
    }

    private String getActiveAppIconKey() {
        try {
            PackageManager pm = getPackageManager();
            String[] keys = new String[] { "light", "midnight", "sakura", "default" };
            for (String key : keys) {
                ComponentName cn = new ComponentName(getPackageName(), getAliasClassForIcon(key));
                if (pm.getComponentEnabledSetting(cn) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                    return key;
                }
            }
        } catch (Exception ignored) {
            // Fall back to default icon
        }
        return "default";
    }

    @Override
    public void onSetAppIcon(String iconKey) {
        runOnUiThread(() -> {
            String normalized =
                ("light".equals(iconKey) || "midnight".equals(iconKey) || "sakura".equals(iconKey))
                    ? iconKey
                    : "default";
            try {
                PackageManager pm = getPackageManager();
                String[] allKeys = new String[] { "default", "light", "midnight", "sakura" };
                for (String key : allKeys) {
                    ComponentName cn = new ComponentName(getPackageName(), getAliasClassForIcon(key));
                    int desiredState = key.equals(normalized)
                        ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                        : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
                    if (pm.getComponentEnabledSetting(cn) != desiredState) {
                        pm.setComponentEnabledSetting(
                            cn,
                            desiredState,
                            PackageManager.DONT_KILL_APP
                        );
                    }
                }
            } catch (Exception ignored) {
                // Ignore if launcher alias update is blocked by OEM ROM
            }
        });
    }

    private void sendGitHubReleasesResult(int statusCode, String body) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushInt(statusCode);
                args.pushString(body != null ? body : "");
                lynxView.sendGlobalEvent("onGitHubReleasesResult", args);
            }
        });
    }

    @Override
    public void onFetchGitHubReleases(String urlString) {
        if (urlString == null || !urlString.startsWith("https://api.github.com/")) {
            sendGitHubReleasesResult(0, "Invalid URL");
            return;
        }
        Thread thread = new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlString);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setRequestProperty("User-Agent", "KotoLog-Android");

                int code = conn.getResponseCode();
                InputStream stream = (code >= 200 && code < 300)
                    ? conn.getInputStream()
                    : conn.getErrorStream();
                StringBuilder sb = new StringBuilder();
                if (stream != null) {
                    try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(stream, StandardCharsets.UTF_8)
                    )) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            sb.append(line).append('\n');
                        }
                    }
                }
                sendGitHubReleasesResult(code, sb.toString());
            } catch (Exception e) {
                sendGitHubReleasesResult(0, e.getMessage() != null ? e.getMessage() : "Network error");
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }, "kotolog-update-check");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void onOpenExternalUrl(String url) {
        runOnUiThread(() -> {
            if (url == null || url.trim().isEmpty()) {
                return;
            }
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception ignored) {
                // Ignore if no browser / handler is available
            }
        });
    }

    public void onOpenOemBackgroundSettings(boolean appDetailsOnly) {
        runOnUiThread(() -> {
            if (!appDetailsOnly && tryLaunchOemAutoStartSettings()) {
                return;
            }
            openAppDetailsFallback();
        });
    }

    private boolean tryLaunchOemAutoStartSettings() {
        String pkg = getPackageName();
        Intent[] candidates = new Intent[] {
            // Flyme (Meizu)
            new Intent("com.meizu.safe.security.SHOW_APPSEC")
                .addCategory(Intent.CATEGORY_DEFAULT)
                .putExtra("packageName", pkg),
            new Intent().setComponent(new ComponentName(
                "com.meizu.safe",
                "com.meizu.safe.permission.SmartBGActivity"
            )),
            new Intent().setComponent(new ComponentName(
                "com.meizu.safe",
                "com.meizu.safe.SecurityCenterActivity"
            )),
            // HyperOS / MIUI (Xiaomi, Redmi, POCO)
            new Intent().setComponent(new ComponentName(
                "com.miui.securitycenter",
                "com.miui.permcenter.autostart.AutoStartManagementActivity"
            )),
            // ColorOS / RealmeUI / OxygenOS (OPPO, Realme, OnePlus)
            new Intent().setComponent(new ComponentName(
                "com.coloros.safecenter",
                "com.coloros.safecenter.permission.startup.StartupAppListActivity"
            )),
            new Intent().setComponent(new ComponentName(
                "com.oplus.safecenter",
                "com.oplus.safecenter.permission.startup.StartupAppListActivity"
            )),
            new Intent().setComponent(new ComponentName(
                "com.oppo.safe",
                "com.oppo.safe.permission.startup.StartupAppListActivity"
            )),
            // Vivo / iQOO (FuntouchOS / OriginOS)
            new Intent().setComponent(new ComponentName(
                "com.vivo.permissionmanager",
                "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"
            )),
            new Intent().setComponent(new ComponentName(
                "com.iqoo.secure",
                "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"
            ))
        };

        for (Intent candidate : candidates) {
            try {
                candidate.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(candidate);
                return true;
            } catch (Exception ignored) {
                // Try next OEM manager candidate
            }
        }
        return false;
    }

    private void openAppDetailsFallback() {
        try {
            Intent details = new Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getPackageName())
            );
            details.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(details);
        } catch (Exception ignored) {
            // Ignore if system settings cannot be launched
        }
    }

    private void sendServiceLifecycleAction(String action) {
        try {
            Intent intent = new Intent(this, TimerForegroundService.class).setAction(action);
            if (TimerForegroundService.ACTION_APP_BACKGROUND.equals(action) && timerActive) {
                ContextCompat.startForegroundService(this, intent);
            } else {
                startService(intent);
            }
        } catch (Exception ignored) {
            // Ignore if OS rejects service start from current lifecycle state
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && ACTION_SHORTCUT_START_TIMER.equals(intent.getAction()) && lynxView != null) {
            JavaOnlyArray args = new JavaOnlyArray();
            args.pushString("start_timer");
            lynxView.sendGlobalEvent("onShortcutAction", args);
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (timerActive && isNotificationPermissionGranted()) {
            sendServiceLifecycleAction(TimerForegroundService.ACTION_APP_FOREGROUND);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        KotoLogDatadogModule.onActivityResumed();
        if (awaitingNotificationSettings) {
            awaitingNotificationSettings = false;
            sendNotificationPermissionEvent(isNotificationPermissionGranted());
        }
        if (awaitingOverlaySettings) {
            awaitingOverlaySettings = false;
            sendOverlayPermissionEvent(isOverlayPermissionGranted());
        }
        if (awaitingBatterySettings) {
            awaitingBatterySettings = false;
            sendBatteryOptimizationEvent(isBatteryOptimizationIgnored());
        }
        if (awaitingDndSettings) {
            awaitingDndSettings = false;
            sendDndPermissionEvent(isDndPermissionGranted());
        }
        KotoLogWidgetProvider.requestUpdate(this);
    }

    @Override
    protected void onPause() {
        KotoLogDatadogModule.onActivityPaused();
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (timerActive && isNotificationPermissionGranted()) {
            sendServiceLifecycleAction(TimerForegroundService.ACTION_APP_BACKGROUND);
        }
    }

    @Override
    public void onTimerNotificationChanged(
        boolean active,
        boolean running,
        int elapsedSeconds,
        String label,
        String metaJson,
        boolean isCountdown,
        int countdownTargetSeconds
    ) {
        runOnUiThread(() -> {
            try {
                timerActive = active;
                if (!active || !isNotificationPermissionGranted()) {
                    Intent stopIntent = new Intent(this, TimerForegroundService.class)
                        .setAction(TimerForegroundService.ACTION_STOP);
                    startService(stopIntent);
                    return;
                }
                Intent serviceIntent = new Intent(this, TimerForegroundService.class)
                    .setAction(TimerForegroundService.ACTION_UPDATE)
                    .putExtra(TimerForegroundService.EXTRA_RUNNING, running)
                    .putExtra(TimerForegroundService.EXTRA_ELAPSED_SECONDS, elapsedSeconds)
                    .putExtra(TimerForegroundService.EXTRA_LABEL, label)
                    .putExtra(TimerForegroundService.EXTRA_META_JSON, metaJson)
                    .putExtra(TimerForegroundService.EXTRA_IS_COUNTDOWN, isCountdown)
                    .putExtra(TimerForegroundService.EXTRA_COUNTDOWN_TARGET_SECONDS, countdownTargetSeconds);
                ContextCompat.startForegroundService(this, serviceIntent);
            } catch (Exception ignored) {
                // Ignore if OS blocks foreground service start from current state
            }
        });
    }

    @Override
    public void onTimerNotificationAction(String action, int elapsedSeconds) {
        runOnUiThread(() -> {
            if ("reset".equals(action) || "save".equals(action)) {
                timerActive = false;
            }
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushString(action);
                args.pushInt(elapsedSeconds);
                lynxView.sendGlobalEvent("onTimerNotificationAction", args);
            }
        });
    }

    @Override
    protected void onDestroy() {
        restoreFocusDndIfNeeded();
        TimerForegroundService.clearActionListener(this);
        if (timerActive && isNotificationPermissionGranted()) {
            sendServiceLifecycleAction(TimerForegroundService.ACTION_APP_BACKGROUND);
        }
        if (lynxView != null) {
            lynxView.destroy();
        }
        super.onDestroy();
    }
}
