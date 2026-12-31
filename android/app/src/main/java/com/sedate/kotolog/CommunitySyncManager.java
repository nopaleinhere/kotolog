package com.sedate.kotolog;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.Query;
import com.google.firebase.firestore.QuerySnapshot;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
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
    private static final String COLLECTION_FEED = "communityFeed";
    private static final String SUBCOLLECTION_CHEERS = "cheers";
    private static final String COLLECTION_REPORTS = "reports";
    private static final String COLLECTION_SQUADS = "squads";
    private static final String COLLECTION_RECOMMENDATIONS = "mediaRecommendations";
    private static final int LEADERBOARD_LIMIT = 60;
    private static final int FEED_LIMIT = 35;
    private static final int SQUAD_LIMIT = 20;
    private static final int RECOMMENDATIONS_LIMIT = 50;

    public interface SyncCallback {
        void onResult(boolean ok, String message);
    }

    public interface LeaderboardCallback {
        void onResult(boolean ok, String entriesJson, String currentUid, String message);
    }

    public interface FeedCallback {
        void onResult(boolean ok, String postsJson, String currentUid, String message);
    }

    public interface SquadsCallback {
        void onResult(boolean ok, String squadsJson, String currentUid, String message);
    }

    public interface RecommendationsCallback {
        void onResult(boolean ok, String recsJson, String currentUid, String message);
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
            return "Akses papan peringkat belum aktif di server. Silakan coba lagi nanti.";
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
            String avatarUrl = obj.optString("avatarUrl", "").trim();
            if (!avatarUrl.isEmpty() && avatarUrl.length() <= 60000
                && (avatarUrl.startsWith("data:image/") || avatarUrl.startsWith("https://"))) {
                doc.put("avatarUrl", avatarUrl);
            }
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
                            item.put("avatarUrl", data.get("avatarUrl") != null ? String.valueOf(data.get("avatarUrl")) : "");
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

    public static void fetchFeed(FeedCallback callback) {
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
            FirebaseFirestore db = FirebaseFirestore.getInstance();
            db.collection(COLLECTION_FEED)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(FEED_LIMIT)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful() || task.getResult() == null) {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal memuat feed aktivitas. Silakan coba lagi."
                        );
                        callback.onResult(false, "[]", currentUid, msg);
                        return;
                    }
                    List<DocumentSnapshot> docs = task.getResult().getDocuments();
                    if (docs.isEmpty()) {
                        callback.onResult(true, "[]", currentUid, "");
                        return;
                    }
                    List<Task<QuerySnapshot>> cheerTasks = new ArrayList<>();
                    List<String> uniqueAuthorUids = new ArrayList<>();
                    List<Task<DocumentSnapshot>> profileTasks = new ArrayList<>();
                    for (DocumentSnapshot snap : docs) {
                        cheerTasks.add(
                            snap.getReference().collection(SUBCOLLECTION_CHEERS).get()
                        );
                        Object rawAuthorUid = snap.get("authorUid");
                        String authorUid = rawAuthorUid != null ? String.valueOf(rawAuthorUid).trim() : "";
                        if (!authorUid.isEmpty() && !uniqueAuthorUids.contains(authorUid)) {
                            uniqueAuthorUids.add(authorUid);
                            profileTasks.add(
                                db.collection(COLLECTION_PUBLIC_PROFILES).document(authorUid).get()
                            );
                        }
                    }
                    List<Task<?>> allTasks = new ArrayList<>();
                    allTasks.addAll(cheerTasks);
                    allTasks.addAll(profileTasks);
                    Tasks.whenAllComplete(allTasks).addOnCompleteListener(allDone -> {
                        try {
                            Map<String, String> avatarByUid = new HashMap<>();
                            for (int p = 0; p < uniqueAuthorUids.size(); p++) {
                                Task<DocumentSnapshot> pt = profileTasks.get(p);
                                if (pt.isSuccessful() && pt.getResult() != null && pt.getResult().exists()) {
                                    String av = pt.getResult().getString("avatarUrl");
                                    if (av != null && !av.trim().isEmpty()) {
                                        avatarByUid.put(uniqueAuthorUids.get(p), av.trim());
                                    }
                                }
                            }
                            JSONArray arr = new JSONArray();
                            for (int i = 0; i < docs.size(); i++) {
                                DocumentSnapshot snap = docs.get(i);
                                Map<String, Object> data = snap.getData();
                                if (data == null) continue;
                                int fire = 0;
                                int clap = 0;
                                int star = 0;
                                String myCheer = "";
                                Task<QuerySnapshot> ct = cheerTasks.get(i);
                                if (ct.isSuccessful() && ct.getResult() != null) {
                                    for (DocumentSnapshot cs : ct.getResult().getDocuments()) {
                                        String emoji = cs.getString("emoji");
                                        if ("fire".equals(emoji)) fire++;
                                        else if ("clap".equals(emoji)) clap++;
                                        else if ("star".equals(emoji)) star++;
                                        if (currentUid.equals(cs.getId()) && emoji != null) {
                                            myCheer = emoji;
                                        }
                                    }
                                }
                                String authorUid = data.get("authorUid") != null ? String.valueOf(data.get("authorUid")).trim() : "";
                                JSONObject item = new JSONObject();
                                item.put("id", snap.getId());
                                item.put("authorUid", authorUid);
                                item.put("authorName", data.get("authorName") != null ? String.valueOf(data.get("authorName")) : "");
                                item.put("authorInitials", data.get("authorInitials") != null ? String.valueOf(data.get("authorInitials")) : "KL");
                                String authorAvatarUrl = avatarByUid.get(authorUid);
                                item.put("authorAvatarUrl", authorAvatarUrl != null ? authorAvatarUrl : "");
                                item.put("titleRarity", data.get("titleRarity") != null ? String.valueOf(data.get("titleRarity")) : "common");
                                item.put("kind", data.get("kind") != null ? String.valueOf(data.get("kind")) : "milestone");
                                item.put("title", data.get("title") != null ? String.valueOf(data.get("title")) : "");
                                item.put("subtitle", data.get("subtitle") != null ? String.valueOf(data.get("subtitle")) : "");
                                item.put("language", data.get("language") != null ? String.valueOf(data.get("language")) : "ja");
                                JSONObject counts = new JSONObject();
                                counts.put("fire", fire);
                                counts.put("clap", clap);
                                counts.put("star", star);
                                item.put("cheerCounts", counts);
                                item.put("cheersCount", fire + clap + star);
                                item.put("myCheer", myCheer);
                                item.put("createdAt", data.get("createdAt") != null ? String.valueOf(data.get("createdAt")) : "");
                                arr.put(item);
                            }
                            callback.onResult(true, arr.toString(), currentUid, "");
                        } catch (Throwable t) {
                            callback.onResult(false, "[]", currentUid, "Gagal membaca data feed aktivitas.");
                        }
                    });
                });
        } catch (Throwable t) {
            callback.onResult(false, "[]", "", "Gagal menghubungi server komunitas.");
        }
    }

    public static void createFeedPost(String payloadJson, SyncCallback callback) {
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
            doc.put("authorUid", user.getUid());
            doc.put("authorName", clampString(obj.optString("authorName"), 40, "KotoLog Learner"));
            doc.put("authorInitials", clampString(obj.optString("authorInitials"), 4, "KL").toUpperCase(Locale.US));
            String rarity = obj.optString("titleRarity", "common");
            if (!"common".equals(rarity) && !"rare".equals(rarity) && !"epic".equals(rarity) && !"legendary".equals(rarity)) {
                rarity = "common";
            }
            doc.put("titleRarity", rarity);
            String kind = obj.optString("kind", "milestone");
            if (!"milestone".equals(kind) && !"series_complete".equals(kind) && !"streak".equals(kind) && !"challenge".equals(kind)) {
                kind = "milestone";
            }
            doc.put("kind", kind);
            doc.put("title", clampString(obj.optString("title"), 100, "Milestone Tercapai"));
            String subtitle = obj.optString("subtitle", "").trim();
            doc.put("subtitle", subtitle.length() > 160 ? subtitle.substring(0, 160) : subtitle);
            doc.put("language", clampString(obj.optString("language"), 8, "ja"));
            doc.put("cheersCount", 0);
            doc.put("createdAt", formatIsoUtcNow());

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_FEED)
                .add(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal membagikan pencapaian. Silakan coba lagi."
                        );
                        callback.onResult(false, msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal memproses data postingan.");
        }
    }

    public static void deleteFeedPost(String postId, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        if (postId == null || postId.trim().isEmpty()) {
            callback.onResult(false, "ID postingan tidak valid.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_FEED)
                .document(postId.trim())
                .delete()
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal menghapus postingan."
                        );
                        callback.onResult(false, msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    public static void toggleCheer(String postId, String emoji, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        if (postId == null || postId.trim().isEmpty()) {
            callback.onResult(false, "ID postingan tidak valid.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            String uid = user.getUid();
            String safeEmoji = emoji != null ? emoji.trim() : "";
            boolean validEmoji = "fire".equals(safeEmoji) || "clap".equals(safeEmoji) || "star".equals(safeEmoji);
            DocumentReference ref = FirebaseFirestore.getInstance()
                .collection(COLLECTION_FEED)
                .document(postId.trim())
                .collection(SUBCOLLECTION_CHEERS)
                .document(uid);

            ref.get().addOnCompleteListener(getTask -> {
                if (!getTask.isSuccessful() || getTask.getResult() == null) {
                    callback.onResult(false, friendlyFirestoreError(getTask.getException(), "Gagal mengirim reaksi."));
                    return;
                }
                DocumentSnapshot snap = getTask.getResult();
                if (!snap.exists()) {
                    if (!validEmoji) {
                        callback.onResult(true, "");
                        return;
                    }
                    Map<String, Object> cheerDoc = new HashMap<>();
                    cheerDoc.put("uid", uid);
                    cheerDoc.put("emoji", safeEmoji);
                    cheerDoc.put("createdAt", formatIsoUtcNow());
                    ref.set(cheerDoc).addOnCompleteListener(t -> {
                        if (t.isSuccessful()) callback.onResult(true, "");
                        else callback.onResult(false, friendlyFirestoreError(t.getException(), "Gagal mengirim reaksi."));
                    });
                } else {
                    String currentEmoji = snap.getString("emoji");
                    if (!validEmoji || safeEmoji.equals(currentEmoji)) {
                        ref.delete().addOnCompleteListener(t -> {
                            if (t.isSuccessful()) callback.onResult(true, "");
                            else callback.onResult(false, friendlyFirestoreError(t.getException(), "Gagal menghapus reaksi."));
                        });
                    } else {
                        ref.update("emoji", safeEmoji).addOnCompleteListener(t -> {
                            if (t.isSuccessful()) callback.onResult(true, "");
                            else callback.onResult(false, friendlyFirestoreError(t.getException(), "Gagal memperbarui reaksi."));
                        });
                    }
                }
            });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    public static void submitReport(String payloadJson, SyncCallback callback) {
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
            doc.put("reporterUid", user.getUid());
            String targetType = obj.optString("targetType", "post");
            if (!"profile".equals(targetType) && !"post".equals(targetType) && !"recommendation".equals(targetType)) {
                targetType = "post";
            }
            doc.put("targetType", targetType);
            doc.put("targetId", clampString(obj.optString("targetId"), 128, "unknown"));
            String reason = obj.optString("reason", "other");
            if (!"spam".equals(reason) && !"inappropriate".equals(reason) && !"cheating".equals(reason) && !"harassment".equals(reason) && !"other".equals(reason)) {
                reason = "other";
            }
            doc.put("reason", reason);
            String details = obj.optString("details", "").trim();
            doc.put("details", details.length() > 300 ? details.substring(0, 300) : details);
            doc.put("createdAt", formatIsoUtcNow());

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_REPORTS)
                .add(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        String msg = friendlyFirestoreError(
                            task.getException(),
                            "Gagal mengirim laporan. Silakan coba lagi."
                        );
                        callback.onResult(false, msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal memproses laporan.");
        }
    }

    public static void fetchMySquads(SquadsCallback callback) {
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
            FirebaseFirestore db = FirebaseFirestore.getInstance();
            db.collection(COLLECTION_SQUADS)
                .whereArrayContains("memberUids", currentUid)
                .limit(SQUAD_LIMIT)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful() || task.getResult() == null) {
                        callback.onResult(
                            false,
                            "[]",
                            currentUid,
                            friendlyFirestoreError(task.getException(), "Gagal memuat Study Squad. Silakan coba lagi.")
                        );
                        return;
                    }
                    List<DocumentSnapshot> docs = task.getResult().getDocuments();
                    if (docs.isEmpty()) {
                        callback.onResult(true, "[]", currentUid, "");
                        return;
                    }
                    List<String> uniqueMemberUids = new ArrayList<>();
                    List<Task<DocumentSnapshot>> profileTasks = new ArrayList<>();
                    for (DocumentSnapshot snap : docs) {
                        Object rawUids = snap.get("memberUids");
                        if (rawUids instanceof List) {
                            for (Object u : (List<?>) rawUids) {
                                String uid = u != null ? String.valueOf(u).trim() : "";
                                if (!uid.isEmpty() && !uniqueMemberUids.contains(uid)) {
                                    uniqueMemberUids.add(uid);
                                    profileTasks.add(db.collection(COLLECTION_PUBLIC_PROFILES).document(uid).get());
                                }
                            }
                        }
                    }
                    Tasks.whenAllComplete(profileTasks).addOnCompleteListener(allDone -> {
                        try {
                            Map<String, JSONObject> profileByUid = new HashMap<>();
                            for (int i = 0; i < uniqueMemberUids.size(); i++) {
                                String uid = uniqueMemberUids.get(i);
                                Task<DocumentSnapshot> pt = profileTasks.get(i);
                                if (pt.isSuccessful() && pt.getResult() != null && pt.getResult().exists()) {
                                    Map<String, Object> pd = pt.getResult().getData();
                                    if (pd != null) {
                                        JSONObject pObj = new JSONObject();
                                        pObj.put("uid", uid);
                                        pObj.put("displayName", pd.get("displayName") != null ? String.valueOf(pd.get("displayName")) : "Anggota");
                                        pObj.put("avatarInitials", pd.get("avatarInitials") != null ? String.valueOf(pd.get("avatarInitials")) : "AG");
                                        pObj.put("avatarUrl", pd.get("avatarUrl") != null ? String.valueOf(pd.get("avatarUrl")) : "");
                                        pObj.put("titleId", pd.get("titleId") != null ? String.valueOf(pd.get("titleId")) : "starter_wanderer");
                                        pObj.put("titleName", pd.get("titleName") != null ? String.valueOf(pd.get("titleName")) : "Member");
                                        pObj.put("titleRarity", pd.get("titleRarity") != null ? String.valueOf(pd.get("titleRarity")) : "common");
                                        pObj.put("primaryLanguage", pd.get("primaryLanguage") != null ? String.valueOf(pd.get("primaryLanguage")) : "ja");
                                        JSONArray langs = new JSONArray();
                                        Object rawLangs = pd.get("languages");
                                        if (rawLangs instanceof List) {
                                            for (Object l : (List<?>) rawLangs) {
                                                if (l != null) langs.put(String.valueOf(l));
                                            }
                                        }
                                        pObj.put("languages", langs);
                                        pObj.put("currentStreak", toInt(pd.get("currentStreak")));
                                        pObj.put("weeklyVerifiedMinutes", toInt(pd.get("weeklyVerifiedMinutes")));
                                        pObj.put("monthlyVerifiedMinutes", toInt(pd.get("monthlyVerifiedMinutes")));
                                        pObj.put("weeklyActiveDays", toInt(pd.get("weeklyActiveDays")));
                                        pObj.put("monthlyActiveDays", toInt(pd.get("monthlyActiveDays")));
                                        pObj.put("isPublic", Boolean.TRUE.equals(pd.get("isPublic")));
                                        pObj.put("updatedAt", pd.get("updatedAt") != null ? String.valueOf(pd.get("updatedAt")) : "");
                                        profileByUid.put(uid, pObj);
                                    }
                                }
                            }
                            JSONArray arr = new JSONArray();
                            for (DocumentSnapshot snap : docs) {
                                Map<String, Object> data = snap.getData();
                                if (data == null) continue;
                                JSONObject item = new JSONObject();
                                item.put("id", snap.getId());
                                item.put("ownerUid", data.get("ownerUid") != null ? String.valueOf(data.get("ownerUid")) : "");
                                item.put("name", data.get("name") != null ? String.valueOf(data.get("name")) : "");
                                item.put("inviteCode", data.get("inviteCode") != null ? String.valueOf(data.get("inviteCode")) : "");
                                item.put("language", data.get("language") != null ? String.valueOf(data.get("language")) : "all");
                                item.put("dailyTargetMinutes", toInt(data.get("dailyTargetMinutes")));
                                item.put("challengeDays", toInt(data.get("challengeDays")));
                                item.put("createdAt", data.get("createdAt") != null ? String.valueOf(data.get("createdAt")) : "");
                                item.put("updatedAt", data.get("updatedAt") != null ? String.valueOf(data.get("updatedAt")) : "");
                                JSONArray memberUidsArr = new JSONArray();
                                JSONArray membersArr = new JSONArray();
                                Object rawUids = data.get("memberUids");
                                if (rawUids instanceof List) {
                                    for (Object u : (List<?>) rawUids) {
                                        String uid = u != null ? String.valueOf(u).trim() : "";
                                        if (uid.isEmpty()) continue;
                                        memberUidsArr.put(uid);
                                        JSONObject profileObj = profileByUid.get(uid);
                                        if (profileObj == null) {
                                            profileObj = new JSONObject();
                                            profileObj.put("uid", uid);
                                            profileObj.put("displayName", "Anggota");
                                            profileObj.put("avatarInitials", "AG");
                                            profileObj.put("titleId", "starter_wanderer");
                                            profileObj.put("titleName", "Member");
                                            profileObj.put("titleRarity", "common");
                                            profileObj.put("primaryLanguage", "ja");
                                            profileObj.put("languages", new JSONArray().put("ja"));
                                            profileObj.put("currentStreak", 0);
                                            profileObj.put("weeklyVerifiedMinutes", 0);
                                            profileObj.put("monthlyVerifiedMinutes", 0);
                                            profileObj.put("weeklyActiveDays", 0);
                                            profileObj.put("monthlyActiveDays", 0);
                                            profileObj.put("isPublic", false);
                                            profileObj.put("updatedAt", "");
                                        }
                                        membersArr.put(profileObj);
                                    }
                                }
                                item.put("memberUids", memberUidsArr);
                                item.put("members", membersArr);
                                arr.put(item);
                            }
                            callback.onResult(true, arr.toString(), currentUid, "");
                        } catch (Throwable t) {
                            callback.onResult(false, "[]", currentUid, "Gagal membaca data Study Squad.");
                        }
                    });
                });
        } catch (Throwable t) {
            callback.onResult(false, "[]", "", "Gagal menghubungi server komunitas.");
        }
    }

    public static void createSquad(String payloadJson, SyncCallback callback) {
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
            String now = formatIsoUtcNow();
            String code = clampString(obj.optString("inviteCode"), 6, "KTL001").toUpperCase(Locale.US);
            Map<String, Object> doc = new HashMap<>();
            doc.put("ownerUid", user.getUid());
            doc.put("name", clampString(obj.optString("name"), 50, "Study Squad"));
            doc.put("inviteCode", code);
            doc.put("language", clampString(obj.optString("language"), 8, "all"));
            doc.put("memberUids", Collections.singletonList(user.getUid()));
            doc.put("dailyTargetMinutes", clampInt(obj.optInt("dailyTargetMinutes", 20), 5, 360));
            doc.put("challengeDays", clampInt(obj.optInt("challengeDays", 30), 7, 90));
            doc.put("createdAt", now);
            doc.put("updatedAt", now);

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_SQUADS)
                .add(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        callback.onResult(
                            false,
                            friendlyFirestoreError(task.getException(), "Gagal membuat Study Squad. Silakan coba lagi.")
                        );
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal memproses data Study Squad.");
        }
    }

    public static void joinSquadByCode(String inviteCode, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        String normalized = inviteCode != null ? inviteCode.trim().toUpperCase(Locale.US).replaceAll("[^A-Z0-9]", "") : "";
        if (normalized.length() != 6) {
            callback.onResult(false, "Kode undangan harus 6 karakter huruf/angka.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            String uid = user.getUid();
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_SQUADS)
                .whereEqualTo("inviteCode", normalized)
                .limit(1)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful() || task.getResult() == null) {
                        callback.onResult(
                            false,
                            friendlyFirestoreError(task.getException(), "Gagal mencari Study Squad.")
                        );
                        return;
                    }
                    List<DocumentSnapshot> docs = task.getResult().getDocuments();
                    if (docs.isEmpty()) {
                        callback.onResult(false, "Squad dengan kode tersebut tidak ditemukan.");
                        return;
                    }
                    DocumentSnapshot snap = docs.get(0);
                    List<String> members = new ArrayList<>();
                    Object rawUids = snap.get("memberUids");
                    if (rawUids instanceof List) {
                        for (Object u : (List<?>) rawUids) {
                            if (u != null) members.add(String.valueOf(u));
                        }
                    }
                    if (members.contains(uid)) {
                        callback.onResult(true, "");
                        return;
                    }
                    if (members.size() >= 20) {
                        callback.onResult(false, "Squad sudah penuh (maksimal 20 anggota).");
                        return;
                    }
                    members.add(uid);
                    Map<String, Object> updates = new HashMap<>();
                    updates.put("memberUids", members);
                    updates.put("updatedAt", formatIsoUtcNow());
                    snap.getReference().update(updates).addOnCompleteListener(ut -> {
                        if (ut.isSuccessful()) {
                            callback.onResult(true, "");
                        } else {
                            callback.onResult(
                                false,
                                friendlyFirestoreError(ut.getException(), "Gagal bergabung ke Study Squad.")
                            );
                        }
                    });
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    public static void leaveSquad(String squadId, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        if (squadId == null || squadId.trim().isEmpty()) {
            callback.onResult(false, "ID squad tidak valid.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            String uid = user.getUid();
            DocumentReference ref = FirebaseFirestore.getInstance()
                .collection(COLLECTION_SQUADS)
                .document(squadId.trim());
            ref.get().addOnCompleteListener(task -> {
                if (!task.isSuccessful() || task.getResult() == null || !task.getResult().exists()) {
                    callback.onResult(false, friendlyFirestoreError(task.getException(), "Squad tidak ditemukan."));
                    return;
                }
                DocumentSnapshot snap = task.getResult();
                String ownerUid = snap.getString("ownerUid");
                if (uid.equals(ownerUid)) {
                    callback.onResult(false, "Pemilik squad harus membubarkan squad.");
                    return;
                }
                List<String> members = new ArrayList<>();
                Object rawUids = snap.get("memberUids");
                if (rawUids instanceof List) {
                    for (Object u : (List<?>) rawUids) {
                        if (u != null && !uid.equals(String.valueOf(u))) {
                            members.add(String.valueOf(u));
                        }
                    }
                }
                if (members.isEmpty()) {
                    callback.onResult(false, "Tidak dapat meninggalkan squad kosong.");
                    return;
                }
                Map<String, Object> updates = new HashMap<>();
                updates.put("memberUids", members);
                updates.put("updatedAt", formatIsoUtcNow());
                ref.update(updates).addOnCompleteListener(ut -> {
                    if (ut.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        callback.onResult(false, friendlyFirestoreError(ut.getException(), "Gagal keluar dari squad."));
                    }
                });
            });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    public static void deleteSquad(String squadId, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        if (squadId == null || squadId.trim().isEmpty()) {
            callback.onResult(false, "ID squad tidak valid.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_SQUADS)
                .document(squadId.trim())
                .delete()
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        callback.onResult(false, friendlyFirestoreError(task.getException(), "Gagal membubarkan squad."));
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    public static void fetchRecommendations(RecommendationsCallback callback) {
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
            FirebaseFirestore db = FirebaseFirestore.getInstance();
            db.collection(COLLECTION_RECOMMENDATIONS)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(RECOMMENDATIONS_LIMIT)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful() || task.getResult() == null) {
                        callback.onResult(
                            false,
                            "[]",
                            currentUid,
                            friendlyFirestoreError(task.getException(), "Gagal memuat rekomendasi media.")
                        );
                        return;
                    }
                    List<DocumentSnapshot> docs = task.getResult().getDocuments();
                    if (docs.isEmpty()) {
                        callback.onResult(true, "[]", currentUid, "");
                        return;
                    }
                    List<String> uniqueAuthorUids = new ArrayList<>();
                    List<Task<DocumentSnapshot>> profileTasks = new ArrayList<>();
                    for (DocumentSnapshot snap : docs) {
                        Object rawAuthorUid = snap.get("authorUid");
                        String authorUid = rawAuthorUid != null ? String.valueOf(rawAuthorUid).trim() : "";
                        if (!authorUid.isEmpty() && !uniqueAuthorUids.contains(authorUid)) {
                            uniqueAuthorUids.add(authorUid);
                            profileTasks.add(db.collection(COLLECTION_PUBLIC_PROFILES).document(authorUid).get());
                        }
                    }
                    Tasks.whenAllComplete(profileTasks).addOnCompleteListener(allDone -> {
                        try {
                            Map<String, String> avatarByUid = new HashMap<>();
                            for (int i = 0; i < uniqueAuthorUids.size(); i++) {
                                Task<DocumentSnapshot> pt = profileTasks.get(i);
                                if (pt.isSuccessful() && pt.getResult() != null && pt.getResult().exists()) {
                                    String av = pt.getResult().getString("avatarUrl");
                                    if (av != null && !av.trim().isEmpty()) {
                                        avatarByUid.put(uniqueAuthorUids.get(i), av.trim());
                                    }
                                }
                            }
                            JSONArray arr = new JSONArray();
                            for (DocumentSnapshot snap : docs) {
                                Map<String, Object> data = snap.getData();
                                if (data == null) continue;
                                String authorUid = data.get("authorUid") != null ? String.valueOf(data.get("authorUid")).trim() : "";
                                JSONObject item = new JSONObject();
                                item.put("id", snap.getId());
                                item.put("authorUid", authorUid);
                                item.put("authorName", data.get("authorName") != null ? String.valueOf(data.get("authorName")) : "");
                                String av = avatarByUid.get(authorUid);
                                item.put("authorAvatarUrl", av != null ? av : "");
                                item.put("title", data.get("title") != null ? String.valueOf(data.get("title")) : "");
                                item.put("language", data.get("language") != null ? String.valueOf(data.get("language")) : "ja");
                                item.put("media", data.get("media") != null ? String.valueOf(data.get("media")) : "anime");
                                item.put("avgComprehension", toDouble(data.get("avgComprehension"), 3.0));
                                item.put("note", data.get("note") != null ? String.valueOf(data.get("note")) : "");
                                item.put("createdAt", data.get("createdAt") != null ? String.valueOf(data.get("createdAt")) : "");
                                arr.put(item);
                            }
                            callback.onResult(true, arr.toString(), currentUid, "");
                        } catch (Throwable t) {
                            callback.onResult(false, "[]", currentUid, "Gagal membaca rekomendasi media.");
                        }
                    });
                });
        } catch (Throwable t) {
            callback.onResult(false, "[]", "", "Gagal menghubungi server komunitas.");
        }
    }

    public static void createRecommendation(String payloadJson, SyncCallback callback) {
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
            double avgComp = Math.max(1.0, Math.min(5.0, obj.optDouble("avgComprehension", 3.0)));
            String note = obj.optString("note", "").trim();
            if (note.length() > 200) note = note.substring(0, 200);

            Map<String, Object> doc = new HashMap<>();
            doc.put("authorUid", user.getUid());
            doc.put("authorName", clampString(obj.optString("authorName"), 40, "KotoLog Learner"));
            doc.put("title", clampString(obj.optString("title"), 100, "Rekomendasi Media"));
            doc.put("language", clampString(obj.optString("language"), 8, "ja"));
            doc.put("media", clampString(obj.optString("media"), 40, "anime"));
            doc.put("avgComprehension", avgComp);
            doc.put("note", note);
            doc.put("createdAt", formatIsoUtcNow());

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_RECOMMENDATIONS)
                .add(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        callback.onResult(
                            false,
                            friendlyFirestoreError(task.getException(), "Gagal membagikan rekomendasi media.")
                        );
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal memproses rekomendasi media.");
        }
    }

    public static void deleteRecommendation(String recId, SyncCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, notConfiguredMessage());
            return;
        }
        if (recId == null || recId.trim().isEmpty()) {
            callback.onResult(false, "ID rekomendasi tidak valid.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "Silakan masuk ke Cloud Sync terlebih dahulu.");
                return;
            }
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_RECOMMENDATIONS)
                .document(recId.trim())
                .delete()
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, "");
                    } else {
                        callback.onResult(
                            false,
                            friendlyFirestoreError(task.getException(), "Gagal menghapus rekomendasi.")
                        );
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "Gagal menghubungi server komunitas.");
        }
    }

    private static double toDouble(Object val, double fallback) {
        if (val instanceof Number) {
            return ((Number) val).doubleValue();
        }
        return fallback;
    }

    private static int toInt(Object val) {
        if (val instanceof Number) {
            return ((Number) val).intValue();
        }
        return 0;
    }
}
