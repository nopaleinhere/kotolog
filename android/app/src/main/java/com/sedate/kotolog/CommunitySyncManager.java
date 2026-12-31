package com.sedate.kotolog;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public final class CommunitySyncManager {
    private static final String COLLECTION_PUBLIC_PROFILES = "publicProfiles";
    private static final int LEADERBOARD_LIMIT = 60;

    public interface SyncCallback {
        void onResult(boolean ok, String message);
    }

    public interface LeaderboardCallback {
        void onResult(boolean ok, String entriesJson, String currentUid, String message);
    }

    private CommunitySyncManager() {}

    private static String notConfiguredMessage() {
        return "Layanan Komunitas belum aktif pada build ini.";
    }

    private static String formatIsoUtcNow() {
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
        return fmt.format(new Date());
    }

    private static String clampString(String value, int maxLen, String fallback) {
        String trimmed = value != null ? value.trim() : "";
        if (trimmed.isEmpty()) return fallback;
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }

    private static int clampInt(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static String friendlyFirestoreError(Exception ex, String fallback) {
        String raw = ex != null && ex.getMessage() != null ? ex.getMessage().trim() : "";
        String upper = raw.toUpperCase(Locale.US);
        if (upper.contains("PERMISSION_DENIED")) {
            return "Akses komunitas belum aktif di server. Pastikan aturan Firestore (firestore.rules) sudah dipublikasikan.";
        }
        if (upper.contains("UNAVAILABLE") || upper.contains("NETWORK") || upper.contains("DEADLINE_EXCEEDED")) {
            return "Koneksi ke server komunitas bermasalah. Periksa jaringan lalu coba lagi.";
        }
        if (upper.contains("UNAUTHENTICATED")) {
            return "Sesi login telah berakhir. Silakan masuk kembali ke Cloud Sync.";
        }
        return fallback;
    }

    public static void syncPublicProfile(String payloadJson, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            JSONObject obj = new JSONObject(payloadJson != null ? payloadJson : "{}");
            Map<String, Object> doc = new HashMap<>();
            doc.put("uid", user.getUid());
            doc.put("displayName", clampString(obj.optString("displayName"), 40, "KotoLog Learner"));
            doc.put("avatarInitials", clampString(obj.optString("avatarInitials"), 4, "KL").toUpperCase(Locale.US));
            doc.put("titleId", clampString(obj.optString("titleId"), 60, "starter_wanderer"));
            doc.put("titleName", clampString(obj.optString("titleName"), 60, "Novice Wanderer"));
            String rarity = obj.optString("titleRarity", "common");
            if (!"common".equals(rarity) && !"rare".equals(rarity) && !"epic".equals(rarity) && !"legendary".equals(rarity)) {
                rarity = "common";
            }
            doc.put("titleRarity", rarity);

            String primaryLang = obj.optString("primaryLanguage", "ja");
            doc.put("primaryLanguage", primaryLang);

            List<String> languages = new ArrayList<>();
            JSONArray rawLangs = obj.optJSONArray("languages");
            if (rawLangs != null) {
                for (int i = 0; i < rawLangs.length() && languages.size() < 8; i++) {
                    String lang = rawLangs.optString(i, "").trim();
                    if (!lang.isEmpty() && !languages.contains(lang)) {
                        languages.add(lang);
                    }
                }
            }
            if (!languages.contains(primaryLang) && languages.size() < 8) {
                languages.add(0, primaryLang);
            }
            doc.put("languages", languages);
            doc.put("currentStreak", clampInt(obj.optInt("currentStreak", 0), 0, 3650));
            doc.put("weeklyVerifiedMinutes", clampInt(obj.optInt("weeklyVerifiedMinutes", 0), 0, 10080));
            doc.put("monthlyVerifiedMinutes", clampInt(obj.optInt("monthlyVerifiedMinutes", 0), 0, 44640));
            doc.put("weeklyActiveDays", clampInt(obj.optInt("weeklyActiveDays", 0), 0, 7));
            doc.put("monthlyActiveDays", clampInt(obj.optInt("monthlyActiveDays", 0), 0, 31));
            doc.put("isPublic", obj.optBoolean("isPublic", false));
            doc.put("updatedAt", formatIsoUtcNow());

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_PUBLIC_PROFILES)
                .document(user.getUid())
                .set(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal menyimpan profil publik. Silakan coba lagi."
                        );
                        callback.onResult(false, msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal memproses data profil komunitas.");
        }
    }

    public static void fetchLeaderboard(
        String language,
        String period,
        String mode,
        LeaderboardCallback callback
    ) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "[]", "", notConfiguredMessage());
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "[]", "", "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            String currentUid = user.getUid();
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_PUBLIC_PROFILES)
                .whereEqualTo("isPublic", true)
                .limit(LEADERBOARD_LIMIT)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful() || task.getResult() == null) {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal memuat papan peringkat. Silakan coba lagi."
                        );
                        callback.onResult(false, "[]", currentUid, msg);
                        return;
                    }
                    try {
                        JSONArray arr = new JSONArray();
                        for (DocumentSnapshot snap : task.getResult().getDocuments()) {
                            Map<String, Object> data = snap.getData();
                            if (data == null) continue;
                            JSONObject item = new JSONObject();
                            item.put("uid", data.get("uid") != null ? String.valueOf(data.get("uid")) : snap.getId());
                            item.put("displayName", data.get("displayName") != null ? String.valueOf(data.get("displayName")) : "");
                            item.put("avatarInitials", data.get("avatarInitials") != null ? String.valueOf(data.get("avatarInitials")) : "KL");
                            item.put("titleId", data.get("titleId") != null ? String.valueOf(data.get("titleId")) : "starter_wanderer");
                            item.put("titleName", data.get("titleName") != null ? String.valueOf(data.get("titleName")) : "Novice Wanderer");
                            item.put("titleRarity", data.get("titleRarity") != null ? String.valueOf(data.get("titleRarity")) : "common");
                            item.put("primaryLanguage", data.get("primaryLanguage") != null ? String.valueOf(data.get("primaryLanguage")) : "ja");
                            JSONArray langs = new JSONArray();
                            Object rawLangs = data.get("languages");
                            if (rawLangs instanceof List) {
                                for (Object l : (List<?>) rawLangs) {
                                    if (l != null) langs.put(String.valueOf(l));
                                }
                            }
                            item.put("languages", langs);
                            item.put("currentStreak", toInt(data.get("currentStreak")));
                            item.put("weeklyVerifiedMinutes", toInt(data.get("weeklyVerifiedMinutes")));
                            item.put("monthlyVerifiedMinutes", toInt(data.get("monthlyVerifiedMinutes")));
                            item.put("weeklyActiveDays", toInt(data.get("weeklyActiveDays")));
                            item.put("monthlyActiveDays", toInt(data.get("monthlyActiveDays")));
                            item.put("isPublic", Boolean.TRUE.equals(data.get("isPublic")));
                            item.put("updatedAt", data.get("updatedAt") != null ? String.valueOf(data.get("updatedAt")) : "");
                            arr.put(item);
                        }
                        callback.onResult(true, arr.toString(), currentUid, "");
                    } catch (Throwable t) {
                        callback.onResult(false, "[]", currentUid, "Gagal membaca data papan peringkat.");
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "[]", "", "Gagal menghubungi server komunitas.");
        }
    }

    private static int toInt(Object val) {
        if (val instanceof Number) {
            return ((Number) val).intValue();
        }
        return 0;
    }
}
