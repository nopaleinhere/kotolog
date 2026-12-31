package com.sedate.kotolog;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONObject;

public final class WrappedCardRenderer {
    private static final int CARD_WIDTH = 1080;
    private static final int CARD_HEIGHT = 1350;

    private WrappedCardRenderer() {}

    public static File renderToPng(Context context, File outputDir, String payloadJson) throws Exception {
        JSONObject data = new JSONObject(payloadJson != null ? payloadJson : "{}");
        String period = data.optString("period", "weekly");
        boolean isMonthly = "monthly".equals(period);
        String periodLabel = data.optString("periodLabel", isMonthly ? "MONTHLY WRAPPED" : "WEEKLY WRAPPED");
        String dateRange = data.optString("dateRangeLabel", "");
        String totalDuration = data.optString("totalDuration", "0 menit");
        String monthlyHighlight = data.optString("monthlyHighlight", "");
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
        int themeAccent = isMonthly ? Color.parseColor("#C084FC") : accentColor;
        int titleColor;
        try {
            titleColor = Color.parseColor(titleColorHex);
        } catch (Exception ignored) {
            titleColor = themeAccent;
        }

        Bitmap bitmap = Bitmap.createBitmap(CARD_WIDTH, CARD_HEIGHT, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);

        // Background gradient matched to Weekly vs Monthly preview theme
        Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        int[] bgColors = isMonthly
            ? new int[] {
                Color.parseColor("#211442"),
                Color.parseColor("#0D1024"),
                Color.parseColor("#2A1D14")
            }
            : new int[] {
                Color.parseColor("#0C1F38"),
                Color.parseColor("#091120"),
                Color.parseColor("#062135")
            };
        bgPaint.setShader(new LinearGradient(
            0, 0, CARD_WIDTH, CARD_HEIGHT,
            bgColors,
            new float[] { 0f, 0.56f, 1f },
            Shader.TileMode.CLAMP
        ));
        canvas.drawRect(0, 0, CARD_WIDTH, CARD_HEIGHT, bgPaint);

        // Ambient glow orbs
        Paint glowTop = new Paint(Paint.ANTI_ALIAS_FLAG);
        glowTop.setColor(
            isMonthly
                ? Color.argb(60, 168, 85, 247)
                : Color.argb(52, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor))
        );
        canvas.drawCircle(900f, 190f, 290f, glowTop);

        Paint glowBottom = new Paint(Paint.ANTI_ALIAS_FLAG);
        glowBottom.setColor(
            isMonthly
                ? Color.argb(38, 245, 158, 11)
                : Color.argb(30, 52, 211, 153)
        );
        canvas.drawCircle(160f, 1180f, 260f, glowBottom);

        // Outer card border
        Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(3f);
        borderPaint.setColor(
            isMonthly
                ? Color.argb(128, 168, 85, 247)
                : Color.argb(96, 56, 189, 248)
        );
        canvas.drawRoundRect(new RectF(44f, 44f, CARD_WIDTH - 44f, CARD_HEIGHT - 44f), 48f, 48f, borderPaint);

        // Real KotoLog app logo clipped inside rounded rect
        RectF logoRect = new RectF(92f, 96f, 172f, 176f);
        Drawable appLogo = context != null ? ContextCompat.getDrawable(context, R.mipmap.ic_launcher) : null;
        if (appLogo != null) {
            canvas.save();
            Path clip = new Path();
            clip.addRoundRect(logoRect, 20f, 20f, Path.Direction.CW);
            canvas.clipPath(clip);
            appLogo.setBounds(
                Math.round(logoRect.left),
                Math.round(logoRect.top),
                Math.round(logoRect.right),
                Math.round(logoRect.bottom)
            );
            appLogo.draw(canvas);
            canvas.restore();
        } else {
            Paint badgeBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            badgeBg.setColor(isMonthly ? Color.parseColor("#7C3AED") : Color.parseColor("#0EA5E9"));
            canvas.drawRoundRect(logoRect, 20f, 20f, badgeBg);

            Paint badgeText = new Paint(Paint.ANTI_ALIAS_FLAG);
            badgeText.setColor(Color.WHITE);
            badgeText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            badgeText.setTextSize(48f);
            badgeText.setTextAlign(Paint.Align.CENTER);
            canvas.drawText("K", 132f, 153f, badgeText);
        }

        Paint brandPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        brandPaint.setColor(Color.WHITE);
        brandPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        brandPaint.setTextSize(40f);
        canvas.drawText("KotoLog", 198f, 150f, brandPaint);

        // Period pill aligned right
        Paint pillText = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillText.setColor(themeAccent);
        pillText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        pillText.setTextSize(24f);
        float pillW = pillText.measureText(periodLabel) + 56f;
        RectF pillRect = new RectF(CARD_WIDTH - 92f - pillW, 106f, CARD_WIDTH - 92f, 166f);
        Paint pillBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillBg.setColor(Color.argb(44, Color.red(themeAccent), Color.green(themeAccent), Color.blue(themeAccent)));
        canvas.drawRoundRect(pillRect, 999f, 999f, pillBg);
        Paint pillStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillStroke.setStyle(Paint.Style.STROKE);
        pillStroke.setStrokeWidth(2f);
        pillStroke.setColor(Color.argb(120, Color.red(themeAccent), Color.green(themeAccent), Color.blue(themeAccent)));
        canvas.drawRoundRect(pillRect, 999f, 999f, pillStroke);
        canvas.drawText(periodLabel, pillRect.left + 28f, 144f, pillText);

        // Editorial identity block
        float cx = CARD_WIDTH / 2f;

        Paint userPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        userPaint.setColor(Color.WHITE);
        userPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        userPaint.setTextSize(58f);
        userPaint.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(userName, cx, 294f, userPaint);

        if (!titleName.isEmpty()) {
            Paint titlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            titlePaint.setColor(titleColor);
            titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            titlePaint.setTextSize(28f);
            titlePaint.setTextAlign(Paint.Align.CENTER);
            canvas.drawText("✦ " + titleName, cx, 342f, titlePaint);
        }

        if (!dateRange.isEmpty()) {
            Paint datePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            datePaint.setColor(Color.parseColor("#94A3B8"));
            datePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.NORMAL));
            datePaint.setTextSize(26f);
            datePaint.setTextAlign(Paint.Align.CENTER);
            canvas.drawText(dateRange, cx, titleName.isEmpty() ? 348f : 390f, datePaint);
        }

        // Hairline divider
        Paint dividerPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        dividerPaint.setColor(Color.argb(46, 148, 163, 184));
        dividerPaint.setStrokeWidth(2f);
        canvas.drawLine(180f, 434f, CARD_WIDTH - 180f, 434f, dividerPaint);

        // Hero total time centered with responsive font scaling
        Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#CBD5E1"));
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        labelPaint.setTextSize(26f);
        labelPaint.setTextAlign(Paint.Align.CENTER);
        canvas.drawText("TOTAL IMERSI", cx, 512f, labelPaint);

        float heroSize = totalDuration.length() <= 9 ? 108f : totalDuration.length() <= 14 ? 86f : 72f;
        Paint heroPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        heroPaint.setColor(Color.WHITE);
        heroPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        heroPaint.setTextSize(heroSize);
        heroPaint.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(totalDuration, cx, 626f, heroPaint);

        Paint sessionSub = new Paint(Paint.ANTI_ALIAS_FLAG);
        sessionSub.setColor(themeAccent);
        sessionSub.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        sessionSub.setTextSize(30f);
        sessionSub.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(totalSessions + " sesi tercatat", cx, 684f, sessionSub);

        if (isMonthly && !monthlyHighlight.isEmpty()) {
            Paint monthlyPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            monthlyPaint.setColor(Color.parseColor("#FBBF24"));
            monthlyPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            monthlyPaint.setTextSize(24f);
            monthlyPaint.setTextAlign(Paint.Align.CENTER);
            canvas.drawText(monthlyHighlight, cx, 728f, monthlyPaint);
        }

        // 2x2 Metric tiles
        int tileFill = isMonthly ? Color.argb(165, 28, 20, 52) : Color.argb(155, 19, 29, 49);
        int tileStroke = isMonthly ? Color.argb(66, 168, 85, 247) : Color.argb(52, 148, 163, 184);
        drawTile(canvas, 92f, 782f, 524f, 962f, "STREAK SAAT INI", currentStreak + " hari", "#FBBF24", tileFill, tileStroke);
        drawTile(canvas, 556f, 782f, 988f, 962f, "HARI AKTIF", activeDays + " hari", "#34D399", tileFill, tileStroke);
        drawTile(canvas, 92f, 992f, 524f, 1172f, "BAHASA DOMINAN", topLanguage, accentHex, tileFill, tileStroke);
        drawTile(canvas, 556f, 992f, 988f, 1172f, "MEDIA FAVORIT", topMedia, "#F8FAFC", tileFill, tileStroke);

        // Bottom-right watermark: "It's Sedate Time"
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
        String valueColorHex,
        int fillColor,
        int strokeColor
    ) {
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setColor(fillColor);
        canvas.drawRoundRect(new RectF(left, top, right, bottom), 28f, 28f, bg);

        Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2f);
        stroke.setColor(strokeColor);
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
