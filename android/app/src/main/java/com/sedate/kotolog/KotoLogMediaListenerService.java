package com.sedate.kotolog;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import java.util.List;

public class KotoLogMediaListenerService extends NotificationListenerService {
    public static final class DetectedSession {
        public final boolean active;
        public final String title;
        public final String artist;
        public final String packageName;
        public final boolean isPlaying;
        public final int durationSeconds;
        public final int positionSeconds;

        public DetectedSession(
            boolean active,
            String title,
            String artist,
            String packageName,
            boolean isPlaying,
            int durationSeconds,
            int positionSeconds
        ) {
            this.active = active;
            this.title = title != null ? title : "";
            this.artist = artist != null ? artist : "";
            this.packageName = packageName != null ? packageName : "";
            this.isPlaying = isPlaying;
            this.durationSeconds = Math.max(0, durationSeconds);
            this.positionSeconds = Math.max(0, positionSeconds);
        }

        public static DetectedSession empty() {
            return new DetectedSession(false, "", "", "", false, 0, 0);
        }
    }

    public static boolean isEnabled(Context context) {
        try {
            String flat = Settings.Secure.getString(
                context.getContentResolver(),
                "enabled_notification_listeners"
            );
            return flat != null && flat.contains(context.getPackageName());
        } catch (Throwable t) {
            return false;
        }
    }

    public static void openSettings(Context context) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Throwable ignored) {
            // Device does not expose notification listener settings
        }
    }

    public static DetectedSession queryActiveSession(Context context) {
        if (!isEnabled(context)) {
            return DetectedSession.empty();
        }
        try {
            MediaSessionManager manager =
                (MediaSessionManager) context.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (manager == null) return DetectedSession.empty();
            ComponentName component = new ComponentName(context, KotoLogMediaListenerService.class);
            List<MediaController> controllers = manager.getActiveSessions(component);
            if (controllers == null || controllers.isEmpty()) {
                return DetectedSession.empty();
            }

            MediaController best = null;
            for (MediaController controller : controllers) {
                PlaybackState pb = controller.getPlaybackState();
                boolean playing = pb != null && pb.getState() == PlaybackState.STATE_PLAYING;
                if (playing && hasTitle(controller.getMetadata())) {
                    best = controller;
                    break;
                }
                if (best == null && hasTitle(controller.getMetadata())) {
                    best = controller;
                }
            }
            if (best == null) return DetectedSession.empty();

            MediaMetadata meta = best.getMetadata();
            PlaybackState pb = best.getPlaybackState();
            String title = safeMetaString(meta, MediaMetadata.METADATA_KEY_TITLE);
            if (title.isEmpty()) {
                title = safeMetaString(meta, MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
            }
            String artist = safeMetaString(meta, MediaMetadata.METADATA_KEY_ARTIST);
            if (artist.isEmpty()) {
                artist = safeMetaString(meta, MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
            }
            if (artist.isEmpty()) {
                artist = safeMetaString(meta, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE);
            }
            boolean isPlaying = pb != null && pb.getState() == PlaybackState.STATE_PLAYING;
            int durationSec = meta != null
                ? (int) Math.max(0L, meta.getLong(MediaMetadata.METADATA_KEY_DURATION) / 1000L)
                : 0;
            int posSec = pb != null
                ? (int) Math.max(0L, pb.getPosition() / 1000L)
                : 0;
            String pkg = best.getPackageName() != null ? best.getPackageName() : "";

            return new DetectedSession(true, title, artist, pkg, isPlaying, durationSec, posSec);
        } catch (Throwable t) {
            return DetectedSession.empty();
        }
    }

    private static boolean hasTitle(MediaMetadata meta) {
        if (meta == null) return false;
        return !safeMetaString(meta, MediaMetadata.METADATA_KEY_TITLE).isEmpty()
            || !safeMetaString(meta, MediaMetadata.METADATA_KEY_DISPLAY_TITLE).isEmpty();
    }

    private static String safeMetaString(MediaMetadata meta, String key) {
        if (meta == null) return "";
        String val = meta.getString(key);
        return val != null ? val.trim() : "";
    }
}
