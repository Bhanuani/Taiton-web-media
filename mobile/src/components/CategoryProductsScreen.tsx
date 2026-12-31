import React, { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  Search,
  X,
} from 'lucide-react';
import type { CategoryRecord, ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import {
  hasShopCategoryIcon,
  isDarkStudioCategory,
  resolveShopCategoryIcon,
} from '../utils/categoryThumbnails';
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import { AuroraSearchWrapper } from './AuroraSearchWrapper';
import { useTransientTransitionLayer } from '../utils/smoothScrollMotion';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { useWorkerProductSearch } from '../utils/catalogSearchWorkerClient';
import { preloadProductTransitionTarget } from '../utils/productTransitionPreload';
import { VerticalScrollCard } from './VerticalScrollCard';
import { InstagramHeartOverlay, useDoubleTapLike } from './InstagramLikeInteraction';
import {
  TaitonCardSkeletonGrid,
  TaitonNotFoundAnimation,
  TaitonOrbitLoader,
} from './TaitonMotionFeedback';
import {
  captureActiveProductDetailHero,
  measureCardOriginRect,
  ProductCardSharedTransitionOverlay,
  type OriginCardRect,
  type ProductShowcaseJob,
} from './ProductCardSharedTransition';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { buildCategoryPanelRevealVariants } from '../utils/navigation3dTransitions';

const PRODUCT_FEED_BATCH_SIZE = 20;

const LazyProductDetailScreen = lazy(() =>
  import('./ProductDetailScreen').then((m) => ({ default: m.ProductDetailScreen })),
);

interface CategoryProductsScreenProps {
  categoryId: string;
  favoriteIds: string[];
  onToggleFavorite: (productId: string, event?: React.MouseEvent) => void;
  onSelectCategory: (categoryId: string) => void;
  onBack: () => void;
  onSelectProduct?: (product: ProductRecord) => void;
}

interface CategoryProductCardProps {
  index: number;
  product: ProductRecord;
  fallbackSubtitle?: string;
  isFavorite: boolean;
  onOpen: (product: ProductRecord, originRect?: OriginCardRect | null) => void;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
}

const CategoryProductCard = memo(function CategoryProductCard({
  index,
  product,
  fallbackSubtitle,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: CategoryProductCardProps) {
  const imageSrc = imageStorageAdapter.resolveImageUrl(
    product.thumbnail || product.mediaUrl,
    SAFE_FALLBACK_PLACEHOLDER,
  );
  const finishCount = product.finishes?.length ?? 0;
  const displayCode = product.productCode || product.title;
  const { burst, handlePointerDownGuard, handleTapInteraction } = useDoubleTapLike({
    productId: product.id,
    isFavorite,
    onToggleFavorite,
    onSingleTapOpen: (rect) => onOpen(product, rect),
  });

  return (
    <VerticalScrollCard index={index} revealKey={`cat-${product.id}`}>
      <article
        data-product-id={product.id}
        data-testid={`cat-product-card-${product.id}`}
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
          className="h-full w-full p-0.5"
          imgClassName="transition-transform duration-300 group-hover:scale-105"
        />

        <InstagramHeartOverlay burst={burst} />

        {finishCount > 0 && (
          <span className="absolute left-2 top-2 z-20 rounded-full border border-[#D6D6D6] bg-[#FFFFFF]/95 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#0066CC]">
            {finishCount} Finishes
          </span>
        )}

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

      <div className="flex flex-1 flex-col justify-between px-1.5 pb-1 pt-2.5">
        <div>
          <h2 className="line-clamp-2 font-sans text-[13.5px] font-bold leading-snug text-[#1D1D1F]">
            {displayCode}
          </h2>
          {(product.description || product.subtitle || fallbackSubtitle) && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#707070]">
              {product.description || product.subtitle || fallbackSubtitle}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-[#D6D6D6] pt-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0066CC]">
            {product.availabilityLabel || 'Enquire'}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[#86868B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0066CC]" />
        </div>
      </div>
      </article>
    </VerticalScrollCard>
  );
});

export function CategoryProductsScreen({
  categoryId,
  favoriteIds,
  onToggleFavorite,
  onSelectCategory,
  onBack,
  onSelectProduct,
}: CategoryProductsScreenProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeCategories = useActiveCategories();
  const allProducts = useActiveProducts();
  const categoryProducts = useActiveProducts(categoryId);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [productStack, setProductStack] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PRODUCT_FEED_BATCH_SIZE);
  const [categoryNavDir, setCategoryNavDir] = useState<'forward' | 'back'>('forward');
  const [openingShowcase, setOpeningShowcase] = useState<ProductShowcaseJob | null>(null);
  const [closingFadeSnap, setClosingFadeSnap] = useState<{
    product: ProductRecord;
    scrollY: number;
    active: boolean;
  } | null>(null);
  const openingShowcaseRef = useRef(openingShowcase);
  openingShowcaseRef.current = openingShowcase;
  const productStackRef = useRef(productStack);
  productStackRef.current = productStack;
  const triggerCloseRef = useRef<() => void>(() => {});
  const savedScrollYRef = useRef(0);
  const lastNavTapAtRef = useRef(0);
  const transitionSeqRef = useRef(0);
  const closingTimerRef = useRef<number | null>(null);
  const closeRaf1Ref = useRef<number | null>(null);
  const closeRaf2Ref = useRef<number | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const productDetailLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });
  const catalogStageLayer = useTransientTransitionLayer({
    baseClassName: 'relative min-h-screen w-full [overflow-x:clip] bg-transparent pb-28 text-[#1D1D1F]',
  });
  const categoryGridLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: true,
    applyDesktopWillChange: false,
  });

  useEffect(() => {
    void import('./ProductDetailScreen');
  }, []);

  const selectedCategory: CategoryRecord | null = useMemo(
    () => activeCategories.find((cat) => cat.id === categoryId) ?? null,
    [activeCategories, categoryId],
  );

  const categoryById = useMemo(() => {
    const map = new Map<string, CategoryRecord>();
    activeCategories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [activeCategories]);

  const currentProductId =
    productStack.length > 0 ? productStack[productStack.length - 1] : null;

  const selectedProduct = useMemo(
    () =>
      currentProductId
        ? allProducts.find((p) => p.id === currentProductId) ?? null
        : null,
    [allProducts, currentProductId],
  );
  const categoryDeckHostRef = useRef<HTMLDivElement | null>(null);
  const isGridVisible = selectedProduct === null;

  useEffect(() => {
    const host = categoryDeckHostRef.current;
    if (!isGridVisible || !host) return;
    return attachVerticalScrollDeck(host, {
      scrollRoot: null,
      maxVelocityOffsetPx: 24,
      maxVelocityScaleDrop: 0.06,
    });
  }, [isGridVisible, categoryId, favoritesOnly, deferredSearchQuery]);

  useEffect(() => {
    setProductStack([]);
  }, [categoryId]);

  useEffect(() => {
    return () => {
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
    };
  }, []);

  useEffect(() => {
    const onAndroidBack = (e: Event) => {
      if (openingShowcaseRef.current) {
        e.preventDefault();
        transitionSeqRef.current += 1;
        setOpeningShowcase(null);
        if (productStackRef.current.length > 0) {
          setProductStack([]);
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
          });
        }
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
      }
    };
    window.addEventListener('taiton:android-back', onAndroidBack);
    return () => window.removeEventListener('taiton:android-back', onAndroidBack);
  }, [productStack.length]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const hasSearchQuery = deferredSearchQuery.trim().length > 0;

  const workerSearched = useWorkerProductSearch(allProducts, deferredSearchQuery, categoryById);

  const visibleProducts = useMemo(() => {
    if (hasSearchQuery) {
      return workerSearched;
    }
    return favoritesOnly
      ? categoryProducts.filter((product) => favoriteSet.has(product.id))
      : categoryProducts;
  }, [categoryProducts, favoriteSet, favoritesOnly, hasSearchQuery, workerSearched]);

  const renderedProducts = useMemo(
    () => visibleProducts.slice(0, visibleCount),
    [visibleProducts, visibleCount],
  );

  useEffect(() => {
    setVisibleCount(PRODUCT_FEED_BATCH_SIZE);
  }, [categoryId, favoritesOnly, deferredSearchQuery]);

  useEffect(() => {
    if (visibleCount >= visibleProducts.length) return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(prev + PRODUCT_FEED_BATCH_SIZE, visibleProducts.length),
          );
        }
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, visibleProducts.length]);

  const categoryFavCount = useMemo(
    () => categoryProducts.filter((p) => favoriteSet.has(p.id)).length,
    [categoryProducts, favoriteSet],
  );

  const lastOriginByProductRef = useRef(new Map<string, OriginCardRect>());

  const triggerCloseToCategory = useCallback(() => {
    const closingId = productStackRef.current[productStackRef.current.length - 1];
    const activeProd = closingId ? allProducts.find((p) => p.id === closingId) ?? null : null;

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

    const fallbackThumbSrc = imageStorageAdapter.resolveImageUrl(
      activeProd.thumbnail || activeProd.mediaUrl,
      SAFE_FALLBACK_PLACEHOLDER,
    );

    if (savedOrigin) {
      const seq = ++transitionSeqRef.current;
      setOpeningShowcase({
        seq,
        mode: 'close',
        product: activeProd,
        imageSrc: snapshot.imageSrc,
        fallbackImageSrc: fallbackThumbSrc,
        imageFilter: snapshot.imageFilter,
        imageHasAlpha: snapshot.imageHasAlpha,
        originRect: savedOrigin,
        detailHeroRect: snapshot.detailHeroRect,
      });
      closeRaf1Ref.current = window.requestAnimationFrame(() => {
        closeRaf1Ref.current = null;
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
        }
      });
      return;
    }

    closeRaf1Ref.current = window.requestAnimationFrame(() => {
      closeRaf1Ref.current = null;
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
      }
      closeRaf2Ref.current = window.requestAnimationFrame(() => {
        closeRaf2Ref.current = null;
        const cardEl = document.querySelector<HTMLElement>(
          `[data-testid="cat-product-card-${CSS.escape(activeProd.id)}"]`,
        );
        const liveTargetRect = measureCardOriginRect(cardEl);
        const seq = ++transitionSeqRef.current;
        setOpeningShowcase({
          seq,
          mode: 'close',
          product: activeProd,
          imageSrc: snapshot.imageSrc,
          fallbackImageSrc: fallbackThumbSrc,
          imageFilter: snapshot.imageFilter,
          imageHasAlpha: snapshot.imageHasAlpha,
          originRect: liveTargetRect,
          detailHeroRect: snapshot.detailHeroRect,
        });
      });
    });
  }, [allProducts]);
  triggerCloseRef.current = triggerCloseToCategory;

  const openProductDetail = useCallback(
    (
      product: ProductRecord,
      originRect: OriginCardRect | null = null,
      preserveScroll = false,
    ) => {
      if (openingShowcaseRef.current) return;
      const now = performance.now();
      if (now - lastNavTapAtRef.current < 180) return;
      lastNavTapAtRef.current = now;

      if (closingTimerRef.current !== null) {
        window.clearTimeout(closingTimerRef.current);
        closingTimerRef.current = null;
      }
      setClosingFadeSnap(null);

      if (onSelectProduct) {
        onSelectProduct(product);
        return;
      }
      preloadProductTransitionTarget(product);
      if (!preserveScroll) {
        savedScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
        if (originRect) {
          lastOriginByProductRef.current.set(product.id, originRect);
        }
      }

      if (!preserveScroll) {
        const thumbSrc = imageStorageAdapter.resolveImageUrl(
          product.thumbnail || product.mediaUrl,
          SAFE_FALLBACK_PLACEHOLDER,
        );
        const primarySrc = imageStorageAdapter.resolveImageUrl(
          product.mediaUrl || product.thumbnail,
          SAFE_FALLBACK_PLACEHOLDER,
        );
        const seq = ++transitionSeqRef.current;
        setOpeningShowcase({
          seq,
          mode: 'open',
          product,
          imageSrc: primarySrc,
          fallbackImageSrc: thumbSrc,
          categoryName: selectedCategory?.name ?? 'TAITON',
          originRect,
        });
        return;
      }

      setProductStack((prev) => [...prev, product.id]);
      window.scrollTo({ top: 0 });
    },
    [onSelectProduct],
  );

  const displayedDetailProduct = selectedProduct ?? closingFadeSnap?.product ?? null;
  const prodCategory = displayedDetailProduct
    ? categoryById.get(displayedDetailProduct.categoryId) ?? selectedCategory
    : null;
  const isDismissingDetail = Boolean(!selectedProduct && closingFadeSnap);

  return (
    <div className="relative min-h-screen w-full [overflow-x:clip] bg-[#FFFFFF]">
      {displayedDetailProduct && (
        <div
          key={`cat-product-stage-${displayedDetailProduct.id}`}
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
              category={prodCategory}
              isFavorite={favoriteSet.has(displayedDetailProduct.id)}
              favoriteIds={favoriteIds}
              onToggleFavorite={onToggleFavorite}
              isActive={!isDismissingDetail}
              onSelectProduct={(related, rect) => {
                openProductDetail(related, rect ?? null, true);
              }}
              onBack={() => {
                if (openingShowcaseRef.current) {
                  transitionSeqRef.current += 1;
                  setOpeningShowcase(null);
                  setProductStack([]);
                  window.requestAnimationFrame(() => {
                    window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
                  });
                  return;
                }
                if (productStackRef.current.length <= 1) {
                  triggerCloseToCategory();
                  return;
                }
                setProductStack((prev) => prev.slice(0, -1));
                window.scrollTo({ top: 0 });
              }}
            />
          </Suspense>
        </div>
      )}

      <div
        aria-hidden={Boolean(selectedProduct)}
        style={selectedProduct ? { display: 'none' } : undefined}
      >
        <div
          className={catalogStageLayer.className}
          ref={catalogStageLayer.ref}
        >
            <CrystalLiquidBackdrop categoryId={categoryId} />

      {/* Sticky Apple Minimalist Header + Visual 11-Category Pill Strip */}
      <header className="taiton-safe-header sticky top-0 z-30 border-b border-[#D6D6D6] bg-[#FFFFFF]/95 backdrop-blur-xl">
        <div className="px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Shop"
                className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90 sm:h-10 sm:w-10"
              >
                <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
              </button>
              <div className="min-w-0">
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0066CC]">
                  TAITON COLLECTION
                </span>
                <h1 className="truncate font-display text-[17px] font-semibold tracking-tight text-[#1D1D1F] sm:text-[22px]">
                  {selectedCategory?.name ?? 'Category Hardware'}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Search category products"
                aria-pressed={searchOpen}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-90 sm:h-10 sm:w-10 ${
                  searchOpen
                    ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                    : 'border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]'
                }`}
              >
                {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                aria-label="Filter favourite products in category"
                aria-pressed={favoritesOnly}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-90 sm:h-10 sm:w-10 ${
                  favoritesOnly
                    ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                    : 'border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    favoritesOnly ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#1D1D1F]'
                  }`}
                />
                {categoryFavCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071E3] px-1 font-mono text-[9px] font-bold text-[#FFFFFF] shadow-sm">
                    {categoryFavCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="mx-auto mt-3 max-w-6xl">
              <AuroraSearchWrapper active={searchOpen && !selectedProduct}>
                <div className="flex items-center gap-2 rounded-full border border-[#D6D6D6] bg-[#FAFAFC] px-4 py-2 shadow-sm focus-within:border-[#0066CC]">
                  <Search className="h-4 w-4 shrink-0 text-[#0066CC]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search in ${selectedCategory?.name ?? 'category'}...`}
                    className="w-full bg-transparent text-sm text-[#1D1D1F] placeholder-[#86868B] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-medium text-[#0066CC]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </AuroraSearchWrapper>
            </div>
          )}

          {/* Horizontal 11-Category Pill Rail with Thumbnail Icons */}
          <div className="mx-auto mt-3 max-w-6xl">
            <HorizontalMomentumRow scrollMode="free" className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={onBack}
                aria-label="All Shop Categories"
                className="taiton-liquid-chip inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#1D1D1F] transition-transform active:scale-95"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[#0066CC]" />
                <span>All</span>
              </button>

              {activeCategories.map((cat) => {
                const isSelected = cat.id === selectedCategory?.id;
                const isShopIcon = hasShopCategoryIcon(cat.id);
                const thumb = resolveShopCategoryIcon(
                  cat,
                  SAFE_FALLBACK_PLACEHOLDER,
                  'thumbnail',
                );
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryNavDir('forward');
                      onSelectCategory(cat.id);
                    }}
                    aria-pressed={isSelected}
                    className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3 text-[12.5px] transition-all active:scale-95 ${
                      isSelected
                        ? 'taiton-liquid-chip-active font-semibold text-[#FFFFFF]'
                        : 'taiton-liquid-chip font-medium text-[#707070] hover:border-[#0066CC] hover:text-[#1D1D1F]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D6D6D6] ${
                        isShopIcon && isDarkStudioCategory(cat.id) ? 'bg-[#1D1D1F]' : 'bg-[#FFFFFF]'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt=""
                        decoding="async"
                        className={
                          isShopIcon
                            ? 'h-full w-full object-contain p-0.5'
                            : 'h-full w-full object-cover'
                        }
                      />
                    </span>
                    <span>{cat.name}</span>
                    {isSelected && <ChevronRight className="h-3.5 w-3.5 text-[#FFFFFF]" />}
                  </button>
                );
              })}
            </HorizontalMomentumRow>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-3.5 pt-4 sm:px-6 sm:pt-6">
        {/* Category Header Summary Strip */}
        <div className="taiton-crystal-surface mb-4 flex items-center justify-between gap-3 !rounded-2xl px-4 py-3">
          <div className="min-w-0">
            <div className="font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0066CC]">
              {visibleProducts.length} {visibleProducts.length === 1 ? 'ITEM' : 'ITEMS'} AVAILABLE
            </div>
            {selectedCategory?.description && (
              <p className="mt-0.5 line-clamp-1 text-xs text-[#707070]">
                {selectedCategory.description}
              </p>
            )}
          </div>
        </div>

        {/* Two-Column Crystal Product Grid */}
        <AnimatePresence mode="wait" custom={categoryNavDir}>
          <motion.div
            key={`${categoryId}-${favoritesOnly}-${searchQuery}`}
            custom={categoryNavDir}
            variants={buildCategoryPanelRevealVariants(Boolean(shouldReduceMotion))}
            initial="initial"
            animate="animate"
            exit="exit"
            style={categoryGridLayer.style}
            className={categoryGridLayer.className}
            ref={categoryGridLayer.ref}
            onAnimationStart={categoryGridLayer.onAnimationStart}
            onAnimationComplete={categoryGridLayer.onAnimationComplete}
          >
            <div ref={categoryDeckHostRef} data-vscroll-deck-host="true">
            {activeCategories.length > 0 && !selectedCategory ? (
              <div className="mt-6">
                <TaitonNotFoundAnimation
                  title="Category Unavailable"
                  description="This hardware collection could not be found in the active catalog."
                  onBrowseShop={onBack}
                  testId="taiton-404-state"
                />
              </div>
            ) : searchQuery !== deferredSearchQuery ? (
              <TaitonCardSkeletonGrid count={4} />
            ) : visibleProducts.length === 0 ? (
              <div className="taiton-bronze-showcase mx-auto mt-8 max-w-md !rounded-[28px] p-8 text-center">
                <p className="font-display text-lg font-medium text-[#1D1D1F]">
                  {favoritesOnly
                    ? 'No favourite products in this category'
                    : 'No matching products'}
                </p>
                <p className="mt-1.5 text-sm text-[#707070]">
                  {favoritesOnly
                    ? 'Tap the heart icon on any product card to save it here.'
                    : 'Try clearing your search filter or choosing another category.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFavoritesOnly(false);
                    setSearchQuery('');
                  }}
                  className="taiton-bronze-pill-primary mt-4 inline-flex items-center rounded-full px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.16em]"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {renderedProducts.map((product, idx) => (
                    <CategoryProductCard
                      key={product.id}
                      index={idx}
                      product={product}
                      fallbackSubtitle={
                        categoryById.get(product.categoryId)?.name ?? selectedCategory?.name
                      }
                      isFavorite={favoriteSet.has(product.id)}
                      onOpen={openProductDetail}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))}
                </div>
                {visibleCount < visibleProducts.length && (
                  <div ref={loadMoreRef} className="mt-6 flex flex-col items-center gap-2 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCount((prev) =>
                          Math.min(prev + PRODUCT_FEED_BATCH_SIZE, visibleProducts.length),
                        )
                      }
                      className="taiton-liquid-pill rounded-full px-5 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#1D1D1F] transition-colors hover:border-[#0066CC]"
                    >
                      Show More ({visibleCount} of {visibleProducts.length})
                    </button>
                  </div>
                )}
              </>
            )}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>
        </div>
      </div>

      {openingShowcase && (
        <ProductCardSharedTransitionOverlay
          job={openingShowcase}
          shouldReduceMotion={Boolean(shouldReduceMotion)}
          onRevealDetail={(seq) => {
            if (transitionSeqRef.current !== seq) return;
            setProductStack((prev) => [...prev, openingShowcase.product.id]);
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
    </div>
  );
}
