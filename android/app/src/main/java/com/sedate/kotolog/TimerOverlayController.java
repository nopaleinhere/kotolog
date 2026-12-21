package com.sedate.kotolog;

import android.content.Context;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Chronometer;
import android.widget.ImageView;
import android.widget.TextView;
import java.util.Locale;

public class TimerOverlayController {
    public interface Callback {
        void onTogglePause();
        void onSave();
    }

    private final Context context;
    private final WindowManager windowManager;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Callback callback;

    private View pillView;
    private WindowManager.LayoutParams pillParams;
    private View cardView;
    private WindowManager.LayoutParams cardParams;

    private boolean expanded = false;
    private boolean showing = false;
    private boolean lastRunning = false;
    private int lastAccumulatedSeconds = 0;
    private long lastStartElapsedRealtimeMs = 0L;
    private String lastLabel = "Sesi Imersi";
    private boolean lastCountdownMode = false;
    private int lastCountdownTargetSeconds = 0;
    private final Runnable overlayCountdownTickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!showing || !lastRunning || !lastCountdownMode || lastCountdownTargetSeconds <= 0) {
                return;
            }
            TextView activeText = expanded
                ? (cardView != null ? cardView.findViewById(R.id.overlay_card_paused) : null)
                : (pillView != null ? pillView.findViewById(R.id.overlay_pill_paused) : null);
            int remaining = getCurrentCountdownRemainingSeconds();
            if (activeText != null) {
                activeText.setText(formatSeconds(remaining));
                activeText.setVisibility(View.VISIBLE);
            }
            if (remaining > 0) {
                long elapsedSinceStartMs = Math.max(0L, SystemClock.elapsedRealtime() - lastStartElapsedRealtimeMs);
                long delayMs = 1000L - (elapsedSinceStartMs % 1000L);
                if (delayMs < 120L) {
                    delayMs += 1000L;
                }
                mainHandler.postDelayed(this, delayMs);
            }
        }
    };

    private int pillX;
    private int pillY;

    public TimerOverlayController(Context context, Callback callback) {
        this.context = context.getApplicationContext();
        this.windowManager = (WindowManager) this.context.getSystemService(Context.WINDOW_SERVICE);
        this.callback = callback;
        this.pillX = dp(16);
        this.pillY = dp(8);
    }

    public boolean isShowing() {
        return showing;
    }

    public void showOrUpdate(
        final boolean running,
        final int accumulatedSeconds,
        final long startElapsedRealtimeMs,
        final String label,
        final boolean countdownMode,
        final int countdownTargetSeconds
    ) {
        runOnMain(() -> {
            lastRunning = running;
            lastAccumulatedSeconds = Math.max(0, accumulatedSeconds);
            lastStartElapsedRealtimeMs = startElapsedRealtimeMs;
            lastLabel = (label == null || label.trim().isEmpty()) ? "Sesi Imersi" : label;
            lastCountdownMode = countdownMode;
            lastCountdownTargetSeconds = Math.max(0, countdownTargetSeconds);

            if (!canDrawOverlays()) {
                hideInternal();
                return;
            }

            if (expanded) {
                showCardInternal();
            } else {
                showPillInternal();
            }
        });
    }

    public void hide() {
        runOnMain(this::hideInternal);
    }

    private void runOnMain(Runnable action) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            action.run();
        } else {
            mainHandler.post(action);
        }
    }

    private boolean canDrawOverlays() {
        if (windowManager == null) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return Settings.canDrawOverlays(context);
        }
        return true;
    }

    private int overlayWindowType() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
        }
        return WindowManager.LayoutParams.TYPE_PHONE;
    }

    private void showPillInternal() {
        removeCardInternal();

        if (pillView == null) {
            pillView = LayoutInflater.from(context).inflate(R.layout.overlay_timer_pill, null);
            pillParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            );
            pillParams.gravity = Gravity.TOP | Gravity.START;
            pillParams.x = pillX;
            pillParams.y = pillY;
            attachPillTouchListener(pillView);

            try {
                windowManager.addView(pillView, pillParams);
                showing = true;
            } catch (Exception ignored) {
                pillView = null;
                showing = false;
                return;
            }
        }

        bindPillState();
    }

    private void showCardInternal() {
        removePillInternal();

        if (cardView == null) {
            cardView = LayoutInflater.from(context).inflate(R.layout.overlay_timer_card, null);
            cardParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            );
            cardParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
            cardParams.x = 0;
            cardParams.y = dp(12);

            cardView.setOnTouchListener((v, event) -> {
                if (event.getAction() == MotionEvent.ACTION_OUTSIDE) {
                    expanded = false;
                    showPillInternal();
                    return true;
                }
                return false;
            });

            View iconBg = cardView.findViewById(R.id.overlay_card_icon_bg);
            View infoArea = cardView.findViewById(R.id.overlay_card_info);
            View toggleBtn = cardView.findViewById(R.id.overlay_card_toggle_btn);
            View saveBtn = cardView.findViewById(R.id.overlay_card_save_btn);

            View.OnClickListener openAppListener = v -> {
                expanded = false;
                openMainActivity();
            };
            if (iconBg != null) {
                iconBg.setOnClickListener(openAppListener);
            }
            if (infoArea != null) {
                infoArea.setOnClickListener(openAppListener);
            }
            if (toggleBtn != null) {
                toggleBtn.setOnClickListener(v -> {
                    if (callback != null) {
                        callback.onTogglePause();
                    }
                });
            }
            if (saveBtn != null) {
                saveBtn.setOnClickListener(v -> {
                    expanded = false;
                    if (callback != null) {
                        callback.onSave();
                    }
                });
            }

            try {
                windowManager.addView(cardView, cardParams);
                showing = true;
            } catch (Exception ignored) {
                cardView = null;
                showing = false;
                return;
            }
        }

        bindCardState();
    }

    private void attachPillTouchListener(View target) {
        final float touchSlop = dp(8);
        target.setOnTouchListener(new View.OnTouchListener() {
            private int startX;
            private int startY;
            private float downRawX;
            private float downRawY;
            private boolean dragged;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (pillParams == null || windowManager == null) {
                    return false;
                }
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = pillParams.x;
                        startY = pillParams.y;
                        downRawX = event.getRawX();
                        downRawY = event.getRawY();
                        dragged = false;
                        return true;
                    case MotionEvent.ACTION_MOVE: {
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (!dragged && Math.hypot(dx, dy) >= touchSlop) {
                            dragged = true;
                        }
                        if (dragged) {
                            pillParams.x = Math.max(0, startX + Math.round(dx));
                            pillParams.y = Math.max(0, startY + Math.round(dy));
                            pillX = pillParams.x;
                            pillY = pillParams.y;
                            try {
                                windowManager.updateViewLayout(v, pillParams);
                            } catch (Exception ignored) {
                                // Ignore layout updates if window is already detaching
                            }
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                        if (!dragged) {
                            expanded = true;
                            showCardInternal();
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
    }

    private void bindPillState() {
        if (pillView == null) {
            return;
        }
        View root = pillView.findViewById(R.id.overlay_pill_root);
        Chronometer chronometer = pillView.findViewById(R.id.overlay_pill_chronometer);
        TextView pausedView = pillView.findViewById(R.id.overlay_pill_paused);

        if (root != null) {
            root.setBackgroundResource(
                lastRunning ? R.drawable.bg_overlay_pill_running : R.drawable.bg_overlay_pill_paused
            );
        }

        bindChronometerViews(chronometer, pausedView);
    }

    private int getCurrentCountdownRemainingSeconds() {
        if (!lastRunning) {
            return Math.max(0, lastCountdownTargetSeconds - lastAccumulatedSeconds);
        }
        long deltaSec = Math.max(0L, (SystemClock.elapsedRealtime() - lastStartElapsedRealtimeMs) / 1000L);
        int elapsed = lastAccumulatedSeconds + (int) deltaSec;
        return Math.max(0, lastCountdownTargetSeconds - elapsed);
    }

    private void bindChronometerViews(Chronometer chronometer, TextView pausedView) {
        mainHandler.removeCallbacks(overlayCountdownTickRunnable);
        boolean isCountdownActive = lastCountdownMode && lastCountdownTargetSeconds > 0;
        int remainingAtStart = Math.max(0, lastCountdownTargetSeconds - lastAccumulatedSeconds);

        if (lastRunning) {
            if (isCountdownActive) {
                if (chronometer != null) {
                    chronometer.setOnChronometerTickListener(null);
                    chronometer.stop();
                    chronometer.setVisibility(View.GONE);
                }
                int remaining = getCurrentCountdownRemainingSeconds();
                if (pausedView != null) {
                    pausedView.setText(formatSeconds(remaining));
                    pausedView.setVisibility(View.VISIBLE);
                }
                if (remaining > 0) {
                    long elapsedSinceStartMs = Math.max(0L, SystemClock.elapsedRealtime() - lastStartElapsedRealtimeMs);
                    long delayMs = 1000L - (elapsedSinceStartMs % 1000L);
                    if (delayMs < 120L) {
                        delayMs += 1000L;
                    }
                    mainHandler.postDelayed(overlayCountdownTickRunnable, delayMs);
                }
            } else {
                long base = lastStartElapsedRealtimeMs - (long) lastAccumulatedSeconds * 1000L;
                if (chronometer != null) {
                    chronometer.setOnChronometerTickListener(null);
                    chronometer.setCountDown(false);
                    chronometer.setBase(base);
                    chronometer.start();
                    chronometer.setVisibility(View.VISIBLE);
                }
                if (pausedView != null) {
                    pausedView.setVisibility(View.GONE);
                }
            }
        } else {
            if (chronometer != null) {
                chronometer.setOnChronometerTickListener(null);
                chronometer.stop();
                chronometer.setVisibility(View.GONE);
            }
            if (pausedView != null) {
                int displaySec = isCountdownActive ? remainingAtStart : lastAccumulatedSeconds;
                pausedView.setText(formatSeconds(displaySec));
                pausedView.setVisibility(View.VISIBLE);
            }
        }
    }

    private void bindCardState() {
        if (cardView == null) {
            return;
        }
        View iconBg = cardView.findViewById(R.id.overlay_card_icon_bg);
        Chronometer chronometer = cardView.findViewById(R.id.overlay_card_chronometer);
        TextView pausedView = cardView.findViewById(R.id.overlay_card_paused);
        TextView labelView = cardView.findViewById(R.id.overlay_card_label);
        ImageView toggleIcon = cardView.findViewById(R.id.overlay_card_toggle_icon);

        if (iconBg != null) {
            iconBg.setBackgroundResource(
                lastRunning ? R.drawable.bg_overlay_circle_red : R.drawable.bg_overlay_circle_amber
            );
        }

        if (labelView != null) {
            labelView.setText(lastRunning ? lastLabel : lastLabel + " • Dijeda");
        }

        if (toggleIcon != null) {
            toggleIcon.setImageResource(
                lastRunning ? R.drawable.ic_overlay_pause : R.drawable.ic_overlay_play
            );
        }

        bindChronometerViews(chronometer, pausedView);
    }

    private void openMainActivity() {
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        try {
            context.startActivity(launchIntent);
        } catch (Exception ignored) {
            // Ignore if OS blocks background activity launch
        }
    }

    private void hideInternal() {
        mainHandler.removeCallbacks(overlayCountdownTickRunnable);
        expanded = false;
        removePillInternal();
        removeCardInternal();
        showing = false;
    }

    private void removePillInternal() {
        if (pillView != null && windowManager != null) {
            Chronometer c = pillView.findViewById(R.id.overlay_pill_chronometer);
            if (c != null) {
                c.stop();
            }
            try {
                windowManager.removeViewImmediate(pillView);
            } catch (Exception ignored) {
                try {
                    windowManager.removeView(pillView);
                } catch (Exception ignoredAgain) {
                    // Already removed
                }
            }
            pillView = null;
        }
    }

    private void removeCardInternal() {
        if (cardView != null && windowManager != null) {
            Chronometer c = cardView.findViewById(R.id.overlay_card_chronometer);
            if (c != null) {
                c.stop();
            }
            try {
                windowManager.removeViewImmediate(cardView);
            } catch (Exception ignored) {
                try {
                    windowManager.removeView(cardView);
                } catch (Exception ignoredAgain) {
                    // Already removed
                }
            }
            cardView = null;
        }
    }

    private int dp(int value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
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
