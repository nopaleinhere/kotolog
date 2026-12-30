package com.sedate.kotolog;

import android.content.Context;
import android.content.res.Configuration;
import com.sedate.kotolog.storage.KotoLogStorage;
import java.util.Locale;
import org.json.JSONObject;

public final class LocaleHelper {
    private LocaleHelper() {}

    public static String getAppLocaleCode(Context context) {
        try {
            String raw = KotoLogStorage.prefs(context, KotoLogNavigationModule.PREFS_NAME)
                .getString(KotoLogNavigationModule.STATE_KEY, "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject state = new JSONObject(raw);
                JSONObject settings = state.optJSONObject("settings");
                if (settings != null) {
                    String uiLocale = settings.optString("uiLocale", "id");
                    if ("en".equals(uiLocale) || "ja".equals(uiLocale) || "id".equals(uiLocale)) {
                        return uiLocale;
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to Indonesian
        }
        return "id";
    }

    public static Context localizedContext(Context context) {
        if (context == null) {
            return null;
        }
        String code = getAppLocaleCode(context);
        Locale locale = new Locale(code);
        Configuration config = new Configuration(context.getResources().getConfiguration());
        config.setLocale(locale);
        return context.createConfigurationContext(config);
    }
}
