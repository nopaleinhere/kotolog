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
        String titleColorHex = data.optString("titleColor", "#38BDF8");
        String accentHex = data.optString("topLanguageColor", "#38BDF8");

        int accentColor;
        try {
            accentColor = Color.parseColor(accentHex);
        } catch (Exception ignored) {
            accentColor = Color.parseColor("#38BDF8");
        }
        int titleColor;
        try {
            titleColor = Color.parseColor(titleColorHex);
        } catch (Exception ignored) {
            titleColor = accentColor;
        }

        Bitmap bitmap = Bitmap.createBitmap(CARD_WIDTH, CARD_HEIGHT, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);

        // Background gradient
        Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        bgPaint.setShader(new LinearGradient(
            0, 0, CARD_WIDTH, CARD_HEIGHT,
            new int[] {
                Color.parseColor("#0A0F1E"),
                Color.parseColor("#0F172A"),
                Color.parseColor("#062135")
            },
            new float[] { 0f, 0.52f, 1f },
            Shader.TileMode.CLAMP
        ));
        canvas.drawRect(0, 0, CARD_WIDTH, CARD_HEIGHT, bgPaint);

        // Ambient glow orbs
        Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        glowPaint.setColor(Color.argb(52, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        canvas.drawCircle(900f, 190f, 290f, glowPaint);

        Paint glowBottom = new Paint(Paint.ANTI_ALIAS_FLAG);
        glowBottom.setColor(Color.argb(28, 52, 211, 153));
        canvas.drawCircle(160f, 1180f, 260f, glowBottom);

        // Outer card border
        Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(3f);
        borderPaint.setColor(Color.argb(58, 148, 163, 184));
        canvas.drawRoundRect(new RectF(44f, 44f, CARD_WIDTH - 44f, CARD_HEIGHT - 44f), 48f, 48f, borderPaint);

        // Brand badge "K"
        Paint badgeBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeBg.setColor(Color.parseColor("#0EA5E9"));
        canvas.drawRoundRect(new RectF(92f, 96f, 172f, 176f), 22f, 22f, badgeBg);

        Paint badgeText = new Paint(Paint.ANTI_ALIAS_FLAG);
        badgeText.setColor(Color.WHITE);
        badgeText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        badgeText.setTextSize(48f);
        badgeText.setTextAlign(Paint.Align.CENTER);
        canvas.drawText("K", 132f, 153f, badgeText);

        Paint brandPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        brandPaint.setColor(Color.WHITE);
        brandPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        brandPaint.setTextSize(40f);
        canvas.drawText("KotoLog", 198f, 150f, brandPaint);

        // Period pill aligned right
        Paint pillText = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillText.setColor(accentColor);
        pillText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        pillText.setTextSize(24f);
        float pillW = pillText.measureText(periodLabel) + 56f;
        RectF pillRect = new RectF(CARD_WIDTH - 92f - pillW, 106f, CARD_WIDTH - 92f, 166f);
        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(Color.argb(44, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        canvas.drawRoundRect(pillRect, 999f, 999f, pillBg);
        Paint pillStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillStroke.setStyle(Paint.Style.STROKE);
        pillStroke.setStrokeWidth(2f);
        pillStroke.setColor(Color.argb(110, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        canvas.drawRoundRect(pillRect, 999f, 999f, pillStroke);
        canvas.drawText(periodLabel, pillRect.left + 28f, 144f, pillText);

        // Prominent User Showcase card
        Paint userCardBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        userCardBg.setColor(Color.argb(150, 19, 29, 49));
        canvas.drawRoundRect(new RectF(92f, 224f, CARD_WIDTH - 92f, 368f), 32f, 32f, userCardBg);
        Paint userCardStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        userCardStroke.setStyle(Paint.Style.STROKE);
        userCardStroke.setStrokeWidth(2f);
        userCardStroke.setColor(Color.argb(56, 148, 163, 184));
        canvas.drawRoundRect(new RectF(92f, 224f, CARD_WIDTH - 92f, 368f), 32f, 32f, userCardStroke);

        // Avatar circle
        Paint avatarBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        avatarBg.setColor(titleColor);
        canvas.drawCircle(164f, 296f, 46f, avatarBg);
        Paint avatarTxt = new Paint(Paint.ANTI_ALIAS_FLAG);
        avatarTxt.setColor(Color.parseColor("#082F49"));
        avatarTxt.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        avatarTxt.setTextSize(44f);
        avatarTxt.setTextAlign(Paint.Align.CENTER);
        String initial = userName.isEmpty() ? "K" : userName.substring(0, 1).toUpperCase();
        canvas.drawText(initial, 164f, 312f, avatarTxt);

        Paint userPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        userPaint.setColor(Color.WHITE);
        userPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        userPaint.setTextSize(50f);
        canvas.drawText(userName, 236f, titleName.isEmpty() ? 314f : 288f, userPaint);

        if (!titleName.isEmpty()) {
            String gelarText = "✦ " + titleName;
            Paint titlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            titlePaint.setColor(titleColor);
            titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            titlePaint.setTextSize(24f);
            float tWidth = titlePaint.measureText(gelarText) + 38f;
            RectF tRect = new RectF(236f, 304f, Math.min(CARD_WIDTH - 120f, 236f + tWidth), 348f);
            Paint tBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            tBg.setColor(Color.argb(46, Color.red(titleColor), Color.green(titleColor), Color.blue(titleColor)));
            canvas.drawRoundRect(tRect, 999f, 999f, tBg);
            Paint tStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            tStroke.setStyle(Paint.Style.STROKE);
            tStroke.setStrokeWidth(2f);
            tStroke.setColor(Color.argb(128, Color.red(titleColor), Color.green(titleColor), Color.blue(titleColor)));
            canvas.drawRoundRect(tRect, 999f, 999f, tStroke);
            canvas.drawText(gelarText, tRect.left + 19f, 334f, titlePaint);
        }

        // Readable Date range pill
        if (!dateRange.isEmpty()) {
            Paint datePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            datePaint.setColor(Color.parseColor("#E2E8F0"));
            datePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            datePaint.setTextSize(28f);
            datePaint.setTextAlign(Paint.Align.CENTER);
            float dateW = datePaint.measureText(dateRange) + 64f;
            float cx = CARD_WIDTH / 2f;
            RectF dateRect = new RectF(cx - dateW / 2f, 404f, cx + dateW / 2f, 466f);
            Paint dateBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            dateBg.setColor(Color.argb(120, 30, 41, 59));
            canvas.drawRoundRect(dateRect, 999f, 999f, dateBg);
            canvas.drawText(dateRange, cx, 444f, datePaint);
        }

        // Hero total time centered
        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#CBD5E1"));
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        labelPaint.setTextSize(26f);
        labelPaint.setTextAlign(Paint.Align.CENTER);
        canvas.drawText("TOTAL IMERSI", CARD_WIDTH / 2f, 544f, labelPaint);

        Paint heroPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        heroPaint.setColor(Color.WHITE);
        heroPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        heroPaint.setTextSize(134f);
        heroPaint.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(totalDuration, CARD_WIDTH / 2f, 676f, heroPaint);

        Paint sessionSub = new Paint(Paint.ANTI_ALIAS_FLAG);
        sessionSub.setColor(accentColor);
        sessionSub.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        sessionSub.setTextSize(32f);
        sessionSub.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(totalSessions + " sesi tercatat", CARD_WIDTH / 2f, 732f, sessionSub);

        // 2x2 Metric tiles
        drawTile(canvas, 92f, 782f, 524f, 962f, "STREAK SAAT INI", currentStreak + " hari", "#FBBF24");
        drawTile(canvas, 556f, 782f, 988f, 962f, "HARI AKTIF", activeDays + " hari", "#34D399");
        drawTile(canvas, 92f, 992f, 524f, 1172f, "BAHASA DOMINAN", topLanguage, accentHex);
        drawTile(canvas, 556f, 992f, 988f, 1172f, "MEDIA FAVORIT", topMedia, "#F8FAFC");

        // Bottom-right watermark: "It's Sedate Time" (bold Sedate)
        Paint wmRegular = new Paint(Paint.ANTI_ALIAS_FLAG);
        wmRegular.setColor(Color.parseColor("#CBD5E1"));
        wmRegular.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.NORMAL));
        wmRegular.setTextSize(30f);

        Paint wmBold = new Paint(Paint.ANTI_ALIAS_FLAG);
        wmBold.setColor(Color.WHITE);
        wmBold.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        wmBold.setTextSize(30f);

        String p1 = "It's ";
        String p2 = "Sedate";
        String p3 = " Time";
        float totalW = wmRegular.measureText(p1) + wmBold.measureText(p2) + wmRegular.measureText(p3);
        float startX = CARD_WIDTH - 92f - totalW;
        float baseY = 1244f;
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
        bg.setColor(Color.argb(155, 19, 29, 49));
        canvas.drawRoundRect(new RectF(left, top, right, bottom), 28f, 28f, bg);

        Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2f);
        stroke.setColor(Color.argb(52, 148, 163, 184));
        canvas.drawRoundRect(new RectF(left, top, right, bottom), 28f, 28f, stroke);

        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#CBD5E1"));
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        labelPaint.setTextSize(22f);
        canvas.drawText(label, left + 30f, top + 58f, labelPaint);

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
        canvas.drawText(safeVal, left + 30f, top + 124f, valuePaint);
    }
}
