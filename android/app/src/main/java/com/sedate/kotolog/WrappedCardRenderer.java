package com.sedate.kotolog;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONObject;

public final class WrappedCardRenderer {
    private static final int CARD_WIDTH = 1080;
    private static final int CARD_HEIGHT = 1350;

    private WrappedCardRenderer() {}

    public static File renderToPng(File outputDir, String payloadJson) throws Exception {
        JSONObject data = new JSONObject(payloadJson != null ? payloadJson : "{}");
        String periodLabel = data.optString("periodLabel", "WEEKLY WRAPPED");
        String dateRange = data.optString("dateRangeLabel", "");
        String totalDuration = data.optString("totalDuration", "0m");
        int totalSessions = data.optInt("totalSessions", 0);
        int activeDays = data.optInt("activeDays", 0);
        int currentStreak = data.optInt("currentStreak", 0);
        String topLanguage = data.optString("topLanguageLabel", "-");
        String topMedia = data.optString("topMediaLabel", "-");
        String userName = data.optString("userName", "KotoLog User");
        String titleName = data.optString("titleName", "");
        String accentHex = data.optString("topLanguageColor", "#38BDF8");

        int accentColor;
        try {
            accentColor = Color.parseColor(accentHex);
        } catch (Exception ignored) {
            accentColor = Color.parseColor("#38BDF8");
        }

        Bitmap bitmap = Bitmap.createBitmap(CARD_WIDTH, CARD_HEIGHT, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);

        // Background gradient
        Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        bgPaint.setShader(new LinearGradient(
            0, 0, CARD_WIDTH, CARD_HEIGHT,
            new int[] {
                Color.parseColor("#0B1120"),
                Color.parseColor("#0F172A"),
                Color.parseColor("#082032")
            },
            new float[] { 0f, 0.55f, 1f },
            Shader.TileMode.CLAMP
        ));
        canvas.drawRect(0, 0, CARD_WIDTH, CARD_HEIGHT, bgPaint);

        // Subtle glow orb
        Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        glowPaint.setColor(Color.argb(46, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        canvas.drawCircle(920f, 220f, 280f, glowPaint);

        // Outer card border
        Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(3f);
        borderPaint.setColor(Color.argb(50, 148, 163, 184));
        canvas.drawRoundRect(new RectF(44f, 44f, CARD_WIDTH - 44f, CARD_HEIGHT - 44f), 48f, 48f, borderPaint);

        // Brand badge "K"
        Paint badgeBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeBg.setColor(Color.parseColor("#0EA5E9"));
        canvas.drawRoundRect(new RectF(92f, 96f, 176f, 180f), 24f, 24f, badgeBg);

        Paint badgeText = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeText.setColor(Color.WHITE);
        badgeText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        badgeText.setTextSize(50f);
        badgeText.setTextAlign(Paint.Align.CENTER);
        canvas.drawText("K", 134f, 155f, badgeText);

        // Brand name
        Paint brandPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        brandPaint.setColor(Color.WHITE);
        brandPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        brandPaint.setTextSize(42f);
        canvas.drawText("KotoLog", 204f, 152f, brandPaint);

        // Period pill
        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(Color.argb(40, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        RectF pillRect = new RectF(92f, 232f, 456f, 294f);
        canvas.drawRoundRect(pillRect, 999f, 999f, pillBg);

        Paint pillText = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillText.setColor(accentColor);
        pillText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        pillText.setTextSize(26f);
        canvas.drawText(periodLabel, 126f, 272f, pillText);

        // Date range
        Paint mutedPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        mutedPaint.setColor(Color.parseColor("#94A3B8"));
        mutedPaint.setTextSize(30f);
        if (!dateRange.isEmpty()) {
            canvas.drawText(dateRange, 92f, 352f, mutedPaint);
        }

        // Hero total time
        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#94A3B8"));
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        labelPaint.setTextSize(26f);
        canvas.drawText("TOTAL IMERSI", 92f, 470f, labelPaint);

        Paint heroPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        heroPaint.setColor(Color.WHITE);
        heroPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        heroPaint.setTextSize(124f);
        canvas.drawText(totalDuration, 92f, 594f, heroPaint);

        Paint sessionSub = new Paint(Paint.ANTI_ALIAS_FLAG);
        sessionSub.setColor(accentColor);
        sessionSub.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        sessionSub.setTextSize(32f);
        canvas.drawText(totalSessions + " sesi tercatat", 92f, 650f, sessionSub);

        // 2x2 Metric tiles
        drawTile(canvas, 92f, 718f, 524f, 906f, "STREAK SAAT INI", currentStreak + " hari", "#FBBF24");
        drawTile(canvas, 556f, 718f, 988f, 906f, "HARI AKTIF", activeDays + " hari", "#34D399");
        drawTile(canvas, 92f, 938f, 524f, 1126f, "BAHASA DOMINAN", topLanguage, accentHex);
        drawTile(canvas, 556f, 938f, 988f, 1126f, "MEDIA FAVORIT", topMedia, "#E2E8F0");

        // User line
        Paint userPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        userPaint.setColor(Color.parseColor("#E2E8F0"));
        userPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        userPaint.setTextSize(30f);
        String userLine = titleName.isEmpty() ? userName : userName + " • " + titleName;
        canvas.drawText(userLine, 92f, 1208f, userPaint);

        // Bottom watermark: "It's Sedate Time" (bold Sedate)
        Paint wmRegular = new Paint(Paint.ANTI_ALIAS_FLAG);
        wmRegular.setColor(Color.parseColor("#94A3B8"));
        wmRegular.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.NORMAL));
        wmRegular.setTextSize(28f);

        Paint wmBold = new Paint(Paint.ANTI_ALIAS_FLAG);
        wmBold.setColor(Color.WHITE);
        wmBold.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        wmBold.setTextSize(28f);

        String p1 = "It's ";
        String p2 = "Sedate";
        String p3 = " Time";
        float totalW = wmRegular.measureText(p1) + wmBold.measureText(p2) + wmRegular.measureText(p3);
        float startX = CARD_WIDTH - 92f - totalW;
        float baseY = 1208f;
        canvas.drawText(p1, startX, baseY, wmRegular);
        float x2 = startX + wmRegular.measureText(p1);
        canvas.drawText(p2, x2, baseY, wmBold);
        canvas.drawText(p3, x2 + wmBold.measureText(p2), baseY, wmRegular);

        if (!outputDir.exists() && !outputDir.mkdirs()) {
            throw new IllegalStateException("Cannot create share output directory");
        }
        File outFile = new File(outputDir, "kotolog-wrapped.png");
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, fos);
        } finally {
            bitmap.recycle();
        }
        return outFile;
    }

    private static void drawTile(
        Canvas canvas,
        float left,
        float top,
        float right,
        float bottom,
        String label,
        String value,
        String valueColorHex
    ) {
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setColor(Color.argb(145, 19, 29, 49));
        canvas.drawRoundRect(new RectF(left, top, right, bottom), 28f, 28f, bg);

        Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2f);
        stroke.setColor(Color.argb(46, 148, 163, 184));
        canvas.drawRoundRect(new RectF(left, top, right, bottom), 28f, 28f, stroke);

        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#94A3B8"));
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        labelPaint.setTextSize(22f);
        canvas.drawText(label, left + 30f, top + 60f, labelPaint);

        int valueColor;
        try {
            valueColor = Color.parseColor(valueColorHex);
        } catch (Exception ignored) {
            valueColor = Color.WHITE;
        }
        Paint valuePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        valuePaint.setColor(valueColor);
        valuePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        valuePaint.setTextSize(42f);
        String safeVal = value.length() > 14 ? value.substring(0, 13) + "…" : value;
        canvas.drawText(safeVal, left + 30f, top + 128f, valuePaint);
    }
}
