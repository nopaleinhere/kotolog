package com.sedate.kotolog;

import android.Manifest;
import com.sedate.kotolog.audio.AmbientSoundPlayer;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Rect;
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
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.lynx.react.bridge.JavaOnlyArray;
import com.lynx.tasm.LynxView;
import com.lynx.tasm.LynxViewBuilder;
import com.lynx.tasm.TemplateData;
import com.lynx.xelement.XElementBehaviors;
import com.sedate.kotolog.security.DeviceIntegrityChecker;
import com.sedate.kotolog.security.DeviceIntegrityReport;
import com.sedate.kotolog.storage.KotoLogStorage;
import com.sedate.kotolog.ui.host.KotoLogHostBridge;
import com.sedate.kotolog.ui.host.KotoLogHostController;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity
    implements KotoLogNavigationModule.Listener, TimerForegroundService.ActionListener {
    public static final String ACTION_SHORTCUT_START_TIMER = "com.sedate.kotolog.action.SHORTCUT_START_TIMER";
    public static final String ACTION_SHORTCUT_START_COUNTDOWN = "com.sedate.kotolog.action.SHORTCUT_START_COUNTDOWN";
    private static final String KEY_NOTIF_PERM_ASKED = "notif_perm_asked";

    private KotoLogHostController hostController;
    private LynxView lynxView;
    private boolean awaitingNotificationSettings = false;
    private boolean awaitingOverlaySettings = false;
    private boolean awaitingBatterySettings = false;
    private boolean awaitingDndSettings = false;
    private boolean awaitingMediaDetectSettings = false;
    private boolean awaitingInstallPermission = false;
    private File pendingInstallApk = null;
    private boolean focusDndApplied = false;
    private int savedInterruptionFilter = NotificationManager.INTERRUPTION_FILTER_ALL;
    private boolean timerActive = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private ConnectivityManager connectivityManager = null;
    private ConnectivityManager.NetworkCallback networkCallback = null;

    private final ActivityResultLauncher<String> notificationPermissionLauncher =
        registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            isGranted -> sendNotificationPermissionEvent(Boolean.TRUE.equals(isGranted))
        );

    private final ActivityResultLauncher<String[]> backupFilePickerLauncher =
        registerForActivityResult(
            new ActivityResultContracts.OpenDocument(),
            this::handlePickedBackupUri
        );

    private final ActivityResultLauncher<String> avatarGalleryLauncher =
        registerForActivityResult(
            new ActivityResultContracts.GetContent(),
            this::handlePickedAvatarUri
        );

    private final ActivityResultLauncher<Void> avatarCameraLauncher =
        registerForActivityResult(
            new ActivityResultContracts.TakePicturePreview(),
            this::handleCapturedAvatarBitmap
        );

    private final ActivityResultLauncher<String> ankiPermissionLauncher =
        registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            isGranted -> sendAnkiStatusEvent(
                AnkiDroidBridge.isInstalled(this),
                Boolean.TRUE.equals(isGranted)
            )
        );

    private final ActivityResultLauncher<String> micPermissionLauncher =
        registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            isGranted -> sendShadowingStatus(
                Boolean.TRUE.equals(isGranted),
                ShadowingAudioManager.hasRecording(this),
                false,
                false,
                ShadowingAudioManager.getRecordingDurationSeconds(this),
                Boolean.TRUE.equals(isGranted)
                    ? "Izin mikrofon aktif. Siap merekam shadowing!"
                    : "Izin mikrofon belum diberikan."
            ,
                "",
                false
            )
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

        LynxViewBuilder builder = new LynxViewBuilder();
        builder.addBehaviors(new XElementBehaviors().create());
        builder.setTemplateProvider(new KotoLogTemplateProvider(this));
        builder.registerModule("KotoLogNavigation", KotoLogNavigationModule.class);
        builder.registerModule("KotoLogDatadog", KotoLogDatadogModule.class);

        lynxView = builder.build(this);
        DeviceIntegrityReport integrityReport = DeviceIntegrityChecker.check(this);
        hostController = KotoLogHostBridge.attachComposeHost(
            this,
            lynxView,
            integrityReport,
            this::finishAffinity
        );
        if (BuildConfig.DEBUG) {
            maybeInjectDebugSeed(getIntent());
        }
        String savedState = KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
            .getString(KotoLogNavigationModule.STATE_KEY, "");
        String savedSnapshots = KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
            .getString("kotolog:snapshots:v1", "");
        // Cold start already loads the latest savedState via persistedState global prop,
        // so clear any queued widget quick-logs to avoid duplicate delivery.
        KotoLogWidgetProvider.consumePendingWidgetLogsJson(this);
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
        globalProps.put("isNetworkOnline", isNetworkOnline());
        registerNetworkCallback();
        Intent launchIntent = getIntent();
        if (launchIntent != null) {
            if (ACTION_SHORTCUT_START_COUNTDOWN.equals(launchIntent.getAction())) {
                globalProps.put("initialShortcutAction", "start_countdown");
            } else if (ACTION_SHORTCUT_START_TIMER.equals(launchIntent.getAction())) {
                globalProps.put("initialShortcutAction", "start_timer");
            }
            String sharedJson = extractSharedContentJson(launchIntent);
            if (sharedJson != null && !sharedJson.isEmpty()) {
                globalProps.put("initialSharedContent", sharedJson);
            }
        }
        if (savedState != null && !savedState.isEmpty()) {
            globalProps.put("persistedState", savedState);
        }
        if (savedSnapshots != null && !savedSnapshots.isEmpty()) {
            globalProps.put("persistedSnapshots", savedSnapshots);
        }
        if (activeTimerSnapshot != null && !activeTimerSnapshot.isEmpty()) {
            globalProps.put("activeLiveTimer", activeTimerSnapshot);
        }
        lynxView.updateGlobalProps(TemplateData.fromMap(globalProps));
        lynxView.renderTemplateUrl("main.lynx.bundle", "");
    }

    private void maybeInjectDebugSeed(Intent intent) {
        if (intent == null || !intent.hasExtra("kotolog_seed_path")) {
            return;
        }
        String seedPath = intent.getStringExtra("kotolog_seed_path");
        if (seedPath == null || seedPath.trim().isEmpty()) {
            return;
        }
        try {
            File file = new File(seedPath.trim());
            if (!file.exists() || !file.canRead()) {
                Log.w("KotoLogSeed", "Seed file not readable: " + seedPath);
                return;
            }
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(new java.io.FileInputStream(file), StandardCharsets.UTF_8)
            )) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line).append('\n');
                }
            }
            String raw = sb.toString().trim();
            if (raw.isEmpty()) {
                return;
            }
            String stateJson = raw;
            org.json.JSONObject obj = new org.json.JSONObject(raw);
            if ("KotoLog".equals(obj.optString("app")) && obj.has("state")) {
                org.json.JSONObject stateObj = obj.optJSONObject("state");
                if (stateObj != null) {
                    stateJson = stateObj.toString();
                }
            }
            KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
                .edit()
                .putString(KotoLogNavigationModule.STATE_KEY, stateJson)
                .apply();
            Log.i("KotoLogSeed", "Injected debug seed from " + seedPath + " (" + stateJson.length() + " chars)");
        } catch (Throwable t) {
            Log.w("KotoLogSeed", "Failed to inject debug seed", t);
        }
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
                if (hostController != null) {
                    hostController.updateSystemBarColors(parsedStatus, parsedNav);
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
        if (granted) {
            DailyReminderReceiver.scheduleFromState(this);
        }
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
                boolean askedBefore = KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
                    .getBoolean(KEY_NOTIF_PERM_ASKED, false);
                if (askedBefore && !ActivityCompat.shouldShowRequestPermissionRationale(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                )) {
                    openAppNotificationSettings();
                } else {
                    KotoLogStorage.prefs(this, KotoLogNavigationModule.PREFS_NAME)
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
            } catch (Throwable ignored) {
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
            } catch (Throwable ignored) {
                focusDndApplied = false;
            }
        });
    }

    @Override
    public void onPlayTimerSound(String kind) {
        BellSoundPlayer.play(this, "complete".equals(kind));
    }

    @Override
    public void onSetAmbientSound(String soundType, float volume) {
        AmbientSoundPlayer.INSTANCE.start(this, soundType, volume);
    }

    @Override
    public void onStopAmbientSound() {
        AmbientSoundPlayer.INSTANCE.stop();
    }

    private float touchDownX = 0f;
    private float touchDownY = 0f;
    private EditText touchDownEditText = null;

    private EditText findEditTextAt(View root, int rawX, int rawY) {
        if (root == null || root.getVisibility() != View.VISIBLE) {
            return null;
        }
        int[] loc = new int[2];
        root.getLocationOnScreen(loc);
        int left = loc[0];
        int top = loc[1];
        int right = left + root.getWidth();
        int bottom = top + root.getHeight();
        if (rawX < left || rawX > right || rawY < top || rawY > bottom) {
            return null;
        }
        if (root instanceof EditText) {
            return (EditText) root;
        }
        if (root instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) root;
            for (int i = group.getChildCount() - 1; i >= 0; i--) {
                EditText found = findEditTextAt(group.getChildAt(i), rawX, rawY);
                if (found != null) {
                    return found;
                }
            }
        }
        return null;
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        int action = ev.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN) {
            touchDownX = ev.getRawX();
            touchDownY = ev.getRawY();
            touchDownEditText = findEditTextAt(
                getWindow().getDecorView(),
                (int) touchDownX,
                (int) touchDownY
            );
            View current = getCurrentFocus();
            if (current instanceof EditText) {
                Rect outRect = new Rect();
                current.getGlobalVisibleRect(outRect);
                if (!outRect.contains((int) ev.getRawX(), (int) ev.getRawY())) {
                    current.clearFocus();
                    View decor = getWindow().getDecorView();
                    if (decor != null) {
                        decor.requestFocus();
                    }
                    InputMethodManager imm =
                        (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                    if (imm != null) {
                        imm.hideSoftInputFromWindow(current.getWindowToken(), 0);
                    }
                }
            }
        } else if (action == MotionEvent.ACTION_MOVE && touchDownEditText != null) {
            float dx = Math.abs(ev.getRawX() - touchDownX);
            float dy = ev.getRawY() - touchDownY;
            int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
            if (Math.abs(dy) > touchSlop && Math.abs(dy) > dx) {
                int direction = dy < 0 ? 1 : -1;
                if (!touchDownEditText.canScrollVertically(direction)) {
                    ViewParent parent = touchDownEditText.getParent();
                    while (parent != null) {
                        parent.requestDisallowInterceptTouchEvent(false);
                        parent = parent.getParent();
                    }
                }
            }
        } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
            touchDownEditText = null;
        }
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onHideKeyboard() {
        runOnUiThread(() -> {
            try {
                View focused = getCurrentFocus();
                View decor = getWindow().getDecorView();
                View target = focused != null ? focused : decor;
                if (focused != null) {
                    focused.clearFocus();
                }
                if (decor != null) {
                    decor.requestFocus();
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
        if ("light".equals(iconKey)) return "com.sedate.kotolog.AppLight";
        if ("midnight".equals(iconKey)) return "com.sedate.kotolog.AppMidnight";
        if ("sakura".equals(iconKey)) return "com.sedate.kotolog.AppSakura";
        return "com.sedate.kotolog.AppDefault";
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

    private void sendDictionaryLookupResult(int statusCode, String body) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushInt(statusCode);
                args.pushString(body != null ? body : "");
                lynxView.sendGlobalEvent("onDictionaryLookupResult", args);
            }
        });
    }

    private boolean isAllowedDictionaryUrl(String url) {
        return url != null && (
            url.startsWith("https://jisho.org/api/v1/search/words")
                || url.startsWith("https://en.wiktionary.org/api/rest_v1/page/definition/")
                || url.startsWith("https://api.dictionaryapi.dev/api/v2/entries/")
        );
    }

    @Override
    public void onFetchDictionaryLookup(String urlString) {
        if (!isAllowedDictionaryUrl(urlString)) {
            sendDictionaryLookupResult(0, "Invalid dictionary URL");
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
                conn.setRequestProperty("Accept", "application/json");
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
                sendDictionaryLookupResult(code, sb.toString());
            } catch (Exception e) {
                sendDictionaryLookupResult(0, e.getMessage() != null ? e.getMessage() : "Network error");
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }, "kotolog-dictionary-lookup");
        thread.setDaemon(true);
        thread.start();
    }

    private void sendApkDownloadProgress(String status, int progress, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushString(status);
                args.pushInt(Math.max(0, Math.min(100, progress)));
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onApkDownloadProgress", args);
            }
        });
    }

    private boolean isAllowedApkUrl(String url) {
        return url != null && (
            url.startsWith("https://github.com/nopaleinhere/kotolog/")
                || url.startsWith("https://objects.githubusercontent.com/")
                || url.startsWith("https://release-assets.githubusercontent.com/")
        );
    }

    private void triggerApkInstall(File apkFile) {
        runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !getPackageManager().canRequestPackageInstalls()) {
                    pendingInstallApk = apkFile;
                    awaitingInstallPermission = true;
                    sendApkDownloadProgress(
                        "permission_required",
                        100,
                        "Izinkan pemasangan aplikasi dari KotoLog untuk melanjutkan."
                    );
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                    );
                    startActivity(permIntent);
                    return;
                }
                pendingInstallApk = null;
                Uri apkUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
                );
                sendApkDownloadProgress("installing", 100, "Membuka pemasang pembaruan...");
                startActivity(installIntent);
            } catch (Exception e) {
                sendApkDownloadProgress(
                    "error",
                    0,
                    "Gagal membuka pemasang APK. Coba buka halaman rilis."
                );
            }
        });
    }

    @Override
    public void onDownloadAndInstallApk(String urlString, String fileName) {
        if (!isAllowedApkUrl(urlString)) {
            sendApkDownloadProgress("error", 0, "URL unduhan APK tidak diizinkan.");
            return;
        }
        String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeName.toLowerCase().endsWith(".apk")) {
            safeName = safeName + ".apk";
        }
        final String finalName = safeName;

        Thread thread = new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                sendApkDownloadProgress("downloading", 0, "Menyiapkan unduhan APK...");
                String currentUrl = urlString;
                int responseCode = -1;
                for (int redirect = 0; redirect < 6; redirect++) {
                    if (!isAllowedApkUrl(currentUrl)) {
                        sendApkDownloadProgress("error", 0, "Redirect URL tidak diizinkan.");
                        return;
                    }
                    conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "KotoLog-Android");
                    responseCode = conn.getResponseCode();
                    if (responseCode == HttpURLConnection.HTTP_MOVED_PERM
                        || responseCode == HttpURLConnection.HTTP_MOVED_TEMP
                        || responseCode == HttpURLConnection.HTTP_SEE_OTHER
                        || responseCode == 307
                        || responseCode == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        conn = null;
                        if (location == null || location.isEmpty()) {
                            sendApkDownloadProgress("error", 0, "Gagal mengikuti tautan unduhan.");
                            return;
                        }
                        currentUrl = location;
                        continue;
                    }
                    break;
                }
                if (conn == null || responseCode < 200 || responseCode >= 300) {
                    sendApkDownloadProgress(
                        "error",
                        0,
                        "Gagal mengunduh APK (HTTP " + responseCode + ")."
                    );
                    return;
                }

                File updatesDir = new File(getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    sendApkDownloadProgress("error", 0, "Gagal menyiapkan folder sementara.");
                    return;
                }
                File apkFile = new File(updatesDir, finalName);
                long contentLength = conn.getContentLengthLong();
                long totalRead = 0L;
                int lastPercent = -1;

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        totalRead += read;
                        if (contentLength > 0) {
                            int percent = (int) Math.min(99, (totalRead * 100L) / contentLength);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                sendApkDownloadProgress(
                                    "downloading",
                                    percent,
                                    "Mengunduh pembaruan..."
                                );
                            }
                        }
                    }
                }
                triggerApkInstall(apkFile);
            } catch (Exception e) {
                sendApkDownloadProgress(
                    "error",
                    0,
                    "Unduhan gagal. Periksa koneksi internet dan coba lagi."
                );
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }, "kotolog-apk-download");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void onTestDailyReminder() {
        runOnUiThread(() -> {
            DailyReminderReceiver.scheduleFromState(this);
            DailyReminderReceiver.showReminderNotification(this, true);
        });
    }

    private void sendBackupExportResult(boolean ok, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onBackupExportResult", args);
            }
        });
    }

    private void sendBackupFilePicked(boolean ok, String fileName, String contentOrError) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(fileName != null ? fileName : "");
                args.pushString(contentOrError != null ? contentOrError : "");
                lynxView.sendGlobalEvent("onBackupFilePicked", args);
            }
        });
    }

    @Override
    public void onExportBackupFile(String fileName, String mimeType, String content) {
        String safeName = (fileName == null || fileName.trim().isEmpty())
            ? "kotolog-backup.json"
            : fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_");
        String safeMime = (mimeType == null || mimeType.trim().isEmpty())
            ? "application/json"
            : mimeType.trim();
        String safeContent = content != null ? content : "";

        Thread thread = new Thread(() -> {
            try {
                File backupDir = new File(getCacheDir(), "backups");
                if (!backupDir.exists() && !backupDir.mkdirs()) {
                    sendBackupExportResult(false, "Gagal membuat folder sementara untuk ekspor.");
                    return;
                }
                File outFile = new File(backupDir, safeName);
                try (FileOutputStream out = new FileOutputStream(outFile)) {
                    out.write(safeContent.getBytes(StandardCharsets.UTF_8));
                }
                Uri contentUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    outFile
                );
                runOnUiThread(() -> {
                    try {
                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType(safeMime);
                        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent chooser = Intent.createChooser(shareIntent, "Simpan atau Bagikan Backup KotoLog");
                        startActivity(chooser);
                        sendBackupExportResult(true, "File " + safeName + " siap disimpan atau dibagikan.");
                    } catch (Exception e) {
                        sendBackupExportResult(false, "Tidak ada aplikasi untuk menyimpan/membagikan file.");
                    }
                });
            } catch (Exception e) {
                sendBackupExportResult(false, "Gagal mengekspor file backup.");
            }
        }, "kotolog-backup-export");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void onPickBackupFile() {
        runOnUiThread(() -> {
            try {
                backupFilePickerLauncher.launch(new String[]{"application/json", "text/plain", "*/*"});
            } catch (Exception e) {
                sendBackupFilePicked(false, "", "Gagal membuka pemilih file perangkat.");
            }
        });
    }

    private void handlePickedBackupUri(Uri uri) {
        if (uri == null) {
            return;
        }
        Thread thread = new Thread(() -> {
            String displayName = "backup.json";
            try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (nameIndex >= 0) {
                        String candidate = cursor.getString(nameIndex);
                        if (candidate != null && !candidate.trim().isEmpty()) {
                            displayName = candidate.trim();
                        }
                    }
                }
            } catch (Exception ignored) {
                // Keep default display name
            }

            final int maxBytes = 10 * 1024 * 1024;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) {
                    sendBackupFilePicked(false, displayName, "Tidak dapat membaca file backup.");
                    return;
                }
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int read;
                int total = 0;
                while ((read = in.read(chunk)) != -1) {
                    total += read;
                    if (total > maxBytes) {
                        sendBackupFilePicked(false, displayName, "Ukuran file backup melebihi batas 10 MB.");
                        return;
                    }
                    buffer.write(chunk, 0, read);
                }
                String text = buffer.toString(StandardCharsets.UTF_8.name());
                sendBackupFilePicked(true, displayName, text);
            } catch (Exception e) {
                sendBackupFilePicked(false, displayName, "Gagal membaca isi file backup.");
            }
        }, "kotolog-backup-import");
        thread.setDaemon(true);
        thread.start();
    }

    private void sendWrappedShareResult(boolean ok, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onWrappedShareResult", args);
            }
        });
    }

    @Override
    public void onShareWrappedCard(String payloadJson) {
        Thread thread = new Thread(() -> {
            try {
                File shareDir = new File(getCacheDir(), "shares");
                File pngFile = WrappedCardRenderer.renderToPng(this, shareDir, payloadJson);
                Uri uri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    pngFile
                );
                runOnUiThread(() -> {
                    try {
                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType("image/png");
                        shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(shareIntent, "Bagikan KotoLog Wrapped"));
                        sendWrappedShareResult(true, "Kartu PNG siap dibagikan.");
                    } catch (Exception e) {
                        sendWrappedShareResult(false, "Tidak ada aplikasi untuk membagikan gambar.");
                    }
                });
            } catch (Exception e) {
                sendWrappedShareResult(false, "Gagal membuat gambar kartu Wrapped.");
            }
        }, "kotolog-wrapped-share");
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

    private void sendAvatarPicked(boolean ok, String dataUriOrError) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(dataUriOrError != null ? dataUriOrError : "");
                lynxView.sendGlobalEvent("onAvatarPicked", args);
            }
        });
    }

    private String encodeAvatarBitmap(Bitmap source) {
        if (source == null) {
            return null;
        }
        int w = source.getWidth();
        int h = source.getHeight();
        int size = Math.min(w, h);
        int x = Math.max(0, (w - size) / 2);
        int y = Math.max(0, (h - size) / 2);
        Bitmap squared = Bitmap.createBitmap(source, x, y, size, size);
        Bitmap scaled = Bitmap.createScaledBitmap(squared, 256, 256, true);
        if (squared != source && squared != scaled) {
            squared.recycle();
        }
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        scaled.compress(Bitmap.CompressFormat.JPEG, 82, baos);
        if (scaled != source) {
            scaled.recycle();
        }
        byte[] bytes = baos.toByteArray();
        return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    private void handlePickedAvatarUri(Uri uri) {
        if (uri == null) {
            return;
        }
        Thread thread = new Thread(() -> {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) {
                    sendAvatarPicked(false, "Tidak dapat membuka gambar yang dipilih.");
                    return;
                }
                Bitmap decoded = BitmapFactory.decodeStream(in);
                if (decoded == null) {
                    sendAvatarPicked(false, "Format gambar tidak didukung.");
                    return;
                }
                String dataUri = encodeAvatarBitmap(decoded);
                decoded.recycle();
                if (dataUri == null) {
                    sendAvatarPicked(false, "Gagal memproses foto avatar.");
                    return;
                }
                sendAvatarPicked(true, dataUri);
            } catch (Exception e) {
                sendAvatarPicked(false, "Gagal membaca gambar dari galeri.");
            }
        }, "kotolog-avatar-gallery");
        thread.setDaemon(true);
        thread.start();
    }

    private void handleCapturedAvatarBitmap(Bitmap bitmap) {
        if (bitmap == null) {
            return;
        }
        Thread thread = new Thread(() -> {
            try {
                String dataUri = encodeAvatarBitmap(bitmap);
                if (dataUri == null) {
                    sendAvatarPicked(false, "Gagal memproses foto kamera.");
                    return;
                }
                sendAvatarPicked(true, dataUri);
            } catch (Exception e) {
                sendAvatarPicked(false, "Gagal menyimpan foto kamera.");
            }
        }, "kotolog-avatar-camera");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void onPickAvatar(String source) {
        runOnUiThread(() -> {
            try {
                if ("camera".equals(source)) {
                    avatarCameraLauncher.launch(null);
                } else {
                    avatarGalleryLauncher.launch("image/*");
                }
            } catch (Exception e) {
                sendAvatarPicked(false, "Gagal membuka kamera atau galeri.");
            }
        });
    }

    private void sendCloudAuthEvent(boolean signedIn, String email, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(signedIn);
                args.pushString(email != null ? email : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCloudAuthState", args);
            }
        });
    }

    private void sendCloudPullEvent(boolean ok, String stateJson, String updatedAt, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(stateJson != null ? stateJson : "");
                args.pushString(updatedAt != null ? updatedAt : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCloudSyncPullResult", args);
            }
        });
    }

    private void sendCloudPushEvent(boolean ok, String updatedAt, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(updatedAt != null ? updatedAt : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCloudSyncPushResult", args);
            }
        });
    }

    @Override
    public void onCloudAuthGetUser() {
        FirebaseSyncManager.getCurrentUser(this::sendCloudAuthEvent);
    }

    @Override
    public void onCloudAuthSignIn(String email, String password) {
        FirebaseSyncManager.signIn(email, password, this::sendCloudAuthEvent);
    }

    @Override
    public void onCloudAuthSignInWithProvider(String provider) {
        runOnUiThread(() -> FirebaseSyncManager.signInWithProvider(this, provider, this::sendCloudAuthEvent));
    }

    @Override
    public void onCloudAuthSignUp(String email, String password) {
        FirebaseSyncManager.signUp(email, password, this::sendCloudAuthEvent);
    }

    @Override
    public void onCloudAuthSignOut() {
        FirebaseSyncManager.signOut(this::sendCloudAuthEvent);
    }

    @Override
    public void onCloudSyncPull() {
        FirebaseSyncManager.pullState(this::sendCloudPullEvent);
    }

    @Override
    public void onCloudSyncPush(String stateJson, int logCount, int schemaVersion) {
        FirebaseSyncManager.pushState(stateJson, logCount, schemaVersion, this::sendCloudPushEvent);
    }

    private void sendCommunityProfileSyncEvent(boolean ok, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityProfileSyncResult", args);
            }
        });
    }

    private void sendCommunityLeaderboardEvent(
        boolean ok,
        String entriesJson,
        String currentUid,
        String message
    ) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(entriesJson != null ? entriesJson : "[]");
                args.pushString(currentUid != null ? currentUid : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityLeaderboardResult", args);
            }
        });
    }

    @Override
    public void onCommunitySyncPublicProfile(String payloadJson) {
        CommunitySyncManager.syncPublicProfile(payloadJson, this::sendCommunityProfileSyncEvent);
    }

    @Override
    public void onCommunityFetchLeaderboard(String language, String period, String mode) {
        CommunitySyncManager.fetchLeaderboard(
            language,
            period,
            mode,
            this::sendCommunityLeaderboardEvent
        );
    }

    private void sendCommunityFeedEvent(
        boolean ok,
        String postsJson,
        String currentUid,
        String message
    ) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(postsJson != null ? postsJson : "[]");
                args.pushString(currentUid != null ? currentUid : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityFeedResult", args);
            }
        });
    }

    private void sendCommunityPostActionEvent(boolean ok, String action, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(action != null ? action : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityPostActionResult", args);
            }
        });
    }

    private void sendCommunityReportEvent(boolean ok, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityReportResult", args);
            }
        });
    }

    @Override
    public void onCommunityFetchFeed() {
        CommunitySyncManager.fetchFeed(this::sendCommunityFeedEvent);
    }

    @Override
    public void onCommunityCreatePost(String payloadJson) {
        CommunitySyncManager.createFeedPost(
            payloadJson,
            (ok, message) -> sendCommunityPostActionEvent(ok, "create", message)
        );
    }

    @Override
    public void onCommunityDeletePost(String postId) {
        CommunitySyncManager.deleteFeedPost(
            postId,
            (ok, message) -> sendCommunityPostActionEvent(ok, "delete", message)
        );
    }

    @Override
    public void onCommunityToggleCheer(String postId, String emoji) {
        CommunitySyncManager.toggleCheer(
            postId,
            emoji,
            (ok, message) -> sendCommunityPostActionEvent(ok, "cheer", message)
        );
    }

    @Override
    public void onCommunitySubmitReport(String payloadJson) {
        CommunitySyncManager.submitReport(payloadJson, this::sendCommunityReportEvent);
    }

    private void sendCommunitySquadsEvent(boolean ok, String squadsJson, String currentUid, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(squadsJson != null ? squadsJson : "[]");
                args.pushString(currentUid != null ? currentUid : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunitySquadsResult", args);
            }
        });
    }

    private void sendCommunitySquadActionEvent(boolean ok, String action, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(action != null ? action : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunitySquadActionResult", args);
            }
        });
    }

    @Override
    public void onCommunityFetchSquads() {
        CommunitySyncManager.fetchMySquads(this::sendCommunitySquadsEvent);
    }

    @Override
    public void onCommunityCreateSquad(String payloadJson) {
        CommunitySyncManager.createSquad(
            payloadJson,
            (ok, message) -> sendCommunitySquadActionEvent(ok, "create", message)
        );
    }

    @Override
    public void onCommunityJoinSquad(String inviteCode) {
        CommunitySyncManager.joinSquadByCode(
            inviteCode,
            (ok, message) -> sendCommunitySquadActionEvent(ok, "join", message)
        );
    }

    @Override
    public void onCommunityLeaveSquad(String squadId) {
        CommunitySyncManager.leaveSquad(
            squadId,
            (ok, message) -> sendCommunitySquadActionEvent(ok, "leave", message)
        );
    }

    @Override
    public void onCommunityDeleteSquad(String squadId) {
        CommunitySyncManager.deleteSquad(
            squadId,
            (ok, message) -> sendCommunitySquadActionEvent(ok, "delete", message)
        );
    }

    private void sendCommunityRecommendationsEvent(boolean ok, String recsJson, String currentUid, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(recsJson != null ? recsJson : "[]");
                args.pushString(currentUid != null ? currentUid : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityRecommendationsResult", args);
            }
        });
    }

    private void sendCommunityRecommendationActionEvent(boolean ok, String action, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(action != null ? action : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onCommunityRecommendationActionResult", args);
            }
        });
    }

    @Override
    public void onCommunityFetchRecommendations() {
        CommunitySyncManager.fetchRecommendations(this::sendCommunityRecommendationsEvent);
    }

    @Override
    public void onCommunityCreateRecommendation(String payloadJson) {
        CommunitySyncManager.createRecommendation(
            payloadJson,
            (ok, message) -> sendCommunityRecommendationActionEvent(ok, "create", message)
        );
    }

    @Override
    public void onCommunityDeleteRecommendation(String recId) {
        CommunitySyncManager.deleteRecommendation(
            recId,
            (ok, message) -> sendCommunityRecommendationActionEvent(ok, "delete", message)
        );
    }

    private void sendAnkiStatusEvent(boolean installed, boolean permitted) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(installed);
                args.pushBoolean(permitted);
                lynxView.sendGlobalEvent("onAnkiDroidStatus", args);
            }
        });
    }

    private void sendAnkiResultEvent(boolean ok, String status, String message) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(ok);
                args.pushString(status != null ? status : "");
                args.pushString(message != null ? message : "");
                lynxView.sendGlobalEvent("onAnkiDroidResult", args);
            }
        });
    }

    @Override
    public void onCheckAnkiDroidStatus() {
        sendAnkiStatusEvent(
            AnkiDroidBridge.isInstalled(this),
            AnkiDroidBridge.hasPermission(this)
        );
    }

    @Override
    public void onRequestAnkiDroidPermission() {
        runOnUiThread(() -> {
            if (!AnkiDroidBridge.isInstalled(this)) {
                sendAnkiStatusEvent(false, false);
                return;
            }
            if (AnkiDroidBridge.hasPermission(this)) {
                sendAnkiStatusEvent(true, true);
                return;
            }
            try {
                ankiPermissionLauncher.launch(AnkiDroidBridge.PERMISSION_READ_WRITE_DATABASE);
            } catch (Throwable t) {
                sendAnkiResultEvent(false, "error", "Tidak dapat meminta izin AnkiDroid.");
            }
        });
    }

    @Override
    public void onSendToAnkiDroid(
        String front,
        String back,
        String deckName,
        String tagsCsv,
        String languageCode,
        boolean includeAudio,
        String speechText
    ) {
        AnkiDroidBridge.addNote(
            this,
            front,
            back,
            deckName,
            tagsCsv,
            languageCode,
            includeAudio,
            speechText,
            this::sendAnkiResultEvent
        );
    }

    @Override
    public void onOpenAnkiDroidApp() {
        runOnUiThread(() -> AnkiDroidBridge.openAnkiDroid(this));
    }

    @Override
    public void onPreviewAnkiPronunciation(String text, String languageCode) {
        AnkiDroidBridge.previewPronunciation(this, text, languageCode);
    }


    private void sendMediaDetectPermissionEvent(boolean granted) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(granted);
                lynxView.sendGlobalEvent("onMediaDetectPermission", args);
            }
        });
    }

    @Override
    public void onCheckMediaDetectPermission() {
        sendMediaDetectPermissionEvent(KotoLogMediaListenerService.isEnabled(this));
    }

    @Override
    public void onOpenMediaDetectSettings() {
        awaitingMediaDetectSettings = true;
        runOnUiThread(() -> KotoLogMediaListenerService.openSettings(this));
    }

    @Override
    public void onScanActiveMedia() {
        KotoLogMediaListenerService.DetectedSession session =
            KotoLogMediaListenerService.queryActiveSession(this);
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(session.active);
                args.pushString(session.title);
                args.pushString(session.artist);
                args.pushString(session.packageName);
                args.pushBoolean(session.isPlaying);
                args.pushInt(session.durationSeconds);
                args.pushInt(session.positionSeconds);
                lynxView.sendGlobalEvent("onMediaDetected", args);
            }
        });
    }


    private void sendShadowingStatus(
        boolean hasMicPermission,
        boolean hasRecording,
        boolean isRecording,
        boolean isPlaying,
        int durationSeconds,
        String message,
        String transcript,
        boolean isTranscribing
    ) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(hasMicPermission);
                args.pushBoolean(hasRecording);
                args.pushBoolean(isRecording);
                args.pushBoolean(isPlaying);
                args.pushInt(Math.max(0, durationSeconds));
                args.pushString(message != null ? message : "");
                args.pushString(transcript != null ? transcript : "");
                args.pushBoolean(isTranscribing);
                lynxView.sendGlobalEvent("onShadowingAudioStatus", args);
            }
        });
    }

    @Override
    public void onCheckShadowingStatus() {
        ShadowingAudioManager.emitStatus(this, this::sendShadowingStatus, "");
    }

    @Override
    public void onRequestShadowingMicPermission() {
        runOnUiThread(() -> {
            if (ShadowingAudioManager.hasPermission(this)) {
                ShadowingAudioManager.emitStatus(this, this::sendShadowingStatus, "Izin mikrofon aktif.");
                return;
            }
            try {
                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO);
            } catch (Throwable t) {
                sendShadowingStatus(false, false, false, false, 0, "Gagal meminta izin mikrofon.", "", false);
            }
        });
    }

    @Override
    public void onStartShadowingRecord(String languageCode) {
        runOnUiThread(() -> ShadowingAudioManager.startRecording(this, languageCode, this::sendShadowingStatus));
    }

    @Override
    public void onStopShadowingRecord() {
        runOnUiThread(() -> ShadowingAudioManager.stopRecording(this, this::sendShadowingStatus));
    }

    @Override
    public void onPlayShadowingTake() {
        runOnUiThread(() -> ShadowingAudioManager.playRecording(this, this::sendShadowingStatus));
    }

    @Override
    public void onPlayShadowingTakeWithOptions(double speed, String fileName) {
        runOnUiThread(() -> ShadowingAudioManager.playRecording(this, (float) speed, fileName, this::sendShadowingStatus));
    }

    @Override
    public void onSaveShadowingFavoriteTake(String fileName) {
        runOnUiThread(() -> {
            boolean saved = ShadowingAudioManager.saveFavoriteTake(this, fileName);
            ShadowingAudioManager.emitStatus(
                this,
                this::sendShadowingStatus,
                saved ? "Rekaman favorit tersimpan." : "Gagal menyimpan rekaman favorit."
            );
        });
    }

    @Override
    public void onDeleteShadowingFavoriteTake(String fileName) {
        runOnUiThread(() -> {
            ShadowingAudioManager.deleteFavoriteTake(this, fileName);
            ShadowingAudioManager.emitStatus(this, this::sendShadowingStatus, "");
        });
    }

    @Override
    public void onStopShadowingPlay() {
        runOnUiThread(() -> ShadowingAudioManager.stopPlayback(this, this::sendShadowingStatus));
    }

    @Override
    public void onDeleteShadowingTake() {
        runOnUiThread(() -> ShadowingAudioManager.deleteRecording(this, this::sendShadowingStatus));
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
        if (intent != null && lynxView != null) {
            if (ACTION_SHORTCUT_START_COUNTDOWN.equals(intent.getAction())) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushString("start_countdown");
                lynxView.sendGlobalEvent("onShortcutAction", args);
            } else if (ACTION_SHORTCUT_START_TIMER.equals(intent.getAction())) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushString("start_timer");
                lynxView.sendGlobalEvent("onShortcutAction", args);
            } else {
                String sharedJson = extractSharedContentJson(intent);
                if (sharedJson != null && !sharedJson.isEmpty()) {
                    JavaOnlyArray args = new JavaOnlyArray();
                    args.pushString(sharedJson);
                    lynxView.sendGlobalEvent("onSharedContent", args);
                }
            }
        }
    }

    private String extractSharedContentJson(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) {
            return null;
        }
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String safeText = text != null ? text.trim() : "";
        String safeSubject = subject != null ? subject.trim() : "";
        if (safeText.isEmpty() && safeSubject.isEmpty()) {
            return null;
        }
        try {
            JSONObject obj = new JSONObject();
            obj.put("text", safeText);
            obj.put("subject", safeSubject);
            return obj.toString();
        } catch (Exception ignored) {
            return null;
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
        DailyReminderReceiver.recordAppOpen(this);
        if (hostController != null) {
            hostController.updateIntegrityReport(DeviceIntegrityChecker.check(this));
        }
        if (awaitingNotificationSettings) {
            awaitingNotificationSettings = false;
            sendNotificationPermissionEvent(isNotificationPermissionGranted());
        }
        if (awaitingOverlaySettings) {
            awaitingOverlaySettings = false;
        }
        if (awaitingBatterySettings) {
            awaitingBatterySettings = false;
        }
        if (awaitingDndSettings) {
            awaitingDndSettings = false;
        }
        if (lynxView != null) {
            sendOverlayPermissionEvent(isOverlayPermissionGranted());
            sendBatteryOptimizationEvent(isBatteryOptimizationIgnored());
            sendDndPermissionEvent(isDndPermissionGranted());
            String pendingLogsJson = KotoLogWidgetProvider.consumePendingWidgetLogsJson(this);
            if (pendingLogsJson != null && !pendingLogsJson.isEmpty()) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushString(pendingLogsJson);
                lynxView.sendGlobalEvent("onNativeLogsAdded", args);
            }
        }
        if (awaitingMediaDetectSettings) {
            awaitingMediaDetectSettings = false;
            sendMediaDetectPermissionEvent(KotoLogMediaListenerService.isEnabled(this));
        }
        if (awaitingInstallPermission && pendingInstallApk != null) {
            awaitingInstallPermission = false;
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || getPackageManager().canRequestPackageInstalls()) {
                triggerApkInstall(pendingInstallApk);
            } else {
                sendApkDownloadProgress(
                    "error",
                    0,
                    "Izin instalasi belum diberikan. Aktifkan untuk memasang pembaruan."
                );
            }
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

    private boolean isNetworkOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Throwable t) {
            return false;
        }
    }

    private void sendNetworkStatusEvent(boolean online) {
        runOnUiThread(() -> {
            if (lynxView != null) {
                JavaOnlyArray args = new JavaOnlyArray();
                args.pushBoolean(online);
                lynxView.sendGlobalEvent("onNetworkStatusChanged", args);
            }
        });
    }

    private void registerNetworkCallback() {
        try {
            connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (connectivityManager == null) return;
            NetworkRequest request = new NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build();
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    sendNetworkStatusEvent(isNetworkOnline());
                }

                @Override
                public void onLost(Network network) {
                    sendNetworkStatusEvent(isNetworkOnline());
                }

                @Override
                public void onCapabilitiesChanged(Network network, NetworkCapabilities networkCapabilities) {
                    sendNetworkStatusEvent(isNetworkOnline());
                }
            };
            connectivityManager.registerNetworkCallback(request, networkCallback);
        } catch (Throwable ignored) {
            // Ignore restricted environments
        }
    }

    @Override
    protected void onDestroy() {
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (Throwable ignored) {
                // Already unregistered
            }
            networkCallback = null;
        }
        AmbientSoundPlayer.INSTANCE.stop();
        ShadowingAudioManager.release();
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
