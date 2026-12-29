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
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import { AuroraSearchWrapper } from './AuroraSearchWrapper';
import { isNativeAndroid } from '../native/capacitorBridge';
import { useTransientTransitionLayer } from '../utils/smoothScrollMotion';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { filterAndRankProducts } from '../utils/voiceSearchMatcher';
import { preloadProductTransitionTarget } from '../utils/productTransitionPreload';
import { VerticalScrollCard } from './VerticalScrollCard';
import {
  type OriginCardRect,
  ShopCircularCarouselTransition,
  warmShopCircularCarousel,
} from './ShopCircularCarouselTransition';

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

  return (
    <VerticalScrollCard index={index}>
      <article
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onOpen(product, {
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

        {finishCount > 0 && (
          <span className="absolute left-2 top-2 rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#14367D]">
            {finishCount} Finishes
          </span>
        )}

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
          <h2 className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-[#172B3A]">
            {displayCode}
          </h2>
          {(product.description || product.subtitle || fallbackSubtitle) && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#476277]">
              {product.description || product.subtitle || fallbackSubtitle}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-[#D5E8F5] pt-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#14367D]">
            {product.availabilityLabel || 'Enquire'}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[#476277] transition-transform group-hover:translate-x-0.5 group-hover:text-[#14367D]" />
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
  const [productNavDir, setProductNavDir] = useState<'forward' | 'back' | 'carousel'>('forward');
  const [pendingCarouselTransition, setPendingCarouselTransition] = useState<{
    product: ProductRecord;
    categoryProducts: ProductRecord[];
    originRect: OriginCardRect | null;
  } | null>(null);
  const savedScrollYRef = useRef(0);
  const pendingBackScrollRestoreRef = useRef(false);
  const lastNavTapAtRef = useRef(0);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const productDetailLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });
  const catalogStageLayer = useTransientTransitionLayer({
    baseClassName: 'relative min-h-screen w-full [overflow-x:clip] bg-[#FFFFFF] pb-28 text-[#172B3A]',
  });
  const categoryGridLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: true,
    applyDesktopWillChange: false,
  });

  useEffect(() => {
    void import('./ProductDetailScreen');
    const warmId = window.setTimeout(() => {
      warmShopCircularCarousel();
    }, 320);
    return () => window.clearTimeout(warmId);
  }, []);

  const selectedCategory: CategoryRecord | null = useMemo(
    () => activeCategories.find((cat) => cat.id === categoryId) ?? activeCategories[0] ?? null,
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
    if (
      activeCategories.length > 0 &&
      !activeCategories.some((cat) => cat.id === categoryId)
    ) {
      onBack();
    }
  }, [activeCategories, categoryId, onBack]);

  useEffect(() => {
    setProductStack([]);
  }, [categoryId]);

  useEffect(() => {
    const onAndroidBack = (e: Event) => {
      if (pendingCarouselTransition) {
        e.preventDefault();
        setPendingCarouselTransition(null);
        return;
      }
      if (productStack.length > 0) {
        e.preventDefault();
        setProductNavDir('back');
        pendingBackScrollRestoreRef.current = productStack.length === 1;
        setProductStack((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('taiton:android-back', onAndroidBack);
    return () => window.removeEventListener('taiton:android-back', onAndroidBack);
  }, [pendingCarouselTransition, productStack.length]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const hasSearchQuery = deferredSearchQuery.trim().length > 0;

  const visibleProducts = useMemo(() => {
    // Global search searches across all categories when query is entered
    if (hasSearchQuery) {
      return filterAndRankProducts(allProducts, deferredSearchQuery, categoryById);
    }
    return favoritesOnly
      ? categoryProducts.filter((product) => favoriteSet.has(product.id))
      : categoryProducts;
  }, [allProducts, categoryById, categoryProducts, favoriteSet, favoritesOnly, deferredSearchQuery, hasSearchQuery]);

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

  const openProductDetail = useCallback(
    (
      product: ProductRecord,
      originRect: OriginCardRect | null = null,
      preserveScroll = false,
    ) => {
      if (pendingCarouselTransition) return;
      const now = performance.now();
      if (now - lastNavTapAtRef.current < 180) return;
      lastNavTapAtRef.current = now;

      if (onSelectProduct) {
        onSelectProduct(product);
        return;
      }
      preloadProductTransitionTarget(product);
      if (!preserveScroll) {
        savedScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
      }

      const isMobileOrAndroid =
        isNativeAndroid() || (typeof window !== 'undefined' && window.innerWidth < 768);
      if (isMobileOrAndroid && !shouldReduceMotion) {
        const sameCategoryAll = allProducts.filter((item) => item.categoryId === product.categoryId);
        const siblings = sameCategoryAll.length > 0 ? sameCategoryAll : categoryProducts;
        setPendingCarouselTransition({
          product,
          categoryProducts: siblings,
          originRect,
        });
        return;
      }

      setProductNavDir('forward');
      setProductStack((prev) => [...prev, product.id]);
      window.scrollTo({ top: 0 });
    },
    [
      allProducts,
      categoryProducts,
      onSelectProduct,
      pendingCarouselTransition,
      shouldReduceMotion,
    ],
  );

  const prodCategory = selectedProduct
    ? categoryById.get(selectedProduct.categoryId) ?? selectedCategory
    : null;

  return (
    <div className="relative min-h-screen w-full [overflow-x:clip] bg-[#EAF6FF]">
      <AnimatePresence
        mode="wait"
        custom={productNavDir}
        onExitComplete={() => {
          if (!selectedProduct && pendingBackScrollRestoreRef.current) {
            pendingBackScrollRestoreRef.current = false;
            window.requestAnimationFrame(() => {
              window.scrollTo({ top: savedScrollYRef.current, behavior: 'auto' });
            });
          }
        }}
      >
        {selectedProduct ? (
          <motion.div
            key={`cat-product-${selectedProduct.id}`}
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
                category={prodCategory}
                isFavorite={favoriteSet.has(selectedProduct.id)}
                favoriteIds={favoriteIds}
                onToggleFavorite={onToggleFavorite}
                onSelectProduct={(related, rect) => {
                  openProductDetail(related, rect ?? null, true);
                }}
                onBack={() => {
                  setProductNavDir('back');
                  setProductStack((prev) => {
                    const next = prev.slice(0, -1);
                    if (next.length === 0) {
                      pendingBackScrollRestoreRef.current = true;
                    } else {
                      window.scrollTo({ top: 0 });
                    }
                    return next;
                  });
                }}
              />
            </Suspense>
          </motion.div>
        ) : (
          <motion.div
            key="category-products-stage"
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
            <CrystalLiquidBackdrop />

      {/* Sticky Light Architectural Glass Header + Visual 11-Category Pill Strip */}
      <header className="taiton-safe-header sticky top-0 z-30 border-b border-[#D5E8F5] bg-[#FFFFFF]/[0.92] backdrop-blur-xl">
        <div className="px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Shop"
                className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90 sm:h-10 sm:w-10"
              >
                <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
              </button>
              <div className="min-w-0">
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#14367D]">
                  TAITON COLLECTION
                </span>
                <h1 className="truncate font-display text-[17px] font-semibold tracking-tight text-[#172B3A] sm:text-[22px]">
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
                className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-90 sm:h-10 sm:w-10 ${
                  searchOpen
                    ? 'border-[#87CEEB] bg-[#14367D] text-[#FFFFFF]'
                    : 'border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D]'
                }`}
              >
                {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                aria-label="Filter favourite products in category"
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
                {categoryFavCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#87CEEB] px-1 font-mono text-[9px] font-bold text-[#14367D]">
                    {categoryFavCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="mx-auto mt-3 max-w-6xl">
              <AuroraSearchWrapper active={searchOpen && !selectedProduct}>
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#15161A] px-4 py-2 shadow-[0_10px_28px_-10px_rgba(12,18,30,0.45)]">
                  <Search className="h-4 w-4 shrink-0 text-[#8F96A3]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search in ${selectedCategory?.name ?? 'category'}...`}
                    className="w-full bg-transparent text-sm text-white placeholder-[#7C828E] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-medium text-[#87CEEB]"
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
                className="taiton-liquid-chip inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#14367D] transition-transform active:scale-95"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[#14367D]" />
                <span>All</span>
              </button>

              {activeCategories.map((cat) => {
                const isSelected = cat.id === selectedCategory?.id;
                const thumb = imageStorageAdapter.resolveImageUrl(
                  cat.thumbnail || cat.image,
                  SAFE_FALLBACK_PLACEHOLDER,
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
                        : 'taiton-liquid-chip font-medium text-[#476277] hover:border-[#87CEEB] hover:text-[#14367D]'
                    }`}
                  >
                    <img
                      src={thumb}
                      alt=""
                      className="h-6 w-6 shrink-0 rounded-full border border-[#D5E8F5] object-cover"
                    />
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
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#14367D]">
              {visibleProducts.length} {visibleProducts.length === 1 ? 'ITEM' : 'ITEMS'} AVAILABLE
            </div>
            {selectedCategory?.description && (
              <p className="mt-0.5 line-clamp-1 text-xs text-[#476277]">
                {selectedCategory.description}
              </p>
            )}
          </div>
        </div>

        {/* Two-Column Crystal Product Grid */}
        <AnimatePresence mode="popLayout" custom={categoryNavDir}>
          <motion.div
            key={`${categoryId}-${favoritesOnly}-${searchQuery}`}
            custom={categoryNavDir}
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, x: '26%', scale: 0.93, rotateY: -9 }
            }
            animate={{ opacity: 1, x: '0%', scale: 1, rotateY: 0 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, x: '-22%', scale: 0.92, rotateY: 10 }
            }
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.34, ease: [0.16, 1, 0.3, 1] }}
            style={categoryGridLayer.style}
            className={categoryGridLayer.className}
            ref={categoryGridLayer.ref}
            onAnimationStart={categoryGridLayer.onAnimationStart}
            onAnimationComplete={categoryGridLayer.onAnimationComplete}
          >
            <div ref={categoryDeckHostRef} data-vscroll-deck-host="true">
            {visibleProducts.length === 0 ? (
              <div className="taiton-crystal-card mx-auto mt-8 max-w-md !rounded-[28px] p-8 text-center">
                <p className="font-display text-lg font-medium text-[#172B3A]">
                  {favoritesOnly
                    ? 'No favourite products in this category'
                    : 'No matching products'}
                </p>
                <p className="mt-1.5 text-sm text-[#476277]">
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
                  className="mt-4 inline-flex items-center rounded-full border border-[#87CEEB] bg-[#14367D] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#FFFFFF]"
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
                      className="taiton-liquid-pill rounded-full px-5 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#14367D] transition-colors hover:border-[#87CEEB]"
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
          </motion.div>
        )}
      </AnimatePresence>

      {pendingCarouselTransition && (
        <ShopCircularCarouselTransition
          selectedProduct={pendingCarouselTransition.product}
          categoryProducts={pendingCarouselTransition.categoryProducts}
          originRect={pendingCarouselTransition.originRect}
          onReadyForDetail={() => {
            const id = pendingCarouselTransition.product.id;
            setProductNavDir('carousel');
            setProductStack((prev) => [...prev, id]);
            window.scrollTo({ top: 0 });
          }}
          onComplete={() => {
            setPendingCarouselTransition(null);
          }}
          onCancel={() => {
            setPendingCarouselTransition(null);
          }}
          onWebGLUnavailable={() => {
            const id = pendingCarouselTransition.product.id;
            setPendingCarouselTransition(null);
            setProductNavDir('forward');
            setProductStack((prev) => [...prev, id]);
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}
