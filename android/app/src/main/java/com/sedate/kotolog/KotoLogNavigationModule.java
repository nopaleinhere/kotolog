package com.sedate.kotolog;

import android.content.Context;
import com.lynx.jsbridge.LynxMethod;
import com.lynx.jsbridge.LynxModule;
import com.sedate.kotolog.storage.KotoLogStorage;
import java.lang.ref.WeakReference;

public class KotoLogNavigationModule extends LynxModule {
    public static final String PREFS_NAME = "kotolog_prefs";
    public static final String STATE_KEY = "kotolog:state:v1";

    public interface Listener {
        void onCanGoBackChanged(boolean canGoBack);
        void onExitApp();
        void onSystemBarsChanged(String statusBarColor, String navigationBarColor, boolean isLight);
        void onRequestNotificationPermission();
        void onRequestOverlayPermission();
        void onRequestBatteryOptimizationExemption();
        void onRequestDndPermission();
        void onSetFocusModeDnd(boolean active);
        void onPlayTimerSound(String kind);
        void onSetAmbientSound(String soundType, float volume);
        void onStopAmbientSound();
        void onHideKeyboard();
        void onSetAppIcon(String iconKey);
        void onFetchGitHubReleases(String url);
        void onFetchDictionaryLookup(String url);
        void onDownloadAndInstallApk(String url, String fileName);
        void onTestDailyReminder();
        void onExportBackupFile(String fileName, String mimeType, String content);
        void onPickBackupFile();
        void onShareWrappedCard(String payloadJson);
        void onPickAvatar(String source);
        void onCloudAuthGetUser();
        void onCloudAuthSignIn(String email, String password);
        void onCloudAuthSignInWithProvider(String provider);
        void onCloudAuthSignUp(String email, String password);
        void onCloudAuthSignOut();
        void onCloudSyncPull();
        void onCloudSyncPush(String stateJson, int logCount, int schemaVersion);
        void onCommunitySyncPublicProfile(String payloadJson);
        void onCommunityFetchLeaderboard(String language, String period, String mode);
        void onCommunityFetchFeed();
        void onCommunityCreatePost(String payloadJson);
        void onCommunityDeletePost(String postId);
        void onCommunityToggleCheer(String postId, String emoji);
        void onCommunitySubmitReport(String payloadJson);
        void onCommunityFetchSquads();
        void onCommunityCreateSquad(String payloadJson);
        void onCommunityJoinSquad(String inviteCode);
        void onCommunityLeaveSquad(String squadId);
        void onCommunityDeleteSquad(String squadId);
        void onCommunityFetchRecommendations();
        void onCommunityCreateRecommendation(String payloadJson);
        void onCommunityDeleteRecommendation(String recId);
        void onCheckAnkiDroidStatus();
        void onRequestAnkiDroidPermission();
        void onSendToAnkiDroid(
            String front,
            String back,
            String deckName,
            String tagsCsv,
            String languageCode,
            boolean includeAudio,
            String speechText
        );
        void onOpenAnkiDroidApp();
        void onPreviewAnkiPronunciation(String text, String languageCode);
        void onCheckMediaDetectPermission();
        void onOpenMediaDetectSettings();
        void onScanActiveMedia();
        void onCheckShadowingStatus();
        void onRequestShadowingMicPermission();
        void onStartShadowingRecord(String languageCode);
        void onStopShadowingRecord();
        void onPlayShadowingTake();
        void onPlayShadowingTakeWithOptions(double speed, String fileName);
        void onSaveShadowingFavoriteTake(String fileName);
        void onDeleteShadowingFavoriteTake(String fileName);
        void onStopShadowingPlay();
        void onDeleteShadowingTake();
        void onOpenExternalUrl(String url);
        void onOpenOemBackgroundSettings(boolean appDetailsOnly);
        void onTimerNotificationChanged(
            boolean active,
            boolean running,
            int elapsedSeconds,
            String label,
            String metaJson,
            boolean isCountdown,
            int countdownTargetSeconds
        );
    }

    private static volatile WeakReference<Listener> listenerRef = new WeakReference<>(null);
    private final Context appContext;

    public static void setListener(Listener listener) {
        listenerRef = new WeakReference<>(listener);
    }

    public KotoLogNavigationModule(Context context) {
        super(context);
        this.appContext = context.getApplicationContext();
    }

    @LynxMethod
    public void setStorageItem(String key, String value) {
        if (key == null || appContext == null) {
            return;
        }
        KotoLogStorage.prefs(appContext, PREFS_NAME)
            .edit()
            .putString(key, value != null ? value : "")
            .apply();
        if (STATE_KEY.equals(key)) {
            KotoLogWidgetProvider.requestUpdate(appContext);
            KotoLogTimerWidgetProvider.requestUpdate(appContext);
            DailyReminderReceiver.scheduleFromState(appContext);
        }
    }

    @LynxMethod
    public void setCanGoBack(boolean canGoBack) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCanGoBackChanged(canGoBack);
        }
    }

    @LynxMethod
    public void exitApp() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onExitApp();
        }
    }

    @LynxMethod
    public void setSystemBars(String statusBarColor, String navigationBarColor, boolean isLight) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onSystemBarsChanged(statusBarColor, navigationBarColor, isLight);
        }
    }

    @LynxMethod
    public void requestNotificationPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onRequestNotificationPermission();
        }
    }

    @LynxMethod
    public void requestOverlayPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onRequestOverlayPermission();
        }
    }

    @LynxMethod
    public void requestBatteryOptimizationExemption() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onRequestBatteryOptimizationExemption();
        }
    }

    @LynxMethod
    public void requestDndPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onRequestDndPermission();
        }
    }

    @LynxMethod
    public void setFocusModeDnd(boolean active) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onSetFocusModeDnd(active);
        }
    }

    @LynxMethod
    public void playTimerSound(String kind) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onPlayTimerSound(kind != null ? kind : "save");
        }
    }

    @LynxMethod
    public void hideKeyboard() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onHideKeyboard();
        }
    }

    @LynxMethod
    public void setAppIcon(String iconKey) {
        Listener listener = listenerRef.get();
        if (listener != null && iconKey != null) {
            listener.onSetAppIcon(iconKey);
        }
    }

    @LynxMethod
    public void fetchGitHubReleases(String url) {
        Listener listener = listenerRef.get();
        if (listener != null && url != null && !url.trim().isEmpty()) {
            listener.onFetchGitHubReleases(url.trim());
        }
    }

    @LynxMethod
    public void fetchDictionaryLookup(String url) {
        Listener listener = listenerRef.get();
        if (listener != null && url != null && !url.trim().isEmpty()) {
            listener.onFetchDictionaryLookup(url.trim());
        }
    }

    @LynxMethod
    public void downloadAndInstallApk(String url, String fileName) {
        Listener listener = listenerRef.get();
        if (listener != null && url != null && !url.trim().isEmpty()) {
            listener.onDownloadAndInstallApk(
                url.trim(),
                fileName != null && !fileName.trim().isEmpty() ? fileName.trim() : "kotolog-update.apk"
            );
        }
    }

    @LynxMethod
    public void testDailyReminder() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onTestDailyReminder();
        }
    }

    @LynxMethod
    public void openExternalUrl(String url) {
        Listener listener = listenerRef.get();
        if (listener != null && url != null && !url.trim().isEmpty()) {
            listener.onOpenExternalUrl(url.trim());
        }
    }

    @LynxMethod
    public void openOemBackgroundSettings(boolean appDetailsOnly) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onOpenOemBackgroundSettings(appDetailsOnly);
        }
    }

    @LynxMethod
    public void exportBackupFile(String fileName, String mimeType, String content) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onExportBackupFile(
                fileName != null ? fileName : "kotolog-backup.json",
                mimeType != null ? mimeType : "application/json",
                content != null ? content : ""
            );
        }
    }

    @LynxMethod
    public void pickBackupFile() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onPickBackupFile();
        }
    }

    @LynxMethod
    public void shareWrappedCard(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onShareWrappedCard(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void pickAvatar(String source) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onPickAvatar(source != null ? source : "gallery");
        }
    }

    @LynxMethod
    public void cloudAuthGetUser() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudAuthGetUser();
        }
    }

    @LynxMethod
    public void cloudAuthSignIn(String email, String password) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudAuthSignIn(email != null ? email : "", password != null ? password : "");
        }
    }

    @LynxMethod
    public void cloudAuthSignInWithProvider(String provider) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudAuthSignInWithProvider(provider != null ? provider : "google");
        }
    }

    @LynxMethod
    public void cloudAuthSignUp(String email, String password) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudAuthSignUp(email != null ? email : "", password != null ? password : "");
        }
    }

    @LynxMethod
    public void cloudAuthSignOut() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudAuthSignOut();
        }
    }

    @LynxMethod
    public void cloudSyncPull() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudSyncPull();
        }
    }

    @LynxMethod
    public void cloudSyncPush(String stateJson, int logCount, int schemaVersion) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCloudSyncPush(
                stateJson != null ? stateJson : "",
                Math.max(0, logCount),
                Math.max(1, schemaVersion)
            );
        }
    }

    @LynxMethod
    public void communitySyncPublicProfile(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunitySyncPublicProfile(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void communityFetchLeaderboard(String language, String period, String mode) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityFetchLeaderboard(
                language != null ? language : "all",
                period != null ? period : "weekly",
                mode != null ? mode : "consistency"
            );
        }
    }

    @LynxMethod
    public void communityFetchFeed() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityFetchFeed();
        }
    }

    @LynxMethod
    public void communityCreatePost(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityCreatePost(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void communityDeletePost(String postId) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityDeletePost(postId != null ? postId : "");
        }
    }

    @LynxMethod
    public void communityToggleCheer(String postId, String emoji) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityToggleCheer(
                postId != null ? postId : "",
                emoji != null ? emoji : ""
            );
        }
    }

    @LynxMethod
    public void communitySubmitReport(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunitySubmitReport(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void communityFetchSquads() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityFetchSquads();
        }
    }

    @LynxMethod
    public void communityCreateSquad(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityCreateSquad(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void communityJoinSquad(String inviteCode) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityJoinSquad(inviteCode != null ? inviteCode : "");
        }
    }

    @LynxMethod
    public void communityLeaveSquad(String squadId) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityLeaveSquad(squadId != null ? squadId : "");
        }
    }

    @LynxMethod
    public void communityDeleteSquad(String squadId) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityDeleteSquad(squadId != null ? squadId : "");
        }
    }

    @LynxMethod
    public void communityFetchRecommendations() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityFetchRecommendations();
        }
    }

    @LynxMethod
    public void communityCreateRecommendation(String payloadJson) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityCreateRecommendation(payloadJson != null ? payloadJson : "{}");
        }
    }

    @LynxMethod
    public void communityDeleteRecommendation(String recId) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCommunityDeleteRecommendation(recId != null ? recId : "");
        }
    }

    @LynxMethod
    public void checkAnkiDroidStatus() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCheckAnkiDroidStatus();
        }
    }

    @LynxMethod
    public void checkMediaDetectPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onCheckMediaDetectPermission();
        }
    }

    @LynxMethod
    public void requestAnkiDroidPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onRequestAnkiDroidPermission();
        }
    }

    @LynxMethod
    public void openMediaDetectSettings() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onOpenMediaDetectSettings();
        }
    }

    @LynxMethod
    public void sendToAnkiDroid(
        String front,
        String back,
        String deckName,
        String tagsCsv,
        String languageCode,
        boolean includeAudio,
        String speechText
    ) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onSendToAnkiDroid(
                front != null ? front : "",
                back != null ? back : "",
                deckName != null ? deckName : "",
                tagsCsv != null ? tagsCsv : "",
                languageCode != null ? languageCode : "ja",
                includeAudio,
                speechText != null ? speechText : ""
            );
        }
    }

    @LynxMethod
    public void openAnkiDroidApp() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onOpenAnkiDroidApp();
        }
    }

    @LynxMethod
    public void previewAnkiPronunciation(String text, String languageCode) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onPreviewAnkiPronunciation(
                text != null ? text : "",
                languageCode != null ? languageCode : "ja"
            );
        }
    }

    @LynxMethod
    public void scanActiveMedia() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onScanActiveMedia();
        }
    }

    @LynxMethod
    public void checkShadowingStatus() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onCheckShadowingStatus();
    }

    @LynxMethod
    public void requestShadowingMicPermission() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onRequestShadowingMicPermission();
    }

    @LynxMethod
    public void startShadowingRecord(String languageCode) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            String lang = (languageCode != null && !languageCode.trim().isEmpty())
                ? languageCode.trim()
                : "ja";
            listener.onStartShadowingRecord(lang);
        }
    }

    @LynxMethod
    public void stopShadowingRecord() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onStopShadowingRecord();
    }

    @LynxMethod
    public void playShadowingTake() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onPlayShadowingTake();
    }

    @LynxMethod
    public void playShadowingTakeWithOptions(double speed, String fileName) {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onPlayShadowingTakeWithOptions(speed, fileName);
    }

    @LynxMethod
    public void saveShadowingFavoriteTake(String fileName) {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onSaveShadowingFavoriteTake(fileName);
    }

    @LynxMethod
    public void deleteShadowingFavoriteTake(String fileName) {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onDeleteShadowingFavoriteTake(fileName);
    }

    @LynxMethod
    public void stopShadowingPlay() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onStopShadowingPlay();
    }

    @LynxMethod
    public void deleteShadowingTake() {
        Listener listener = listenerRef.get();
        if (listener != null) listener.onDeleteShadowingTake();
    }

    @LynxMethod
    public void setAmbientSound(String soundType, double volume) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            String safeType = soundType != null ? soundType.trim() : "off";
            float safeVol = (float) Math.max(0.0, Math.min(1.0, volume));
            listener.onSetAmbientSound(safeType, safeVol);
        }
    }

    @LynxMethod
    public void stopAmbientSound() {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onStopAmbientSound();
        }
    }

    @LynxMethod
    public void updateTimerNotification(
        boolean active,
        boolean running,
        int elapsedSeconds,
        String label,
        String metaJson,
        boolean isCountdown,
        int countdownTargetSeconds
    ) {
        Listener listener = listenerRef.get();
        if (listener != null) {
            listener.onTimerNotificationChanged(
                active,
                running,
                elapsedSeconds,
                label,
                metaJson != null ? metaJson : "",
                isCountdown,
                Math.max(0, countdownTargetSeconds)
            );
        }
    }
}
