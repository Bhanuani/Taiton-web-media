# TAITON Mobile Application — Windows 11 Setup & Build Guide

> **Unified Repository Note:** In `Taiton-web-media`, this mobile application lives inside the `mobile/` subdirectory. Run all `npm`, `npx cap`, and `android\gradlew.bat` commands below from `mobile/` (`cd mobile`).

Package name: `taiton-architectural-hardware` (`com.taiton.hardware`)  
Stack: Vite 6 + React 18 + TypeScript + Tailwind CSS + Capacitor 9 (Android)

---

## 1. Required Software (Windows 11)

Install the following tools before building:

1. **Node.js** (see version details below) and **npm**
2. **Visual Studio Code** (recommended editor)
3. **Java Development Kit (JDK) 21** (required for Android Gradle Plugin `9.4.1` and Gradle `9.8.2`; verified with OpenJDK `21.0.13.1`)
4. **Android Studio** with Android SDK installed:
   - `compileSdkVersion`: `37`
   - `targetSdkVersion`: `37`
   - `minSdkVersion`: `26`
   - Android SDK Platform-Tools (`adb`)
5. **Git** (optional, for version control)

---

## 2. Node.js Version Requirement

- Verified with **Node.js `v26.14.0`** and **npm `11.21.3`**.
- Compatible with **Node.js `20.19+` or `22+` LTS** (required by Vite 6 and Capacitor 9 CLI).
- Check installed versions in PowerShell:

```powershell
node -v
npm -v
java -version
```

---

## 3. Install Dependencies

From the extracted project root folder (where `package.json` is located):

```powershell
npm install
```

This installs all React, Vite, Tailwind CSS, TypeScript, Three.js, Framer Motion, Supabase, and Capacitor dependencies defined in `package.json` and locked in `package-lock.json`.

---

## 4. Open the Project in VS Code

1. Open Windows Terminal or PowerShell inside the extracted project root.
2. Run:

```powershell
code .
```

Or open VS Code and choose **File → Open Folder...** pointing to the extracted project directory.

---

## 5. Run the Mobile Application (Web / Local Preview)

Start the Vite development server:

```powershell
npm run dev
```

Preview a built bundle locally:

```powershell
npm run preview
```

Run TypeScript validation and production bundle budget checks:

```powershell
npm run typecheck
npm run build:android
npm run perf:check
```

---

## 6. Build the Android APK

1. Build the Capacitor web bundle and sync assets into `android/`:

```powershell
npm run cap:sync
```

> `npm run cap:sync` runs `tsc -b && vite build --mode capacitor` (`npm run build:android`) followed by `npx cap sync android`.

2. Ensure Android SDK location is known (either set `ANDROID_HOME` / `ANDROID_SDK_ROOT`, open `android/` once in Android Studio, or create `android/local.properties` with `sdk.dir=C:\\Users\\<you>\\AppData\\Local\\Android\\Sdk`).

3. Build the Debug APK from the `android/` directory:

```powershell
cd android
.\gradlew.bat assembleDebug
```

Output Debug APK path:

```text
android\app\build\outputs\apk\debug\app-debug.apk
```

To build a Release APK (configure signing in Android Studio or local keystore first, outside version control):

```powershell
cd android
.\gradlew.bat assembleRelease
```

---

## 7. Connect and Test on an Android Phone

1. On your Android phone, enable **Developer Options** and **USB Debugging**.
   - On Xiaomi / HyperOS devices (such as POCO F7), also enable **Install via USB** if `adb install` reports `INSTALL_FAILED_USER_RESTRICTED`.
2. Connect the phone via USB and confirm ADB detects it:

```powershell
adb devices -l
```

3. Install the Debug APK without clearing existing app data:

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

4. Launch the application:

```powershell
adb shell am start -n com.taiton.hardware/.MainActivity
```

5. Optional (only if testing against a local backend on port `8787`):

```powershell
adb reverse tcp:8787 tcp:8787
```

---

## 8. Configure Environment Variables Safely

1. Copy `.env.example` to `.env` or `.env.local` (both `.env` and `.env.*` except `.env.example` are excluded by `.gitignore` — never commit real `.env` files):

```powershell
Copy-Item .env.example .env.local
```

2. Supported frontend `VITE_*` variables:
   - `VITE_API_BASE_URL` — Public HTTPS endpoint of the TAITON backend (e.g., `https://api.yourdomain.com`)
   - `VITE_AUTH_REQUIRED` — `true` or `false` (`src/services/api/customerAuthClient.ts`)
   - `VITE_SUPABASE_URL` — Public Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`) — Public Supabase anon/publishable key only
   - `VITE_WHATSAPP_ORDER_ENABLED` — `true` or `false`
   - `VITE_WHATSAPP_ORDER_PATH` — Order endpoint path (default `/api/whatsapp/orders`)

> **Security rule:** Never place Supabase `service_role` keys, admin passwords, database URLs, or Android `.jks` / `.keystore` credentials in `.env.example`, `VITE_*` variables, or source code.

---

## 9. Installing Capacitor & Android Dependencies (If Required)

Capacitor packages (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, and plugins `@capacitor/app`, `@capacitor/browser`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/splash-screen`, `@capacitor/status-bar`) are already listed in `package.json` and installed by `npm install`.

If you ever need to re-sync native plugins or inspect Capacitor configuration after installing dependencies:

```powershell
npx cap sync android
npx cap ls android
```

To open the native Android project directly in Android Studio (after `npm install` and `npm run cap:sync`):

```powershell
npx cap open android
```

Gradle (`android/gradlew.bat`, wrapper version `9.8.2`) automatically downloads required Maven/AndroidX/Cordova plugin dependencies on the first Gradle run.
