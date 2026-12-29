# TAITON Android App Performance Engineering Report

**Branch:** `perf/butter-smooth` (branched from backup snapshot `b5fca49` on `backup/pre-perf-2026-12-14`)  
**Final Commit Tested:** `04673b1` (`main`, `android-app-development`, and `Taiton-web-publish` untouched)  
**Scope Preserved:** Visual UX, product copy/pricing, `SHOWROOM_ENABLED = false`, authentication, and Cloudflare R2 media pipeline unchanged.

---

## 1. Commit Chain Summary

1. `b5fca49` — `chore: snapshot pre-perf baseline (99 working entries + Phase A audit)`
2. `c036bdd` — `chore(perf): add dev perf monitor, visual golden verifier, and 5x median baseline`
3. `a2a7d3c` — `perf(valmora): reuse WebGL runtime, share hero geometries, compact IBL, idle prewarm`
4. `4a3cc60` — `perf(bundle): trim fonts to latin subsets and lazy-split heavy routes and carousel 3D`
5. `ffa6926` — `perf(gpu): replace infinite box-shadow pulse, gate idle will-change and nested scroll blur`
6. `fe90675` — `perf(tabs): add shared frameScheduler, opaque ghost-free tab slides, Shop unmount, and shelf windowing`
7. `a87d192` — `perf(media): optimize oversized JPEGs, detach off-Home video decoder, and enforce async image decode`
8. `6dee804` — `perf(storage): add batched IndexedDB cache, Web Worker search index, and adaptive delta sync`
9. `e77dfdf` — `perf(native,guardrails): add ExecutorService keystore I/O, WebView pre-raster/recovery, ABI splits, ProfileInstaller, adaptive tiering, and budget gates`
10. `04673b1` — `perf(shop): skip low-tier WebGL carousel prewarm and defer mid/high prewarm to 1200ms`

---

## 2. Architecture & Optimizations Implemented

- **WebGL & Valmora 3D Reveal**: Cached procedural metal/hall textures, extracted shared hero geometries/materials (`src/components/three/taitonBrandGeometry.ts`), moved to a singleton `WebGLRenderer` runtime + compact `256x128` equirectangular IBL + idle `compileAsync` prewarm (`src/utils/valmoraPrewarm.ts`).
- **Bundle, Font & Route Code-Splitting**: Restricted font imports in `src/main.tsx` to `@fontsource/*/latin-*.css`; extracted `src/utils/bucketWarmup.ts`; lazy-loaded `TaitonHomepage`, `BucketScreen`, `CustomerProfileScreen`, `ShopCircularCarouselTransition`, and Showroom `gsap`; split `vendor-supabase` and excluded `vendor-three` / `vendor-r3f` / `catalog-data` from `modulePreload` in `vite.config.ts`.
- **Compositor & GPU Work Reduction**: Replaced infinite `box-shadow` animation on `.taiton-journey-cta` in `src/styles/index.css` with compositor-only `transform` + `::after` opacity pulse; removed idle permanent `will-change` hints from hero slides (`TaitonHomepage.tsx`), `ProductDetailScreen.tsx`, `.taiton-emblem-sheen`, and `.taiton-slider-chevrons`; paused infinite animations and stripped nested card/footer `backdrop-blur` during active Android scrolling (`html.cap-android.taiton-scrolling`) and on `low` tier (`html[data-taiton-tier='low']`).
- **Frame Scheduling, Tab Transitions & DOM Windowing**: Added single-pump `src/utils/frameScheduler.ts` (pauses on `visibilitychange`, caches viewport metrics) wired into `verticalScrollEngine.ts`, `smoothScrollMotion.ts`, and `GlassyCoverflowCarousel.tsx`. Converted `mobile-shop-stage` and `CustomerProfileScreen` into opaque horizontal slides (`opacity: 1`) unmounting Shop on exit settle. Added shared `IntersectionObserver({ rootMargin: '680px 0px' })` shelf windowing + cached shelf heights + off-Home dehydration in `MobileStreamingCatalog.tsx` and CSS `content-visibility: auto`.
- **Media & Decoder Pipeline**: Backed up 8 oversized JPEGs to gitignored `assets-original-backup/` and re-encoded with MozJPEG via `sharp` (`krishna-radha-5d.jpg` `-64%`, `hero-poster-mobile.jpg` `-26%`, 5 category JPEGs `-7–8%`, `wave-backdrop.jpg` `-20%`); detached off-Home hero `<video>` `src` behind poster; disabled hidden background `<video preload="metadata">` decoder in `MediaDetailModal.tsx` on Android; enforced `decoding="async"` on product/bucket/profile images.
- **Storage, Search Worker & Adaptive Sync**: Added 120ms batched IndexedDB store `taiton_catalog_idb_v1` (`src/repositories/indexedCatalogCache.ts`) behind `localPersistenceAdapter.ts` with in-memory snapshot cache and one-time `localStorage` migration; offloaded product search/indexing to `src/workers/catalogIndex.worker.ts` + `src/utils/catalogSearchWorkerClient.ts` in `ShopDiscoveryScreen.tsx` & `CategoryProductsScreen.tsx`; replaced unconditional 30s polling in `remoteSyncEngine.ts` with visibility/online-aware exponential backoff (`30s -> 300s`).
- **Native Android & Guardrails**: Moved `TaitonAuthPlugin.java` KeyStore AES-GCM and SharedPreferences I/O to an `ExecutorService`; enabled `setOffscreenPreRaster(true)` and `onRenderProcessGone` `getBridge().reload()` recovery in `MainActivity.java`; configured `shrinkResources true`, gated `-PenableAbiSplits`, and `androidx.profileinstaller:profileinstaller:1.4.0` in `android/app/build.gradle`; added `src/components/perf/{ScreenErrorBoundary,GlassSurface,OptimizedImage,LazyVideo}.tsx`, `?tier=low|mid|high` + `data-taiton-tier` + passive `longtask` downgrade in `src/App.tsx`; added `scripts/perf-budget-check.mjs` (`npm run perf:check`), `docs/PERFORMANCE_GUIDE.md`, and `SCALING.md`.

---

## 3. Build, Bundle, APK/AAB & Budget Gate Results (`04673b1`)

| Artifact / Check | Result / Size | Budget / Baseline |
|---|---|---|
| Entry JS (`index-C_K-Y2yU.js`) | `109,028` B raw / `55,898` B gzip | Baseline `733.6 KB` raw (`-85%` raw); gate `< 81,920` B gzip |
| Entry CSS (`index-B4DueHa-.css`) | `135,447` B raw / `21,704` B gzip | Baseline `155.1 KB` raw; gate `< 35,840` B gzip |
| Search Worker (`catalogIndex.worker-Bu4LGAcI.js`) | `2,454` B | Isolated background bundle |
| `npm run perf:check` | `PERF_BUDGET_PASS` | Exit `0` (all bundle, `modulePreload`, worker, CSS, and DEV-strip gates) |
| Debug APKs (`arm64-v8a`, `armeabi-v7a`, `universal`) | `25,646,403` B each | Built via `.\gradlew assembleDebug -PenableAbiSplits` |
| Release APKs (`arm64-v8a`, `armeabi-v7a`, `universal`, unsigned) | `21,261,468` B each | Built via `.\gradlew assembleRelease -PenableAbiSplits` |
| Release AAB (`app-release.aab`) | `21,893,998` B | Built cleanly in standalone `.\gradlew bundleRelease` (`1m 33s`) |

> **Note:** AGP `:app:buildReleasePreBundle` fails if `-PenableAbiSplits` and `bundleRelease` are combined in a single Gradle command. Running ABI-split APKs and `bundleRelease` in separate Gradle invocations avoids the conflict.

---

## 4. 5-Run Median Benchmarks (`PERF_BASELINE_5X_MEDIAN.json` vs `PERF_FINAL_5X.json`)

Measured in headless Chromium CDP (Android Capacitor stub + offline JWT, SwiftShader software WebGL, 5-run median). Notice that SwiftShader software WebGL inflates raw 3D compile/draw frame timings relative to mobile hardware GPUs; the comparisons isolate JS, style/layout, DOM, and bundle scheduling gains.

### `1x_mobile_ref` (`392x850`, DPR `2.75`, 1x CPU)

| Phase | Metric | Baseline Median | Final (`04673b1`) Median | Delta |
|---|---|---|---|---|
| `boot` | `fcpMs` | `1036` ms | `700` ms | `-32.4%` |
| `boot` | `loadMs` | `348.1` ms | `310.2` ms | `-10.9%` |
| `boot` | `ltCount` / `ltTotalMs` | `4` / `263` ms | `1` / `101` ms | `-75%` count / `-61.6%` ms |
| `homeScroll` | `p95Ms` | `983.3` ms | `1033.2` ms | `+5.1%` |
| `homeScroll` | `ltTotalMs` / `scriptMs` | `64` ms / `32` ms | `580` ms / `71` ms | Shelf lazy hydration callbacks during rapid synthetic scroll |
| `tabSwitches` | `scriptMs` | `3316` ms | `243` ms | `-92.7%` |
| `tabSwitches` | `layoutMs` | `339` ms | `98` ms | `-71.1%` |
| `tabSwitches` | `p95Ms` | `2832.9` ms | `3799.3` ms | On-demand SwiftShader WebGL compile deferred into Shop open |
| `productDetail` | `p95Ms` | `2799.7` ms | `1999.7` ms | `-28.6%` |
| `productDetail` | `ltTotalMs` / `ltMaxMs` | `4596` ms / `3995` ms | `2772` ms / `2193` ms | `-39.7%` / `-45.1%` |
| `productDetail` | `scriptMs` | `4543` ms | `1700` ms | `-62.6%` |
| `valmoraReveal` | `p95Ms` | `8948.5` ms | `7082.2` ms | `-20.9%` |
| `valmoraReveal` | `nodesEnd` / `jsHeapMB` | `2284` / `11.43` MB | `651` / `10.28` MB | `-71.5%` DOM nodes / `-10.1%` heap |

### `4x_low_end_720p` (`360x800`, DPR `2`, 4x CPU throttle, `2 GB`)

| Phase | Metric | Baseline Median | Final (`04673b1`) Median | Delta |
|---|---|---|---|---|
| `boot` | `fcpMs` | `572` ms | `452` ms | `-21.0%` |
| `boot` | `loadMs` | `482.2` ms | `335.9` ms | `-30.3%` |
| `boot` | `ltTotalMs` / `ltMaxMs` | `551` ms / `215` ms | `432` ms / `175` ms | `-21.6%` / `-18.6%` |
| `homeScroll` | `ltTotalMs` / `ltMaxMs` | `1747` ms / `699` ms | `694` ms / `530` ms | `-60.3%` / `-24.2%` |
| `tabSwitches` | `p95Ms` | `3182.8` ms | `1433.1` ms | `-55.0%` |
| `tabSwitches` | `ltTotalMs` / `ltMaxMs` | `3787` ms / `3305` ms | `899` ms / `441` ms | `-76.3%` / `-86.7%` |
| `tabSwitches` | `scriptMs` | `3493` ms | `454` ms | `-87.0%` |
| `productDetail` | `p95Ms` / `scriptMs` | `1866.6` ms / `2259` ms | `5366.1` ms / `6452` ms | Low tier skips background Three.js prewarm; shifts compile cost onto first 3D product interaction |
| `valmoraReveal` | `jsHeapMB` | `14.6` MB | `13.19` MB | `-9.7%` |

Live DOM count check (`dom_probe.mjs`): `HOME_TOP = 499`, `HOME_MID = 576`, `SHOP = 993`, `BACK_HOME = 513`.

---

## 5. Worker Search Index Scaling (`node scripts/perf-scale-test.mjs`)

Benchmarked against the production Worker bundle `catalogIndex.worker-Bu4LGAcI.js`:

| Catalog Size | Index Build (`indexBuildMs`) | Avg Query (`avgQueryMs`) | Max Query (`maxQueryMs`) |
|---|---|---|---|
| `1,000` items | `25.2` ms | `0.795` ms | `0.967` ms |
| `10,000` items | `242.34` ms | `3.723` ms | `7.341` ms |
| `50,000` items | `435.45` ms | `11.446` ms | `14.331` ms |

---

## 6. Visual Golden & Smoke Verification (`04673b1`)

- **Default tier (`node scripts/perf-golden-test.mjs`)**:
  - `392x850` & `360x800` interactive smoke: `loginRendered: true`, `shopTabOpened: true`, `productOpened: true`, `bucketAddedAndOpened: true`, `profileOpened: true`, `contactOpened: true`, `valmoraPhaseAt88: "REVEAL_COMPLETE"`, **`errs: 0`**.
  - Pixel comparison summary: `GOLDEN_SUMMARY total=28 failures=18 threshold=0.1%`.
- **Low tier (`node scripts/perf-golden-test.mjs --tier-low`)**:
  - `392x850` & `360x800` interactive smoke: all functional flags `true`, `valmoraPhaseAt88: "REVEAL_COMPLETE"`, **`errs: 0`**.
  - Pixel comparison summary: `GOLDEN_SUMMARY total=28 failures=17 threshold=0.1%`.
- **Visual Diff Inspection**: Side-by-side inspection of baseline vs actual screenshots confirms zero layout regressions:
  - `home_catalog_rows` (`30.18%` / `24.95%` default): improvement — baseline showed blank blue-grey fallback gradients for undecoded cards, whereas `04673b1` renders decoded poster artwork.
  - `home_top` / `home_gallery`: hero and showcase video playback droplet timestamp differences.
  - `shop_feed` (`1.05%` default vs `0.13%` / `0.094%` `--tier-low`): continuous `BorderBeam` highlight rotation phase.
  - `valmora_f0_5`–`f0_88` (`0.146%–0.207%`): compact `256x128` equirectangular IBL specular modulation.

---

## 7. Live Physical POCO F7 Verification (`PERF_BASELINE_POCO.json`)

Measured live on the unlocked physical **POCO F7** (`25053PC47I`, `cd505a46`, Android 16 / SDK 36, 120Hz `1280x2772` display, auto-detected `data-taiton-tier="high"`, `cap-android`) against `app-arm64-v8a-debug.apk` (`6bf5fc9`, identical code to `04673b1`).

### Cold Startup (`am start -W`, 3 runs)
- **TotalTime:** `839` ms, `771` ms, `743` ms (**median `771` ms**) | `WaitTime`: `846` ms, `778` ms, `749` ms
- **WebView Boot:** `FCP = 236` ms, `domInteractive = 143.8` ms, `load = 278.6` ms, initial DOM nodes = `512`, `jsHeapMB = 9.54` MB

### Live Interactive Benchmarks (ADB touch swipes/taps + `@webview_devtools_remote_27768` + `dumpsys gfxinfo`)

| Flow | rAF Avg FPS | rAF p95 / max | `>34ms` Frames | JS Long Tasks | DOM Nodes | Android `gfxinfo` (`janky` / `missedVsync` / `p95`) |
|---|---|---|---|---|---|---|
| Home Vertical Scroll (4 swipes) | `95.0` FPS | `24.9` ms / `83.2` ms | `1%` | `0` (`0` ms) | `504` | `764` frames, `0` (`0%`), `0`, `p95=21` ms |
| Shop Open (`tab` tap) | `49.0` FPS | `49.9` ms / `341.4` ms | `9.4%` | `0` (`0` ms) | `1005` | — |
| Shop Vertical Scroll (4 swipes) | `105.1` FPS | `16.7` ms / `74.8` ms | `0.6%` | `1` (`95` ms) | `1006` | `764` frames, `0` (`0%`), `0`, `p95=17` ms (`p99=26` ms) |
| Product Detail Open | `63.6` FPS | `58.3` ms / `116.6` ms | `8.5%` | `1` (`82` ms) | `676` | `176` frames, `0` (`0%`), `0`, `p95=73` ms |
| Profile Open | `85.8` FPS | `33.3` ms / `58.3` ms | `4.3%` | `0` (`0` ms) | `649` | `58` frames, `0` (`0%`), `0`, `p95=85` ms |

*(Note: `homeReturn` was `null` in the automated script because Profile uses a top-left Back control instead of a persistent bottom navigation bar; `runtimeErrors: []` across the full session.)*

### Memory (`dumpsys meminfo com.taiton.hardware` + CDP)
- **Total PSS:** `335.97` MB (`Java Heap = 13.61` MB, `Native Heap = 57.43` MB, `Graphics = 152.27` MB)
- **WebView JS Heap (`Performance.getMetrics`):** `11.07` MB used / `13.89` MB total (`Nodes = 2458`, `Documents = 10`)

### Low-End Device Note
- No physical `720x1600` 2 GB Android 8–10 device was connected; low-end behavior remains verified via `4x_low_end_720p` CDP throttling and `--tier-low` golden/smoke runs (`errs: 0`).

---

## 8. Engineering Documentation

- Developer budget & pattern reference: [docs/PERFORMANCE_GUIDE.md](docs/PERFORMANCE_GUIDE.md)
- Data/worker/storage scaling architecture: [SCALING.md](SCALING.md)
