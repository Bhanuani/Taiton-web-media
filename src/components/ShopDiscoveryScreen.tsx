import React, { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { CategoryRecord, ProductRecord } from '../domain/catalogModels';
import {
  getBucketTotalUnits,
  useShopEnquiryList,
} from '../data/shopEnquiryStore';
import { BucketScreen, warmBucketAssets } from './BucketScreen';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import { AuroraSearchWrapper } from './AuroraSearchWrapper';
import { TaitonTriangle3D, TaitonWordmark } from './TaitonTriangle3D';
import { VoiceMicButton } from './VoiceMicButton';
import { useTaitonVoiceSearch } from '../hooks/useTaitonVoiceSearch';
import { filterAndRankProducts } from '../utils/voiceSearchMatcher';
import { isNativeAndroid } from '../native/capacitorBridge';
import {
  getActiveGestureAxis,
  setActiveGestureAxis,
  useTransientTransitionLayer,
} from '../utils/smoothScrollMotion';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { preloadProductTransitionTarget } from '../utils/productTransitionPreload';
import {
  buildWebShopHash,
  parseWebShopHash,
  shareProductOrCopyLink,
  useShareFeedback,
} from '../utils/shareProductLink';
import {
  recordRecentlyViewedProduct,
  useRecentlyViewedProductIds,
} from '../data/recentlyViewedStore';
import { VerticalScrollCard } from './VerticalScrollCard';
import {
  type OriginCardRect,
  releaseShopCarouselPool,
  ShopCircularCarouselTransition,
  warmShopCircularCarousel,
} from './ShopCircularCarouselTransition';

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

const INITIAL_FEED_BATCH_SIZE = 8;
const FILTER_INITIAL_FEED_BATCH_SIZE = 8;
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
  const imageSrc = imageStorageAdapter.resolveImageUrl(
    product.thumbnail || product.mediaUrl,
    SAFE_FALLBACK_PLACEHOLDER,
  );
  const displayCode = product.productCode || product.title;

  return (
    <VerticalScrollCard index={index}>
      <article
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onOpen(product.id, {
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
          });
        }}
        className="taiton-crystal-card group relative flex w-full cursor-pointer flex-col overflow-hidden p-2 transition-colors duration-150 hover:border-[#39BDF5]/75 active:scale-[0.98]"
      >
      <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-[15px] border border-white/25 bg-[#FFFFFF]/95">
        <img
          src={imageSrc}
          alt={displayCode}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={(e) => {
            if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
              e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
            }
          }}
          className="h-full w-full object-contain object-center"
        />

        <button
          type="button"
          onClick={(e) => onToggleFavorite(product.id, e)}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90 ${
            isFavorite
              ? 'border-[#87CEEB] bg-[#14367D] text-[#FFFFFF] shadow-md'
              : 'border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#14367D]'
          }`}
        >
          <Heart
            className={`h-3.5 w-3.5 ${
              isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : ''
            }`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between px-1.5 pb-1 pt-2.5">
        <div>
          <p className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-[#172B3A]">
            {displayCode}
          </p>
          {product.description && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#476277]">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-[#D5E8F5] pt-2">
          <span className="line-clamp-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#14367D]">
            {categoryName}
          </span>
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
  const enquiryItems = useShopEnquiryList();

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
  const { feedback: shareFeedback, showFromOutcome: showShareOutcome } = useShareFeedback();
  const [categoryNavDir, setCategoryNavDir] = useState<'forward' | 'back'>('forward');
  const [productNavDir, setProductNavDir] = useState<'forward' | 'back' | 'carousel'>('forward');
  const [pendingCarouselTransition, setPendingCarouselTransition] = useState<{
    product: ProductRecord;
    categoryProducts: ProductRecord[];
    originRect: OriginCardRect | null;
    appendToStack: boolean;
  } | null>(null);
  const savedShopScrollYRef = useRef(0);
  const pendingBackScrollRestoreRef = useRef(false);
  const lastNavTapAtRef = useRef(0);
  const productDetailLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });
  const catalogStageLayer = useTransientTransitionLayer({
    baseClassName: 'relative min-h-screen w-full [overflow-x:clip] bg-transparent pb-28 text-[#172B3A]',
  });
  const categoryFilterLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });

  // Stagger Android entry timers cleanly; Website renders the 20-product initial batch immediately
  useEffect(() => {
    if (!isAndroid) {
      const chunkTimerId = window.setTimeout(() => {
        void import('./ProductDetailScreen');
      }, 300);
      return () => window.clearTimeout(chunkTimerId);
    }
    const beamTimerId = window.setTimeout(() => {
      setHeaderEffectsReady(true);
    }, 440);
    const feedTimerId = window.setTimeout(() => {
      setFeedReady(true);
    }, 540);
    const expandFeedTimerId = window.setTimeout(() => {
      setVisibleCount((prev) =>
        prev < PRODUCT_FEED_BATCH_SIZE ? PRODUCT_FEED_BATCH_SIZE : prev,
      );
    }, 640);
    const chunkTimerId = window.setTimeout(() => {
      void import('./ProductDetailScreen');
    }, 900);
    return () => {
      window.clearTimeout(beamTimerId);
      window.clearTimeout(feedTimerId);
      window.clearTimeout(expandFeedTimerId);
      window.clearTimeout(chunkTimerId);
    };
  }, [isAndroid]);

  // Warm pooled Three.js WebGL context & Bucket asset while Shop is active;
  // release WebGL pool after Shop exits to Home so GL/EGL graphics memory isn't pinned idle.
  useEffect(() => {
    if (isActive) {
      const warmTimerId = window.setTimeout(() => {
        warmShopCircularCarousel();
        warmBucketAssets();
      }, 1150);
      return () => window.clearTimeout(warmTimerId);
    }
    const releaseTimerId = window.setTimeout(() => {
      releaseShopCarouselPool();
    }, 650);
    return () => window.clearTimeout(releaseTimerId);
  }, [isActive]);

  // Featured Showcase Card state (inspired directly by Reference 1 editorial panel)
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [featuredDir, setFeaturedDir] = useState<1 | -1>(1);
  const [featuredFinishId, setFeaturedFinishId] = useState<string>('');
  const featuredCardRef = useRef<HTMLDivElement | null>(null);
  const featuredResetTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (featuredResetTimerRef.current !== null) {
        window.clearTimeout(featuredResetTimerRef.current);
      }
    };
  }, []);
  const featuredGestureRef = useRef<{
    id: number | null;
    startX: number;
    startY: number;
    dx: number;
    lock: 'pending' | 'horizontal' | 'vertical';
    suppressClickUntil: number;
  }>({ id: null, startX: 0, startY: 0, dx: 0, lock: 'pending', suppressClickUntil: 0 });
  const [visibleCount, setVisibleCount] = useState(() =>
    isNativeAndroid() ? INITIAL_FEED_BATCH_SIZE : PRODUCT_FEED_BATCH_SIZE,
  );
  const [headerEffectsReady, setHeaderEffectsReady] = useState(() => !isNativeAndroid());
  const [feedReady, setFeedReady] = useState(() => !isNativeAndroid());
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

  useEffect(() => {
    if (!isActive) return;
    const onAndroidBack = (e: Event) => {
      if (pendingCarouselTransition) {
        e.preventDefault();
        setPendingCarouselTransition(null);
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
        setProductNavDir('back');
        pendingBackScrollRestoreRef.current = productStack.length === 1;
        setProductStack((prev) => prev.slice(0, -1));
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
    pendingCarouselTransition,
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
    setPendingCarouselTransition(null);
    setProductNavDir('forward');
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
        setPendingCarouselTransition(null);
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
      if (nextStack.length < prevLen) {
        setProductNavDir('back');
        if (nextStack.length === 0) {
          pendingBackScrollRestoreRef.current = true;
        }
      } else if (nextStack.length > prevLen) {
        setProductNavDir('forward');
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

  const { productById, productsByCategory, productCountByCategory } = useMemo(() => {
    const byId = new Map<string, ProductRecord>();
    const byCat = new Map<string, ProductRecord[]>();
    const counts = new Map<string, number>();
    for (const p of allActiveProducts) {
      byId.set(p.id, p);
      let list = byCat.get(p.categoryId);
      if (!list) {
        list = [];
        byCat.set(p.categoryId, list);
      }
      list.push(p);
      counts.set(p.categoryId, list.length);
    }
    return { productById: byId, productsByCategory: byCat, productCountByCategory: counts };
  }, [allActiveProducts]);

  const selectedProduct = useMemo(
    () => (currentProductId ? productById.get(currentProductId) ?? null : null),
    [productById, currentProductId],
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

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const recentlyViewedIds = useRecentlyViewedProductIds();
  const recentlyViewedProducts = useMemo(() => {
    const items: ProductRecord[] = [];
    for (const id of recentlyViewedIds) {
      const match = productById.get(id);
      if (match) items.push(match);
      if (items.length >= 10) break;
    }
    return items;
  }, [recentlyViewedIds, productById]);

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

  const filteredProducts = useMemo(() => {
    // Global search searches the complete catalogue across ALL categories cleanly
    const categoryBase =
      hasSearchQuery || !quickFilterCategoryId
        ? allActiveProducts
        : (productsByCategory.get(quickFilterCategoryId) ?? EMPTY_PRODUCTS);
    const base =
      activeFavoriteFilterSet && !hasSearchQuery
        ? categoryBase.filter((product) => activeFavoriteFilterSet.has(product.id))
        : categoryBase;
    const ranked = filterAndRankProducts(base, deferredSearchQuery, categoryById);
    if (ranked.length <= 1) return ranked;
    const seenIds = new Set<string>();
    return ranked.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
  }, [
    allActiveProducts,
    productsByCategory,
    categoryById,
    activeFavoriteFilterSet,
    quickFilterCategoryId,
    deferredSearchQuery,
    hasSearchQuery,
  ]);

  const handleOpenProduct = useCallback(
    (
      productId: string,
      originRect: OriginCardRect | null = null,
      appendToStack = false,
    ) => {
      if (pendingCarouselTransition) return;
      const now = performance.now();
      if (now - lastNavTapAtRef.current < 180) return;
      lastNavTapAtRef.current = now;
      if (!appendToStack) {
        savedShopScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
      }

      const targetProduct = productById.get(productId);
      if (targetProduct) {
        recordRecentlyViewedProduct(targetProduct.id);
      }
      preloadProductTransitionTarget(targetProduct);
      const isMobileOrAndroid =
        isNativeAndroid() || (typeof window !== 'undefined' && window.innerWidth < 768);

      if (targetProduct && isMobileOrAndroid && !shouldReduceMotion) {
        // Prioritize active category products matching the tapped product's real category
        const sameCategoryFull = productsByCategory.get(targetProduct.categoryId) ?? [targetProduct];
        const filteredSameCategory = filteredProducts.filter(
          (item) => item.categoryId === targetProduct.categoryId,
        );
        const categoryPool =
          filteredSameCategory.length >= 4
            ? filteredSameCategory
            : [...filteredSameCategory, ...sameCategoryFull];

        setPendingCarouselTransition({
          product: targetProduct,
          categoryProducts: categoryPool,
          originRect,
          appendToStack,
        });
        return;
      }

      setProductNavDir('forward');
      const nextStack = appendToStack ? [...productStackRef.current, productId] : [productId];
      setProductStack(nextStack);
      pushWebShopHistory(quickFilterCategoryRef.current, nextStack);
      window.scrollTo({ top: 0 });
    },
    [
      filteredProducts,
      pendingCarouselTransition,
      productById,
      productsByCategory,
      pushWebShopHistory,
      shouldReduceMotion,
    ],
  );

  useEffect(() => {
    if (!isAndroid) return;
    if (!quickFilterCategoryId && !favoritesOnly && !deferredSearchQuery.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) =>
        prev < PRODUCT_FEED_BATCH_SIZE ? PRODUCT_FEED_BATCH_SIZE : prev,
      );
    }, 390);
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
  const safeFeaturedIdx =
    featuredProducts.length > 0 ? featuredIdx % featuredProducts.length : 0;
  const featuredProduct = featuredProducts[safeFeaturedIdx] ?? allActiveProducts[0] ?? null;

  useEffect(() => {
    if (featuredProduct?.finishes && featuredProduct.finishes.length > 0) {
      setFeaturedFinishId(featuredProduct.finishes[0].id);
    } else {
      setFeaturedFinishId('');
    }
  }, [featuredProduct?.id]);

  const activeFeaturedFinish = useMemo(
    () =>
      featuredProduct?.finishes?.find((f) => f.id === featuredFinishId) ??
      featuredProduct?.finishes?.[0] ??
      null,
    [featuredProduct, featuredFinishId],
  );

  const featuredImageSrc = useMemo(() => {
    if (!featuredProduct) return SAFE_FALLBACK_PLACEHOLDER;
    const raw =
      activeFeaturedFinish?.image || featuredProduct.mediaUrl || featuredProduct.thumbnail;
    return imageStorageAdapter.resolveImageUrl(raw, SAFE_FALLBACK_PLACEHOLDER);
  }, [activeFeaturedFinish, featuredProduct]);

  const handleShareFeatured = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!featuredProduct) return;
    const catName = categoryById.get(featuredProduct.categoryId)?.name ?? 'TAITON Hardware';
    const outcome = await shareProductOrCopyLink({
      productId: featuredProduct.id,
      title: featuredProduct.productCode || featuredProduct.title,
      categoryId: featuredProduct.categoryId,
      categoryName: catName,
      finishName: activeFeaturedFinish?.name,
    });
    showShareOutcome(outcome);
  };

  return (
    <div
      className="relative min-h-screen w-full [overflow-x:clip]"
      style={{
        backgroundColor: '#EAF6FF',
        backgroundImage:
          'radial-gradient(ellipse 115% 75% at 50% 8%, #FFFFFF 0%, #EAF6FF 42%, #CEE8FA 80%, #9BC4E2 100%)',
      }}
    >
      <AnimatePresence
        mode="wait"
        custom={productNavDir}
        onExitComplete={() => {
          if (!selectedProduct && pendingBackScrollRestoreRef.current) {
            pendingBackScrollRestoreRef.current = false;
            window.requestAnimationFrame(() => {
              window.scrollTo({ top: savedShopScrollYRef.current, behavior: 'auto' });
            });
          }
        }}
      >
        {selectedProduct ? (
          <motion.div
            key={`shop-product-${selectedProduct.id}`}
            custom={productNavDir}
            initial={
              shouldReduceMotion || productNavDir === 'carousel'
                ? { opacity: 1 }
                : productNavDir === 'forward'
                  ? { opacity: 0, x: '12%', scale: 0.96 }
                  : { opacity: 0, x: '-10%', scale: 0.98 }
            }
            animate={{ opacity: 1, x: '0%', scale: 1 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : productNavDir === 'forward' || productNavDir === 'carousel'
                  ? { opacity: 0, x: '-10%', scale: 1.02 }
                  : { opacity: 0, x: '14%', scale: 0.96 }
            }
            transition={{
              duration: shouldReduceMotion || productNavDir === 'carousel' ? 0.01 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={productDetailLayer.style}
            className={productDetailLayer.className}
            ref={productDetailLayer.ref}
            onAnimationStart={productDetailLayer.onAnimationStart}
            onAnimationComplete={productDetailLayer.onAnimationComplete}
          >
            <Suspense fallback={<div className="min-h-screen w-full bg-[#EAF6FF]" />}>
              <LazyProductDetailScreen
                product={selectedProduct}
                category={categoryById.get(selectedProduct.categoryId) ?? null}
                isFavorite={favoriteSet.has(selectedProduct.id)}
                favoriteIds={favoriteIds}
                onToggleFavorite={toggleFavorite}
                onOpenBucket={() => setEnquirySheetOpen(true)}
                isActive={isActive}
                onSelectProduct={(related, rect) => {
                  handleOpenProduct(related.id, rect ?? null, true);
                }}
                onBack={() => {
                  if (
                    !isAndroid &&
                    typeof window !== 'undefined' &&
                    window.history.state?.taitonShopNav &&
                    parseWebShopHash(window.location.hash).productId
                  ) {
                    window.history.back();
                    return;
                  }
                  setProductNavDir('back');
                  setProductStack((prev) => {
                    const next = prev.slice(0, -1);
                    if (next.length === 0) {
                      pendingBackScrollRestoreRef.current = true;
                    } else {
                      window.scrollTo({ top: 0 });
                    }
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
          </motion.div>
        ) : (
          <motion.div
            key="shop-catalog-stage"
            custom={productNavDir}
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : productNavDir === 'back'
                  ? { opacity: 0, x: '-12%', scale: 0.96 }
                  : { opacity: 1 }
            }
            animate={{ opacity: 1, x: '0%', scale: 1 }}
            exit={
              shouldReduceMotion || Boolean(pendingCarouselTransition) || productNavDir === 'carousel'
                ? { opacity: 0 }
                : { opacity: 0, x: '-14%', scale: 1.04 }
            }
            transition={{
              duration:
                shouldReduceMotion || Boolean(pendingCarouselTransition) || productNavDir === 'carousel'
                  ? 0.01
                  : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={catalogStageLayer.className}
            ref={catalogStageLayer.ref}
            onAnimationStart={catalogStageLayer.onAnimationStart}
            onAnimationComplete={catalogStageLayer.onAnimationComplete}
          >
            <CrystalLiquidBackdrop className={isActive ? 'hidden sm:block' : 'hidden'} />

      {/* Sticky Architectural Light-Sky Glass Header */}
      <header className="taiton-safe-header taiton-shop-sticky-header sticky top-0 z-30 border-b border-[#D5E8F5] bg-[#FFFFFF]/[0.92] backdrop-blur-xl">
        <div className="px-4 py-3">
          <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (quickFilterCategoryId) {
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
              }}
              aria-label={quickFilterCategoryId ? 'Back to Collections' : 'Back to Home'}
              className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90 sm:h-10 sm:w-10"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
            </button>

            <div className="pointer-events-none flex min-w-0 items-center justify-center gap-1.5">
              <TaitonTriangle3D size="shop" />
              <TaitonWordmark className="h-[31px]" />
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                aria-label="Toggle Saved Favourites"
                aria-pressed={favoritesOnly}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-90 sm:h-10 sm:w-10 ${
                  favoritesOnly
                    ? 'border-[#87CEEB] bg-[#14367D] text-[#FFFFFF]'
                    : 'border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D]'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    favoritesOnly ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#14367D]'
                  }`}
                />
                {favoriteIds.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#87CEEB] px-1 font-mono text-[9px] font-bold text-[#14367D]">
                    {favoriteIds.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setEnquirySheetOpen(true)}
                aria-label="Open Bucket"
                className="taiton-liquid-control relative flex h-9 w-9 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90 sm:h-10 sm:w-10"
              >
                <Briefcase className="h-4 w-4 text-[#14367D]" />
                {getBucketTotalUnits(enquiryItems) > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14367D] px-1 font-mono text-[9px] font-bold text-[#FFFFFF]">
                    {getBucketTotalUnits(enquiryItems)}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Always-visible wide Search Bar (synced with official TAITON website, exact -3px = 47px height) */}
          <div className="mx-auto mt-3 max-w-6xl">
            {(() => {
              const searchInputPill = (
                <div className="flex h-[47px] items-center gap-2.5 rounded-full border border-white/10 bg-[#15161A] px-4 py-0 shadow-[0_10px_28px_-10px_rgba(12,18,30,0.45)] transition-colors focus-within:border-[#87CEEB]/50">
                  <Search className="h-4 w-4 shrink-0 text-[#8F96A3]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    inputMode="search"
                    enterKeyHint="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (isListening) void handleCancelVoiceSearch();
                    }}
                    placeholder="Search for TAITON Products"
                    aria-label="Search for TAITON Products"
                    className="w-full bg-transparent text-[13.5px] text-white placeholder-[#7C828E] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setVoiceStatus('idle');
                      }}
                      aria-label="Clear search"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-white/85 transition-colors hover:bg-white/25"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <VoiceMicButton
                    phase={voiceAnimPhase}
                    rmsLevel={voiceRms}
                    onTap={handleToggleVoiceSearch}
                  />
                </div>
              );

              if (!headerEffectsReady) {
                return (
                  <div className="w-full rounded-[24px] p-[2px]">
                    {searchInputPill}
                  </div>
                );
              }

              return (
                <AuroraSearchWrapper active={Boolean(isActive && !currentProductId && !enquirySheetOpen)}>
                  {searchInputPill}
                </AuroraSearchWrapper>
              );
            })()}
          </div>

          {/* Horizontal Crystal Category Filter + Screen Shortcut Strip */}
          <div className="mx-auto mt-3 max-w-6xl">
            <HorizontalMomentumRow scrollMode="free" className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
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
                }}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] transition-all active:scale-95 ${
                  quickFilterCategoryId === null
                    ? 'taiton-liquid-chip-active font-semibold text-[#FFFFFF]'
                    : 'taiton-liquid-chip font-medium text-[#476277] hover:border-[#87CEEB] hover:text-[#14367D]'
                }`}
              >
                <LayoutGrid
                  className={`h-3.5 w-3.5 ${
                    quickFilterCategoryId === null ? 'text-[#FFFFFF]' : 'text-[#14367D]'
                  }`}
                />
                <span>All Hardware</span>
              </button>

              {activeCategories.map((cat) => {
                const isQuickActive = quickFilterCategoryId === cat.id;
                const thumb = imageStorageAdapter.resolveImageUrl(
                  cat.thumbnail || cat.image,
                  SAFE_FALLBACK_PLACEHOLDER,
                );
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategoryForward(cat.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3 text-[12.5px] transition-all active:scale-95 ${
                    isQuickActive
                      ? 'taiton-liquid-chip-active font-semibold text-[#FFFFFF]'
                      : 'taiton-liquid-chip font-medium text-[#476277] hover:border-[#87CEEB] hover:text-[#14367D]'
                  }`}
                >
                  <img
                    src={thumb}
                    alt=""
                    decoding="async"
                    className="h-6 w-6 shrink-0 rounded-full border border-[#D5E8F5] object-cover"
                  />
                  <span>{cat.name}</span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 ${isQuickActive ? 'text-[#FFFFFF]' : 'text-[#14367D]'}`}
                  />
                </button>
              );
            })}
          </HorizontalMomentumRow>
        </div>
      </div>
    </header>

    <main style={{ perspective: '1200px' }} className="relative z-10 mx-auto max-w-6xl px-3.5 pt-4 sm:px-6 sm:pt-6">
      <AnimatePresence mode="wait" custom={categoryNavDir}>
        <motion.div
          key={quickFilterCategoryId ?? 'shop-all-directory'}
          custom={categoryNavDir}
          initial={
            shouldReduceMotion
              ? { opacity: 1 }
              : categoryNavDir === 'forward'
                ? { opacity: 0, x: '16%', scale: 0.96 }
                : { opacity: 0, x: '-14%', scale: 0.97 }
          }
          animate={{ opacity: 1, x: '0%', scale: 1 }}
          exit={
            shouldReduceMotion
              ? { opacity: 0 }
              : categoryNavDir === 'forward'
                ? { opacity: 0, x: '-14%', scale: 0.96 }
                : { opacity: 0, x: '16%', scale: 0.97 }
          }
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          style={categoryFilterLayer.style}
          className={categoryFilterLayer.className}
          ref={categoryFilterLayer.ref}
          onAnimationStart={categoryFilterLayer.onAnimationStart}
          onAnimationComplete={categoryFilterLayer.onAnimationComplete}
        >
      <div ref={shopDeckHostRef} data-vscroll-deck-host="true">
      {searchQuery.trim() && matchingCategories.length > 0 && (
        <section aria-label="Matching TAITON Categories" className="mb-5">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#14367D]">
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
                className="taiton-liquid-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#14367D] transition-colors hover:border-[#87CEEB]"
              >
                <span>{cat.name}</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#14367D]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          FEATURED CRYSTAL LIQUID GLASS SPOTLIGHT CARD
         ==================================================================== */}
      {!favoritesOnly && !searchQuery.trim() && !quickFilterCategoryId && featuredProduct && (
        <section aria-label="Featured Architectural Hardware" className="mb-6">
          <div
            ref={featuredCardRef}
            onTouchStart={(e) => {
              if (e.touches.length !== 1 || featuredProducts.length <= 1) return;
              const t = e.touches[0];
              featuredGestureRef.current.id = t.identifier;
              featuredGestureRef.current.startX = t.clientX;
              featuredGestureRef.current.startY = t.clientY;
              featuredGestureRef.current.dx = 0;
              featuredGestureRef.current.lock = 'pending';
            }}
            onTouchMove={(e) => {
              const g = featuredGestureRef.current;
              if (g.id === null) return;
              if (getActiveGestureAxis() === 'vertical') {
                g.lock = 'vertical';
                return;
              }
              const t = Array.from(e.touches).find((x) => x.identifier === g.id);
              if (!t) return;
              const dx = t.clientX - g.startX;
              const dy = t.clientY - g.startY;
              if (g.lock === 'pending') {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                if (Math.abs(dy) >= Math.abs(dx) * 1.05) {
                  g.lock = 'vertical';
                  return;
                }
                if (Math.abs(dx) >= Math.abs(dy) * 1.15) {
                  g.lock = 'horizontal';
                  setActiveGestureAxis('horizontal');
                } else {
                  return;
                }
              }
              if (g.lock === 'horizontal' && featuredCardRef.current) {
                g.dx = dx;
                const clamped = Math.max(-105, Math.min(105, dx));
                const scaleDown = 1 - Math.min(0.035, Math.abs(clamped) / 3000);
                featuredCardRef.current.style.willChange = 'transform';
                featuredCardRef.current.style.transition = 'none';
                featuredCardRef.current.style.transform = `translate3d(${(clamped * 0.65).toFixed(1)}px, 0, 0) scale(${scaleDown.toFixed(3)})`;
              }
            }}
            onTouchEnd={(e) => {
              const g = featuredGestureRef.current;
              if (g.id === null) return;
              if (!Array.from(e.changedTouches).some((x) => x.identifier === g.id)) return;
              const wasHoriz = g.lock === 'horizontal';
              const finalDx = g.dx;
              g.id = null;
              g.lock = 'pending';
              if (getActiveGestureAxis() === 'horizontal') {
                setActiveGestureAxis(null);
              }
              if (featuredCardRef.current) {
                featuredCardRef.current.style.transition =
                  'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)';
                featuredCardRef.current.style.transform = 'translate3d(0px, 0, 0) scale(1)';
                if (featuredResetTimerRef.current !== null) {
                  window.clearTimeout(featuredResetTimerRef.current);
                }
                featuredResetTimerRef.current = window.setTimeout(() => {
                  featuredResetTimerRef.current = null;
                  if (featuredCardRef.current) featuredCardRef.current.style.willChange = 'auto';
                }, 370);
              }
              if (wasHoriz && Math.abs(finalDx) > 36 && featuredProducts.length > 1) {
                g.suppressClickUntil = performance.now() + 260;
                const step = finalDx < 0 ? 1 : -1;
                setFeaturedDir(step);
                setFeaturedIdx(
                  (prev) => (prev + step + featuredProducts.length) % featuredProducts.length,
                );
              }
            }}
            onTouchCancel={() => {
              featuredGestureRef.current.id = null;
              featuredGestureRef.current.lock = 'pending';
              if (getActiveGestureAxis() === 'horizontal') {
                setActiveGestureAxis(null);
              }
              if (featuredCardRef.current) {
                featuredCardRef.current.style.transition = '';
                featuredCardRef.current.style.transform = '';
              }
            }}
            onClick={(e) => {
              if (performance.now() < featuredGestureRef.current.suppressClickUntil) {
                e.stopPropagation();
                return;
              }
              const r = e.currentTarget.getBoundingClientRect();
              handleOpenProduct(featuredProduct.id, {
                left: r.left,
                top: r.top,
                width: r.width,
                height: r.height,
              });
            }}
            className="taiton-crystal-card relative cursor-pointer overflow-hidden !rounded-[28px] p-4 touch-pan-y sm:p-6"
            style={{
              background:
                'radial-gradient(circle at 75% 28%, rgba(255, 255, 255, 0.96) 0%, rgba(234, 246, 255, 0.94) 50%, rgba(206, 232, 250, 0.92) 100%)',
            }}
          >
            <AnimatePresence mode="wait" custom={featuredDir}>
              <motion.div
                key={featuredProduct.id}
                custom={featuredDir}
                initial={
                  shouldReduceMotion
                    ? { opacity: 1 }
                    : { opacity: 0.15, x: featuredDir * 84, scale: 0.93 }
                }
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0.15, x: -featuredDir * 72, scale: 0.93 }
                }
                transition={{ duration: shouldReduceMotion ? 0.01 : 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 items-center gap-3"
              >
              {/* Left Editorial Info Column */}
              <div className="col-span-7 space-y-2.5 pr-1 sm:col-span-6">
                <span className="inline-block font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#14367D]">
                  FEATURED SERIES
                </span>

                <div>
                    <h2 className="line-clamp-2 font-display text-[20px] font-semibold leading-tight text-[#172B3A] sm:text-[26px]">
                      {featuredProduct.productCode || featuredProduct.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-[#476277] sm:text-xs">
                      {featuredProduct.description}
                    </p>
                    <div className="mt-2 font-mono text-[11px] font-semibold text-[#14367D]">
                      {categoryById.get(featuredProduct.categoryId)?.name}
                    </div>
                </div>

                {/* Selectable Finish Thumbnails directly on card */}
                {featuredProduct.finishes && featuredProduct.finishes.length > 0 && (
                  <div
                    className="flex items-center gap-1.5 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {featuredProduct.finishes.slice(0, 4).map((fin) => {
                      const isFinSelected = fin.id === activeFeaturedFinish?.id;
                      const swSrc = imageStorageAdapter.resolveImageUrl(
                        fin.thumbnail,
                        SAFE_FALLBACK_PLACEHOLDER,
                      );
                      return (
                        <button
                          key={fin.id}
                          type="button"
                          onClick={() => setFeaturedFinishId(fin.id)}
                          aria-label={`Preview ${fin.name}`}
                          className={`h-6 w-6 overflow-hidden rounded-full border transition-transform active:scale-90 ${
                            isFinSelected
                              ? 'scale-110 border-[#14367D] ring-2 ring-[#87CEEB]'
                              : 'border-[#D5E8F5] opacity-85 hover:opacity-100'
                          }`}
                        >
                          <img src={swSrc} alt="" className="h-full w-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Quick Switcher Arrows for Featured Items */}
                {featuredProducts.length > 1 && (
                  <div
                    className="flex items-center gap-1.5 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setFeaturedDir(-1);
                        setFeaturedIdx(
                          (prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length,
                        );
                      }}
                      aria-label="Previous featured hardware"
                      className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#14367D] active:scale-90"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono text-[9.5px] text-[#476277]">
                      {safeFeaturedIdx + 1}/{featuredProducts.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFeaturedDir(1);
                        setFeaturedIdx((prev) => (prev + 1) % featuredProducts.length);
                      }}
                      aria-label="Next featured hardware"
                      className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#14367D] active:scale-90"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Right Spotlight Image + Floating Share/Crystal Heart */}
              <div className="relative col-span-5 sm:col-span-6">
                <div className="relative aspect-[3/3.6] w-full overflow-hidden rounded-[20px] border border-[#D5E8F5] bg-[#FFFFFF] shadow-md sm:aspect-[4/3.6]">
                  <img
                    src={featuredImageSrc}
                    alt={featuredProduct.title}
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500"
                  />
                </div>

                {/* Right-Side Share & Heart Actions */}
                <div className="absolute -bottom-1 right-1 flex flex-col gap-1.5 sm:bottom-2 sm:right-2">
                  <button
                    type="button"
                    onClick={handleShareFeatured}
                    aria-label="Share featured product"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#14367D] shadow-md backdrop-blur-md active:scale-90"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(featuredProduct.id, e)}
                    aria-label="Save featured product"
                    className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all active:scale-90 ${
                      favoriteSet.has(featuredProduct.id)
                        ? 'border-[#87CEEB] bg-[#14367D] text-[#FFFFFF]'
                        : 'border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#14367D]'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        favoriteSet.has(featuredProduct.id) ? 'fill-[#FFFFFF]' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* ====================================================================
          11 CATEGORIES CRYSTAL LIQUID GLASS DIRECTORY
         ==================================================================== */}
      {!favoritesOnly && !searchQuery.trim() && !quickFilterCategoryId && activeCategories.length > 0 && (
        <section aria-label="Browse all 11 TAITON categories" className="mb-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-medium tracking-tight text-[#172B3A]">
              Collections ({activeCategories.length})
            </h2>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#14367D]">
              Tap to explore
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {activeCategories.map((cat, idx) => {
              const thumbSrc = imageStorageAdapter.resolveImageUrl(
                cat.image || cat.thumbnail,
                SAFE_FALLBACK_PLACEHOLDER,
              );
              const count = productCountByCategory.get(cat.id) ?? 0;

              return (
                <VerticalScrollCard key={cat.id} index={idx}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategoryForward(cat.id)}
                    className="taiton-crystal-card group flex w-full items-center gap-2.5 !rounded-2xl p-2 text-left transition-colors duration-200 hover:border-[#87CEEB] active:scale-[0.98]"
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#D5E8F5] bg-[#EAF6FF]">
                      <img
                        src={thumbSrc}
                        alt={cat.name}
                        decoding="async"
                        draggable={false}
                        onError={(e) => {
                          if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                            e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                          }
                        }}
                        className="h-full w-full object-cover lg:transition-transform lg:duration-500 lg:group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#14367D]">
                        {String(idx + 1).padStart(2, '0')} · {count} ITEMS
                      </span>
                      <span className="mt-0.5 line-clamp-2 font-sans text-[12px] font-semibold leading-tight text-[#172B3A]">
                        {cat.name}
                      </span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#476277] transition-transform group-hover:translate-x-0.5 group-hover:text-[#14367D]" />
                  </button>
                </VerticalScrollCard>
              );
            })}
          </div>
        </section>
      )}

      {/* ====================================================================
          RECENTLY VIEWED (Up to 10 unique products)
         ==================================================================== */}
      {!favoritesOnly && !searchQuery.trim() && !quickFilterCategoryId && recentlyViewedProducts.length > 0 && (
        <section aria-label="Recently Viewed Products" className="mb-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-medium tracking-tight text-[#172B3A]">
              Recently Viewed
            </h2>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#14367D]">
              {recentlyViewedProducts.length} / 10
            </span>
          </div>

          <HorizontalMomentumRow className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-stretch gap-3 overflow-x-auto pb-2">
            {recentlyViewedProducts.map((recent) => {
              const recentImg = imageStorageAdapter.resolveImageUrl(
                recent.thumbnail || recent.mediaUrl,
                SAFE_FALLBACK_PLACEHOLDER,
              );
              const recentCode = recent.productCode || recent.title;
              return (
                <button
                  key={`recent-${recent.id}`}
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    handleOpenProduct(recent.id, {
                      left: rect.left,
                      top: rect.top,
                      width: rect.width,
                      height: rect.height,
                    });
                  }}
                  className="taiton-crystal-card group flex w-[132px] shrink-0 flex-col overflow-hidden !rounded-2xl p-2 text-left transition-transform duration-200 hover:border-[#87CEEB] active:scale-[0.97]"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#FFFFFF]">
                    <img
                      src={recentImg}
                      alt={recentCode}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      onError={(e) => {
                        if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                          e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                        }
                      }}
                      className="h-full w-full object-contain p-1 transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <span className="mt-2 line-clamp-1 font-sans text-[11.5px] font-semibold text-[#172B3A]">
                    {recentCode}
                  </span>
                </button>
              );
            })}
          </HorizontalMomentumRow>
        </section>
      )}

      {/* ====================================================================
          TWO-COLUMN PRODUCT FEED (Deferred past 340ms entry slide when below fold)
         ==================================================================== */}
      {(feedReady || Boolean(quickFilterCategoryId || favoritesOnly || searchQuery.trim())) && (
      <section aria-label="Product Discovery Feed">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium tracking-tight text-[#172B3A]">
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
              className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#14367D]"
            >
              Show All
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="taiton-crystal-card mx-auto mt-6 max-w-md !rounded-[28px] p-8 text-center">
            <p className="font-display text-lg font-medium text-[#172B3A]">
              {favoritesOnly ? 'No saved items yet' : 'No matching hardware found'}
            </p>
            <p className="mt-1.5 text-sm text-[#476277]">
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
              className="mt-4 inline-flex items-center rounded-full border border-[#87CEEB] bg-[#14367D] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#FFFFFF]"
            >
              Show All Items
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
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
                  className="taiton-liquid-pill rounded-full px-5 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#14367D]"
                >
                  Load More ({renderedProducts.length} / {filteredProducts.length})
                </button>
              </div>
            )}
          </>
        )}
      </section>
      )}
      </div>
        </motion.div>
      </AnimatePresence>
    </main>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          DEDICATED BUCKET SCREEN (Reference 4 + Reference 5 + WhatsApp Adapter)
         ====================================================================== */}
      <BucketScreen
        open={enquirySheetOpen}
        onClose={() => setEnquirySheetOpen(false)}
        onOpenProduct={(productId) => handleOpenProduct(productId, null, false)}
      />

      {pendingCarouselTransition && (
        <ShopCircularCarouselTransition
          selectedProduct={pendingCarouselTransition.product}
          categoryProducts={pendingCarouselTransition.categoryProducts}
          originRect={pendingCarouselTransition.originRect}
          onReadyForDetail={() => {
            const { product, appendToStack } = pendingCarouselTransition;
            setProductNavDir('carousel');
            const nextStack = appendToStack ? [...productStackRef.current, product.id] : [product.id];
            setProductStack(nextStack);
            pushWebShopHistory(quickFilterCategoryRef.current, nextStack);
            window.scrollTo({ top: 0 });
          }}
          onComplete={() => {
            setPendingCarouselTransition(null);
          }}
          onCancel={() => {
            setPendingCarouselTransition(null);
          }}
          onWebGLUnavailable={() => {
            const { product, appendToStack } = pendingCarouselTransition;
            setPendingCarouselTransition(null);
            setProductNavDir('forward');
            const nextStack = appendToStack ? [...productStackRef.current, product.id] : [product.id];
            setProductStack(nextStack);
            pushWebShopHistory(quickFilterCategoryRef.current, nextStack);
            window.scrollTo({ top: 0 });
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
              : 'border-[#87CEEB] bg-[#14367D]/95 text-white'
          }`}
        >
          {shareFeedback.text}
        </div>
      )}
    </div>
  );
}
