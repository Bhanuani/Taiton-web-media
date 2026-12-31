# TAITON Android Application (`Taiton-android-app`)

Standalone Capacitor Android application repository (`com.taiton.hardware`) connected to the shared `Taiton-backend` REST API.

## Architecture & Offline Support

- **Shared Cloud Catalog**: Syncs categories, products, images, colour/finish swatches, videos, PDFs, and `.glb` 3D models via `GET /api/v1/catalog/sync?sinceVersion=...`.
- **Android Offline Resilience**:
  - Persists synced catalog metadata cleanly to both `localStorage` and Android internal app storage (`Directory.Data` via `@capacitor/filesystem`).
  - Saves downloaded videos into device storage (`Downloads/TAITON`) and caches downloadable assets cleanly.
  - Queues offline specification & project inquiries (`pending_sync` status shown until flushed with idempotent `clientRequestId` upon reconnect).
- **Zero Admin Secrets**: Only connects to public read, sync, and inquiry endpoints (`VITE_API_BASE_URL`). Admin credentials and S3/DB keys are never bundled into the APK.

## Build & Run

```bash
cp .env.example .env
# Set VITE_API_BASE_URL=https://api.yourdomain.com (or http://127.0.0.1:8787 with adb reverse)
npm install
npm run cap:sync
cd android
./gradlew assembleDebug assembleRelease
```

For local USB device testing on Android with `adb reverse`:

```bash
adb reverse tcp:8787 tcp:8787
```
