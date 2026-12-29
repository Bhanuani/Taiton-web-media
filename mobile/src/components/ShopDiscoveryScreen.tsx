import React, { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, Heart } from 'lucide-react';
import type { CategoryRecord, ProductFinishRecord, ProductRecord } from '../domain/catalogModels';
import { warmBucketAssets } from '../utils/bucketWarmup';
const LazyBucketScreen = lazy(() =>
  import('./BucketScreen').then((m) => ({ default: m.BucketScreen })),
);
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import {
  TaitonCardSkeletonGrid,
  TaitonNotFoundAnimation,
  TaitonOrbitLoader,
} from './TaitonMotionFeedback';
import { useTaitonVoiceSearch } from '../hooks/useTaitonVoiceSearch';
import { useWorkerProductSearch } from '../utils/catalogSearchWorkerClient';
import { isNativeAndroid } from '../native/capacitorBridge';
import { useTransientTransitionLayer } from '../utils/smoothScrollMotion';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { preloadProductTransitionTarget } from '../utils/productTransitionPreload';
import {
  buildWebShopHash,
  parseWebShopHash,
  shareProductOrCopyLink,
  useShareFeedback,
} from '../utils/shareProductLink';
import { VerticalScrollCard } from './VerticalScrollCard';
import { InstagramHeartOverlay, useDoubleTapLike } from './InstagramLikeInteraction';
import {
  recordRecentlyViewedProduct,
  useRecentlyViewedProductIds,
} from '../data/recentlyViewedStore';
import {
  ShopFeaturedSection,
  ShopRecentlyViewedSection,
  ShopStickyHeader,
} from './ShopDiscoverySections';
import {
  captureActiveProductDetailHero,
  measureCardOriginRect,
  ProductCardSharedTransitionOverlay,
  type OriginCardRect,
  type ProductShowcaseJob,
} from './ProductCardSharedTransition';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { useMobileBottomSheet } from './MobileBottomNav';
import { buildCategoryPanelRevealVariants } from '../utils/navigation3dTransitions';

const LazyProductDetailScreen = lazy(() =>
  import('./ProductDetailScreen').then((m) => ({ default: m.ProductDetailScreen })),
);

const SHOP_FAVORITES_STORAGE_KEY = 'taiton_shop_favorites_v1';

interface ShopDiscoveryScreenProps {
  isActive?: boolean;
  onBack: () => void;
  onJumpToCategory?: (category: CategoryRecord) => void;
  initialCategoryId?: string | null;
  initialProductId?: string | null;
  openProductRequest?: { productId: string; seq: number } | null;
}

function readFavoriteIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SHOP_FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeFavoriteIds(ids: string[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SHOP_FAVORITES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

const INITIAL_FEED_BATCH_SIZE = 6;
const FILTER_INITIAL_FEED_BATCH_SIZE = 6;
const PROGRESSIVE_FEED_BATCH_SIZE = 12;
const PRODUCT_FEED_BATCH_SIZE = 20;
const EMPTY_PRODUCTS: ProductRecord[] = [];

interface ShopFeedCardProps {
  index: number;
  product: ProductRecord;
  categoryName: string;
  isFavorite: boolean;
  onOpen: (productId: string, originRect?: OriginCardRect | null) => void;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
}

const ShopFeedCard = memo(function ShopFeedCard({
  index,
  product,
  categoryName,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: ShopFeedCardProps) {
  void categoryName;
  const imageSrc = imageStorageAdapter.resolveImageUrl(
    product.thumbnail || product.mediaUrl,
    SAFE_FALLBACK_PLACEHOLDER,
  );
  const displayCode = product.productCode || product.title;
  const { burst, handlePointerDownGuard, handleTapInteraction } = useDoubleTapLike({
    productId: product.id,
    isFavorite,
    onToggleFavorite,
    onSingleTapOpen: (rect) => onOpen(product.id, rect),
  });

  return (
    <VerticalScrollCard index={index} revealKey={`shop-${product.id}`}>
      <article
        data-testid={`shop-feed-card-${product.id}`}
        data-product-id={product.id}
        onPointerDown={handlePointerDownGuard}
        onClick={handleTapInteraction}
        className="taiton-crystal-card group relative flex w-full cursor-pointer flex-col overflow-hidden p-2 transition-colors duration-150 hover:border-[#0066CC] active:scale-[0.98]"
      >
      <div
        data-product-card-media="true"
        className="relative aspect-[4/4.4] w-full overflow-hidden rounded-[18px] bg-[#FAFAFC]"
      >
        <ProductHardwareVisual
          src={imageSrc}
          alt={displayCode}
          variant="card"
          eager={index < 6}
          className="h-full w-full p-0.5"
          imgClassName="transition-transform duration-300 group-hover:scale-105"
        />

        <InstagramHeartOverlay burst={burst} />

        <button
          type="button"
          onClick={(e) => onToggleFavorite(product.id, e)}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90 ${
            isFavorite
              ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF] shadow-sm'
              : 'taiton-bronze-pill-btn text-[#1D1D1F]'
          }`}
        >
          <Heart
            className={`h-3.5 w-3.5 ${
              isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : ''
            }`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between px-1.5 pb-1 pt-2">
        <div>
          <p className="line-clamp-2 font-sans text-[13.5px] font-bold leading-snug text-[#1D1D1F]">
            {displayCode}
          </p>
          {product.description && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#707070]">
              {product.description}
            </p>
          )}
        </div>
      </div>
      </article>
    </VerticalScrollCard>
  );
});

export function ShopDiscoveryScreen({
  isActive = true,
  onBack,
  onJumpToCategory,
  initialCategoryId = null,
  initialProductId = null,
  openProductRequest = null,
}: ShopDiscoveryScreenProps) {
  void onJumpToCategory;
  const shouldReduceMotion = useReducedMotion();
  const isAndroid = useMemo(() => isNativeAndroid(), []);
  const activeCategories = useActiveCategories();
  const allActiveProducts = useActiveProducts();
  const mobileSheet = useMobileBottomSheet();
  const shopUiActive = isActive && mobileSheet === null;
  const shopUiActiveRef = useRef(shopUiActive);
  shopUiActiveRef.current = shopUiActive;

  const [quickFilterCategoryId, setQuickFilterCategoryId] = useState<string | null>(initialCategoryId);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const favMountedRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const {
    setStatus: setVoiceStatus,
    rmsLevel: voiceRms,
    isListening,
    animPhase: voiceAnimPhase,
    cancelVoiceSearch: handleCancelVoiceSearch,
    toggleVoiceSearch: handleToggleVoiceSearch,
  } = useTaitonVoiceSearch({
    products: allActiveProducts,
    onResult: (normalized) => {
      setSearchQuery(normalized);
    },
    onUnavailable: () => {
      searchInputRef.current?.focus();
    },
  });
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readFavoriteIds());
  const [productStack, setProductStack] = useState<string[]>(() =>
    initialProductId ? [initialProductId] : [],
  );
  const [enquirySheetOpen, setEnquirySheetOpen] = useState(false);
  const hasOpenedBucketRef = useRef(false);
  if (enquirySheetOpen) hasOpenedBucketRef.current = true;
  const { feedback: shareFeedback, showFromOutcome: showShareOutcome } = useShareFeedback();
  const [categoryNavDir, setCategoryNavDir] = useState<'forward' | 'back'>('forward');
  const [openingShowcase, setOpeningShowcase] = useState<{
    job: ProductShowcaseJob;
    appendToStack: boolean;
  } | null>(null);
  const [closingFadeSnap, setClosingFadeSnap] = useState<{
    product: ProductRecord;
    scrollY: number;
    active: boolean;
  } | null>(null);
  const openingShowcaseRef = useRef(openingShowcase);
  openingShowcaseRef.current = openingShowcase;
  const triggerCloseRef = useRef<() => void>(() => {});
  const savedShopScrollYRef = useRef(0);
  const lastNavTapAtRef = useRef(0);
  const transitionSeqRef = useRef(0);
  const closingTimerRef = useRef<number | null>(null);
  const closeRaf1Ref = useRef<number | null>(null);
  const closeRaf2Ref = useRef<number | null>(null);
  const rootScreenRef = useRef<HTMLDivElement | null>(null);
  const productDetailLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });
  const catalogStageLayer = useTransientTransitionLayer({
    baseClassName: 'relative min-h-screen w-full [overflow-x:clip] bg-transparent pb-28 text-[#1D1D1F]',
  });
  const categoryFilterLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });

  // Preload ProductDetailScreen chunk immediately on Shop mount (during Glass Door opening)
  // so card taps never hit a Suspense fallback frame; progressively top up Android feed cards in idle time.
  useEffect(() => {
    void import('./ProductDetailScreen');
    if (!isAndroid) return;
    let idleId: number | null = null;
    const expandToProgressiveBatch = () => {
      setVisibleCount((prev) =>
        prev < PROGRESSIVE_FEED_BATCH_SIZE ? PROGRESSIVE_FEED_BATCH_SIZE : prev,
      );
    };
    const scheduleTimerId = window.setTimeout(() => {
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(expandToProgressiveBatch, { timeout: 350 });
      } else {
        expandToProgressiveBatch();
      }
    }, 340);
    return () => {
      window.clearTimeout(scheduleTimerId);
      if (idleId !== null) {
        const w = window as Window & { cancelIdleCallback?: (id: number) => void };
        w.cancelIdleCallback?.(idleId);
      }
    };
  }, [isAndroid]);

  // Warm Bucket asset lazily while Shop is active (zero unnecessary idle WebGL context)
  useEffect(() => {
    if (!isActive) return;
    const warmTimerId = window.setTimeout(() => {
      warmBucketAssets();
    }, 1200);
    return () => window.clearTimeout(warmTimerId);
  }, [isActive]);

  const [visibleCount, setVisibleCount] = useState(() =>
    isNativeAndroid() ? INITIAL_FEED_BATCH_SIZE : PRODUCT_FEED_BATCH_SIZE,
  );
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (
      quickFilterCategoryId &&
      activeCategories.length > 0 &&
      !activeCategories.some((cat) => cat.id === quickFilterCategoryId)
    ) {
      setQuickFilterCategoryId(null);
    }
  }, [activeCategories, quickFilterCategoryId]);

  useEffect(() => {
    if (!favMountedRef.current) {
      favMountedRef.current = true;
      return;
    }
    writeFavoriteIds(favoriteIds);
  }, [favoriteIds]);

  const cancelActiveShowcase = useCallback(() => {
    if (closingTimerRef.current !== null) {
      window.clearTimeout(closingTimerRef.current);
      closingTimerRef.current = null;
    }
    if (closeRaf1Ref.current !== null) {
      window.cancelAnimationFrame(closeRaf1Ref.current);
      closeRaf1Ref.current = null;
    }
    if (closeRaf2Ref.current !== null) {
      window.cancelAnimationFrame(closeRaf2Ref.current);
      closeRaf2Ref.current = null;
    }
    transitionSeqRef.current += 1;
    setOpeningShowcase(null);
    setClosingFadeSnap(null);
  }, []);

  useEffect(() => {
    return () => {
      cancelActiveShowcase();
    };
  }, [cancelActiveShowcase]);

  useEffect(() => {
    if (!shopUiActive) {
      cancelActiveShowcase();
    }
  }, [shopUiActive, cancelActiveShowcase]);

  useEffect(() => {
    if (!shopUiActive) return;
    const onAndroidBack = (e: Event) => {
      if (openingShowcaseRef.current) {
        e.preventDefault();
        transitionSeqRef.current += 1;
        setOpeningShowcase(null);
        if (productStackRef.current.length > 0) {
          setProductStack([]);
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: savedShopScrollYRef.current, behavior: 'auto' });
          });
        }
        return;
      }
      if (isListening) {
        e.preventDefault();
        void handleCancelVoiceSearch();
        return;
      }
      if (enquirySheetOpen) {
        e.preventDefault();
        setEnquirySheetOpen(false);
        return;
      }
      if (productStack.length > 0) {
        e.preventDefault();
        if (productStack.length === 1) {
          triggerCloseRef.current();
          return;
        }
        setProductStack((prev) => prev.slice(0, -1));
        window.scrollTo({ top: 0 });
        return;
      }
      if (quickFilterCategoryId) {
        e.preventDefault();
        setCategoryNavDir('back');
        setQuickFilterCategoryId(null);
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('taiton:android-back', onAndroidBack);
    return () => window.removeEventListener('taiton:android-back', onAndroidBack);
  }, [
    enquirySheetOpen,
    handleCancelVoiceSearch,
    isActive,
    isListening,
    quickFilterCategoryId,
    productStack.length,
  ]);

  const productStackRef = useRef<string[]>(productStack);
  productStackRef.current = productStack;
  const quickFilterCategoryRef = useRef<string | null>(quickFilterCategoryId);
  quickFilterCategoryRef.current = quickFilterCategoryId;
  const handledOpenReqSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!openProductRequest || openProductRequest.seq === handledOpenReqSeqRef.current) {
      return;
    }
    handledOpenReqSeqRef.current = openProductRequest.seq;
    recordRecentlyViewedProduct(openProductRequest.productId);
    transitionSeqRef.current += 1;
    setOpeningShowcase(null);
    setClosingFadeSnap(null);
    setQuickFilterCategoryId(null);
    setProductStack([openProductRequest.productId]);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [openProductRequest]);

  const pushWebShopHistory = useCallback(
    (categoryId: string | null, stack: string[]) => {
      if (isAndroid || typeof window === 'undefined') return;
      const topProductId = stack.length > 0 ? stack[stack.length - 1] : null;
      const nextHash = buildWebShopHash({ categoryId, productId: topProductId });
      if (window.location.hash === nextHash && window.history.state?.taitonShopNav) {
        return;
      }
      window.history.pushState(
        {
          ...(window.history.state ?? {}),
          taitonShopNav: true,
          taitonShopCategoryId: categoryId,
          taitonProductStack: stack,
        },
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    },
    [isAndroid],
  );

  // Sync browser Back / Forward navigation within Shop <-> Category <-> Product Detail on Website
  useEffect(() => {
    if (isAndroid || typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseWebShopHash(window.location.hash);
      if (!parsed.open) {
        transitionSeqRef.current += 1;
        setOpeningShowcase(null);
        setClosingFadeSnap(null);
        setProductStack([]);
        setQuickFilterCategoryId(null);
        return;
      }

      const stateObj = window.history.state as {
        taitonShopCategoryId?: string | null;
        taitonProductStack?: string[];
      } | null;
      const nextCat =
        stateObj && 'taitonShopCategoryId' in stateObj
          ? (stateObj.taitonShopCategoryId ?? null)
          : parsed.categoryId;
      const nextStack = Array.isArray(stateObj?.taitonProductStack)
        ? stateObj.taitonProductStack
        : parsed.productId
          ? [parsed.productId]
          : [];

      const prevLen = productStackRef.current.length;
      if (prevLen === 1 && nextStack.length === 0) {
        triggerCloseRef.current();
        if (nextCat !== quickFilterCategoryRef.current) {
          setCategoryNavDir(nextCat ? 'forward' : 'back');
          setVisibleCount(PRODUCT_FEED_BATCH_SIZE);
          setQuickFilterCategoryId(nextCat);
        }
        return;
      }

      setProductStack(nextStack);

      if (nextCat !== quickFilterCategoryRef.current) {
        setCategoryNavDir(nextCat ? 'forward' : 'back');
        setVisibleCount(PRODUCT_FEED_BATCH_SIZE);
        setQuickFilterCategoryId(nextCat);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isAndroid]);

  const currentProductId =
    productStack.length > 0 ? productStack[productStack.length - 1] : null;

  const { productById, productsByCategory } = useMemo(() => {
    const byId = new Map<string, ProductRecord>();
    const byCat = new Map<string, ProductRecord[]>();
    for (const p of allActiveProducts) {
      byId.set(p.id, p);
      let list = byCat.get(p.categoryId);
      if (!list) {
        list = [];
        byCat.set(p.categoryId, list);
      }
      list.push(p);
    }
    return { productById: byId, productsByCategory: byCat };
  }, [allActiveProducts]);

  const selectedProduct = useMemo(
    () => (currentProductId ? productById.get(currentProductId) ?? null : null),
    [productById, currentProductId],
  );
  const isProductNotFound = Boolean(
    currentProductId &&
      allActiveProducts.length > 0 &&
      !selectedProduct &&
      !closingFadeSnap,
  );
  const shopDeckHostRef = useRef<HTMLDivElement | null>(null);
  const isCatalogVisible = selectedProduct === null;

  useEffect(() => {
    const host = shopDeckHostRef.current;
    if (!isActive || !isCatalogVisible || !host) return;
    let cleanupDeck: (() => void) | undefined;
    const rafId = window.requestAnimationFrame(() => {
      cleanupDeck = attachVerticalScrollDeck(host, {
        scrollRoot: null,
        maxVelocityOffsetPx: 24,
        maxVelocityScaleDrop: 0.06,
      });
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      cleanupDeck?.();
    };
  }, [isActive, isCatalogVisible, quickFilterCategoryId]);

  const categoryById = useMemo(() => {
    const map = new Map<string, CategoryRecord>();
    activeCategories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [activeCategories]);

  const recentlyViewedIds = useRecentlyViewedProductIds();
  const recentlyViewedProducts = useMemo(() => {
    const items: ProductRecord[] = [];
    for (const id of recentlyViewedIds) {
      const found = productById.get(id);
      if (found) {
        items.push(found);
        if (items.length >= 10) break;
      }
    }
    return items;
  }, [recentlyViewedIds, productById]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = useCallback((productId: string, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation();
    }
    setFavoriteIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  }, []);

  const handleSelectCategoryForward = useCallback((catId: string) => {
    const now = performance.now();
    if (now - lastNavTapAtRef.current < 160) return;
    lastNavTapAtRef.current = now;
    setCategoryNavDir('forward');
    setVisibleCount(isAndroid ? FILTER_INITIAL_FEED_BATCH_SIZE : PRODUCT_FEED_BATCH_SIZE);
    setQuickFilterCategoryId(catId);
    setFavoritesOnly(false);
    pushWebShopHistory(catId, []);
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0 });
    }
  }, [isAndroid, pushWebShopHistory]);

  const activeFavoriteFilterSet = favoritesOnly ? favoriteSet : null;

  const matchingCategories = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return activeCategories.filter((cat) => cat.name.toLowerCase().includes(q));
  }, [activeCategories, deferredSearchQuery]);

  const hasSearchQuery = deferredSearchQuery.trim().length > 0;

  const searchBase = useMemo(() => {
    const categoryBase =
      hasSearchQuery || !quickFilterCategoryId
        ? allActiveProducts
        : (productsByCategory.get(quickFilterCategoryId) ?? EMPTY_PRODUCTS);
    return activeFavoriteFilterSet && !hasSearchQuery
      ? categoryBase.filter((product) => activeFavoriteFilterSet.has(product.id))
      : categoryBase;
  }, [
    allActiveProducts,
    productsByCategory,
    activeFavoriteFilterSet,
    quickFilterCategoryId,
    hasSearchQuery,
  ]);

  const rankedProducts = useWorkerProductSearch(searchBase, deferredSearchQuery, categoryById);

  const filteredProducts = useMemo(() => {
    if (rankedProducts.length <= 1) return rankedProducts;
    const seenIds = new Set<string>();
    return rankedProducts.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
  }, [rankedProducts]);

  const filteredProductsRef = useRef(filteredProducts);
  filteredProductsRef.current = filteredProducts;

  const lastOriginByProductRef = useRef(new Map<string, OriginCardRect>());

  const triggerCloseProductToShop = useCallback(() => {
    const stack = productStackRef.current;
    const closingId = stack[stack.length - 1];
    const activeProd = closingId ? productById.get(closingId) ?? null : null;

    if (closingTimerRef.current !== null) {
      window.clearTimeout(closingTimerRef.current);
      closingTimerRef.current = null;
    }
    if (closeRaf1Ref.current !== null) {
      window.cancelAnimationFrame(closeRaf1Ref.current);
      closeRaf1Ref.current = null;
    }
    if (closeRaf2Ref.current !== null) {
      window.cancelAnimationFrame(closeRaf2Ref.current);
      closeRaf2Ref.current = null;
    }

    if (!activeProd) {
      setProductStack([]);
      setClosingFadeSnap(null);
      return;
    }

    const snapshot = captureActiveProductDetailHero(activeProd);
    const savedOrigin = lastOriginByProductRef.current.get(activeProd.id) ?? null;

    setProductStack([]);
    setClosingFadeSnap(null);

    if (!shopUiActiveRef.current) {
      return;
    }

    const fallbackThumbSrc = imageStorageAdapter.resolveImageUrl(
      activeProd.thumbnail || activeProd.mediaUrl,
      SAFE_FALLBACK_PLACEHOLDER,
    );

    if (savedOrigin) {
      const seq = ++transitionSeqRef.current;
      setOpeningShowcase({
        appendToStack: false,
        job: {
          seq,
          mode: 'close',
          product: activeProd,
          imageSrc: snapshot.imageSrc,
          fallbackImageSrc: fallbackThumbSrc,
          imageFilter: snapshot.imageFilter,
          imageHasAlpha: snapshot.imageHasAlpha,
          originRect: savedOrigin,
          detailHeroRect: snapshot.detailHeroRect,
        },
      });
      closeRaf1Ref.current = window.requestAnimationFrame(() => {
        closeRaf1Ref.current = null;
        if (!shopUiActiveRef.current) return;
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: savedShopScrollYRef.current, behavior: 'auto' });
        }
      });
      return;
    }

    closeRaf1Ref.current = window.requestAnimationFrame(() => {
      closeRaf1Ref.current = null;
      if (!shopUiActiveRef.current) return;
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: savedShopScrollYRef.current, behavior: 'auto' });
      }
      closeRaf2Ref.current = window.requestAnimationFrame(() => {
        closeRaf2Ref.current = null;
        if (!shopUiActiveRef.current) return;
        const cardEl = document.querySelector<HTMLElement>(
          `[data-testid="shop-feed-card-${CSS.escape(activeProd.id)}"]`,
        );
        const liveTargetRect = measureCardOriginRect(cardEl);
        const seq = ++transitionSeqRef.current;
        setOpeningShowcase({
          appendToStack: false,
          job: {
            seq,
            mode: 'close',
            product: activeProd,
            imageSrc: snapshot.imageSrc,
            fallbackImageSrc: fallbackThumbSrc,
            imageFilter: snapshot.imageFilter,
            imageHasAlpha: snapshot.imageHasAlpha,
            originRect: liveTargetRect,
            detailHeroRect: snapshot.detailHeroRect,
          },
        });
      });
    });
  }, [productById]);
  triggerCloseRef.current = triggerCloseProductToShop;

  const handleOpenProduct = useCallback(
    (
      productId: string,
      originRect: OriginCardRect | null = null,
      appendToStack = false,
    ) => {
      if (openingShowcaseRef.current) return;
      const now = performance.now();
      if (now - lastNavTapAtRef.current < 180) return;
      lastNavTapAtRef.current = now;

      if (!shopUiActiveRef.current) return;
      if (closingTimerRef.current !== null) {
        window.clearTimeout(closingTimerRef.current);
        closingTimerRef.current = null;
      }
      if (closeRaf1Ref.current !== null) {
        window.cancelAnimationFrame(closeRaf1Ref.current);
        closeRaf1Ref.current = null;
      }
      if (closeRaf2Ref.current !== null) {
        window.cancelAnimationFrame(closeRaf2Ref.current);
        closeRaf2Ref.current = null;
      }
      setClosingFadeSnap(null);

      if (!appendToStack) {
        savedShopScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
        if (originRect) {
          lastOriginByProductRef.current.set(productId, originRect);
        }
      }

      const targetProduct = productById.get(productId);
      preloadProductTransitionTarget(targetProduct);

      if (targetProduct) {
        const thumbSrc = imageStorageAdapter.resolveImageUrl(
          targetProduct.thumbnail || targetProduct.mediaUrl,
          SAFE_FALLBACK_PLACEHOLDER,
        );
        const primarySrc = imageStorageAdapter.resolveImageUrl(
          targetProduct.mediaUrl || targetProduct.thumbnail,
          SAFE_FALLBACK_PLACEHOLDER,
        );
        const seq = ++transitionSeqRef.current;
        setOpeningShowcase({
          appendToStack,
          job: {
            seq,
            mode: 'open',
            product: targetProduct,
            imageSrc: primarySrc,
            fallbackImageSrc: thumbSrc,
            categoryName: categoryById.get(targetProduct.categoryId)?.name ?? 'TAITON',
            originRect,
          },
        });
        return;
      }

      const nextStack = appendToStack ? [...productStackRef.current, productId] : [productId];
      setProductStack(nextStack);
      pushWebShopHistory(quickFilterCategoryRef.current, nextStack);
      window.scrollTo({ top: 0 });
    },
    [productById, pushWebShopHistory],
  );

  useEffect(() => {
    if (!isAndroid) return;
    if (!quickFilterCategoryId && !favoritesOnly && !deferredSearchQuery.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) =>
        prev < PROGRESSIVE_FEED_BATCH_SIZE ? PROGRESSIVE_FEED_BATCH_SIZE : prev,
      );
    }, 320);
    return () => window.clearTimeout(timer);
  }, [isAndroid, quickFilterCategoryId, favoritesOnly, deferredSearchQuery]);

  const renderedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );
  const hasMoreProducts = visibleCount < filteredProducts.length;

  useEffect(() => {
    if (!hasMoreProducts) return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + PRODUCT_FEED_BATCH_SIZE));
        }
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMoreProducts, filteredProducts.length]);

  const featuredProducts = useMemo(
    () => allActiveProducts.filter((_, idx) => idx % 4 === 0).slice(0, 6),
    [allActiveProducts],
  );

  const handleShareFeatured = useCallback(
    async (product: ProductRecord, finish?: ProductFinishRecord | null) => {
      const catName = categoryById.get(product.categoryId)?.name ?? 'TAITON Hardware';
      const outcome = await shareProductOrCopyLink({
        productId: product.id,
        title: product.productCode || product.title,
        categoryId: product.categoryId,
        categoryName: catName,
        finishName: finish?.name,
      });
      showShareOutcome(outcome);
    },
    [categoryById, showShareOutcome],
  );

  const handleHeaderBack = useCallback(() => {
    if (quickFilterCategoryRef.current) {
      if (
        !isAndroid &&
        typeof window !== 'undefined' &&
        window.history.state?.taitonShopNav &&
        parseWebShopHash(window.location.hash).categoryId
      ) {
        window.history.back();
        return;
      }
      setCategoryNavDir('back');
      setQuickFilterCategoryId(null);
      if (!isAndroid && typeof window !== 'undefined') {
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${window.location.search}${buildWebShopHash()}`,
        );
      }
      window.scrollTo({ top: 0 });
      return;
    }
    onBack();
  }, [isAndroid, onBack]);

  const handleToggleFavoritesOnly = useCallback(() => {
    setFavoritesOnly((prev) => !prev);
  }, []);

  const handleOpenBucket = useCallback(() => {
    setEnquirySheetOpen(true);
  }, []);

  const handleSearchChange = useCallback(
    (val: string) => {
      setSearchQuery(val);
      if (isListening) void handleCancelVoiceSearch();
    },
    [handleCancelVoiceSearch, isListening],
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setVoiceStatus('idle');
  }, [setVoiceStatus]);

  const handleSelectAllHardware = useCallback(() => {
    setCategoryNavDir('back');
    setQuickFilterCategoryId(null);
    if (
      !isAndroid &&
      typeof window !== 'undefined' &&
      parseWebShopHash(window.location.hash).categoryId &&
      window.history.state?.taitonShopNav
    ) {
      window.history.back();
      return;
    }
    window.scrollTo({ top: 0 });
  }, [isAndroid]);

  const displayedDetailProduct = selectedProduct ?? closingFadeSnap?.product ?? null;
  const isDismissingDetail = Boolean(!selectedProduct && closingFadeSnap);

  return (
    <div
      ref={rootScreenRef}
      data-testid="shop-discovery-screen"
      className="relative min-h-screen w-full bg-transparent [overflow-x:clip]"
    >
      {/* Active or Fading-Out Product Detail Screen */}
      {displayedDetailProduct && (
        <div
          key={`shop-product-stage-${displayedDetailProduct.id}`}
          style={
            isDismissingDetail && closingFadeSnap
              ? {
                  position: 'fixed',
                  top: `-${closingFadeSnap.scrollY}px`,
                  left: 0,
                  right: 0,
                  zIndex: 6,
                  pointerEvents: 'none',
                  opacity: closingFadeSnap.active ? 0 : 1,
                  transform: closingFadeSnap.active ? 'scale(0.965)' : 'scale(1)',
                  transition: 'opacity 190ms ease-out, transform 190ms ease-out',
                }
              : {
                  position: 'relative',
                  zIndex: 6,
                }
          }
          className={productDetailLayer.className}
        >
          <Suspense
            fallback={
              <div className="flex min-h-screen w-full items-center justify-center bg-[#FFFFFF]">
                <TaitonOrbitLoader label="Loading Product" />
              </div>
            }
          >
            <LazyProductDetailScreen
              product={displayedDetailProduct}
              category={categoryById.get(displayedDetailProduct.categoryId) ?? null}
              isFavorite={favoriteSet.has(displayedDetailProduct.id)}
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
              onOpenBucket={() => setEnquirySheetOpen(true)}
              isActive={isActive && !isDismissingDetail}
              onSelectProduct={(related, rect) => {
                handleOpenProduct(related.id, rect ?? null, true);
              }}
              onBack={() => {
                if (openingShowcaseRef.current) {
                  transitionSeqRef.current += 1;
                  setOpeningShowcase(null);
                  setProductStack([]);
                  window.requestAnimationFrame(() => {
                    window.scrollTo({ top: savedShopScrollYRef.current, behavior: 'auto' });
                  });
                  return;
                }
                if (
                  !isAndroid &&
                  typeof window !== 'undefined' &&
                  window.history.state?.taitonShopNav &&
                  parseWebShopHash(window.location.hash).productId
                ) {
                  window.history.back();
                  return;
                }
                if (productStackRef.current.length <= 1) {
                  triggerCloseProductToShop();
                  return;
                }
                setProductStack((prev) => {
                  const next = prev.slice(0, -1);
                  window.scrollTo({ top: 0 });
                  if (!isAndroid && typeof window !== 'undefined') {
                    const nextHash = buildWebShopHash({
                      categoryId: quickFilterCategoryRef.current,
                      productId: next[next.length - 1] ?? null,
                    });
                    window.history.replaceState(
                      window.history.state,
                      '',
                      `${window.location.pathname}${window.location.search}${nextHash}`,
                    );
                  }
                  return next;
                });
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Genuine Unavailable / Missing Product 404 State */}
      {isProductNotFound && (
        <div className="relative z-10 flex min-h-screen w-full items-center justify-center px-4 py-12">
          <TaitonNotFoundAnimation
            title="Product Unavailable"
            description="This architectural hardware item could not be found or is no longer active."
            onBackHome={() => {
              setProductStack([]);
              onBack();
            }}
            onBrowseShop={() => {
              setProductStack([]);
            }}
            testId="taiton-404-state"
          />
        </div>
      )}

      {/* Preserved Shop Catalog Stage (kept mounted in memory, never unmounted while reading details) */}
      <div
        aria-hidden={Boolean(selectedProduct || isProductNotFound)}
        style={selectedProduct || isProductNotFound ? { display: 'none' } : undefined}
      >
        <div
          className={catalogStageLayer.className}
          ref={catalogStageLayer.ref}
        >
            <CrystalLiquidBackdrop
              categoryId={quickFilterCategoryId}
              className={isActive ? '' : 'hidden'}
            />

      {/* Sticky Architectural Light-Sky Glass Header */}
      <ShopStickyHeader
        isAndroid={isAndroid}
        isActive={isActive}
        hasOpenOverlay={Boolean(currentProductId || enquirySheetOpen)}
        quickFilterCategoryId={quickFilterCategoryId}
        activeCategories={activeCategories}
        favoriteCount={favoriteIds.length}
        favoritesOnly={favoritesOnly}
        searchQuery={searchQuery}
        searchInputRef={searchInputRef}
        voiceAnimPhase={voiceAnimPhase}
        voiceRms={voiceRms}
        onHeaderBack={handleHeaderBack}
        onToggleFavoritesOnly={handleToggleFavoritesOnly}
        onOpenBucket={handleOpenBucket}
        onSearchChange={handleSearchChange}
        onClearSearch={handleClearSearch}
        onToggleVoiceSearch={handleToggleVoiceSearch}
        onSelectAllHardware={handleSelectAllHardware}
        onSelectCategory={handleSelectCategoryForward}
      />

    <main style={{ perspective: '1200px' }} className="relative z-10 mx-auto max-w-6xl px-3.5 pt-4 sm:px-6 sm:pt-6">
      <AnimatePresence mode="wait" custom={categoryNavDir}>
        <motion.div
          key={quickFilterCategoryId ?? 'shop-all-directory'}
          custom={categoryNavDir}
          variants={buildCategoryPanelRevealVariants(Boolean(shouldReduceMotion))}
          initial="initial"
          animate="animate"
          exit="exit"
          style={categoryFilterLayer.style}
          className={categoryFilterLayer.className}
          ref={categoryFilterLayer.ref}
          onAnimationStart={categoryFilterLayer.onAnimationStart}
          onAnimationComplete={categoryFilterLayer.onAnimationComplete}
        >
      <div ref={shopDeckHostRef} data-vscroll-deck-host="true">
      {searchQuery.trim() && matchingCategories.length > 0 && (
        <section aria-label="Matching TAITON Categories" className="mb-5">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0066CC]">
            Matching Categories ({matchingCategories.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {matchingCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  handleSelectCategoryForward(cat.id);
                }}
                className="taiton-liquid-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:border-[#0066CC] hover:text-[#0066CC]"
              >
                <span>{cat.name}</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#0066CC]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          FEATURED CRYSTAL LIQUID GLASS SPOTLIGHT CARD
         ==================================================================== */}
      {!favoritesOnly && !searchQuery.trim() && !quickFilterCategoryId && (
        <ShopFeaturedSection
          featuredProducts={featuredProducts}
          categoryById={categoryById}
          favoriteSet={favoriteSet}
          shouldReduceMotion={Boolean(shouldReduceMotion)}
          onOpenProduct={handleOpenProduct}
          onToggleFavorite={toggleFavorite}
          onShareProduct={handleShareFeatured}
        />
      )}

      {/* ====================================================================
          RECENTLY VIEWED PRODUCTS (Up to 10 most recent)
         ==================================================================== */}
      {!favoritesOnly && !searchQuery.trim() && !quickFilterCategoryId && (
        <ShopRecentlyViewedSection
          recentProducts={recentlyViewedProducts}
          categoryById={categoryById}
          favoriteSet={favoriteSet}
          onOpenProduct={handleOpenProduct}
          onToggleFavorite={toggleFavorite}
        />
      )}

      {/* ====================================================================
          TWO-COLUMN PRODUCT FEED (Above-the-fold 6 cards first, progressive idle + infinite scroll)
         ==================================================================== */}
      <section aria-label="Product Discovery Feed">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium tracking-tight text-[#1D1D1F]">
            {hasSearchQuery
              ? `Search Results (${filteredProducts.length})`
              : favoritesOnly
                ? `Saved Favourites (${filteredProducts.length})`
                : quickFilterCategoryId
                  ? `${categoryById.get(quickFilterCategoryId)?.name ?? 'Filtered'} (${filteredProducts.length})`
                  : 'Architectural Catalogue'}
          </h2>

          {(quickFilterCategoryId || favoritesOnly || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                setCategoryNavDir('back');
                setQuickFilterCategoryId(null);
                setFavoritesOnly(false);
                setSearchQuery('');
              }}
              className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0066CC]"
            >
              Show All
            </button>
          )}
        </div>

        {searchQuery !== deferredSearchQuery ? (
          <TaitonCardSkeletonGrid count={4} />
        ) : filteredProducts.length === 0 ? (
          <div className="taiton-bronze-showcase mx-auto mt-6 max-w-md !rounded-[28px] p-8 text-center">
            <p className="font-display text-lg font-medium text-[#1D1D1F]">
              {favoritesOnly ? 'No saved items yet' : 'No matching hardware found'}
            </p>
            <p className="mt-1.5 text-sm text-[#707070]">
              {favoritesOnly
                ? 'Tap the heart on any product card to save architectural hardware here.'
                : 'Try clearing search filters or browsing a collection above.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFavoritesOnly(false);
                setQuickFilterCategoryId(null);
              }}
              className="taiton-bronze-pill-primary mt-4 inline-flex items-center rounded-full px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.16em]"
            >
              Show All Items
            </button>
          </div>
        ) : (
          <>
            <div
              data-testid="shop-product-grid"
              className="taiton-tight-grid grid grid-cols-2 gap-x-2.5 gap-y-[2px] sm:grid-cols-3 sm:gap-x-3 sm:gap-y-[2px] lg:grid-cols-4"
            >
              {renderedProducts.map((product: ProductRecord, idx: number) => (
                <ShopFeedCard
                  key={product.id}
                  index={idx}
                  product={product}
                  categoryName={categoryById.get(product.categoryId)?.name ?? 'TAITON'}
                  isFavorite={favoriteSet.has(product.id)}
                  onOpen={handleOpenProduct}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
            {hasMoreProducts && (
              <div ref={loadMoreRef} className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) =>
                      Math.min(filteredProducts.length, prev + PRODUCT_FEED_BATCH_SIZE),
                    )
                  }
                  className="taiton-liquid-pill rounded-full px-5 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#1D1D1F]"
                >
                  Load More ({renderedProducts.length} / {filteredProducts.length})
                </button>
              </div>
            )}
          </>
        )}
      </section>
      </div>
        </motion.div>
      </AnimatePresence>
    </main>
        </div>
      </div>

      {/* ======================================================================
          DEDICATED BUCKET SCREEN (Reference 4 + Reference 5 + WhatsApp Adapter)
         ====================================================================== */}
      {hasOpenedBucketRef.current && (
        <Suspense fallback={null}>
          <LazyBucketScreen
            open={enquirySheetOpen}
            onClose={() => setEnquirySheetOpen(false)}
            onOpenProduct={(productId) => handleOpenProduct(productId, null, false)}
          />
        </Suspense>
      )}

      {shopUiActive && openingShowcase && (
        <ProductCardSharedTransitionOverlay
          job={openingShowcase.job}
          shouldReduceMotion={Boolean(shouldReduceMotion)}
          onRevealDetail={(seq) => {
            if (!shopUiActiveRef.current || transitionSeqRef.current !== seq) return;
            const prodId = openingShowcase.job.product.id;
            recordRecentlyViewedProduct(prodId);
            const nextStack = openingShowcase.appendToStack
              ? [...productStackRef.current, prodId]
              : [prodId];
            setProductStack(nextStack);
            pushWebShopHistory(quickFilterCategoryRef.current, nextStack);
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'auto' });
            }
          }}
          onComplete={(completedSeq) => {
            if (transitionSeqRef.current !== completedSeq) return;
            setOpeningShowcase(null);
          }}
        />
      )}
      {shareFeedback && (
        <div
          role={shareFeedback.kind === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          data-testid="shop-share-feedback"
          className={`fixed bottom-5 left-1/2 z-[90] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border px-4 py-2 text-center text-xs font-medium shadow-lg backdrop-blur-md ${
            shareFeedback.kind === 'err'
              ? 'border-red-200 bg-red-50/95 text-red-800'
              : 'border-[#D6D6D6] bg-[#FFFFFF]/95 text-[#1D1D1F]'
          }`}
        >
          {shareFeedback.text}
        </div>
      )}
    </div>
  );
}
