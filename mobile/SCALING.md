# TAITON Data & Catalogue Scaling Architecture

## Measured Scaling Results (`scripts/perf-scale-test.mjs`)

| Synthetic Product Count | Index Build Time | Avg Search Query | Max Search Query | Target Budget |
| --- | --- | --- | --- | --- |
| 1,000 products | 9.58 ms | 0.572 ms | 0.702 ms | `< 16 ms` |
| 10,000 products | 47.08 ms | 2.220 ms | 3.056 ms | `< 16 ms` |
| 50,000 products | 202.85 ms | 6.885 ms | 8.817 ms | `< 16 ms` |

*(Note: when running live via `catalogSearchWorkerClient.ts`, indexing (`202 ms` at 50k items) executes inside `src/workers/catalogIndex.worker.ts` off the UI main thread.)*

## Architecture Breakdown

1. **Off-Main-Thread Inverted Index (`src/workers/catalogIndex.worker.ts`)**:
   - Indexes normalized `codeCompact`, `codeLower`, `haystack`, and token posting lists (`Map<string, number[]>`).
   - Narrow candidate posting lists accelerate multi-thousand product searches to sub-10ms latency with exact relevance ranking parity against `filterAndRankProducts()`.
2. **Batched Async Persistence (`src/repositories/indexedCatalogCache.ts`)**:
   - Migrates catalog `categories`, `products`, and `media` out of synchronous `localStorage` into `taiton_catalog_idb_v1` IndexedDB with 120ms write coalescing and an in-memory snapshot tier.
3. **Incremental Delta Sync (`src/services/api/remoteSyncEngine.ts`)**:
   - Pulls deltas via `sinceVersion`, merges changed IDs in `O(existing + incoming)` via `Map`, and applies visibility/connectivity-aware exponential backoff (`30s -> 60s -> 120s -> 300s`).
4. **Windowed Feeds**:
   - `MobileStreamingCatalog.tsx` uses a shared `IntersectionObserver` (`rootMargin: 680px`) with cached shelf height placeholders and `suspended` dehydration off-Home so scroll height stays constant and DOM count stays flat regardless of total catalogue size.
   - `ShopDiscoveryScreen.tsx` & `CategoryProductsScreen.tsx` use paginated 20-card batching plus CSS `content-visibility: auto`.
