package com.sedate.kotolog;

import android.app.Activity;
import com.google.firebase.auth.AuthCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthUserCollisionException;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.auth.OAuthProvider;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.sedate.kotolog.auth.GoogleCredentialAuth;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

public final class FirebaseSyncManager {
    private static final String COLLECTION_USERS = "users";
    private static final String COLLECTION_BACKUPS = "backups";
    private static final String DOC_STATE = "state";
    private static final int MAX_STATE_BYTES = 850000;

    public interface AuthCallback {
        void onResult(boolean ok, String email, String message);
    }

    public interface PullCallback {
        void onResult(boolean ok, String stateJson, String updatedAt, String message);
    }

    public interface PushCallback {
        void onResult(boolean ok, String updatedAt, String message);
    }

    private FirebaseSyncManager() {}

    private static String notConfiguredMessage() {
        return "Layanan Cloud Sync belum aktif pada build ini.";
    }

    private static String friendlyAuthError(Exception ex, String fallback) {
        String raw = ex != null && ex.getMessage() != null ? ex.getMessage().trim() : "";
        String upper = raw.toUpperCase(Locale.US);
        String lower = raw.toLowerCase(Locale.US);

        if (upper.contains("CONFIGURATION_NOT_FOUND") || upper.contains("OPERATION_NOT_ALLOWED")) {
            return "Metode login ini belum diaktifkan di server. Aktifkan Sign-in Provider terlebih dahulu.";
        }
        if (upper.contains("INVALID_LOGIN_CREDENTIALS")
            || upper.contains("WRONG_PASSWORD")
            || upper.contains("INVALID_CREDENTIAL")
            || upper.contains("USER_NOT_FOUND")) {
            return "Email atau kata sandi tidak cocok.";
        }
        if (upper.contains("ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL")
            || ex instanceof FirebaseAuthUserCollisionException) {
            return "Email ini sudah terdaftar dengan metode login lain. Masuk dengan metode tersebut agar akun terhubung otomatis.";
        }
        if (upper.contains("EMAIL_ALREADY_IN_USE")) {
            return "Email sudah terdaftar. Silakan masuk dengan akun tersebut.";
        }
        if (upper.contains("TOO_MANY_REQUESTS")) {
            return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
        }
        if (upper.contains("NETWORK_ERROR") || lower.contains("network error")) {
            return "Koneksi internet bermasalah. Periksa jaringan lalu coba lagi.";
        }
        if (upper.contains("WEB_CONTEXT_CANCELED") || lower.contains("canceled")) {
            return "Proses login dibatalkan.";
        }
        if (raw.isEmpty() || lower.contains("firebase")) {
            return fallback;
        }
        return raw;
    }

    private static String formatIsoUtcNow() {
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
        return fmt.format(new Date());
    }

    public static void getCurrentUser(AuthCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", notConfiguredMessage());
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user != null) {
                callback.onResult(true, user.getEmail() != null ? user.getEmail() : "", "");
            } else {
                callback.onResult(false, "", "");
            }
        } catch (Throwable t) {
            callback.onResult(false, "", "");
        }
    }

    public static void signIn(String email, String password, AuthCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", notConfiguredMessage());
            return;
        }
        try {
            FirebaseAuth.getInstance()
                .signInWithEmailAndPassword(email, password)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
                        callback.onResult(
                            true,
                            user != null && user.getEmail() != null ? user.getEmail() : email,
                            "Berhasil masuk ke Cloud Sync."
                        );
                    } else {
                        String msg = friendlyAuthError(
                            task.getException(),
                            "Gagal masuk. Periksa email dan kata sandi."
                        );
                        callback.onResult(false, "", msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "", "Gagal menghubungi layanan Cloud Sync.");
        }
    }

    public static void signInWithProvider(Activity activity, String providerKey, AuthCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", notConfiguredMessage());
            return;
        }
        String providerId = "github".equals(providerKey) ? "github.com" : "google.com";
        String providerLabel = "github".equals(providerKey) ? "GitHub" : "Google";
        try {
            FirebaseAuth auth = FirebaseAuth.getInstance();
            com.google.android.gms.tasks.Task<com.google.firebase.auth.AuthResult> pending =
                auth.getPendingAuthResult();
            com.google.android.gms.tasks.OnCompleteListener<com.google.firebase.auth.AuthResult> handler =
                task -> {
                    if (task.isSuccessful()) {
                        FirebaseUser user = auth.getCurrentUser();
                        callback.onResult(
                            true,
                            user != null && user.getEmail() != null ? user.getEmail() : providerLabel,
                            "Berhasil masuk dengan " + providerLabel + "."
                        );
                    } else {
                        Exception ex = task.getException();
                        if (ex instanceof FirebaseAuthUserCollisionException) {
                            FirebaseAuthUserCollisionException collision =
                                (FirebaseAuthUserCollisionException) ex;
                            AuthCredential pendingCred = collision.getUpdatedCredential();
                            String collisionEmail = collision.getEmail();
                            String altProviderId = "github".equals(providerKey)
                                ? "google.com"
                                : "github.com";
                            com.google.android.gms.tasks.OnCompleteListener<com.google.firebase.auth.AuthResult> altComplete =
                                altTask -> {
                                    if (!altTask.isSuccessful()) {
                                        callback.onResult(
                                            false,
                                            "",
                                            friendlyAuthError(
                                                altTask.getException(),
                                                "Email sudah terdaftar dengan metode login lain."
                                            )
                                        );
                                        return;
                                    }
                                    FirebaseUser user = auth.getCurrentUser();
                                    String resolvedEmail =
                                        user != null && user.getEmail() != null
                                            ? user.getEmail()
                                            : (collisionEmail != null ? collisionEmail : providerLabel);
                                    if (user != null && pendingCred != null) {
                                        user.linkWithCredential(pendingCred)
                                            .addOnCompleteListener(linkTask ->
                                                callback.onResult(
                                                    true,
                                                    resolvedEmail,
                                                    "Berhasil masuk & menghubungkan akun " + providerLabel + "."
                                                )
                                            );
                                    } else {
                                        callback.onResult(
                                            true,
                                            resolvedEmail,
                                            "Berhasil masuk ke akun yang sudah terdaftar."
                                        );
                                    }
                                };
                            Runnable launchAltWebFlow = () -> {
                                OAuthProvider.Builder altBuilder = OAuthProvider.newBuilder(altProviderId);
                                if ("google.com".equals(altProviderId)
                                    && collisionEmail != null
                                    && !collisionEmail.isEmpty()) {
                                    altBuilder.addCustomParameter("login_hint", collisionEmail);
                                }
                                auth.startActivityForSignInWithProvider(activity, altBuilder.build())
                                    .addOnCompleteListener(altComplete);
                            };
                            if ("google.com".equals(altProviderId)) {
                                GoogleCredentialAuth.signIn(activity, new GoogleCredentialAuth.Callback() {
                                    @Override
                                    public void onIdToken(String idToken) {
                                        AuthCredential cred = GoogleAuthProvider.getCredential(idToken, null);
                                        auth.signInWithCredential(cred).addOnCompleteListener(altComplete);
                                    }

                                    @Override
                                    public void onCancelled() {
                                        callback.onResult(false, "", "Proses login dibatalkan.");
                                    }

                                    @Override
                                    public void onFallbackToWebOAuth() {
                                        launchAltWebFlow.run();
                                    }
                                });
                            } else {
                                launchAltWebFlow.run();
                            }
                            return;
                        }
                        String msg = friendlyAuthError(
                            ex,
                            "Gagal masuk dengan " + providerLabel + "."
                        );
                        callback.onResult(false, "", msg);
                    }
                };
            Runnable launchFreshFlow = () -> {
                OAuthProvider.Builder provider = OAuthProvider.newBuilder(providerId);
                if ("google".equals(providerKey)) {
                    provider.addCustomParameter("prompt", "select_account");
                }
                auth.startActivityForSignInWithProvider(activity, provider.build())
                    .addOnCompleteListener(handler);
            };
            if ("google".equals(providerKey)) {
                GoogleCredentialAuth.signIn(activity, new GoogleCredentialAuth.Callback() {
                    @Override
                    public void onIdToken(String idToken) {
                        AuthCredential cred = GoogleAuthProvider.getCredential(idToken, null);
                        auth.signInWithCredential(cred).addOnCompleteListener(handler);
                    }

                    @Override
                    public void onCancelled() {
                        callback.onResult(false, "", "Proses login dibatalkan.");
                    }

                    @Override
                    public void onFallbackToWebOAuth() {
                        launchFreshFlow.run();
                    }
                });
                return;
            }
            if (pending != null) {
                pending.addOnCompleteListener(pendingTask -> {
                    if (pendingTask.isSuccessful()) {
                        handler.onComplete(pendingTask);
                    } else {
                        launchFreshFlow.run();
                    }
                });
                return;
            }
            launchFreshFlow.run();
        } catch (Throwable t) {
            callback.onResult(false, "", "Gagal membuka login " + providerLabel + ".");
        }
    }

    public static void signUp(String email, String password, AuthCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", notConfiguredMessage());
            return;
        }
        try {
            FirebaseAuth.getInstance()
                .createUserWithEmailAndPassword(email, password)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
                        callback.onResult(
                            true,
                            user != null && user.getEmail() != null ? user.getEmail() : email,
                            "Akun Cloud Sync berhasil dibuat."
                        );
                    } else {
                        String msg = friendlyAuthError(
                            task.getException(),
                            "Gagal membuat akun."
                        );
                        callback.onResult(false, "", msg);
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "", "Gagal menghubungi layanan Cloud Sync.");
        }
    }

    public static void signOut(AuthCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", "");
            return;
        }
        try {
            FirebaseAuth.getInstance().signOut();
            callback.onResult(false, "", "Berhasil keluar dari akun cloud.");
        } catch (Throwable t) {
            callback.onResult(false, "", "Gagal keluar dari akun.");
        }
    }

    public static void pullState(PullCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", "", notConfiguredMessage());
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "", "", "Silakan masuk ke akun cloud terlebih dahulu.");
                return;
            }
            FirebaseFirestore.getInstance()
                .collection(COLLECTION_USERS)
                .document(user.getUid())
                .collection(COLLECTION_BACKUPS)
                .document(DOC_STATE)
                .get()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        callback.onResult(false, "", "", "Gagal mengambil data dari cloud.");
                        return;
                    }
                    DocumentSnapshot snap = task.getResult();
                    if (snap == null || !snap.exists()) {
                        callback.onResult(true, "", "", "Belum ada backup di cloud.");
                        return;
                    }
                    String stateJson = snap.getString("stateJson");
                    Object rawUpdated = snap.get("updatedAt");
                    String updatedAt = rawUpdated != null ? String.valueOf(rawUpdated) : "";
                    callback.onResult(true, stateJson != null ? stateJson : "", updatedAt, "Data cloud diterima.");
                });
        } catch (Throwable t) {
            callback.onResult(false, "", "", "Gagal membaca data cloud.");
        }
    }

    public static void pushState(String stateJson, int logCount, int schemaVersion, PushCallback callback) {
        if (!KotoLogApplication.isFirebaseInitialized()) {
            callback.onResult(false, "", notConfiguredMessage());
            return;
        }
        if (stateJson == null || stateJson.isEmpty()) {
            callback.onResult(false, "", "Data lokal kosong.");
            return;
        }
        int byteLen = stateJson.getBytes(StandardCharsets.UTF_8).length;
        if (byteLen > MAX_STATE_BYTES) {
            callback.onResult(false, "", "Ukuran data melebihi batas sinkronisasi cloud.");
            return;
        }
        try {
            FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
            if (user == null) {
                callback.onResult(false, "", "Silakan masuk ke akun cloud terlebih dahulu.");
                return;
            }
            String updatedAt = formatIsoUtcNow();
            Map<String, Object> doc = new HashMap<>();
            doc.put("schemaVersion", Math.max(1, Math.min(100, schemaVersion)));
            doc.put("updatedAt", updatedAt);
            doc.put("stateJson", stateJson);
            doc.put("logCount", Math.max(0, Math.min(100000, logCount)));

            FirebaseFirestore.getInstance()
                .collection(COLLECTION_USERS)
                .document(user.getUid())
                .collection(COLLECTION_BACKUPS)
                .document(DOC_STATE)
                .set(doc)
                .addOnCompleteListener(task -> {
                    if (task.isSuccessful()) {
                        callback.onResult(true, updatedAt, "Sinkronisasi ke cloud berhasil.");
                    } else {
                        callback.onResult(false, "", "Gagal menyimpan backup ke cloud.");
                    }
                });
        } catch (Throwable t) {
            callback.onResult(false, "", "Gagal menulis data ke cloud.");
        }
    }
}
