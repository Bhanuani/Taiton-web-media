import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import type { CategoryRecord, ProductFinishRecord, ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import {
  hasShopCategoryIcon,
  isDarkStudioCategory,
  resolveShopCategoryIcon,
} from '../utils/categoryThumbnails';
import { getActiveGestureAxis, setActiveGestureAxis } from '../utils/smoothScrollMotion';
import { useBucketTotalUnits } from '../data/shopEnquiryStore';
import { AuroraSearchWrapper } from './AuroraSearchWrapper';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import { TaitonTriangle3D, TaitonWordmark } from './TaitonTriangle3D';
import { VoiceMicButton } from './VoiceMicButton';
import type { VoiceAnimationPhase } from '../hooks/useTaitonVoiceSearch';
import type { OriginCardRect } from './ProductCardSharedTransition';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { useStudioCutout } from '../utils/studioCutoutCache';
import { InstagramHeartOverlay, useDoubleTapLike } from './InstagramLikeInteraction';

const ShopBucketHeaderButton = memo(function ShopBucketHeaderButton({
  onOpenBucket,
}: {
  onOpenBucket: () => void;
}) {
  const totalBucketUnits = useBucketTotalUnits();
  return (
    <button
      type="button"
      data-testid="shop-bucket-button"
      onClick={onOpenBucket}
      aria-label="Open Bucket"
      className="taiton-liquid-control relative flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90 sm:h-9 sm:w-9"
    >
      <Briefcase className="h-4 w-4 text-[#1D1D1F]" />
      {totalBucketUnits > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071E3] px-1 font-sans text-[9px] font-bold text-[#FFFFFF] shadow-sm">
          {totalBucketUnits}
        </span>
      )}
    </button>
  );
});

interface ShopStickyHeaderProps {
  isAndroid: boolean;
  isActive: boolean;
  hasOpenOverlay: boolean;
  quickFilterCategoryId: string | null;
  activeCategories: CategoryRecord[];
  favoriteCount: number;
  favoritesOnly: boolean;
  searchQuery: string;
  searchInputRef: React.RefObject<HTMLInputElement>;
  voiceAnimPhase: VoiceAnimationPhase;
  voiceRms: number;
  onHeaderBack: () => void;
  onToggleFavoritesOnly: () => void;
  onOpenBucket: () => void;
  onSearchChange: (val: string) => void;
  onClearSearch: () => void;
  onToggleVoiceSearch: () => void;
  onSelectAllHardware: () => void;
  onSelectCategory: (catId: string) => void;
}

export const ShopStickyHeader = memo(function ShopStickyHeader({
  isAndroid,
  isActive,
  hasOpenOverlay,
  quickFilterCategoryId,
  activeCategories,
  favoriteCount,
  favoritesOnly,
  searchQuery,
  searchInputRef,
  voiceAnimPhase,
  voiceRms,
  onHeaderBack,
  onToggleFavoritesOnly,
  onOpenBucket,
  onSearchChange,
  onClearSearch,
  onToggleVoiceSearch,
  onSelectAllHardware,
  onSelectCategory,
}: ShopStickyHeaderProps) {
  void isAndroid;
  void onHeaderBack;
  const [searchExpanded, setSearchExpanded] = useState(false);
  const headerRowRef = useRef<HTMLDivElement | null>(null);
  const beamActive = Boolean(isActive && !hasOpenOverlay);
  const isSearchExpanded = searchExpanded || voiceAnimPhase !== 'idle';

  useEffect(() => {
    if (!isActive && searchExpanded) {
      setSearchExpanded(false);
    }
  }, [isActive, searchExpanded]);

  useEffect(() => {
    if (!searchExpanded) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const row = headerRowRef.current;
      const target = e.target as Node | null;
      if (row && target && !row.contains(target)) {
        setSearchExpanded(false);
        searchInputRef.current?.blur();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchExpanded(false);
        searchInputRef.current?.blur();
      }
    };
    const handleAndroidBack = (e: Event) => {
      if (!isActive) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setSearchExpanded(false);
      searchInputRef.current?.blur();
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('taiton:android-back', handleAndroidBack, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('taiton:android-back', handleAndroidBack, { capture: true });
    };
  }, [searchExpanded, isActive, searchInputRef]);

  return (
    <header
      data-testid="shop-header-bar"
      className="taiton-safe-header taiton-shop-sticky-header sticky top-0 z-30 border-b border-[#D6D6D6] bg-[#FFFFFF]/95 backdrop-blur-xl"
    >
      <div className="pb-2">
        <div
          ref={headerRowRef}
          className={`mx-auto flex h-[46px] max-w-[1800px] items-center justify-between px-3.5 py-1.5 transition-[gap] duration-200 sm:px-7 ${
            isSearchExpanded ? 'gap-0' : 'gap-1 sm:gap-2.5'
          }`}
        >
          <div
            data-testid="shop-header-logo"
            aria-hidden={isSearchExpanded}
            className={`flex shrink-0 items-center gap-1.5 overflow-hidden rounded-full border border-[#D6D6D6] bg-[#FFFFFF] shadow-sm transition-[max-width,opacity,transform,padding,border-width] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSearchExpanded
                ? 'pointer-events-none max-w-0 border-0 px-0 py-0 opacity-0 scale-95'
                : 'max-w-[140px] px-2.5 py-0.5 opacity-100 scale-100'
            }`}
          >
            <TaitonTriangle3D size="header" />
            <TaitonWordmark className="h-[26px]" />
          </div>

          {/* Inline compact-to-full animated Search Bar between TAITON logo and Wishlist/Bucket */}
          <div
            data-testid="shop-search-bar-shell"
            data-search-expanded={isSearchExpanded ? 'true' : 'false'}
            onClick={() => {
              if (!searchExpanded) setSearchExpanded(true);
              searchInputRef.current?.focus();
            }}
            className={`min-w-0 flex-1 transition-[max-width] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSearchExpanded
                ? 'max-w-full'
                : 'mx-auto max-w-[260px] sm:max-w-[360px]'
            }`}
          >
            <AuroraSearchWrapper
              key={isActive ? 'shop-beam-active' : 'shop-beam-idle'}
              active={beamActive}
              borderRadius={17}
            >
              <div
                className={`taiton-dynamic-island relative flex h-[34px] w-full items-center gap-1 rounded-full text-[#1D1D1F] transition-all duration-200 focus-within:border-[#0066CC] ${
                  isSearchExpanded ? 'pl-3 pr-1.5' : 'pl-2 pr-0.5 sm:pl-2.5 sm:pr-1'
                }`}
              >
                <Search className="relative z-[5] h-3.5 w-3.5 shrink-0 text-[#0066CC]" />
                <input
                  ref={searchInputRef}
                  data-testid="shop-search-input"
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onFocus={() => setSearchExpanded(true)}
                  onBlur={() => {
                    window.setTimeout(() => {
                      const row = headerRowRef.current;
                      const activeEl = document.activeElement;
                      if (!row || !activeEl || !row.contains(activeEl)) {
                        setSearchExpanded(false);
                      }
                    }, 80);
                  }}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={isSearchExpanded ? 'Search for TAITON Products' : 'Search TAITON'}
                  aria-label="Search for TAITON Products"
                  className={`relative z-[5] min-w-0 flex-1 bg-transparent font-sans font-medium leading-none tracking-normal text-[#1D1D1F] placeholder-[#86868B] outline-none ${
                    isSearchExpanded ? 'text-[12.5px] sm:text-[13px]' : 'text-[10.5px] sm:text-[12px]'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    data-testid="shop-search-clear"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearSearch();
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="relative z-[5] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E6E6E8] text-[#1D1D1F] transition-colors hover:bg-[#D6D6D6]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <span className="relative z-[5] flex shrink-0 items-center">
                  <VoiceMicButton
                    size="compact"
                    phase={voiceAnimPhase}
                    rmsLevel={voiceRms}
                    onTap={onToggleVoiceSearch}
                  />
                </span>
              </div>
            </AuroraSearchWrapper>
          </div>

          <div
            aria-hidden={isSearchExpanded}
            className={`flex shrink-0 items-center gap-1 overflow-hidden transition-[max-width,opacity,transform] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-2 ${
              isSearchExpanded
                ? 'pointer-events-none max-w-0 opacity-0 scale-95'
                : 'max-w-[92px] opacity-100 scale-100'
            }`}
          >
            <button
              type="button"
              data-testid="shop-favorites-toggle"
              onClick={onToggleFavoritesOnly}
              aria-label="Toggle Saved Favourites"
              aria-pressed={favoritesOnly}
              className={`relative flex h-[34px] w-[34px] items-center justify-center rounded-full border transition-transform active:scale-90 sm:h-9 sm:w-9 ${
                favoritesOnly
                  ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF] shadow-sm'
                  : 'border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  favoritesOnly ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#1D1D1F]'
                }`}
              />
              {favoriteCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071E3] px-1 font-sans text-[9px] font-bold text-[#FFFFFF] shadow-sm">
                  {favoriteCount}
                </span>
              )}
            </button>

            <ShopBucketHeaderButton onOpenBucket={onOpenBucket} />
          </div>
        </div>

        {/* Horizontal Apple Minimalist Category Filter + Screen Shortcut Strip */}
        <div className="mx-auto mt-1.5 max-w-6xl px-3.5 sm:px-6">
          <HorizontalMomentumRow
            scrollMode="free"
            className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-center gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              data-testid="shop-filter-all"
              onClick={onSelectAllHardware}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] transition-all active:scale-95 ${
                quickFilterCategoryId === null
                  ? 'taiton-liquid-chip-active font-semibold text-[#FFFFFF]'
                  : 'taiton-liquid-chip font-medium text-[#707070] hover:border-[#0066CC] hover:text-[#1D1D1F]'
              }`}
            >
              <LayoutGrid
                className={`h-3.5 w-3.5 ${
                  quickFilterCategoryId === null ? 'text-[#FFFFFF]' : 'text-[#707070]'
                }`}
              />
              <span>All Hardware</span>
            </button>

            {activeCategories.map((cat) => {
              const isQuickActive = quickFilterCategoryId === cat.id;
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
                  data-testid={`shop-filter-pill-${cat.id}`}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3 text-[12.5px] transition-all active:scale-95 ${
                    isQuickActive
                      ? 'taiton-liquid-chip-active font-semibold text-[#FFFFFF]'
                      : 'taiton-liquid-chip font-medium text-[#707070] hover:border-[#0066CC] hover:text-[#1D1D1F]'
                  }`}
                >
                  <img
                    src={thumb}
                    alt=""
                    decoding="async"
                    className={`h-6 w-6 shrink-0 rounded-full border border-[#D6D6D6] ${
                      !isShopIcon
                        ? 'bg-[#FAFAFC] object-cover'
                        : isDarkStudioCategory(cat.id)
                          ? 'bg-[#1D1D1F] object-contain p-0.5'
                          : 'bg-[#FFFFFF] object-contain p-0.5'
                    }`}
                  />
                  <span>{cat.name}</span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 ${isQuickActive ? 'text-[#FFFFFF]' : 'text-[#86868B]'}`}
                  />
                </button>
              );
            })}
          </HorizontalMomentumRow>
        </div>
      </div>
    </header>
  );
});

interface ShopFeaturedSectionProps {
  featuredProducts: ProductRecord[];
  categoryById: Map<string, CategoryRecord>;
  favoriteSet: Set<string>;
  shouldReduceMotion: boolean;
  onOpenProduct: (productId: string, originRect?: OriginCardRect | null) => void;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
  onShareProduct: (product: ProductRecord, finish?: ProductFinishRecord | null) => void;
}

export const ShopFeaturedSection = memo(function ShopFeaturedSection({
  featuredProducts,
  categoryById,
  favoriteSet,
  shouldReduceMotion,
  onOpenProduct,
  onToggleFavorite,
  onShareProduct,
}: ShopFeaturedSectionProps) {
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [featuredDir, setFeaturedDir] = useState<1 | -1>(1);
  const [featuredFinishId, setFeaturedFinishId] = useState<string>('');
  const featuredCardRef = useRef<HTMLDivElement | null>(null);
  const featuredResetTimerRef = useRef<number | null>(null);
  const featuredGestureRef = useRef<{
    id: number | null;
    startX: number;
    startY: number;
    dx: number;
    lock: 'pending' | 'horizontal' | 'vertical';
    suppressClickUntil: number;
  }>({ id: null, startX: 0, startY: 0, dx: 0, lock: 'pending', suppressClickUntil: 0 });

  useEffect(() => {
    return () => {
      if (featuredResetTimerRef.current !== null) {
        window.clearTimeout(featuredResetTimerRef.current);
      }
    };
  }, []);

  const safeFeaturedIdx =
    featuredProducts.length > 0 ? featuredIdx % featuredProducts.length : 0;
  const featuredProduct = featuredProducts[safeFeaturedIdx] ?? null;

  useEffect(() => {
    if (featuredProduct?.finishes && featuredProduct.finishes.length > 0) {
      setFeaturedFinishId(featuredProduct.finishes[0].id);
    } else {
      setFeaturedFinishId('');
    }
  }, [featuredProduct?.id, featuredProduct?.finishes]);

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

  const {
    burst: featuredLikeBurst,
    handlePointerDownGuard: handleFeaturedPointerDown,
    handleTapInteraction: handleFeaturedTap,
  } = useDoubleTapLike({
    productId: featuredProduct?.id ?? '',
    isFavorite: Boolean(featuredProduct && favoriteSet.has(featuredProduct.id)),
    onToggleFavorite,
    onSingleTapOpen: (rect) => {
      if (featuredProduct) {
        onOpenProduct(featuredProduct.id, rect);
      }
    },
  });

  if (!featuredProduct) return null;

  return (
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
        onPointerDown={handleFeaturedPointerDown}
        onClick={(e) => {
          if (performance.now() < featuredGestureRef.current.suppressClickUntil) {
            e.stopPropagation();
            return;
          }
          handleFeaturedTap(e);
        }}
        className="taiton-bronze-showcase relative cursor-pointer overflow-hidden !rounded-[30px] p-4 touch-pan-y sm:p-6"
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
              <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#0066CC]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0066CC]" aria-hidden="true" />
                FEATURED SERIES
              </span>

              <div>
                <h2 className="line-clamp-2 font-display text-[20px] font-bold leading-tight text-[#1D1D1F] sm:text-[26px]">
                  {featuredProduct.productCode || featuredProduct.title}
                </h2>
                <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-[#707070] sm:text-xs">
                  {featuredProduct.description}
                </p>
                <div className="mt-2 font-mono text-[11px] font-semibold text-[#0066CC]">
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
                            ? 'scale-110 border-[#0066CC] ring-2 ring-[#0066CC]/30'
                            : 'border-[#D6D6D6] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img src={swSrc} alt="" decoding="async" className="h-full w-full object-cover" />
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
                    className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#1D1D1F] active:scale-90"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono text-[9.5px] text-[#707070]">
                    {safeFeaturedIdx + 1}/{featuredProducts.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFeaturedDir(1);
                      setFeaturedIdx((prev) => (prev + 1) % featuredProducts.length);
                    }}
                    aria-label="Next featured hardware"
                    className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#1D1D1F] active:scale-90"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Right Dimensional Hardware Stage + Floating Share/Heart */}
            <div className="relative col-span-5 sm:col-span-6">
              <div className="relative aspect-[3/3.6] w-full overflow-hidden rounded-[22px] bg-[#FAFAFC] p-2 sm:aspect-[4/3.6]">
                <ProductHardwareVisual
                  src={featuredImageSrc}
                  alt={featuredProduct.title}
                  variant="card"
                  eager
                  decoding="async"
                  className="h-full w-full p-0.5"
                  imgClassName="transition-transform duration-500"
                />
                <InstagramHeartOverlay burst={featuredLikeBurst} />
              </div>

              {/* Right-Side Share & Heart Actions */}
              <div className="absolute -bottom-1 right-1 z-20 flex flex-col gap-1.5 sm:bottom-2 sm:right-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShareProduct(featuredProduct, activeFeaturedFinish);
                  }}
                  aria-label="Share featured product"
                  className="taiton-bronze-pill-btn flex h-8 w-8 items-center justify-center rounded-full shadow-sm active:scale-90"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => onToggleFavorite(featuredProduct.id, e)}
                  aria-label="Save featured product"
                  className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-sm transition-all active:scale-90 ${
                    favoriteSet.has(featuredProduct.id)
                      ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                      : 'taiton-bronze-pill-btn text-[#1D1D1F]'
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      favoriteSet.has(featuredProduct.id) ? 'fill-[#FFFFFF] text-[#FFFFFF]' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
});

const CollectionCategoryThumb = memo(function CollectionCategoryThumb({
  src,
  alt,
  isShopIcon,
  darkStudio,
}: {
  src: string;
  alt: string;
  isShopIcon: boolean;
  darkStudio: boolean;
}) {
  const cutout = useStudioCutout(isShopIcon && !darkStudio ? src : '', false);
  const resolvedSrc = isShopIcon && !darkStudio && cutout.src ? cutout.src : src;
  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="eager"
      decoding="sync"
      draggable={false}
      onLoad={(e) => {
        if (isShopIcon && !darkStudio) {
          cutout.onImgLoad(e.currentTarget);
        }
      }}
      onError={(e) => {
        if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
          e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
        }
      }}
      style={
        cutout.hasAlpha
          ? { filter: 'drop-shadow(0 3px 5px rgba(29, 29, 31, 0.16))' }
          : undefined
      }
      className={`h-full w-full object-center lg:transition-transform lg:duration-500 lg:group-hover:scale-105 ${
        isShopIcon ? 'object-contain p-1' : 'object-cover'
      }`}
    />
  );
});

interface ShopCollectionsGridProps {
  activeCategories: CategoryRecord[];
  productCountByCategory: Map<string, number>;
  onSelectCategory: (catId: string) => void;
}

export const ShopCollectionsGrid = memo(function ShopCollectionsGrid({
  activeCategories,
  productCountByCategory,
  onSelectCategory,
}: ShopCollectionsGridProps) {
  if (activeCategories.length === 0) return null;

  return (
    <section aria-label="Browse all 11 TAITON categories" className="mb-7">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-medium tracking-tight text-[#1D1D1F]">
          Collections ({activeCategories.length})
        </h2>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#707070]">
          Tap to explore
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {activeCategories.map((cat, idx) => {
          const isShopIcon = hasShopCategoryIcon(cat.id);
          const thumbSrc = resolveShopCategoryIcon(
            cat,
            SAFE_FALLBACK_PLACEHOLDER,
            'image',
          );
          const count = productCountByCategory.get(cat.id) ?? 0;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="taiton-crystal-card group flex w-full items-center gap-2.5 !rounded-2xl p-2 text-left transition-colors duration-200 hover:border-[#0066CC] active:scale-[0.98]"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D6D6D6] ${
                  isShopIcon && isDarkStudioCategory(cat.id)
                    ? 'bg-[#1D1D1F]'
                    : 'bg-[#FAFAFC]'
                }`}
              >
                <CollectionCategoryThumb
                  src={thumbSrc}
                  alt={cat.name}
                  isShopIcon={isShopIcon}
                  darkStudio={isShopIcon && isDarkStudioCategory(cat.id)}
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block truncate font-sans text-[8.5px] uppercase tracking-[0.12em] text-[#0066CC]">
                  {String(idx + 1).padStart(2, '0')} · {count} ITEMS
                </span>
                <span className="mt-0.5 line-clamp-2 font-sans text-[12px] font-semibold leading-tight text-[#1D1D1F]">
                  {cat.name}
                </span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#86868B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0066CC]" />
            </button>
          );
        })}
      </div>
    </section>
  );
});

interface ShopRecentlyViewedSectionProps {
  recentProducts: ProductRecord[];
  categoryById: Map<string, CategoryRecord>;
  favoriteSet: Set<string>;
  onOpenProduct: (productId: string, originRect?: OriginCardRect | null) => void;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
}

const RecentlyViewedCard = memo(function RecentlyViewedCard({
  product,
  isFavorite,
  onOpenProduct,
  onToggleFavorite,
}: {
  product: ProductRecord;
  isFavorite: boolean;
  onOpenProduct: (productId: string, originRect?: OriginCardRect | null) => void;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
}) {
  const imageSrc = imageStorageAdapter.resolveImageUrl(
    product.thumbnail || product.mediaUrl,
    SAFE_FALLBACK_PLACEHOLDER,
  );
  const displayCode = product.productCode || product.title;
  const { burst, handlePointerDownGuard, handleTapInteraction } = useDoubleTapLike({
    productId: product.id,
    isFavorite,
    onToggleFavorite,
    onSingleTapOpen: (rect) => onOpenProduct(product.id, rect),
  });

  return (
    <article
      data-testid={`shop-recently-viewed-card-${product.id}`}
      data-product-id={product.id}
      onPointerDown={handlePointerDownGuard}
      onClick={handleTapInteraction}
      className="taiton-crystal-card group relative flex w-[154px] shrink-0 cursor-pointer flex-col overflow-hidden p-2 transition-colors duration-150 hover:border-[#0066CC] active:scale-[0.98] sm:w-[172px]"
    >
      <div
        data-product-card-media="true"
        className="relative aspect-[4/4.2] w-full overflow-hidden rounded-[18px] bg-[#FAFAFC]"
      >
        <ProductHardwareVisual
          src={imageSrc}
          alt={displayCode}
          variant="card"
          eager
          className="h-full w-full p-0.5"
          imgClassName="transition-transform duration-300 group-hover:scale-105"
        />

        <InstagramHeartOverlay burst={burst} />

        <button
          type="button"
          onClick={(e) => onToggleFavorite(product.id, e)}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90 ${
            isFavorite
              ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF] shadow-sm'
              : 'taiton-bronze-pill-btn text-[#1D1D1F]'
          }`}
        >
          <Heart
            className={`h-3 w-3 ${
              isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : ''
            }`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between px-1 pb-0.5 pt-2">
        <p className="line-clamp-2 font-sans text-[13px] font-bold leading-snug text-[#1D1D1F]">
          {displayCode}
        </p>
      </div>
    </article>
  );
});

export const ShopRecentlyViewedSection = memo(function ShopRecentlyViewedSection({
  recentProducts,
  categoryById,
  favoriteSet,
  onOpenProduct,
  onToggleFavorite,
}: ShopRecentlyViewedSectionProps) {
  void categoryById;
  return (
    <section
      aria-label="Recently Viewed"
      data-testid="shop-recently-viewed-section"
      className="mb-7"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2
          data-testid="shop-recently-viewed-heading"
          className="font-display text-lg font-medium tracking-tight text-[#1D1D1F]"
        >
          Recently Viewed
        </h2>
      </div>

      {recentProducts.length === 0 ? (
        <div
          data-testid="shop-recently-viewed-empty"
          className="taiton-crystal-card flex items-center justify-between gap-3 !rounded-2xl p-4"
        >
          <div className="min-w-0">
            <p className="font-sans text-[13px] font-semibold text-[#1D1D1F]">
              No recently viewed products yet
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#707070]">
              Products you open directly or via search will appear here automatically.
            </p>
          </div>
        </div>
      ) : (
        <HorizontalMomentumRow
          scrollMode="free"
          className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] -mx-3.5 flex gap-3 overflow-x-auto scroll-px-3.5 px-3.5 pb-1 sm:-mx-6 sm:px-6"
        >
          {recentProducts.map((product) => (
            <RecentlyViewedCard
              key={product.id}
              product={product}
              isFavorite={favoriteSet.has(product.id)}
              onOpenProduct={onOpenProduct}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </HorizontalMomentumRow>
      )}
    </section>
  );
});
