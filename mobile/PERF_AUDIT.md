# TAITON Mobile Performance Audit & Optimization Plan (Phase A)

- **Repository:** `C:\Users\neera\.gemini\antigravity\scratch\Taiton-android-app`
- **Current Branch (untouched):** `android-app-development` (`99` pre-existing working-tree entries preserved verbatim)
- **Target Android Package:** `com.taiton.hardware` (`minSdkVersion = 26` / Android 8.0 Oreo, `compileSdkVersion = 37`, Capacitor 9)
- **Raw Baseline Telemetry:** [`PERF_BASELINE.json`](./PERF_BASELINE.json)
- **Phase A Gate:** Read-only audit + baseline capture complete. **Zero source, config, asset, or Git branch changes have been made.**

---

## 1. Environment & Device-Lab Status

| Profile / Device | Status at Baseline Time | Parameters Used / Observed |
|---|---|---|
| **1x Mobile Reference** | Measured (Chromium CDP) | `390x844`, DPR `3`, `1x` CPU, `deviceMemory=8`, `cores=8` |
| **4x Low-End Android Gate** | Measured (Chromium CDP) | `360x800` (`720x1600` physical px), DPR `2`, `4x` CPU throttle, `deviceMemory=2`, `cores=4` (`data-taiton-tier="low"`) |
| **6x Low-End Stress Profile** | Measured (Chromium CDP) | `360x800` (`720x1600` physical px), DPR `2`, `6x` CPU throttle, `deviceMemory=2`, `cores=2` (`data-taiton-tier="low"`) |
| **Local AVD (`Medium_Phone_API_37.0`)** | Present, not booted | Detected under `%USERPROFILE%\.android\avd`; deferred to Phase B/I WebView trace checks |
| **Physical Phones (2 GB Android 8–10, Mid-Range, POCO F7)** | **Disconnected** | `adb devices -l` reported `0` attached devices during Phase A |

> **Measurement Note:** Baseline traces were captured via Chromium DevTools Protocol against the existing production `dist/` bundle served over `vite preview` (`http://127.0.0.1:4173/Taiton-web-media/`). Authenticated flows used an offline local Supabase session token (`navigator.onLine = false` + valid-shape JWT in `localStorage`) so `Home`, `Shop`, `Profile`, `ProductDetail`, `MediaDetailModal`, and `TaitonValmoraReveal` executed real runtime code without hitting external networks. Real Android WebView / Vulkan GPU (`DrawFn_DrawVk`, `WaitSyncToken`, PSS memory) verification will run on the AVD and physical devices once connected.

---

## 2. Baseline Telemetry Summary (from `PERF_BASELINE.json`)

| Metric / Flow | 1x Reference (`390x844`) | 4x Low-End Gate (`720x1600`, 2GB) | 6x Stress (`720x1600`, 2GB) | Target Gate (Post-Opt on 4x/Low-End) |
|---|---:|---:|---:|---|
| **Cold Login Boot — FCP / Load** | `164 ms` / `219.7 ms` | `268 ms` / `495 ms` | `212 ms` / `396.8 ms` | `< 400 ms` FCP |
| **Cold Login Boot — Long Tasks** | `1` (`58 ms`) | `2` (`472 ms` total, `269 ms` max) | `3` (`539 ms` total, `327 ms` max) | `0` long tasks (>50ms) |
| **Cold Login Boot — Initial Transfer** | `636.2 KB` JS, `95.6 KB` Fonts | `636.2 KB` JS, `95.6 KB` Fonts | `636.2 KB` JS, `95.6 KB` Fonts | `< 220 KB` critical JS |
| **Cold Home Boot — FCP / Long Tasks** | `144 ms` / `1` (`260 ms`) | `136 ms` / **`5` (`1,514 ms`, max `1,086 ms`)** | `140 ms` / **`8` (`2,442 ms`, max `1,754 ms`)** | `0` long tasks > 50ms |
| **Cold Home Boot — Script / Layout** | `253 ms` / `226 ms` | `713 ms` / `707 ms` | `1,170 ms` / `929 ms` | `< 150 ms` Script & Layout |
| **Cold Home Boot — Media Transfer / DOM** | `10,478.7 KB` / `2,003` nodes | `10,478.7 KB` / `2,003` nodes | `10,478.7 KB` / `2,003` nodes | `< 2.5 MB` boot media / `< 900` initial DOM nodes |
| **Home Vertical Scroll — Avg FPS / Max Frame** | **`21.1 FPS`** / `300 ms` (`p95 250.5 ms`) | **`30.2 FPS`** / `216.6 ms` (`p95 133.6 ms`) | **`18.6 FPS`** / `300 ms` (`p95 200 ms`) | `>= 55–60 FPS`, `p95 <= 16.7 ms` |
| **Home Scroll — Style Recalc / Long Tasks** | `110 ms` / `0` | **`555 ms` style recalc** / `2` (`224 ms`) | **`564 ms` style recalc** / `9` (`790 ms`) | `< 40 ms` style recalc, `0` long tasks |
| **Tab Switches (Home -> Shop -> Profile)** | `42.2 FPS` / `449.9 ms` max (`1` LT) | **`40.4 FPS`** / `300 ms` max (`4` LT = `400 ms`) | **`27.6 FPS`** / `299.9 ms` max (`5` LT = `715 ms`) | `>= 55–60 FPS`, `0` long tasks |
| **Tab Switches — Style Recalc / DOM End** | `213 ms` / `2,931` nodes | **`638 ms`** / `2,911` nodes | **`521 ms`** / `2,912` nodes | `< 50 ms` style recalc, unmount/park inactive tabs |
| **Product Detail Open/Close** | `57.0 FPS` / `83.4 ms` max | `50.0 FPS` / `233.3 ms` max (`4` LT = `372 ms`) | `33.3 FPS` / `499.9 ms` max (`6` LT = `823 ms`) | `>= 58 FPS`, `0` long tasks |
| **Product Detail — Style Recalc / DOM End** | `267 ms` / `3,132` nodes | **`995 ms` style recalc** / `3,122` nodes | **`1,092 ms` style recalc** / `3,120` nodes | `< 50 ms` style recalc, `< 1,200` DOM nodes |
| **Video Modal Open/Close** | `59.6 FPS` / `33.3 ms` max | `48.7 FPS` / `150.1 ms` max (`2` LT = `271 ms`) | `41.4 FPS` / `366.6 ms` max (`2` LT = `501 ms`) | `>= 58 FPS`, `0` long tasks |
| **Valmora 3D Reveal Mount** | **`9.7 FPS`** / **`1,916.4 ms` max** | **`8.2 FPS`** / **`2,466.4 ms` max** | **`6.5 FPS`** / **`3,499.6 ms` max** | `>= 55–60 FPS`, `< 100 ms` handoff stall |
| **Valmora Reveal — Script Long Task** | **`1,931 ms`** (`1,955 ms` script) | **`2,487 ms`** (`2,522 ms` script) | **`3,496 ms`** (`3,636 ms` script) | `< 35 ms` mount burst (prewarmed shader/IBL) |
| **Peak Observed DOM Nodes / Heap** | `3,523` nodes / `15.3 MB` JS heap | `3,513` nodes / `14.4 MB` JS heap | `3,510` nodes / `14.28 MB` JS heap | `< 1,200` live DOM nodes |

*(Note: During automated `tab_switches`, clicking `Profile` mounted `CustomerProfileScreen` at `z-[94]` over `MobileBottomNav` (`z-[90]`), causing the subsequent `"Home"` button selector check to return `home: false`. Similarly, `video_modal_open_close` left `closed: false` due to selector mismatch on the modal close control.)*

---

## 3. Root Causes Mapped to User-Reported Symptoms

1. **Slow Cold Start & Blank "Glass Door Fittings" Card:**
   - `src/main.tsx:3-13` synchronously imports **11** `@fontsource` weight CSS files (`inter` 4 weights + `manrope` 3 weights + `jetbrains-mono` 4 weights), blocking critical-path style/font evaluation (`95.6–166.4 KB` fonts loaded upfront).
   - `dist/index.html:16-21` module-preloads `index` (`733.3 KB` minified), `vendor-react` (`242.9 KB`), `vendor-motion` (`186.7 KB`), and `catalog-data` (`203.6 KB`, built from `src/data/catalogueImports.ts:24-27` eager `import.meta.glob('../assets/catalogue/*.webp', { eager: true })` + `161 KB` `catalogueManifest.json`), producing `1,514 ms` (`4x`) to `2,442 ms` (`6x`) of cold-boot long tasks.
   - `TaitonHomepage.tsx:900-940` delays below-fold mounts (`60ms`/`180ms`) and pre-decodes images (`750ms`/`1050ms`) on arbitrary timers rather than frame/intersection scheduling, while `public/videos/hero-banner.mp4` (`9.73 MB`) immediately competes for I/O and video decoder bandwidth (`10,478.7 KB` media transfer on boot).
   - `TaitonAuthPlugin.java:88-146` runs synchronous `AndroidKeyStore` + `AES/GCM` crypto in `getAuthState` / `saveSession` on the Capacitor plugin thread; `StartupSplash.tsx:128-129` reads `getBoundingClientRect()` twice synchronously on mount.

2. **Tab-Switch Overlap / Ghosting (`Home ⇄ Shop ⇄ Profile`):**
   - `TaitonHomepage.tsx:2040-2053` swaps Home (`opacity-100` vs `hidden`) on the same state flip where `TaitonHomepage.tsx:3217-3259` animates `mobile-shop-stage` (`fixed inset-x-0 top-0 z-40`) between `{ opacity: 1 }` and `{ opacity: 0, x: '14%', scale: 0.97 }` over `340ms`. During those `340ms`, **both** Home and translucent fading Shop paint simultaneously on top of each other (`2,911–2,931` DOM nodes, `638 ms` style recalc on `4x`).
   - Opening `Profile` mounts `CustomerProfileScreen.tsx:109-133` as an `AnimatePresence` portal (`z-[94]`, `opacity` + `y` + `scale`) with `backdrop-blur-xl` / heavy shadows stacked directly above already-mounted `Home` + `Shop` blurred layers.
   - Once opened, `ShopDiscoveryScreen` stays mounted permanently (`hasOpenedShop`, `TaitonHomepage.tsx:3216-3228`), adding ~`1,000+` DOM nodes and multiplying every global `recalcStyle` (`995 ms` on `ProductDetail` open/close at `4x`).

3. **Login / Google OAuth -> Valmora 3D Reveal -> Home Stall (`2.49s–3.50s` Main-Thread Freeze):**
   - `TaitonValmoraReveal.tsx:43-106` constructs a brand-new `THREE.WebGLRenderer`, runs synchronous `PMREMGenerator.fromScene(...)` cubemap/IBL synthesis, uploads WebP textures, and compiles PBR shaders all on the mount frame — directly measured as **`1,931 ms` (`1x`), `2,487 ms` (`4x`), and `3,496 ms` (`6x`) single long tasks** (`8.2 FPS` -> `6.5 FPS`).

4. **Home Scroll Stuttering (`18.6–30.2 FPS`) & Late Sections:**
   - **105** `backdrop-blur`/`backdrop-filter` usages + **108** `filter: blur(...)` usages + **151** `box-shadow`/`drop-shadow` usages (`src/styles/index.css` accounts for `21` + `18` + `27` alone). On Android WebView (Vulkan Skia), each active `backdrop-filter` triggers an offscreen render-target pass + readback every scrolling frame (`WaitSyncToken` / `DoEndRasterCHROMIUM`).
   - `src/styles/index.css:760-797` animates **`box-shadow`** continuously on `.taiton-journey-cta` (`3.2s infinite`) alongside stacked `filter: drop-shadow(...) drop-shadow(...)` on `.taiton-emblem-3d`.
   - `AuroraSearchWrapper.tsx:85-100` runs `<BorderBeam>` colorful hue/bloom shader CSS even alongside scroll interactions.
   - **37** uncoordinated `requestAnimationFrame` loops + **27** DOM layout reads (`getBoundingClientRect` inside `smoothScrollMotion.ts`, `verticalScrollEngine.ts`, `TaitonHomepage.tsx`, `StartupSplash.tsx`).
   - `MobileStreamingCatalog.tsx:50-80` creates sequential offscreen `<video>` elements via `captureVideoPosterFrame` (`45ms` apart after `650ms`), waking the Android hardware video decoder pool while Home scrolls.

5. **Data, Storage, Bundle & Android Native Packaging Gaps:**
   - **66** synchronous `localStorage.getItem/setItem` + `JSON.parse/stringify` calls on the main thread (`taitonAuthBridge.ts:17`, `remoteSyncEngine.ts:8`, `localPersistenceAdapter.ts:8`, `shopEnquiryStore.ts:4`, etc.).
   - `TaitonHomepage.tsx:1086` starts `startCatalogAutoSync(30_000)` (`setInterval`) unconditionally; `ShopDiscoveryScreen.tsx:567-585` runs `filterAndRankProducts` + deduping on the main thread.
   - `BucketScreen.tsx` is statically imported by `ProductDetailScreen.tsx`, `CustomerProfileScreen.tsx`, and `ShopDiscoveryScreen.tsx`, pulling bucket/truck/WhatsApp UI eagerly instead of lazy-loading on open.
   - `android/app/build.gradle:25-30` enables `minifyEnabled true` but omits `shrinkResources true`, ABI splits (`armeabi-v7a`, `arm64-v8a`), and `androidx.profileinstaller`; `MainActivity.java` lacks `setOffscreenPreRaster(true)` (on Android API 26+) and `onRenderProcessGone` crash/eviction recovery on 2 GB RAM devices.

---

## 4. Hotspot Audit Table

| # | Hotspot | File : Line | Category | Observed Cost / Mechanism | Proposed Fix | Phase | Risk |
|---|---|---|---|---|---|---|---|
| 1 | Dedicated WebGL + synchronous `PMREMGenerator` IBL on mount | `src/components/TaitonValmoraReveal.tsx:43-106` | 3D / Shader / GC | **`2,487 ms` (`4x`) / `3,496 ms` (`6x`) blocking long task**, `8.2 FPS` drop after login | Pre-bake compact equirectangular / cubemap DataTexture IBL (skip runtime `PMREMGenerator.fromScene`); pre-compile shaders idle while user is on `LoginScreen`; dispose geometry/materials/renderer cleanly on exit | D | Medium |
| 2 | 105 `backdrop-blur`, 108 `blur-*`, 151 `shadow` usages across hot scroll paths | `src/styles/index.css:1-814`, `TaitonHomepage.tsx`, `ShopDiscoveryScreen.tsx`, `ProductDetailScreen.tsx`, `MobileBottomNav.tsx`, `CustomerProfileScreen.tsx` | GPU / Overdraw | Vulkan Skia offscreen render-target passes & readbacks every frame on `720x1600` (`555–995 ms` style recalc / composite stalls) | Keep crisp glass look via pre-baked static blurred underlay/gradient PNG+CSS backdrop layers or single compositor-cached shell; strictly preserve `8px` Shop sticky header blur & desktop quality; restrict live `backdrop-filter` to non-scrolling stationary chrome on low-tier | E | Medium |
| 3 | Infinite animated `box-shadow` & stacked `drop-shadow` filters | `src/styles/index.css:760-797` (`.taiton-journey-cta`, `.taiton-emblem-3d`), `AuroraSearchWrapper.tsx:85-100` | CSS Paint / Compositor | Forces main-thread/GPU shadow re-rasterization every frame during Home scroll | Replace animated `box-shadow` keyframes with compositor-only opacity/transform halo pseudo-element; pause `BorderBeam` & emblem glow cleanly during scroll/offscreen | E | Low |
| 4 | Tab transition double-paint & translucent ghosting | `TaitonHomepage.tsx:2040-2053`, `3217-3259`; `CustomerProfileScreen.tsx:109-133` | Layout / Compositor | Home (`opacity-100`) and Shop (`fixed z-40 opacity 1->0`) both paint + blur for `340ms`; `Profile` overlays `z-[94]` on top (`638 ms` recalc) | Opaque slide container background matching `#EAF6FF` glass surface so underlying Home layer hides via `content-visibility: hidden` / `display: none` during settle; unmount/dehydrate Shop offscreen list when inactive > keep lightweight shell | C / F | Medium |
| 5 | 11 eager `@fontsource` weights + `733 KB` `index.js` + `204 KB` preloaded `catalog-data` | `src/main.tsx:3-13`, `src/data/catalogueImports.ts:24-27`, `dist/index.html:16-21`, `vite.config.ts:18-33` | Cold Start / Bundle | `636 KB` JS + `95–166 KB` fonts parsed before FCP/TTI; `Import.meta.glob(..., { eager: true })` pulls 600+ paths upfront | Trim `@fontsource` to actually used weights (`400,500,600,700` Inter/Manrope + Mono `400,600`), swap to `font-display: swap`; convert `catalogueImports.ts` to lazy chunk map/JSON index; lazy-load `BucketScreen`, `LoginScreen`, `MediaDetailModal` cleanly | B | Low |
| 6 | Unbounded live DOM (`2,003` -> `3,523` nodes) & missing offscreen containment | `ShopDiscoveryScreen.tsx:567-585`, `TaitonHomepage.tsx` | DOM / Style Recalc | Every theme/scroll/modal toggle triggers **`555–1,092 ms`** style recalculation across 3,100+ nodes | Apply `content-visibility: auto; contain-intrinsic-size` to below-fold sections & feed cards; virtualize/window Shop feed >20 cards; release inactive tab heavy DOM | F | Low |
| 7 | `9.73 MB` `hero-banner.mp4` + runtime `<video>` frame capture on Home | `public/videos/hero-banner.mp4`, `TaitonHomepage.tsx`, `MobileStreamingCatalog.tsx:50-80` | Media / Decoder | `10.48 MB` media transfer on boot + hardware video decoder contention from `captureVideoPosterFrame` | Use pre-generated `.webp` poster thumbnails for all catalog cards (eliminating runtime `<video>` poster decode on scroll); fast-start H.264 / bitrate-capped mobile hero variant (`<2.5 MB`) + pause hero `<video>` immediately when Home is hidden/scrolled past | G | Medium |
| 8 | 37 uncoordinated `rAF` loops + 27 sync layout reads (`getBoundingClientRect`) | `src/utils/smoothScrollMotion.ts`, `verticalScrollEngine.ts`, `GlassyCoverflowCarousel.tsx`, `StartupSplash.tsx:128-129`, `TaitonHomepage.tsx` | JS / Reflow | Forced synchronous layout interleaved with style writes inside scroll/boot loops (`21.1–30.2 FPS` scroll) | Consolidate scroll/deck frame ticks into one central read-then-write frame scheduler; cache layout measurements behind `ResizeObserver`; pause Coverflow/reveal rAFs immediately when offscreen | C | Medium |
| 9 | 66 synchronous `localStorage` JSON reads/writes + `30s` unconditional polling | `localPersistenceAdapter.ts:78-105`, `remoteSyncEngine.ts:48-89`, `TaitonHomepage.tsx:1086`, `ShopDiscoveryScreen.tsx:567-585` | Storage / Main Thread | Synchronous JSON stringify/parse stalls + unbounded polling timer even in background | In-memory write-through cache + debounced async IndexedDB / Capacitor `Filesystem` persistence (`requestIdleCallback`); gate `startCatalogAutoSync` on `visibilityState === 'visible'` & online; move `filterAndRankProducts` indexing to Web Worker / pre-built trie | H | Low |
| 10 | Static `BucketScreen` imports & heavy secondary modals | `ProductDetailScreen.tsx`, `CustomerProfileScreen.tsx`, `ShopDiscoveryScreen.tsx` | Code Splitting | Duplicates/retains Bucket/Truck/WhatsApp chunks on initial bundle graph | `React.lazy(() => import('./BucketScreen'))` with shared chunk and warm-on-idle (`warmBucketAssets`) | B | Low |
| 11 | Android plugin synchronous keystore crypto & missing WebView/Gradle flags | `TaitonAuthPlugin.java:88-146`, `MainActivity.java:1-138`, `android/app/build.gradle:25-30` | Native Android | Sync `AES/GCM` keystore calls during auth init; larger APK without resource shrinking/ABI splits; no `onRenderProcessGone` handler | Move `TaitonAuthPlugin` crypto to `ExecutorService`; add `shrinkResources true`, ABI splits (`arm64-v8a`, `armeabi-v7a`), `androidx.profileinstaller`, `WebViewClient.onRenderProcessGone` recovery & safe `setOffscreenPreRaster` | I | Low |

---

## 5. Visual Contract (Pixel & Behavior Preservation Invariants)

The following visual, typographic, interactive, and data behaviors are **locked** across every optimization phase:

1. **Brand Identity, Copy & Data:**
   - All TAITON copy, SKUs, categories, `catalogueManifest.json`, `catalogSeed.ts`, Supabase project/OAuth flows, WhatsApp/inquiry logic, and brand assets remain 100% unchanged.
   - `SHOWROOM_ENABLED = false` remains intact unless explicitly toggled in future work.
2. **Typography & Colors:**
   - **Inter** (`400, 500, 600, 700`) for body/prices/specs/buttons/nav/inputs; **Manrope** (`500, 600, 700`) for headings/hero/section titles; existing jetbrains-mono labels; exact TAITON palette (`#14367D`, `#0B4F91`, `#39BDF5`, `#87CEEB`, `#EAF6FF`, `#172B3A`, `#FFFFFF`).
3. **Startup Splash & Reveal Sequences:**
   - Native Android splash -> identical white `StartupSplash` TAITON logo -> smooth `SplashToHomeTransition` FLIP-aligned logo travel into the Home header (zero black flash, zero WebGL showroom init text).
   - Post-login `TaitonValmoraReveal`: centered TAITON 3D metallic logo + velvet blue/silver cloth; **stationary until manual user swipe**; bidirectional bottom-to-top / top-to-bottom finger tracking prior to `REVEAL_COMPLETE`; one-way forward transition to Home afterwards.
4. **Home Screen & Carousels:**
   - Full-bleed Hero video with centered CTA & mobile fallback poster `hero-poster-mobile.jpg` framing intact.
   - `#gallery-intro` glass section + interactive 3D-feel `GlassyCoverflowCarousel` perspective, card depth, reflections, and touch spring feel intact (desktop `backdrop-blur-[4px]` untouched; Android glass look identical).
   - `MobileStreamingCatalog` category shelves (`240px` `taiton-crystal-card` video cards) preserve alignment, crisp play badge overlay, horizontal swipe momentum, and `MediaDetailModal` expansion.
   - `EN / DIN Tested`, `Custom Finishes`, `CAD & Spec Desk` strip on `ProductDetailScreen` preserved completely.
5. **Navigation & Overlays:**
   - `MobileBottomNav` (`Home`, `TAITON`, `Shop`, `Profile`, `Contact Us` / `Downloads`) keeps exact fluid moving blue/cyan indicator curve (`NAV_FLUID_CARRIER_SPRING`), dome highlight, colors, icons, and dimensions.
   - `AndroidDynamicIslandSearch` + `VoiceMicButton` + `VoiceSearchSiriOverlay` expansion, Aurora `BorderBeam`, and voice wave visuals preserved cleanly when idle.
   - `ShopDiscoveryScreen` sticky header blur (`8px` on Android), 20-card initial feed + category chips + `ProductDetailScreen` share/like/top-right Bucket alignment.
6. **Bucket & Contact Workflows:**
   - `BucketScreen` `- 01 +` controls, `Selected Items` + `Total Qty` footer positioned `+5px` above Android nav, miniature Tata Ace `TruckSlideConfirmSlider` (transparent handle without rectangular plate, spinning wheels, pulsing `>>>`, threshold `0.86` with spring-back).
   - `Contact to CAD Team` (`DIRECT SPECIFICATION REQUEST`, `Your Name / Firm Name`, `Mobile Number` 10-digit check, attachments) & `Contact For Your Queries` (`PROJECT & ARCHITECTURAL INQUIRY`) unchanged.

---

## 6. Phased Optimization Plan & Risks

- **Pre-Step (upon approval):** Preserve existing working tree cleanly or branch `perf/butter-smooth` from `android-app-development` without losing the 99 baseline edits; add dev-only FPS / long-task HUD + capture baseline & golden screenshots (`Login`, `Valmora Reveal`, `Home Top`, `Home Gallery`, `Shop`, `Product Detail`, `Bucket`, `Profile`, `Contact`) for visual regression diffing (`< 0.5%` threshold).
- **Phase B — Bundle, Font & Lazy-Route Hygiene:** Trim unused font weights + async CSS strategy; convert eager `catalogueImports.ts` glob to lazy chunk resolution; lazy-load `BucketScreen`, secondary modals, and audio/Three chunks strictly on demand. *Risk:* brief Suspense fallback flash on first open -> mitigated with `< 16ms` idle prefetch after Home settles.
- **Phase C — Frame-Budget Scheduler & Animation Unification:** Replace scattered scroll `rAF`s and layout reads (`smoothScrollMotion`, `verticalScrollEngine`, `TaitonHomepage`) with a single `requestAnimationFrame` read-before-write batcher + `ResizeObserver` cache; throttle/pause offscreen Coverflow and decorative beams. *Risk:* subtle delta in scroll momentum feel -> verified against golden curve tests.
- **Phase D — WebGL / Valmora 3D Reveal Optimization:** Eliminate runtime `PMREMGenerator` sync stall (`2.5–3.5s` freeze) via compact pre-baked environment map + shader warm-up while `LoginScreen` is idle + strict WebGL resource disposal on reveal completion. *Risk:* specular reflection brightness drift -> side-by-side screenshot parity check against baseline `Valmora` golden.
- **Phase E — Overdraw, Backdrop-Blur & Paint Elimination:** Convert infinite animating `box-shadow` / `drop-shadow` layers to compositor-only transforms/opacity; optimize nested scrolling blur surfaces for low-tier Android WebView while keeping visual parity & idle glass chrome crisp. *Risk:* glass contrast variance -> inspected via pixel-diff golden suite.
- **Phase F — Layout, List Virtualization & Clean Tab Switching:** Eliminate the `340ms` translucent Home+Shop cross-fade overlap (`TaitonHomepage.tsx:3217-3259`) and `Profile` underlying paint stack; add `content-visibility: auto` on below-fold sections and windowing for >20 Shop items. *Risk:* flash during fast back-swipe -> guarded by synchronous opaque surface match (`#EAF6FF`).
- **Phase G — Media, Images & Video Decoder Budgeting:** Pre-bake static `.webp` posters (zero `<video>` frame extraction on Home scroll); ensure only active viewport `<video>` decodes (`hero-banner` paused offscreen/hidden); serve mobile-appropriate hero bitrate without visible degradation. *Risk:* higher disk size vs runtime memory -> keep small compressed WebP thumbnails (`~15–25 KB`).
- **Phase H — Storage, Sync & Worker Offloading:** Replace synchronous `localStorage` JSON hotspots with in-memory cache + debounced async IDB/Filesystem persistence; pause 30s auto-sync timer when hidden; offload Shop search/rank indexing off critical frame work. *Risk:* sudden kill data loss -> synchronous flush on `visibilitychange === 'hidden'` & `appStateChange`.
- **Phase I — Capacitor 9 / Android Native & Gradle Tuning:** Async `ExecutorService` for `TaitonAuthPlugin` keystore crypto; `shrinkResources true` + ABI splits (`arm64-v8a`, `armeabi-v7a`) + `profileinstaller`; `MainActivity` `onRenderProcessGone` handler. *Risk:* ProGuard stripping reflection -> keep/verify existing ProGuard rules and release/debug APK smoke test on AVD + phone.
- **Phase J — Multi-Tier Re-Measurement & Report:** Re-run the identical CDP suite (`1x`, `4x 720x1600 2GB`, `6x 720x1600 2GB`) + Android AVD + physical phone ADB traces (once attached), verify golden screenshot parity (`< 0.5%`), and publish `PERF_REPORT.md` & updated `PERF_BASELINE.json`.

---

## 7. Next Action Required from User

1. Review the **Hotspot Audit**, **Visual Contract**, and **Phased Plan** above.
2. Confirm approval to begin **Branch setup (`perf/butter-smooth`), dev instrumentation + golden tests, and Phase B–I execution**.
3. *(Optional, needed before real-phone Phase A/J sign-off)* Connect the POCO F7, mid-range phone, and/or 2 GB Android 8–10 device via USB ADB if hardware device traces should complement the AVD + `4x`/`6x` CDP suite.
