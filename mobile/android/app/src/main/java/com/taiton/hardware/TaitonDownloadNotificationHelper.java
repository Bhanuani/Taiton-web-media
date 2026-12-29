package com.taiton.hardware;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Manages native Android system download notifications for TAITON videos when
 * DownloadManager system notifications are unavailable (local bundled assets)
 * or suppressed on OEM builds. Never duplicates active DownloadManager alerts.
 */
final class TaitonDownloadNotificationHelper {

    static final String CHANNEL_ID = "taiton_video_downloads";
    private static final String CHANNEL_NAME = "TAITON Video Downloads";
    private static final long PROGRESS_THROTTLE_MS = 350L;

    private final Map<Integer, Long> lastProgressUpdateMs = new ConcurrentHashMap<>();

    static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            CHANNEL_NAME,
            NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription("Download progress and completion alerts for TAITON videos saved to Download/TAITON");
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    static boolean canPostNotifications(Context context) {
        if (context == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    static int progressIdFor(String key) {
        int base = (key != null ? key.hashCode() : 1001) & 0x00FFFFFF;
        return 10000 + (base * 4);
    }

    void showProgress(Context context, int progressNotifId, String title, int percent, boolean indeterminate) {
        if (!canPostNotifications(context)) return;
        long now = SystemClock.elapsedRealtime();
        Long prev = lastProgressUpdateMs.get(progressNotifId);
        if (prev != null && (now - prev) < PROGRESS_THROTTLE_MS) {
            return;
        }
        lastProgressUpdateMs.put(progressNotifId, now);
        ensureChannel(context);

        String displayTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "TAITON Video";
        String text = indeterminate
            ? "TAITON · Downloading video..."
            : ("TAITON · Downloading " + Math.max(0, Math.min(100, percent)) + "%");

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(displayTitle)
            .setContentText(text)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setProgress(100, Math.max(0, Math.min(100, percent)), indeterminate);

        try {
            NotificationManagerCompat.from(context).notify(progressNotifId, builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked mid-download
        }
    }

    void showCompleted(Context context, int progressNotifId, String title, Uri playableUri, String mimeType) {
        lastProgressUpdateMs.remove(progressNotifId);
        NotificationManagerCompat nm = NotificationManagerCompat.from(context);
        nm.cancel(progressNotifId);

        if (!canPostNotifications(context)) return;
        ensureChannel(context);

        int completeNotifId = progressNotifId + 1;
        String displayTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "TAITON Video";
        String resolvedMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "video/mp4";

        Intent targetIntent = null;
        if (playableUri != null) {
            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
            viewIntent.setDataAndType(playableUri, resolvedMime);
            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (viewIntent.resolveActivity(context.getPackageManager()) != null) {
                targetIntent = viewIntent;
            }
        }
        if (targetIntent == null) {
            targetIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        }

        PendingIntent contentIntent = targetIntent != null
            ? PendingIntent.getActivity(
                context,
                completeNotifId,
                targetIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            )
            : null;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(displayTitle)
            .setContentText("Download complete · Saved to Download/TAITON")
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setOngoing(false);

        if (contentIntent != null) {
            builder.setContentIntent(contentIntent);
        }

        try {
            nm.notify(completeNotifId, builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked
        }
    }

    void showFailed(Context context, int progressNotifId, String title, String reason) {
        lastProgressUpdateMs.remove(progressNotifId);
        NotificationManagerCompat nm = NotificationManagerCompat.from(context);
        nm.cancel(progressNotifId);

        if (!canPostNotifications(context)) return;
        ensureChannel(context);

        int failedNotifId = progressNotifId + 2;
        String displayTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "TAITON Video";
        String message = (reason != null && !reason.trim().isEmpty())
            ? ("Download failed · " + reason.trim())
            : "Download failed · Tap TAITON to retry";

        Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent contentIntent = launchIntent != null
            ? PendingIntent.getActivity(
                context,
                failedNotifId,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            )
            : null;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_notify_error)
            .setContentTitle(displayTitle)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setOngoing(false);

        if (contentIntent != null) {
            builder.setContentIntent(contentIntent);
        }

        try {
            nm.notify(failedNotifId, builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked
        }
    }
}
