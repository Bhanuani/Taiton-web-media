# TAITON Android Performance Guide

## Core Architecture Rules

1. **Compositor-Only Motion**: Animate exclusively `transform`, `opacity`, and SVG stroke/clip attributes. Never animate `box-shadow`, `filter: blur()`, `width`, `height`, `top`, or `left` in infinite loops (`.taiton-journey-cta` uses scale + `::after` opacity pulse).
2. **Scoped `will-change`**: Never place permanent `will-change` hints on tall scrollable containers or idle badges. Use `useTransientTransitionLayer()` (`smoothScrollMotion.ts`) to promote only during enter/exit transitions.
3. **Glass & Blur Discipline**: Use `<GlassSurface>` (`src/components/perf/GlassSurface.tsx`). Keep Shop sticky header blur at the approved `8px` on native Android (`html.cap-android .taiton-shop-sticky-header`), strip nested scrolling blur during active scroll (`html.cap-android.taiton-scrolling`), and degrade cleanly when `data-taiton-tier="low"`.
4. **Media Pipeline**: Use `<OptimizedImage>` and `<LazyVideo>`. Keep at most **one active `<video>` hardware decoder** mounted (`src` detached off-Home behind `poster`). Never decode frames from `<video>` at runtime when static `.webp` posters exist (`public/posters/`).
5. **Single Animation Clock**: Register frame callbacks via `scheduleFrameLoop` / `cancelFrameLoop` (`src/utils/frameScheduler.ts`) so settled and backgrounded views run **0 rAF/sec**. Read cached viewport sizes via `getCachedViewportMetrics()`.
6. **Code Splitting & Bundle Budgets**:
   - Main entry (`index-*.js`): `<= 80 KB` gzipped.
   - Main stylesheet (`index-*.css`): `<= 35 KB` gzipped (use `@fontsource/*/latin-*.css` subsets only).
   - Never statically import `BucketScreen`, `CustomerProfileScreen`, `ShopCircularCarouselTransition`, `ExperienceCanvas`, or `three` on the boot/login/Home path.
   - Run `npm run perf:check` on every build.
7. **Storage & Sync**: Catalog collections flow through `localPersistenceAdapter` -> debounced async IndexedDB (`indexedCatalogCache.ts`) instead of synchronous `localStorage.setItem` on large arrays. Background sync (`remoteSyncEngine.ts`) uses visibility-aware exponential backoff instead of unconditional `setInterval`.
8. **DOM Budget & Transitions**: Use opaque slide transitions (`Home ⇄ Shop ⇄ Profile`) with zero translucent double-paint ghosting, unmount inactive tabs after exit settle, and keep live DOM element counts below `1,200` on `low` tier and `1,500` elsewhere.
9. **Native Android**: Keep keystore crypto (`TaitonAuthPlugin.java`) on `ExecutorService`, enable `setOffscreenPreRaster(true)` + `onRenderProcessGone` recovery in `MainActivity.java`, and build release AAB/APKs with `minifyEnabled true`, `shrinkResources true`, and `androidx.profileinstaller`.
