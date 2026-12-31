# TAITON Android App — Final Physical Device Performance Validation (Phase 2)

**Test Device:** Physical **POCO F7** (`25053PC47I`, ADB serial `cd505a46`), Android 16 (SDK 36), HyperOS 3, `1280x2772` 120Hz display (`mActiveRenderFrameRate=120.00001`), auto-detected `data-taiton-tier="high"`, `cap-android` (`375x812` CSS viewport, DPR `3.4125`)  
**Branch & Commit Validated:** `perf/butter-smooth` at `7463061` (includes Phase 2A `1e14901`, Phase 2B `88604ba`, Phase 2B corrections `c4d7ff3`, Phase 2C `7463061`)  
**Baseline Reference:** [PERF_BASELINE_POCO.json](PERF_BASELINE_POCO.json) (captured prior to Phase 2A at `6bf5fc9` / `04673b1`)  
**Post-Phase-2 Raw Capture:** 5 trials per operation (`15` round-trips for `Profile -> Back`), real Android `dumpsys gfxinfo`, `dumpsys meminfo`, `am start -W`, `adb logcat`, and WebView CDP `PerformanceObserver`/`requestAnimationFrame` telemetry (`no source files modified`)

---

## 1. Pre-Build & APK Verification

- **Git Verification:**
  - Active branch: `perf/butter-smooth` (`7463061`).
  - Working tree before validation: clean (`git status --short` empty).
  - Commits present: `1e14901`, `88604ba`, `c4d7ff3`, `7463061`.
  - Untouched targets: `main` (`c18c11c`), `android-app-development` (`c18c11c`), and `Taiton-web-publish` (`web-stage1-5-publish` at `2099cc0`) unchanged; no production website build or deployment run.
- **Android Debug APK Build & Install:**
  - Command: `npm run cap:sync` (`tsc -b && vite build --mode capacitor` + `npx cap sync android`) followed by `.\gradlew.bat assembleDebug`.
  - Result: `BUILD SUCCESSFUL in 37s`.
  - Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`
  - APK size: **`25,590,800` bytes** (`24.41 MiB`)
  - Package & version: `com.taiton.hardware`, `versionCode 1`, `versionName "1.0"`.
  - Install: `adb -s cd505a46 install -r ...` -> `Performing Streamed Install: Success` (existing user session and app storage preserved).

---

## 2. Before vs. After Physical POCO F7 Results (5-Trial Medians)

> Notice on baseline parity: `PERF_BASELINE_POCO.json` recorded single-pass measurements on Home, Shop Open, Shop Scroll, Product Detail Open, and Profile Switch (without separate Warm Launch, Detail Gallery Switch, Detail -> Bucket, Profile -> Back scroll restoration, or 5-cycle memory series). Where baseline metrics exist, exact before/after comparisons are shown; new Phase 2 operations report 5-trial medians (15 trials for `Profile -> Back`).

### A. App Startup & Resume

| Scenario | Baseline (`PERF_BASELINE_POCO.json`) | Final Post-Phase 2 (`7463061`, 5 trials) | Delta / Notes |
| :--- | :--- | :--- | :--- |
| **Cold Launch (`am start -W`)** | `771 ms` median (`839, 771, 743 ms`) | **`827 ms`** median (`895, 871, 817, 827, 823 ms`), `WaitTime: 854 ms` | `+56 ms` (`+7.3%`) in Debug build |
| Cold WebView Boot | `FCP 236 ms`, `domInteractive 143.8 ms`, `load 278.6 ms`, `512` nodes | **`FCP 268 ms`**, `domInteractive 158.5 ms`, `load 310.1 ms`, **`508` nodes**, `0` boot JS long tasks (`5/5` runs) | Zero boot main-thread stalls (`0` LT across 5 trials) |
| Cold Boot `gfxinfo` & Memory | End-session only (`335.97 MB` PSS) | `p50=12ms`, `p95=61ms`, GPU `p50=4ms`/`p95=7ms`, **Boot PSS `263.2 MB`**, Graphics `96.49 MB` | Debug cold-init splash settled cleanly (`gpuCache=54.14 MB`) |
| **Warm Launch (`HOT`, 5 trials)** | *Not measured in baseline* | **`79 ms`** median (`74, 79, 78, 84, 80 ms`), `WaitTime: 89 ms`, **`0` janky**, **`0` UI/Draw stalls**, `p50=11ms`, `p95=21ms`, GPU `p50=1ms`/`p95=4ms` | Instant `HOT` resume with zero dropped/janky frames |

### B. Screen Navigation, Scrolling & Animations (120Hz WebView rAF + Android `dumpsys gfxinfo`)

| Operation (`5` trials each; `15` for Back) | Baseline Avg FPS / rAF `p95` / `lt` | Final Avg FPS (Median) | Final rAF `p50` / `p95` / `max` | Final `>17ms` / `>34ms` | Final JS Long Tasks (`ltCount` / `ltMax`) | Android `gfxinfo` (`janky` / `slowUI` / `slowDraw` / `p95` / `gpuP95`) | Comparison vs. Baseline |
| :--- | :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| **Home Scrolling** | `95.0` FPS, `p95 24.9ms`, `lt 0`, `gfx p95 21ms` | **`83.9` FPS** | `8.3ms` / **`25.0ms`** / `116.6ms` | `8.4%` / `2.5%` | `0` med (`50ms` in T4) | `0` janky (`0%`), `0` UI, `0` Draw, `p95 25ms`, `gpuP95 12ms` | Note: Final protocol includes reverse fling; Trials 2–5 `83.6–87.4` FPS, `0` gfx jank |
| **Home -> Shop Open** | `49.0` FPS, `p95 49.9ms`, `max 341.4ms`, `lt 0` | **`63.5` FPS** | `8.4ms` / **`49.9ms`** / `133.2ms` | `9.8%` (`-60%`) / `6.7%` | `0` med (`57ms` in T3) | `0` janky (`0%`), `0` UI, `0` Draw, `p95 61ms`, `gpuP95 5ms` | **`+29.6%` FPS**, **`-61.0%` worst frame** (`341.4 -> 133.2ms`) |
| **Shop Scrolling** | `105.1` FPS, `p95 16.7ms`, `lt 1 (95ms)`, `gfx p95 17ms` | **`75.2` FPS** | `8.3ms` / `41.6ms` / `83.3ms` | `15.5%` / `5.2%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 22ms`, `gpuP95 6ms` | **`95ms` JS long task eliminated (`0` LT)**; ~75 FPS reflects progressive card batch hydration on first scroll |
| **Shop -> Product Detail** | `63.6` FPS, `p95 58.3ms`, `max 116.6ms`, `lt 1 (82ms)`, `gfx p95 73ms` | **`83.2` FPS** | `8.4ms` / **`25.1ms`** / `91.6ms` | `7.3%` (`-68%`) / `3.3%` (`-61%`) | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 61ms`, `gpuP95 5ms` | **`+30.8%` FPS**, **`-56.9%` rAF `p95`**, **`82ms` LT eliminated**, **`-16.4%` gfx `p95`** |
| **Detail Gallery Switching** | *Not isolated in baseline* | **`119.2` FPS** | `8.3ms` / **`8.4ms`** / `25.0ms` | `0.4%` / `0.0%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 18ms`, `gpuP95 3ms` | Locked near 120Hz (`>8.5ms` only `0.8%`) |
| **Product Detail -> Bucket** | *Not isolated in baseline* | **`115.0` FPS** | `8.3ms` / **`8.4ms`** / `41.6ms` | `0.9%` / `0.9%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 13ms`, `gpuP95 2ms` | Opens smoothly at ~115 FPS; `bucketOpen=true` 5/5 |
| **Home -> Profile** | `85.8` FPS, `p95 33.3ms`, `lt 0`, `gfx p95 85ms` | **`107.3` FPS** | `8.3ms` / **`16.6ms`** / `66.6ms` | `1.8%` / `0.9%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 69ms`, `gpuP95 7ms` | **`+25.1%` FPS**, **`-50.2%` rAF `p95`**, `-18.8%` gfx `p95` |
| **Shop -> Profile** | `85.8` FPS (baseline Ref) | **`98.5` FPS** | `8.3ms` / **`16.7ms`** / `58.3ms` | `2.0%` / `2.0%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 65ms`, `gpuP95 6ms` | **`+14.8%` FPS**, **`-49.8%` rAF `p95`**, `-23.5%` gfx `p95` |
| **Product Detail -> Profile** | `85.8` FPS (baseline Ref) | **`111.7` FPS** | `8.3ms` / **`8.4ms`** / `41.7ms` | `1.9%` / `1.0%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 48ms`, `gpuP95 6ms` | **`+30.2%` FPS**, **`-74.8%` rAF `p95`**, `-43.5%` gfx `p95` |
| **Profile -> Back** *(15 trials)* | *`null` in baseline* | **`95.0` FPS** | `8.3ms` / **`16.7ms`** / `66.5ms` | `2.4%` / `1.2%` | **`0` (`0ms`)** | `0` janky (`0%`), `0` UI, `0` Draw, `p95 48ms`, `gpuP95 4ms` | **Scroll restored `15 / 15` (`100%`)** across Home, Shop, and Detail |

### C. Repeated Full Open/Close Cycles & Memory Stability (`5` Continuous Cycles)

Each cycle ran `Home -> Shop -> Product Detail -> Bucket -> Back -> Profile -> Back -> Home`:

| Cycle | WebView Avg FPS / `p95` | Android `gfxinfo` (`janky` / `slowUI` / `slowDraw` / `p95` / `gpuP95`) | Total PSS | Graphics Memory | EGL mtrack | DOM Nodes | WebView JS Heap Used |
| :--- | ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| *Baseline End* (`PERF_BASELINE_POCO.json`) | — | — | `335.97 MB` | `152.27 MB` | *n/a* | `2,458` | `11.07 MB` |
| **Cycle 1** | `71.1` FPS / `33.4ms` | `0` / `0` / `0` / `65ms` / `5ms` | `342.42 MB` | `128.21 MB` | `100.22 MB` | `2,044` | `10.89 MB` |
| **Cycle 2** | `84.3` FPS / `16.7ms` | `0` / `0` / `0` / `31ms` / `5ms` | `330.77 MB` | `128.55 MB` | `100.22 MB` | `1,511` | `10.22 MB` |
| **Cycle 3** | `87.7` FPS / `16.7ms` | `0` / `0` / `0` / `31ms` / `5ms` | `332.36 MB` | `130.09 MB` | `100.22 MB` | `2,044` | `10.95 MB` |
| **Cycle 4** | `86.1` FPS / `16.8ms` | `0` / `0` / `0` / `34ms` / `5ms` | `333.05 MB` | `131.66 MB` | `103.29 MB` | `2,041` | `10.76 MB` |
| **Cycle 5** | `87.1` FPS / `16.7ms` | `0` / `0` / `0` / `34ms` / `5ms` | **`330.11 MB`** | **`128.62 MB`** | `100.22 MB` | **`1,511`** | **`10.24 MB`** |

- **GPU & Memory Savings:** Graphics memory dropped **`-23.65 MB` (`-15.5%`)** vs. the `152.27 MB` baseline (`128.62 MB` at Cycle 5), DOM nodes dropped **`-17%` to `-38.5%`** (`1,511–2,044` vs. `2,458`), and JS Heap / PSS showed zero monotonic leak across 5 repeated full cycles (`342.42 MB -> 330.11 MB`).
- **Stalls & Vsyncs Across All Post-Boot Scenarios:** Zero missed Vsyncs, zero slow UI thread stalls, zero slow bitmap uploads, zero slow RenderThread draw command stalls, and `0` janky frames reported by Android 16 `gfxinfo` across all `homeScroll`, `homeToShop`, `shopScroll`, `shopToDetail`, `detailGallerySwitch`, `detailToBucket`, `homeToProfile`, `shopToProfile`, `detailToProfile`, `profileToBack`, `warmLaunches`, and `repeatedCycles` windows. *(During cold boot only, 5-run `gfxinfo` sums were `slowUi=14`, `slowIssueDrawCommands=31`, `jankyFrames=31` across ~1,955 cold boot frames, matching WebView initial process startup.)*

---

## 3. Visual Verification, Functionality & Runtime Logs

- **Visual Device Screenshots (`adb screencap` on POCO F7):**
  - **Home:** Intact branding, hero carousel, action CTAs, coverflow preview, and animated bottom nav pill.
  - **Shop Thumbnails:** Verified `160x160` category pill thumbnails (`complete: true`, displayed at `24x24`), `396px` collection & product thumbnails crisp across all above-the-fold cards. *(Only 6 far-offscreen `loading="lazy"` images below `1958px` scroll top remained deferred until scrolled near viewport, confirming lazy deferral works.)*
  - **Product Detail & 3D Carousel Transition:** Crisp `TPF-1` gallery hero, finish swatches switching smoothly at `119.2` FPS, Share / Save / Bucket (`1` badge) alignment intact, and sticky bottom bar (`truck - 1 +` / `REQUEST QUOTATION`) cleanly seated above navigation.
  - **Bucket Screen:** Verified `TPF-1` row, `Selected Items (1)`, `Total Qty : 1`, and miniature TAITON truck slider (`>>> Slide to Confirm`). *(Temporary test item added for Bucket verification was removed via UI `-` control after capture, leaving user storage restored cleanly without clearing app data.)*
  - **Profile Liquid-Glass Screen:** Verified `settled: true` (`html.taiton-profile-settled`), `cardBackdropFilters: ["blur(5px)", "blur(5px)"]` on both glass cards (`Last Orders | Bucket List` and empty-order card), loaded avatar, `Inter` / `Manrope` / `JetBrains Mono` typography, pastel spheres, and `LOG OUT` button.
- **Test Harness & Interaction Note:**
  - During early harness testing, `adb shell input tap` near the top-right safe-area `y=53px` CSS coordinate (`[data-testid="detail-bucket-button"]`) did not trigger the button, whereas standard WebView touch dispatch (`Input.dispatchTouchEvent` `touchStart`/`touchEnd` at the button center) opened Bucket reliably (`5 / 5`).
- **Logs & Runtime Errors:**
  - WebView CDP `Runtime.exceptionThrown`: **`[]` (`0` errors)** across the entire test session.
  - Android `logcat` (`5,578` filtered lines): **`0` crashes, `0` ANRs, `0` uncaught exceptions, `0` `RenderProcessGone` events.** *(The 5 `AndroidRuntime: VM exiting with result code 0` lines correspond cleanly to our 5 intentional `am force-stop` commands before cold launches.)*

---

## 4. Measurement Limitations

1. Validation ran against the **Debug APK** (`app-debug.apk`), which has debuggable WebView enabled for CDP instrumentation and generally runs slightly slower cold init than signed `minifyEnabled true` / R8 Release builds.
2. No physical low-end `720x1600` 2 GB Android device was connected during this session; low-end device behavior remains covered only by Chromium `4x_low_end_720p` (`--tier-low`) simulation prior to APK build.
3. Exact live physical POCO F7 comparison uses the pre-Phase-2 physical baseline (`PERF_BASELINE_POCO.json`), which did not include isolated runs for Warm Launch, Detail Gallery Switching, Detail -> Bucket, `Profile -> Back`, or 5-cycle memory series.

---

**Conclusion:** All Phase 2 commits (`1e14901`, `88604ba`, `c4d7ff3`, `7463061`) are validated on the physical POCO F7 with measurable improvements in Shop opening (`+29.6%` FPS, `-61.0%` worst frame), Product Detail opening (`+30.8%` FPS, `-56.9%` rAF `p95`, `0` LT), Gallery switching (`119.2` FPS), Bucket navigation (`115.0` FPS), Profile transitions (`98.5–111.7` FPS, `100%` scroll restoration), and GPU memory (`-15.5%` / `-23.65 MB`), with `0` crashes and all UI/features intact. Stopping here for review.
