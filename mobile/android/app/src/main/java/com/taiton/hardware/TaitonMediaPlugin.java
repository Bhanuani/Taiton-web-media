package com.taiton.hardware;

import android.Manifest;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.StatFs;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.util.Log;
import android.webkit.CookieManager;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(
    name = "TaitonMedia",
    permissions = {
        @Permission(
            strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE },
            alias = "publicStorage"
        ),
        @Permission(
            strings = { Manifest.permission.RECORD_AUDIO },
            alias = "microphone"
        ),
        @Permission(
            strings = { Manifest.permission.POST_NOTIFICATIONS },
            alias = "notifications"
        )
    }
)
public class TaitonMediaPlugin extends Plugin {

    private static final long MIN_FREE_BUFFER_BYTES = 4L * 1024L * 1024L;
    private static final long RMS_EMIT_INTERVAL_MS = 50L;
    private static final long DOWNLOAD_PROGRESS_INTERVAL_MS = 80L;

    private final ExecutorService downloadExecutor = Executors.newFixedThreadPool(2);
    private final Set<String> activeDownloads = ConcurrentHashMap.newKeySet();
    private final Set<String> cancelledDownloadIds = ConcurrentHashMap.newKeySet();
    private final Map<String, Long> activeDmIdsByDownloadId = new ConcurrentHashMap<>();
    private final Map<Long, CountDownLatch> dmCompletionLatches = new ConcurrentHashMap<>();
    private final TaitonDownloadNotificationHelper notificationHelper = new TaitonDownloadNotificationHelper();
    private volatile boolean notificationPromptAttempted = false;
    private BroadcastReceiver downloadCompleteReceiver;

    private SpeechRecognizer speechRecognizer;
    private boolean isSpeechActive = false;
    private long lastRmsEmitMs = 0L;

    @Override
    public void load() {
        super.load();
        TaitonDownloadNotificationHelper.ensureChannel(getContext());
        registerDownloadReceiverLocked();
    }

    private void registerDownloadReceiverLocked() {
        if (downloadCompleteReceiver != null || getContext() == null) return;
        downloadCompleteReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || !DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) {
                    return;
                }
                long dmId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (dmId != -1L) {
                    CountDownLatch latch = dmCompletionLatches.get(dmId);
                    if (latch != null) {
                        latch.countDown();
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        ContextCompat.registerReceiver(getContext(), downloadCompleteReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject out = new JSObject();
            out.put("granted", TaitonDownloadNotificationHelper.canPostNotifications(getContext()));
            out.put("state", "granted");
            call.resolve(out);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject out = new JSObject();
            out.put("granted", true);
            out.put("state", "granted");
            call.resolve(out);
            return;
        }
        requestPermissionForAlias("notifications", call, "standaloneNotificationPermsCallback");
    }

    @PermissionCallback
    private void standaloneNotificationPermsCallback(PluginCall call) {
        PermissionState state = getPermissionState("notifications");
        JSObject out = new JSObject();
        out.put("granted", state == PermissionState.GRANTED);
        out.put("state", state.toString().toLowerCase(Locale.US));
        call.resolve(out);
    }

    @PluginMethod
    public void downloadVideo(PluginCall call) {
        String videoUrl = call.getString("videoUrl");
        String fileName = call.getString("fileName");

        if (videoUrl == null || videoUrl.trim().isEmpty() || fileName == null || fileName.trim().isEmpty()) {
            call.reject("Invalid video URL or filename");
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            if (getPermissionState("publicStorage") != PermissionState.GRANTED) {
                requestPermissionForAlias("publicStorage", call, "downloadVideoPermsCallback");
                return;
            }
        }

        proceedAfterStoragePermission(call);
    }

    @PermissionCallback
    private void downloadVideoPermsCallback(PluginCall call) {
        if (getPermissionState("publicStorage") != PermissionState.GRANTED) {
            call.reject("Storage permission denied. Allow storage permission to save into Download/TAITON.");
            return;
        }
        proceedAfterStoragePermission(call);
    }

    private void proceedAfterStoragePermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState("notifications") != PermissionState.GRANTED
            && !notificationPromptAttempted) {
            notificationPromptAttempted = true;
            if (getActivity() != null
                && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.POST_NOTIFICATIONS)) {
                getActivity().runOnUiThread(() ->
                    new AlertDialog.Builder(getActivity())
                        .setTitle("Download Notifications")
                        .setMessage("Allow notifications so TAITON can show video download progress and notify you when your video finishes saving to Download/TAITON.")
                        .setPositiveButton("Allow", (d, w) -> requestPermissionForAlias("notifications", call, "downloadNotificationPermsCallback"))
                        .setNegativeButton("Not Now", (d, w) -> startDownloadFromCall(call))
                        .setOnCancelListener((d) -> startDownloadFromCall(call))
                        .show()
                );
                return;
            }
            requestPermissionForAlias("notifications", call, "downloadNotificationPermsCallback");
            return;
        }

        startDownloadFromCall(call);
    }

    @PermissionCallback
    private void downloadNotificationPermsCallback(PluginCall call) {
        startDownloadFromCall(call);
    }

    private void startDownloadFromCall(PluginCall call) {
        String downloadId = call.getString("downloadId");
        String videoTitle = call.getString("videoTitle");
        String videoUrl = call.getString("videoUrl");
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType", "video/mp4");
        String folderName = call.getString("folderName", "TAITON");
        String offlinePath = call.getString("offlinePath");

        if (videoUrl == null || videoUrl.trim().isEmpty() || fileName == null || fileName.trim().isEmpty()) {
            call.reject("Invalid video download parameters");
            return;
        }

        String safeFolder = sanitizeSegment(folderName, "TAITON");
        String safeFile = sanitizeFileName(fileName);
        String resolvedId = (downloadId == null || downloadId.trim().isEmpty())
            ? (safeFolder + "/" + safeFile)
            : downloadId.trim();
        String resolvedTitle = (videoTitle != null && !videoTitle.trim().isEmpty())
            ? videoTitle.trim()
            : safeFile.replace('_', ' ');

        enqueueNativeVideoDownload(call, resolvedId, resolvedTitle, videoUrl.trim(), safeFile, mimeType, safeFolder, offlinePath);
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        String downloadId = call.getString("downloadId");
        if (downloadId != null && !downloadId.trim().isEmpty()) {
            String trimmed = downloadId.trim();
            cancelledDownloadIds.add(trimmed);
            Long dmId = activeDmIdsByDownloadId.remove(trimmed);
            if (dmId != null && getContext() != null) {
                DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.remove(dmId);
                }
                CountDownLatch latch = dmCompletionLatches.get(dmId);
                if (latch != null) latch.countDown();
            }
        }
        JSObject out = new JSObject();
        out.put("cancelled", true);
        call.resolve(out);
    }

    private void enqueueNativeVideoDownload(
        PluginCall call,
        String downloadId,
        String videoTitle,
        String videoUrl,
        String safeFile,
        String mimeType,
        String safeFolder,
        String offlinePath
    ) {
        final String dedupeKey = safeFolder + "/" + safeFile;
        if (!activeDownloads.add(dedupeKey)) {
            call.reject("Download already in progress");
            return;
        }

        cancelledDownloadIds.remove(downloadId);
        final int progressNotifId = TaitonDownloadNotificationHelper.progressIdFor(dedupeKey);
        final boolean canNotify = TaitonDownloadNotificationHelper.canPostNotifications(getContext());
        if (!canNotify) {
            Log.w("TaitonMediaPlugin", "Notification permission denied or notifications disabled; proceeding without system shade alerts for " + safeFile);
        }

        downloadExecutor.execute(() -> {
            InputStream inputStream = null;
            ContentResolver resolver = getContext().getContentResolver();
            Uri pendingMediaUri = null;
            File legacyTempFile = null;
            File offlineDestFile = null;
            File offlineTempFile = null;
            HttpURLConnection fallbackConn = null;

            try {
                emitDownloadProgress(downloadId, 2, 0L, -1L);

                if (offlinePath != null && !offlinePath.trim().isEmpty()) {
                    String cleanOffline = offlinePath.trim().replace("..", "");
                    offlineDestFile = new File(getContext().getFilesDir(), cleanOffline);
                    File offlineParent = offlineDestFile.getParentFile();
                    if (offlineParent != null && !offlineParent.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        offlineParent.mkdirs();
                    }
                }

                InputStream fallbackRemoteStream = null;
                Uri parsedUri = Uri.parse(videoUrl);
                String scheme = parsedUri.getScheme() != null ? parsedUri.getScheme().toLowerCase(Locale.US) : "";
                String host = parsedUri.getHost() != null ? parsedUri.getHost().toLowerCase(Locale.US) : "";
                String detectedMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "video/mp4";

                // Remote HTTP/HTTPS URLs: route through native Android DownloadManager first,
                // falling back to direct HttpURLConnection + MediaStore streaming if DownloadManager is unavailable/blocked.
                long expectedBytes = -1L;
                if (("https".equals(scheme) || "http".equals(scheme)) && !"localhost".equals(host) && !"127.0.0.1".equals(host)) {
                    if (tryExecuteViaAndroidDownloadManager(
                        call,
                        downloadId,
                        videoTitle,
                        videoUrl,
                        safeFile,
                        detectedMime,
                        safeFolder,
                        offlineDestFile,
                        progressNotifId,
                        canNotify
                    )) {
                        return;
                    }
                    fallbackConn = (HttpURLConnection) new URL(videoUrl).openConnection();
                    fallbackConn.setInstanceFollowRedirects(true);
                    fallbackConn.setConnectTimeout(15000);
                    fallbackConn.setReadTimeout(30000);
                    fallbackConn.setRequestProperty("User-Agent", "TAITON-Android/1.0");
                    fallbackConn.setRequestProperty("Accept", "video/*,application/octet-stream");
                    try {
                        String cookies = CookieManager.getInstance().getCookie(videoUrl);
                        if (cookies != null && !cookies.isEmpty()) {
                            fallbackConn.setRequestProperty("Cookie", cookies);
                        }
                    } catch (Exception ignored) {
                        // CookieManager optional outside WebView origin
                    }
                    int code = fallbackConn.getResponseCode();
                    if (code < 200 || code >= 300) {
                        fallbackConn.disconnect();
                        throw new IOException("Server returned HTTP " + code);
                    }
                    String ct = fallbackConn.getContentType();
                    if (ct != null && ct.toLowerCase(Locale.US).contains("text/html")) {
                        fallbackConn.disconnect();
                        throw new IOException("Source returned an HTML page instead of a video");
                    }
                    expectedBytes = fallbackConn.getContentLengthLong();
                    fallbackRemoteStream = fallbackConn.getInputStream();
                }

                if (fallbackRemoteStream != null) {
                    inputStream = fallbackRemoteStream;
                } else if (("https".equals(scheme) || "http".equals(scheme) || "capacitor".equals(scheme)) && "localhost".equals(host)) {
                    String rawPath = parsedUri.getPath() != null ? parsedUri.getPath() : "";
                    String relPath = Uri.decode(rawPath);
                    while (relPath.startsWith("/")) {
                        relPath = relPath.substring(1);
                    }
                    String assetPath = relPath.startsWith("public/") ? relPath : ("public/" + relPath);
                    try (AssetFileDescriptor afd = getContext().getAssets().openFd(assetPath)) {
                        expectedBytes = afd.getLength();
                    } catch (IOException ignored) {
                        // Compressed asset falls back to streamed byte count
                    }
                    inputStream = getContext().getAssets().open(assetPath);
                } else if ("file".equals(scheme)) {
                    File localSrc = resolveLocalFile(videoUrl);
                    if (localSrc == null || !localSrc.exists() || localSrc.length() <= 0) {
                        throw new IOException("Local source video not found");
                    }
                    expectedBytes = localSrc.length();
                    inputStream = new FileInputStream(localSrc);
                } else if ("content".equals(scheme)) {
                    inputStream = resolver.openInputStream(parsedUri);
                    if (inputStream == null) {
                        throw new IOException("Unable to read source video stream");
                    }
                } else {
                    throw new IOException("Unsupported video URL scheme");
                }

                // Deduplicate against valid already-saved file in Download/TAITON/
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ExistingEntry existing = findInMediaStoreDownloads(safeFile, safeFolder);
                    if (existing != null && existing.sizeBytes > 0 && (expectedBytes <= 0 || existing.sizeBytes == expectedBytes)) {
                        if (offlineDestFile != null && (!offlineDestFile.exists() || offlineDestFile.length() != existing.sizeBytes)) {
                            copyUriToFile(resolver, existing.uri, offlineDestFile);
                        }
                        emitDownloadProgress(downloadId, 100, existing.sizeBytes, existing.sizeBytes);
                        notificationHelper.showCompleted(getContext(), progressNotifId, videoTitle, existing.uri, detectedMime);
                        JSObject res = new JSObject();
                        res.put("saved", true);
                        res.put("alreadyExists", true);
                        res.put("verified", true);
                        res.put("notificationPermissionGranted", canNotify);
                        res.put("uri", existing.uri.toString());
                        res.put("displayPath", "Download/" + safeFolder + "/" + safeFile);
                        res.put("bytesWritten", existing.sizeBytes);
                        call.resolve(res);
                        return;
                    }
                } else {
                    File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    File existingLegacy = new File(new File(downloadsRoot, safeFolder), safeFile);
                    if (existingLegacy.exists() && existingLegacy.length() > 0 && (expectedBytes <= 0 || existingLegacy.length() == expectedBytes)) {
                        if (offlineDestFile != null && (!offlineDestFile.exists() || offlineDestFile.length() != existingLegacy.length())) {
                            copyFileToFile(existingLegacy, offlineDestFile);
                        }
                        emitDownloadProgress(downloadId, 100, existingLegacy.length(), existingLegacy.length());
                        Uri shareableUri = toViewableUri(existingLegacy);
                        notificationHelper.showCompleted(getContext(), progressNotifId, videoTitle, shareableUri, detectedMime);
                        JSObject res = new JSObject();
                        res.put("saved", true);
                        res.put("alreadyExists", true);
                        res.put("verified", true);
                        res.put("notificationPermissionGranted", canNotify);
                        res.put("uri", shareableUri.toString());
                        res.put("displayPath", "Download/" + safeFolder + "/" + safeFile);
                        res.put("bytesWritten", existingLegacy.length());
                        call.resolve(res);
                        return;
                    }
                }

                long freeBytes = getAvailableStorageBytes();
                long requiredBytes = (expectedBytes > 0 ? expectedBytes : 0L) + MIN_FREE_BUFFER_BYTES;
                if (freeBytes >= 0 && freeBytes < requiredBytes) {
                    throw new IOException("Insufficient storage space available on device");
                }

                notificationHelper.showProgress(getContext(), progressNotifId, videoTitle, 2, expectedBytes <= 0);

                OutputStream publicOut = null;
                OutputStream offlineOut = null;
                File finalLegacyDest = null;

                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        String relPath = Environment.DIRECTORY_DOWNLOADS + File.separator + safeFolder;
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeFile);
                        values.put(MediaStore.MediaColumns.MIME_TYPE, detectedMime);
                        values.put(MediaStore.MediaColumns.RELATIVE_PATH, relPath);
                        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                        pendingMediaUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (pendingMediaUri == null) {
                            throw new IOException("Unable to create file in Download/" + safeFolder);
                        }
                        publicOut = resolver.openOutputStream(pendingMediaUri);
                        if (publicOut == null) {
                            throw new IOException("Unable to open destination output stream");
                        }
                    } else {
                        File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                        File taitonDir = new File(downloadsRoot, safeFolder);
                        if (!taitonDir.exists() && !taitonDir.mkdirs()) {
                            throw new IOException("Unable to create Download/" + safeFolder + " directory");
                        }
                        finalLegacyDest = new File(taitonDir, safeFile);
                        legacyTempFile = new File(taitonDir, safeFile + ".part");
                        publicOut = new FileOutputStream(legacyTempFile);
                    }

                    if (offlineDestFile != null) {
                        offlineTempFile = new File(offlineDestFile.getAbsolutePath() + ".part");
                        offlineOut = new FileOutputStream(offlineTempFile);
                    }

                    byte[] buffer = new byte[65536];
                    long totalWritten = 0L;
                    long lastEmitMs = 0L;
                    int lastPercent = 2;
                    boolean checkedHeader = false;
                    int read;

                    while ((read = inputStream.read(buffer)) != -1) {
                        if (cancelledDownloadIds.contains(downloadId) || Thread.currentThread().isInterrupted()) {
                            throw new IOException("Download cancelled");
                        }
                        if (!checkedHeader && read > 0) {
                            checkedHeader = true;
                            validateNotHtmlOrImageBytes(buffer, read);
                        }
                        publicOut.write(buffer, 0, read);
                        if (offlineOut != null) {
                            offlineOut.write(buffer, 0, read);
                        }
                        totalWritten += read;

                        long nowMs = SystemClock.elapsedRealtime();
                        int pct = expectedBytes > 0
                            ? Math.min(98, Math.max(4, (int) ((totalWritten * 98L) / expectedBytes)))
                            : Math.min(95, lastPercent + 2);
                        if ((nowMs - lastEmitMs) >= DOWNLOAD_PROGRESS_INTERVAL_MS || Math.abs(pct - lastPercent) >= 3) {
                            lastEmitMs = nowMs;
                            lastPercent = pct;
                            emitDownloadProgress(downloadId, pct, totalWritten, expectedBytes);
                            notificationHelper.showProgress(getContext(), progressNotifId, videoTitle, pct, expectedBytes <= 0);
                        }
                    }

                    publicOut.flush();
                    publicOut.close();
                    publicOut = null;
                    if (offlineOut != null) {
                        offlineOut.flush();
                        offlineOut.close();
                        offlineOut = null;
                    }

                    if (totalWritten <= 0L) {
                        throw new IOException("Downloaded video file is empty");
                    }
                    if (expectedBytes > 0L && totalWritten != expectedBytes) {
                        throw new IOException("Incomplete download (" + totalWritten + " of " + expectedBytes + " bytes)");
                    }

                    Uri finalUri;
                    long verifiedSize;

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues publish = new ContentValues();
                        publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
                        resolver.update(pendingMediaUri, publish, null, null);
                        finalUri = pendingMediaUri;
                        pendingMediaUri = null;
                        verifiedSize = verifyMediaStoreFileSize(resolver, finalUri, totalWritten);
                    } else {
                        if (!legacyTempFile.renameTo(finalLegacyDest)) {
                            throw new IOException("Failed finalizing file in Download/" + safeFolder);
                        }
                        legacyTempFile = null;
                        if (!finalLegacyDest.exists() || finalLegacyDest.length() <= 0L) {
                            throw new IOException("Saved video verification failed");
                        }
                        verifiedSize = finalLegacyDest.length();
                        finalUri = toViewableUri(finalLegacyDest);
                        MediaScannerConnection.scanFile(
                            getContext(),
                            new String[] { finalLegacyDest.getAbsolutePath() },
                            new String[] { detectedMime },
                            null
                        );
                    }

                    if (verifiedSize <= 0L) {
                        deleteQuietly(resolver, finalUri);
                        throw new IOException("Saved file verification failed (0 bytes)");
                    }

                    if (offlineTempFile != null && offlineDestFile != null) {
                        if (offlineDestFile.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            offlineDestFile.delete();
                        }
                        //noinspection ResultOfMethodCallIgnored
                        offlineTempFile.renameTo(offlineDestFile);
                        offlineTempFile = null;
                    }

                    emitDownloadProgress(downloadId, 100, verifiedSize, verifiedSize);
                    notificationHelper.showCompleted(getContext(), progressNotifId, videoTitle, finalUri, detectedMime);

                    JSObject res = new JSObject();
                    res.put("saved", true);
                    res.put("alreadyExists", false);
                    res.put("verified", true);
                    res.put("notificationPermissionGranted", canNotify);
                    res.put("uri", finalUri.toString());
                    res.put("displayPath", "Download/" + safeFolder + "/" + safeFile);
                    res.put("bytesWritten", verifiedSize);
                    call.resolve(res);
                } finally {
                    closeQuietly(publicOut);
                    closeQuietly(offlineOut);
                }
            } catch (Exception e) {
                if (pendingMediaUri != null) {
                    deleteQuietly(resolver, pendingMediaUri);
                }
                if (legacyTempFile != null && legacyTempFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    legacyTempFile.delete();
                }
                if (offlineTempFile != null && offlineTempFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    offlineTempFile.delete();
                }
                String msg = e.getMessage() != null && !e.getMessage().isEmpty()
                    ? e.getMessage()
                    : "Video download failed";
                notificationHelper.showFailed(getContext(), progressNotifId, videoTitle, msg);
                call.reject(msg);
            } finally {
                closeQuietly(inputStream);
                if (fallbackConn != null) {
                    fallbackConn.disconnect();
                }
                cancelledDownloadIds.remove(downloadId);
                activeDownloads.remove(dedupeKey);
            }
        });
    }

    private boolean tryExecuteViaAndroidDownloadManager(
        PluginCall call,
        String downloadId,
        String videoTitle,
        String videoUrl,
        String safeFile,
        String detectedMime,
        String safeFolder,
        File offlineDestFile,
        int progressNotifId,
        boolean canNotify
    ) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();

        // Check existing valid file before enqueueing DownloadManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ExistingEntry existing = findInMediaStoreDownloads(safeFile, safeFolder);
            if (existing != null && existing.sizeBytes > 0L) {
                if (offlineDestFile != null && (!offlineDestFile.exists() || offlineDestFile.length() != existing.sizeBytes)) {
                    copyUriToFile(resolver, existing.uri, offlineDestFile);
                }
                emitDownloadProgress(downloadId, 100, existing.sizeBytes, existing.sizeBytes);
                notificationHelper.showCompleted(getContext(), progressNotifId, videoTitle, existing.uri, detectedMime);
                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("alreadyExists", true);
                res.put("verified", true);
                res.put("notificationPermissionGranted", canNotify);
                res.put("uri", existing.uri.toString());
                res.put("displayPath", "Download/" + safeFolder + "/" + safeFile);
                res.put("bytesWritten", existing.sizeBytes);
                call.resolve(res);
                return true;
            }
        }

        long freeBytes = getAvailableStorageBytes();
        if (freeBytes >= 0 && freeBytes < MIN_FREE_BUFFER_BYTES) {
            throw new IOException("Insufficient storage space available on device");
        }

        DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) {
            return false;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File taitonDir = new File(downloadsRoot, safeFolder);
            if (!taitonDir.exists() && !taitonDir.mkdirs()) {
                return false;
            }
        }

        final long dmId;
        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(videoUrl));
            request.setTitle(videoTitle);
            request.setDescription("TAITON Architectural Hardware");
            request.setMimeType(detectedMime);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(true);
            request.allowScanningByMediaScanner();
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.addRequestHeader("User-Agent", "TAITON-Android/1.0");
            request.addRequestHeader("Accept", "video/*,application/octet-stream");
            try {
                String cookies = CookieManager.getInstance().getCookie(videoUrl);
                if (cookies != null && !cookies.isEmpty()) {
                    request.addRequestHeader("Cookie", cookies);
                }
            } catch (Exception ignored) {
                // CookieManager optional outside WebView origin
            }
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeFolder + File.separator + safeFile);
            dmId = dm.enqueue(request);
        } catch (RuntimeException oemDmError) {
            Log.w("TaitonMediaPlugin", "DownloadManager unavailable/blocked, falling back to MediaStore stream: " + oemDmError.getMessage());
            return false;
        }
        activeDmIdsByDownloadId.put(downloadId, dmId);
        CountDownLatch latch = new CountDownLatch(1);
        dmCompletionLatches.put(dmId, latch);

        try {
            int lastPct = 2;
            long lastBytes = 0L;
            while (true) {
                if (cancelledDownloadIds.contains(downloadId) || Thread.currentThread().isInterrupted()) {
                    dm.remove(dmId);
                    throw new IOException("Download cancelled");
                }

                DownloadManager.Query q = new DownloadManager.Query().setFilterById(dmId);
                try (Cursor c = dm.query(q)) {
                    if (c == null || !c.moveToFirst()) {
                        throw new IOException("Download removed or interrupted");
                    }
                    int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    long downloaded = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));

                    if (total > 0 && downloaded > 0) {
                        long avail = getAvailableStorageBytes();
                        if (avail >= 0 && avail + downloaded < total + MIN_FREE_BUFFER_BYTES) {
                            dm.remove(dmId);
                            throw new IOException("Insufficient storage space available on device");
                        }
                    }

                    if (status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PAUSED || status == DownloadManager.STATUS_PENDING) {
                        int pct = total > 0
                            ? Math.min(98, Math.max(4, (int) ((downloaded * 98L) / total)))
                            : Math.min(92, Math.max(lastPct, lastPct + 2));
                        if (pct != lastPct || downloaded != lastBytes) {
                            lastPct = pct;
                            lastBytes = downloaded;
                            emitDownloadProgress(downloadId, pct, downloaded, total);
                        }
                    } else if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        try (ParcelFileDescriptor pfd = dm.openDownloadedFile(dmId)) {
                            if (pfd == null) {
                                dm.remove(dmId);
                                throw new IOException("Unable to verify downloaded video");
                            }
                            long verifiedSize = pfd.getStatSize();
                            if (verifiedSize <= 0L && total > 0L) {
                                verifiedSize = total;
                            }
                            if (verifiedSize <= 0L) {
                                dm.remove(dmId);
                                throw new IOException("Downloaded file is empty (0 bytes)");
                            }
                            try (FileInputStream headerIn = new FileInputStream(pfd.getFileDescriptor())) {
                                byte[] headerBuf = new byte[512];
                                int headerRead = headerIn.read(headerBuf);
                                if (headerRead > 0) {
                                    validateNotHtmlOrImageBytes(headerBuf, headerRead);
                                }
                            }

                            if (offlineDestFile != null) {
                                File tmp = new File(offlineDestFile.getAbsolutePath() + ".part");
                                try (
                                    ParcelFileDescriptor copyPfd = dm.openDownloadedFile(dmId);
                                    FileInputStream copyIn = new FileInputStream(copyPfd.getFileDescriptor());
                                    OutputStream copyOut = new FileOutputStream(tmp)
                                ) {
                                    byte[] buf = new byte[65536];
                                    int n;
                                    while ((n = copyIn.read(buf)) != -1) {
                                        copyOut.write(buf, 0, n);
                                    }
                                    copyOut.flush();
                                }
                                if (offlineDestFile.exists()) {
                                    //noinspection ResultOfMethodCallIgnored
                                    offlineDestFile.delete();
                                }
                                //noinspection ResultOfMethodCallIgnored
                                tmp.renameTo(offlineDestFile);
                            }

                            Uri savedUri = dm.getUriForDownloadedFile(dmId);
                            if (savedUri == null) {
                                ExistingEntry entry = findInMediaStoreDownloads(safeFile, safeFolder);
                                savedUri = entry != null ? entry.uri : Uri.EMPTY;
                            }

                            emitDownloadProgress(downloadId, 100, verifiedSize, verifiedSize);
                            JSObject res = new JSObject();
                            res.put("saved", true);
                            res.put("alreadyExists", false);
                            res.put("verified", true);
                            res.put("downloadManagerId", dmId);
                            res.put("notificationPermissionGranted", canNotify);
                            res.put("uri", savedUri.toString());
                            res.put("displayPath", "Download/" + safeFolder + "/" + safeFile);
                            res.put("bytesWritten", verifiedSize);
                            call.resolve(res);
                            return true;
                        }
                    } else if (status == DownloadManager.STATUS_FAILED) {
                        int reason = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                        dm.remove(dmId);
                        throw new IOException(mapDownloadManagerFailure(reason));
                    }
                }

                latch.await(200, TimeUnit.MILLISECONDS);
            }
        } finally {
            activeDmIdsByDownloadId.remove(downloadId);
            dmCompletionLatches.remove(dmId);
        }
    }

    private String mapDownloadManagerFailure(int reason) {
        switch (reason) {
            case DownloadManager.ERROR_INSUFFICIENT_SPACE:
                return "Insufficient storage space on device";
            case DownloadManager.ERROR_CANNOT_RESUME:
                return "Download interrupted and cannot resume";
            case DownloadManager.ERROR_TOO_MANY_REDIRECTS:
                return "Too many redirects while downloading video";
            case DownloadManager.ERROR_HTTP_DATA_ERROR:
                return "Network data error while downloading video";
            case DownloadManager.ERROR_DEVICE_NOT_FOUND:
                return "Shared storage unavailable";
            default:
                return "Download failed (code " + reason + ")";
        }
    }

    private void validateNotHtmlOrImageBytes(byte[] buf, int len) throws IOException {
        if (len >= 4) {
            // PNG magic 89 50 4E 47 or JPEG FF D8 FF or GIF 47 49 46 38 or WEBP RIFF..WEBP
            boolean isPng = (buf[0] & 0xFF) == 0x89 && buf[1] == 'P' && buf[2] == 'N' && buf[3] == 'G';
            boolean isJpg = (buf[0] & 0xFF) == 0xFF && (buf[1] & 0xFF) == 0xD8 && (buf[2] & 0xFF) == 0xFF;
            boolean isGif = buf[0] == 'G' && buf[1] == 'I' && buf[2] == 'F' && buf[3] == '8';
            boolean isWebp = len >= 12 && buf[0] == 'R' && buf[1] == 'I' && buf[2] == 'F' && buf[3] == 'F'
                && buf[8] == 'W' && buf[9] == 'E' && buf[10] == 'B' && buf[11] == 'P';
            if (isPng || isJpg || isGif || isWebp) {
                throw new IOException("Source returned an image instead of a video");
            }
        }
        String head = new String(buf, 0, Math.min(len, 160), java.nio.charset.StandardCharsets.UTF_8)
            .trim()
            .toLowerCase(Locale.US);
        if (head.startsWith("<!doctype") || head.startsWith("<html") || head.startsWith("<head") || head.startsWith("<?xml")) {
            throw new IOException("Source returned an HTML/XML page instead of a video");
        }
    }

    private Uri toViewableUri(File file) {
        try {
            return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        } catch (Exception e) {
            return Uri.fromFile(file);
        }
    }

    private void emitDownloadProgress(String downloadId, int percent, long bytesReceived, long totalBytes) {
        JSObject evt = new JSObject();
        evt.put("downloadId", downloadId);
        evt.put("percent", percent);
        evt.put("bytesReceived", bytesReceived);
        evt.put("totalBytes", totalBytes);
        notifyListeners("videoDownloadEvent", evt);
    }

    private long verifyMediaStoreFileSize(ContentResolver resolver, Uri uri, long fallbackBytes) {
        try (Cursor c = resolver.query(uri, new String[] { MediaStore.MediaColumns.SIZE }, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                long size = c.getLong(0);
                if (size > 0L) return size;
            }
        } catch (Exception ignored) {
            // Fallback to file descriptor stat check
        }
        try (ParcelFileDescriptor pfd = resolver.openFileDescriptor(uri, "r")) {
            if (pfd != null) {
                long statSize = pfd.getStatSize();
                if (statSize > 0L) return statSize;
            }
        } catch (Exception ignored) {
            // Ignore stat error
        }
        return fallbackBytes;
    }

    private void copyUriToFile(ContentResolver resolver, Uri sourceUri, File destFile) throws IOException {
        File tmp = new File(destFile.getAbsolutePath() + ".part");
        try (InputStream in = resolver.openInputStream(sourceUri); OutputStream out = new FileOutputStream(tmp)) {
            if (in == null) throw new IOException("Unable to open cached download URI");
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            out.flush();
        } catch (IOException ioe) {
            if (tmp.exists()) {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
            throw ioe;
        }
        if (destFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            destFile.delete();
        }
        if (!tmp.renameTo(destFile)) {
            throw new IOException("Failed caching offline video copy");
        }
    }

    private void copyFileToFile(File srcFile, File destFile) throws IOException {
        File tmp = new File(destFile.getAbsolutePath() + ".part");
        try (InputStream in = new FileInputStream(srcFile); OutputStream out = new FileOutputStream(tmp)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            out.flush();
        } catch (IOException ioe) {
            if (tmp.exists()) {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
            throw ioe;
        }
        if (destFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            destFile.delete();
        }
        if (!tmp.renameTo(destFile)) {
            throw new IOException("Failed caching offline video copy");
        }
    }

    private void closeQuietly(java.io.Closeable closeable) {
        if (closeable == null) return;
        try {
            closeable.close();
        } catch (Exception ignored) {
            // Ignore close failures
        }
    }

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String sourceUri = call.getString("sourceFileUri");
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType", "video/mp4");
        String folderName = call.getString("folderName", "TAITON");

        if (sourceUri == null || sourceUri.trim().isEmpty() || fileName == null || fileName.trim().isEmpty()) {
            call.reject("Invalid download file parameters");
            return;
        }

        String safeFolder = sanitizeSegment(folderName, "TAITON");
        String safeFile = sanitizeFileName(fileName);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            if (getPermissionState("publicStorage") != PermissionState.GRANTED) {
                requestPermissionForAlias("publicStorage", call, "storagePermsCallback");
                return;
            }
        }

        performSaveToDownloads(call, sourceUri, safeFile, mimeType, safeFolder);
    }

    @PermissionCallback
    private void storagePermsCallback(PluginCall call) {
        if (getPermissionState("publicStorage") != PermissionState.GRANTED) {
            call.reject("Storage permission denied. Allow storage permission to save into Downloads/TAITON.");
            return;
        }
        String sourceUri = call.getString("sourceFileUri");
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType", "video/mp4");
        String folderName = call.getString("folderName", "TAITON");
        if (sourceUri == null || fileName == null) {
            call.reject("Invalid download file parameters");
            return;
        }
        performSaveToDownloads(call, sourceUri, sanitizeFileName(fileName), mimeType, sanitizeSegment(folderName, "TAITON"));
    }

    @PluginMethod
    public void checkDownloadExists(PluginCall call) {
        String fileName = call.getString("fileName");
        String folderName = call.getString("folderName", "TAITON");
        if (fileName == null || fileName.trim().isEmpty()) {
            JSObject out = new JSObject();
            out.put("exists", false);
            call.resolve(out);
            return;
        }

        String safeFile = sanitizeFileName(fileName);
        String safeFolder = sanitizeSegment(folderName, "TAITON");

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ExistingEntry found = findInMediaStoreDownloads(safeFile, safeFolder);
                JSObject out = new JSObject();
                out.put("exists", found != null && found.sizeBytes > 0);
                out.put("uri", found != null ? found.uri.toString() : null);
                out.put("sizeBytes", found != null ? found.sizeBytes : 0);
                out.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
                call.resolve(out);
            } else {
                File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                File target = new File(new File(downloadsRoot, safeFolder), safeFile);
                boolean exists = target.exists() && target.length() > 0;
                JSObject out = new JSObject();
                out.put("exists", exists);
                out.put("uri", exists ? Uri.fromFile(target).toString() : null);
                out.put("sizeBytes", exists ? target.length() : 0);
                out.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
                call.resolve(out);
            }
        } catch (Exception e) {
            JSObject out = new JSObject();
            out.put("exists", false);
            call.resolve(out);
        }
    }

    private void performSaveToDownloads(
        PluginCall call,
        String sourceUri,
        String safeFile,
        String mimeType,
        String safeFolder
    ) {
        File srcFile = resolveLocalFile(sourceUri);
        if (srcFile == null || !srcFile.exists() || srcFile.length() <= 0) {
            call.reject("Source video file unavailable");
            return;
        }

        long fileLength = srcFile.length();
        long freeBytes = getAvailableStorageBytes();
        if (freeBytes >= 0 && freeBytes < fileLength + MIN_FREE_BUFFER_BYTES) {
            call.reject("Insufficient storage space available on device");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveViaMediaStore(call, srcFile, safeFile, mimeType, safeFolder, fileLength);
        } else {
            saveViaLegacyDownloads(call, srcFile, safeFile, mimeType, safeFolder, fileLength);
        }
    }

    private void saveViaMediaStore(
        PluginCall call,
        File srcFile,
        String safeFile,
        String mimeType,
        String safeFolder,
        long fileLength
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        ExistingEntry existing = findInMediaStoreDownloads(safeFile, safeFolder);
        if (existing != null && existing.sizeBytes == fileLength && existing.sizeBytes > 0) {
            JSObject res = new JSObject();
            res.put("saved", true);
            res.put("alreadyExists", true);
            res.put("uri", existing.uri.toString());
            res.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
            res.put("bytesWritten", existing.sizeBytes);
            call.resolve(res);
            return;
        }

        String relPath = Environment.DIRECTORY_DOWNLOADS + File.separator + safeFolder;
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeFile);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType != null && !mimeType.isEmpty() ? mimeType : "video/mp4");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, relPath);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri itemUri = null;
        try {
            itemUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (itemUri == null) {
                call.reject("Unable to create file in Downloads/" + safeFolder);
                return;
            }

            try (InputStream in = new FileInputStream(srcFile); OutputStream out = resolver.openOutputStream(itemUri)) {
                if (out == null) {
                    throw new IOException("Unable to open destination stream");
                }
                byte[] buffer = new byte[65536];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                }
                out.flush();
            }

            ContentValues publish = new ContentValues();
            publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(itemUri, publish, null, null);

            JSObject res = new JSObject();
            res.put("saved", true);
            res.put("alreadyExists", false);
            res.put("uri", itemUri.toString());
            res.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
            res.put("bytesWritten", fileLength);
            call.resolve(res);
        } catch (SecurityException se) {
            deleteQuietly(resolver, itemUri);
            call.reject("Storage permission restricted: " + se.getMessage());
        } catch (IOException ioe) {
            deleteQuietly(resolver, itemUri);
            String msg = ioe.getMessage() != null && ioe.getMessage().toLowerCase().contains("enospc")
                ? "Insufficient storage space on device"
                : "Failed writing video to Downloads/" + safeFolder;
            call.reject(msg);
        } catch (Exception e) {
            deleteQuietly(resolver, itemUri);
            call.reject("Download failed: " + e.getMessage());
        }
    }

    private void saveViaLegacyDownloads(
        PluginCall call,
        File srcFile,
        String safeFile,
        String mimeType,
        String safeFolder,
        long fileLength
    ) {
        File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        File taitonDir = new File(downloadsRoot, safeFolder);
        if (!taitonDir.exists() && !taitonDir.mkdirs()) {
            call.reject("Unable to create Downloads/" + safeFolder + " folder");
            return;
        }

        File destFile = new File(taitonDir, safeFile);
        if (destFile.exists() && destFile.length() == fileLength && fileLength > 0) {
            JSObject res = new JSObject();
            res.put("saved", true);
            res.put("alreadyExists", true);
            res.put("uri", Uri.fromFile(destFile).toString());
            res.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
            res.put("bytesWritten", destFile.length());
            call.resolve(res);
            return;
        }

        try (InputStream in = new FileInputStream(srcFile); OutputStream out = new FileOutputStream(destFile)) {
            byte[] buffer = new byte[65536];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
            out.flush();
            MediaScannerConnection.scanFile(
                getContext(),
                new String[] { destFile.getAbsolutePath() },
                new String[] { mimeType != null && !mimeType.isEmpty() ? mimeType : "video/mp4" },
                null
            );

            JSObject res = new JSObject();
            res.put("saved", true);
            res.put("alreadyExists", false);
            res.put("uri", Uri.fromFile(destFile).toString());
            res.put("displayPath", "Downloads/" + safeFolder + "/" + safeFile);
            res.put("bytesWritten", fileLength);
            call.resolve(res);
        } catch (IOException ioe) {
            if (destFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                destFile.delete();
            }
            call.reject("Failed saving video: " + ioe.getMessage());
        }
    }

    private static class ExistingEntry {
        final Uri uri;
        final long sizeBytes;

        ExistingEntry(Uri uri, long sizeBytes) {
            this.uri = uri;
            this.sizeBytes = sizeBytes;
        }
    }

    private ExistingEntry findInMediaStoreDownloads(String safeFile, String safeFolder) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null;
        ContentResolver resolver = getContext().getContentResolver();
        String[] projection = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? new String[] {
                MediaStore.MediaColumns._ID,
                MediaStore.MediaColumns.SIZE,
                MediaStore.MediaColumns.RELATIVE_PATH,
                MediaStore.MediaColumns.IS_PENDING,
                MediaStore.MediaColumns.IS_TRASHED
            }
            : new String[] {
                MediaStore.MediaColumns._ID,
                MediaStore.MediaColumns.SIZE,
                MediaStore.MediaColumns.RELATIVE_PATH,
                MediaStore.MediaColumns.IS_PENDING
            };
        String selection = MediaStore.MediaColumns.DISPLAY_NAME + " = ?";
        String[] args = new String[] { safeFile };
        try (Cursor c = resolver.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, projection, selection, args, null)) {
            if (c == null) return null;
            int idCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns._ID);
            int sizeCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE);
            int relCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns.RELATIVE_PATH);
            int pendingCol = c.getColumnIndex(MediaStore.MediaColumns.IS_PENDING);
            int trashedCol = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? c.getColumnIndex(MediaStore.MediaColumns.IS_TRASHED)
                : -1;
            String expectedPrefix = Environment.DIRECTORY_DOWNLOADS + "/" + safeFolder;
            while (c.moveToNext()) {
                if (pendingCol >= 0 && c.getInt(pendingCol) != 0) continue;
                if (trashedCol >= 0 && c.getInt(trashedCol) != 0) continue;
                String rel = c.getString(relCol);
                if (rel != null && (rel.equals(expectedPrefix) || rel.equals(expectedPrefix + "/"))) {
                    long id = c.getLong(idCol);
                    Uri uri = ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, id);
                    // Verify backing file physically exists on storage and is non-empty
                    try (ParcelFileDescriptor pfd = resolver.openFileDescriptor(uri, "r")) {
                        if (pfd != null) {
                            long statSize = pfd.getStatSize();
                            long dbSize = c.getLong(sizeCol);
                            long resolvedSize = statSize > 0L ? statSize : dbSize;
                            if (resolvedSize > 0L) {
                                return new ExistingEntry(uri, resolvedSize);
                            }
                        }
                    } catch (Exception ignored) {
                        // Backing file was deleted; clean up dangling row if empty
                        deleteQuietly(resolver, uri);
                    }
                }
            }
        } catch (Exception ignored) {
            // Ignore query exceptions
        }
        return null;
    }

    private File resolveLocalFile(String uriString) {
        try {
            Uri parsed = Uri.parse(uriString);
            if ("file".equalsIgnoreCase(parsed.getScheme()) && parsed.getPath() != null) {
                return new File(parsed.getPath());
            }
            return new File(uriString);
        } catch (Exception e) {
            return null;
        }
    }

    private long getAvailableStorageBytes() {
        try {
            File path = Environment.getExternalStorageDirectory();
            if (path == null || !path.exists()) {
                path = Environment.getDataDirectory();
            }
            StatFs stat = new StatFs(path.getPath());
            return stat.getAvailableBytes();
        } catch (Exception e) {
            return -1L;
        }
    }

    private void deleteQuietly(ContentResolver resolver, Uri uri) {
        if (uri == null) return;
        try {
            resolver.delete(uri, null, null);
        } catch (Exception ignored) {
            // Ignore cleanup failure
        }
    }

    private String sanitizeSegment(String value, String fallback) {
        if (value == null) return fallback;
        String cleaned = value.replaceAll("[^a-zA-Z0-9._-]", "_").replaceAll("^_+|_+$", "");
        return cleaned.isEmpty() ? fallback : cleaned;
    }

    @PluginMethod
    public void checkSpeechAvailability(PluginCall call) {
        boolean available = isSpeechRecognitionSupported();
        JSObject out = new JSObject();
        out.put("available", available);
        out.put("permission", getPermissionState("microphone").toString().toLowerCase());
        call.resolve(out);
    }

    private boolean isSpeechRecognitionSupported() {
        try {
            if (SpeechRecognizer.isRecognitionAvailable(getContext())) {
                return true;
            }
            Intent recognizerIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            return recognizerIntent.resolveActivity(getContext().getPackageManager()) != null;
        } catch (Exception ignored) {
            return false;
        }
    }

    @PluginMethod
    public void requestMicrophonePermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject out = new JSObject();
            out.put("granted", true);
            out.put("state", "granted");
            call.resolve(out);
            return;
        }
        requestPermissionForAlias("microphone", call, "microphonePermsCallback");
    }

    @PermissionCallback
    private void microphonePermsCallback(PluginCall call) {
        PermissionState state = getPermissionState("microphone");
        JSObject out = new JSObject();
        out.put("granted", state == PermissionState.GRANTED);
        out.put("state", state.toString().toLowerCase());
        call.resolve(out);
    }

    @PluginMethod
    public void startSpeechRecognition(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("permission_denied");
            return;
        }

        if (!isSpeechRecognitionSupported()) {
            call.reject("unavailable");
            return;
        }

        final String language = call.getString("language", "en-IN");
        final boolean partialResults = call.getBoolean("partialResults", true);

        getActivity().runOnUiThread(() -> {
            try {
                destroySpeechRecognizerLocked();

                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                if (speechRecognizer == null) {
                    call.reject("unavailable");
                    return;
                }

                isSpeechActive = true;
                lastRmsEmitMs = 0L;

                speechRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        JSObject evt = new JSObject();
                        evt.put("type", "ready");
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onBeginningOfSpeech() {
                        JSObject evt = new JSObject();
                        evt.put("type", "speech_start");
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onRmsChanged(float rmsdB) {
                        if (!isSpeechActive) return;
                        long now = SystemClock.uptimeMillis();
                        if (now - lastRmsEmitMs < RMS_EMIT_INTERVAL_MS) return;
                        lastRmsEmitMs = now;
                        float normalized = Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f));
                        JSObject evt = new JSObject();
                        evt.put("type", "rms");
                        evt.put("level", normalized);
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onBufferReceived(byte[] buffer) {
                        // Audio bytes handled natively by SpeechRecognizer service only
                    }

                    @Override
                    public void onEndOfSpeech() {
                        JSObject evt = new JSObject();
                        evt.put("type", "processing");
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onError(int error) {
                        boolean wasActive = isSpeechActive;
                        isSpeechActive = false;
                        destroySpeechRecognizerLocked();
                        if (!wasActive) return;

                        String code = mapSpeechErrorCode(error);
                        JSObject evt = new JSObject();
                        evt.put("type", "error");
                        evt.put("code", code);
                        evt.put("nativeError", error);
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onResults(Bundle results) {
                        isSpeechActive = false;
                        ArrayList<String> matches = results != null
                            ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            : null;
                        destroySpeechRecognizerLocked();

                        JSArray alts = new JSArray();
                        String best = "";
                        if (matches != null && !matches.isEmpty()) {
                            best = matches.get(0) != null ? matches.get(0).trim() : "";
                            for (int i = 0; i < matches.size(); i++) {
                                String item = matches.get(i);
                                if (item != null && !item.trim().isEmpty()) {
                                    alts.put(item.trim());
                                }
                            }
                        }

                        if (best.isEmpty()) {
                            JSObject evt = new JSObject();
                            evt.put("type", "error");
                            evt.put("code", "no_match");
                            notifyListeners("voiceSearchEvent", evt);
                            return;
                        }

                        JSObject evt = new JSObject();
                        evt.put("type", "result");
                        evt.put("text", best);
                        evt.put("alternatives", alts);
                        notifyListeners("voiceSearchEvent", evt);
                    }

                    @Override
                    public void onPartialResults(Bundle partial) {
                        if (!isSpeechActive || partial == null) return;
                        ArrayList<String> matches = partial.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (matches == null || matches.isEmpty() || matches.get(0) == null) return;
                        String text = matches.get(0).trim();
                        if (!text.isEmpty()) {
                            JSObject evt = new JSObject();
                            evt.put("type", "partial");
                            evt.put("text", text);
                            notifyListeners("voiceSearchEvent", evt);
                        }
                    }

                    @Override
                    public void onEvent(int eventType, Bundle params) {
                        // Unused
                    }
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partialResults);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());

                speechRecognizer.startListening(intent);
                JSObject out = new JSObject();
                out.put("started", true);
                call.resolve(out);
            } catch (Exception e) {
                isSpeechActive = false;
                destroySpeechRecognizerLocked();
                call.reject("unavailable");
            }
        });
    }

    @PluginMethod
    public void stopSpeechRecognition(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (speechRecognizer != null && isSpeechActive) {
                    speechRecognizer.stopListening();
                }
            } catch (Exception ignored) {
                // Ignore stop failure
            }
            JSObject out = new JSObject();
            out.put("stopped", true);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void cancelSpeechRecognition(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            boolean wasActive = isSpeechActive;
            isSpeechActive = false;
            destroySpeechRecognizerLocked();
            if (wasActive) {
                JSObject evt = new JSObject();
                evt.put("type", "cancelled");
                notifyListeners("voiceSearchEvent", evt);
            }
            JSObject out = new JSObject();
            out.put("cancelled", true);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void getDisplayCutout(PluginCall call) {
        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }
        getActivity().runOnUiThread(() -> {
            DisplayCutoutHelper.CutoutMetrics metrics = DisplayCutoutHelper.extractFromActivity(getActivity());
            if (metrics == null) {
                JSObject fallback = new JSObject();
                fallback.put("hasTopCutout", false);
                fallback.put("isCenteredCutout", false);
                fallback.put("centerX", "50%");
                fallback.put("clearanceTop", 0);
                fallback.put("statusBarTop", 0);
                fallback.put("imeBottom", 0);
                call.resolve(fallback);
                return;
            }
            call.resolve(metrics.toJSObject());
        });
    }

    @PluginMethod
    public void decodeRoomImage(PluginCall call) {
        String rawBase64 = call.getString("base64Data");
        if (rawBase64 == null || rawBase64.isEmpty()) {
            call.reject("Missing image payload.");
            return;
        }
        final int maxDim = Math.max(320, Math.min(2400, call.getInt("maxDimension", 1800)));

        downloadExecutor.execute(() -> {
            try {
                String cleanB64 = rawBase64;
                int commaIdx = cleanB64.indexOf(',');
                if (cleanB64.startsWith("data:") && commaIdx >= 0) {
                    cleanB64 = cleanB64.substring(commaIdx + 1);
                }
                byte[] bytes = Base64.decode(cleanB64, Base64.DEFAULT);
                if (bytes == null || bytes.length == 0) {
                    call.reject("Selected image file was empty.");
                    return;
                }

                Bitmap bitmap = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    ImageDecoder.Source source = ImageDecoder.createSource(ByteBuffer.wrap(bytes));
                    bitmap = ImageDecoder.decodeBitmap(source, (decoder, info, src) -> {
                        int w = info.getSize().getWidth();
                        int h = info.getSize().getHeight();
                        int longest = Math.max(w, h);
                        if (longest > maxDim && longest > 0) {
                            float ratio = (float) maxDim / (float) longest;
                            decoder.setTargetSize(
                                Math.max(1, Math.round(w * ratio)),
                                Math.max(1, Math.round(h * ratio))
                            );
                        }
                        decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    });
                } else {
                    BitmapFactory.Options bounds = new BitmapFactory.Options();
                    bounds.inJustDecodeBounds = true;
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
                    int sampleSize = 1;
                    int longest = Math.max(bounds.outWidth, bounds.outHeight);
                    while (longest / sampleSize > maxDim * 2) {
                        sampleSize *= 2;
                    }
                    BitmapFactory.Options opts = new BitmapFactory.Options();
                    opts.inSampleSize = sampleSize;
                    Bitmap rawBmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
                    if (rawBmp != null) {
                        int orientation = ExifInterface.ORIENTATION_NORMAL;
                        try (ByteArrayInputStream exifStream = new ByteArrayInputStream(bytes)) {
                            ExifInterface exif = new ExifInterface(exifStream);
                            orientation = exif.getAttributeInt(
                                ExifInterface.TAG_ORIENTATION,
                                ExifInterface.ORIENTATION_NORMAL
                            );
                        } catch (Exception ignored) {
                            // Keep normal orientation if EXIF header absent
                        }
                        Matrix matrix = new Matrix();
                        switch (orientation) {
                            case ExifInterface.ORIENTATION_ROTATE_90:
                                matrix.postRotate(90f);
                                break;
                            case ExifInterface.ORIENTATION_ROTATE_180:
                                matrix.postRotate(180f);
                                break;
                            case ExifInterface.ORIENTATION_ROTATE_270:
                                matrix.postRotate(270f);
                                break;
                            case ExifInterface.ORIENTATION_FLIP_HORIZONTAL:
                                matrix.preScale(-1f, 1f);
                                break;
                            case ExifInterface.ORIENTATION_FLIP_VERTICAL:
                                matrix.preScale(1f, -1f);
                                break;
                            default:
                                break;
                        }
                        Bitmap oriented = matrix.isIdentity()
                            ? rawBmp
                            : Bitmap.createBitmap(rawBmp, 0, 0, rawBmp.getWidth(), rawBmp.getHeight(), matrix, true);
                        if (oriented != rawBmp) {
                            rawBmp.recycle();
                        }
                        int curMax = Math.max(oriented.getWidth(), oriented.getHeight());
                        if (curMax > maxDim) {
                            float scale = (float) maxDim / (float) curMax;
                            bitmap = Bitmap.createScaledBitmap(
                                oriented,
                                Math.max(1, Math.round(oriented.getWidth() * scale)),
                                Math.max(1, Math.round(oriented.getHeight() * scale)),
                                true
                            );
                            if (bitmap != oriented) {
                                oriented.recycle();
                            }
                        } else {
                            bitmap = oriented;
                        }
                    }
                }

                if (bitmap == null) {
                    call.reject("Unable to decode image on device.");
                    return;
                }

                ByteArrayOutputStream outStream = new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.JPEG, 90, outStream);
                int outWidth = bitmap.getWidth();
                int outHeight = bitmap.getHeight();
                bitmap.recycle();

                byte[] jpegBytes = outStream.toByteArray();
                String encoded = Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
                JSObject result = new JSObject();
                result.put("dataUrl", "data:image/jpeg;base64," + encoded);
                result.put("width", outWidth);
                result.put("height", outHeight);
                result.put("bytes", jpegBytes.length);
                result.put("mimeType", "image/jpeg");
                call.resolve(result);
            } catch (Exception ex) {
                Log.w("TaitonMedia", "decodeRoomImage failed", ex);
                call.reject("Unable to decode selected image file: " + ex.getMessage());
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        isSpeechActive = false;
        if (downloadCompleteReceiver != null && getContext() != null) {
            try {
                getContext().unregisterReceiver(downloadCompleteReceiver);
            } catch (Exception ignored) {
                // Ignore if already unregistered
            }
            downloadCompleteReceiver = null;
        }
        if (getActivity() == null || getActivity().isFinishing()) {
            downloadExecutor.shutdownNow();
        }
        if (getActivity() != null) {
            getActivity().runOnUiThread(this::destroySpeechRecognizerLocked);
        }
        super.handleOnDestroy();
    }

    private void destroySpeechRecognizerLocked() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
            } catch (Exception ignored) {
                // Ignore cancel failure
            }
            try {
                speechRecognizer.destroy();
            } catch (Exception ignored) {
                // Ignore destroy failure
            }
            speechRecognizer = null;
        }
    }

    private String mapSpeechErrorCode(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "permission_denied";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no_match";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "network";
            case 12: // SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED (API 31+)
            case 13: // SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE (API 31+)
                return "language_unavailable";
            default:
                return "unavailable";
        }
    }

    private String sanitizeFileName(String value) {
        String cleaned = value.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        return cleaned.isEmpty() ? "taiton-video.mp4" : cleaned;
    }
}
