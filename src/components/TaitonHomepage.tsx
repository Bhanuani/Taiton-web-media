import { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import taitonLogoImg from '../assets/taiton-logo.png';
import taitonLogo3d from '../assets/taiton-logo-3d.png';
import { DynamicCategoryBackground } from './DynamicCategoryBackground';
import { AuroraSearchWrapper } from './AuroraSearchWrapper';
import { ScaleYHeading } from './ScaleYHeading';
import { VoiceMicButton } from './VoiceMicButton';
import { useTaitonVoiceSearch } from '../hooks/useTaitonVoiceSearch';
import type { CategoryShowcaseItem } from './CategoryShowcaseCarousel';
import { GlassyCoverflowCarousel } from './GlassyCoverflowCarousel';
import { CategoryVideoGallerySection } from './CategoryVideoGallerySection';
import type { VideoGallerySession } from '../data/defaultCategoryVideos';
import { useActiveCategories } from '../services/useCatalogData';
import type { ProductRecord } from '../domain/catalogModels';
import {
  ArrowUpRight,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Menu,
  Pause,
  Play,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { getBucketTotalUnits, useShopEnquiryList } from '../data/shopEnquiryStore';
import type { HomepageCategory } from '../data/homepageCatalog';
import { useCategoryVideoStore, getSheetIdForVideo, type StoredCategoryVideo } from '../data/videoStore';
import { isNativeAndroid, syncNativeStatusBarStyle } from '../native/capacitorBridge';
import type { CustomerUserProfile } from '../native/taitonAuthBridge';
import {
  applyCutoutCssVariables,
  getNativeDisplayCutout,
  type DisplayCutoutMetrics,
} from '../native/taitonMediaBridge';
import { recordVideoWatched } from '../data/watchHistoryStore';
import {
  createVelocityTracker,
  getActiveGestureAxis,
  setActiveGestureAxis,
  useTransientTransitionLayer,
} from '../utils/smoothScrollMotion';
import { MobileStreamingCatalog } from './MobileStreamingCatalog';
import { CustomerInquiryFormCard } from './CustomerInquiryFormCard';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
import { TaitonTriangle3D, TaitonWordmark } from './TaitonTriangle3D';
import { buildWebShopHash, parseWebShopHash } from '../utils/shareProductLink';

const LazyShopDiscoveryScreen = lazy(() =>
  import('./ShopDiscoveryScreen').then((m) => ({ default: m.ShopDiscoveryScreen })),
);
const LazyBucketScreen = lazy(() =>
  import('./BucketScreen').then((m) => ({ default: m.BucketScreen })),
);
const LazyCustomerProfileScreen = lazy(() =>
  import('./CustomerProfileScreen').then((m) => ({ default: m.CustomerProfileScreen })),
);
const LazyTaitonCategoryVideoGallery = lazy(() =>
  import('./TaitonCategoryVideoGallery').then((m) => ({
    default: m.TaitonCategoryVideoGallery,
  })),
);
const LazyMediaDetailModal = lazy(() =>
  import('./MediaDetailModal').then((m) => ({ default: m.MediaDetailModal })),
);
import {
  startCatalogAutoSync,
} from '../services/api/remoteSyncEngine';
import {
  getMobileBottomSheet,
  MobileBottomNav,
  setMobileBottomSheet,
  useMobileBottomSheet,
} from './MobileBottomNav';

function DynamicIslandAuroraHost({
  activeWithoutSheet,
  children,
}: {
  activeWithoutSheet: boolean;
  children: React.ReactNode;
}) {
  const bottomSheetOpen = useMobileBottomSheet() !== null;
  return (
    <AuroraSearchWrapper compact active={activeWithoutSheet && !bottomSheetOpen}>
      {children}
    </AuroraSearchWrapper>
  );
}

type VoiceSearchAnimPhase = Parameters<typeof VoiceMicButton>[0]['phase'];

let androidIslandExpandedState = false;
let androidIslandQueryState = '';
let androidIslandInputEl: HTMLInputElement | null = null;
let androidIslandSavedScrollY = 0;
let androidIslandFocusGuardUntil = 0;
const androidIslandListeners = new Set<() => void>();

const emitAndroidIslandChange = () => {
  androidIslandListeners.forEach((listener) => listener());
};

const subscribeAndroidIsland = (listener: () => void) => {
  androidIslandListeners.add(listener);
  return () => {
    androidIslandListeners.delete(listener);
  };
};

function getAndroidIslandExpanded(): boolean {
  return androidIslandExpandedState;
}

function setAndroidIslandExpanded(next: boolean): void {
  if (androidIslandExpandedState === next) return;
  androidIslandExpandedState = next;
  if (!next) {
    androidIslandInputEl?.blur();
  }
  emitAndroidIslandChange();
}

function getAndroidIslandQuery(): string {
  return androidIslandQueryState;
}

function setAndroidIslandQuery(next: string): void {
  if (androidIslandQueryState === next) return;
  androidIslandQueryState = next;
  emitAndroidIslandChange();
}

function useAndroidIslandExpanded(): boolean {
  return useSyncExternalStore(
    subscribeAndroidIsland,
    getAndroidIslandExpanded,
    getAndroidIslandExpanded,
  );
}

function useAndroidIslandQuery(): string {
  return useSyncExternalStore(
    subscribeAndroidIsland,
    getAndroidIslandQuery,
    getAndroidIslandQuery,
  );
}

interface AndroidDynamicIslandSearchProps {
  activeMobileView: 'home' | 'shop' | 'contact';
  isAndroidSearchActive: boolean;
  auroraSuspended: boolean;
  cutoutMetrics: DisplayCutoutMetrics | null;
  allCategoryVideos: StoredCategoryVideo[];
  dynamicCategorySheets: CategoryShowcaseItem[];
  voiceAnimPhase: VoiceSearchAnimPhase;
  voiceRms: number;
  shouldReduceMotion: boolean;
  onOpenIsland: () => void;
  onCloseIsland: () => void;
  onToggleVoiceSearch: () => void;
  onSelectSearchCategory: (sheet: CategoryShowcaseItem) => void;
  onSelectSearchVideo: (videoId: string) => void;
}

const AndroidDynamicIslandSearch = memo(function AndroidDynamicIslandSearch({
  activeMobileView,
  isAndroidSearchActive,
  auroraSuspended,
  cutoutMetrics,
  allCategoryVideos,
  dynamicCategorySheets,
  voiceAnimPhase,
  voiceRms,
  shouldReduceMotion,
  onOpenIsland,
  onCloseIsland,
  onToggleVoiceSearch,
  onSelectSearchCategory,
  onSelectSearchVideo,
}: AndroidDynamicIslandSearchProps) {
  const islandExpanded = useAndroidIslandExpanded();
  const islandQuery = useAndroidIslandQuery();
  const deferredQuery = useDeferredValue(islandQuery);
  const trimmedSearchQuery = deferredQuery.trim();
  const displayTrimmedQuery = islandQuery.trim();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [beamReady, setBeamReady] = useState(false);
  const [typingPause, setTypingPause] = useState(false);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    androidIslandInputEl = inputRef.current;
    return () => {
      if (androidIslandInputEl === inputRef.current) {
        androidIslandInputEl = null;
      }
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!islandExpanded) {
      inputRef.current?.blur();
      setBeamReady(false);
      setTypingPause(false);
      return;
    }
    if (activeMobileView !== 'home') {
      setBeamReady(false);
      return;
    }
    const timer = window.setTimeout(() => setBeamReady(true), 250);
    return () => window.clearTimeout(timer);
  }, [islandExpanded, activeMobileView]);

  useEffect(() => {
    if (!islandExpanded) return;
    setTypingPause(true);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      typingTimerRef.current = null;
      setTypingPause(false);
    }, 260);
  }, [islandQuery, islandExpanded]);

  const indexedSheets = useMemo(() => {
    return dynamicCategorySheets.map((sheet) => {
      const groupLabel =
        sheet.filterCategory === 'all'
          ? 'All Systems'
          : VIDEO_CATEGORY_GROUP_LABELS[sheet.filterCategory];
      return {
        sheet,
        searchable: [sheet.title, sheet.id, groupLabel, sheet.filterCategory, sheet.indexCode]
          .join(' ')
          .toLowerCase(),
      };
    });
  }, [dynamicCategorySheets]);

  const indexedVideos = useMemo(() => {
    const titlesByCategory = new Map<string, string[]>();
    dynamicCategorySheets.forEach((sheet) => {
      const list = titlesByCategory.get(sheet.filterCategory) ?? [];
      list.push(sheet.title);
      titlesByCategory.set(sheet.filterCategory, list);
    });
    return allCategoryVideos.map((video) => {
      const sheetTitles = titlesByCategory.get(video.category) ?? [];
      return {
        video,
        searchable: [
          video.title,
          video.description,
          video.filename,
          video.id,
          video.category,
          VIDEO_CATEGORY_GROUP_LABELS[video.category],
          ...sheetTitles,
        ]
          .join(' ')
          .toLowerCase(),
      };
    });
  }, [allCategoryVideos, dynamicCategorySheets]);

  const matchingSheets = useMemo(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    const matches: CategoryShowcaseItem[] = [];
    for (let i = 0; i < indexedSheets.length; i++) {
      const entry = indexedSheets[i];
      if (terms.every((term) => entry.searchable.includes(term))) {
        matches.push(entry.sheet);
      }
    }
    return matches;
  }, [trimmedSearchQuery, indexedSheets]);

  const matchingVideos = useMemo(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    const matches: StoredCategoryVideo[] = [];
    for (let i = 0; i < indexedVideos.length; i++) {
      const entry = indexedVideos[i];
      if (terms.every((term) => entry.searchable.includes(term))) {
        matches.push(entry.video);
      }
    }
    return matches;
  }, [trimmedSearchQuery, indexedVideos]);

  const handleIslandSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const firstVideo = matchingVideos[0];
    const firstSheet = matchingSheets[0];
    if (firstVideo) {
      onSelectSearchVideo(firstVideo.id);
      return;
    }
    if (firstSheet) {
      onSelectSearchCategory(firstSheet);
      return;
    }
    inputRef.current?.focus();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {islandExpanded && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCloseIsland();
          }}
          style={{ willChange: 'opacity', contain: 'strict' }}
          className="fixed inset-0 z-[85] bg-[#060912]/35 transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      <div
        style={{
          left: cutoutMetrics?.isCenteredCutout
            ? 'var(--cap-island-center-x, 50%)'
            : '50%',
          top: 'var(--cap-island-top, 31px)',
          transform: 'translateX(-50%)',
        }}
        className="pointer-events-none fixed z-[90]"
        aria-hidden={!isAndroidSearchActive}
      >
        <motion.div
          initial={false}
          animate={
            isAndroidSearchActive
              ? islandExpanded
                ? { opacity: 0, scale: 1.04, y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
              : { opacity: 0, scale: 0.9, y: -6 }
          }
          transition={
            shouldReduceMotion
              ? { duration: 0.01 }
              : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
          }
          style={{ transformOrigin: 'top center' }}
        >
          <DynamicIslandAuroraHost
            activeWithoutSheet={
              activeMobileView === 'home' &&
              isAndroidSearchActive &&
              !islandExpanded &&
              !auroraSuspended
            }
          >
            <div
              className={`taiton-dynamic-island relative flex h-[32px] w-[128px] items-center justify-between gap-0.5 rounded-full pl-2 pr-1 text-white transition-[transform,box-shadow] duration-150 ${
                isAndroidSearchActive && !islandExpanded
                  ? 'pointer-events-auto'
                  : 'pointer-events-none'
              }`}
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isAndroidSearchActive) return;
                  onOpenIsland();
                }}
                aria-label="Search TAITON"
                aria-expanded={islandExpanded}
                tabIndex={isAndroidSearchActive && !islandExpanded ? 0 : -1}
                style={{ touchAction: 'manipulation' }}
                className="flex min-w-0 flex-1 items-center gap-1 py-1 text-left focus:outline-none active:scale-[0.98]"
              >
                <Search className="h-[9px] w-[9px] shrink-0 text-[#39BDF5]" />
                <span
                  className={`whitespace-nowrap font-sans text-[8px] font-medium leading-none tracking-[0.005em] text-white/95 ${
                    displayTrimmedQuery ? 'truncate' : 'shrink-0'
                  }`}
                >
                  {displayTrimmedQuery || 'Search TAITON'}
                </span>
              </button>
              <VoiceMicButton
                size="compact"
                phase={voiceAnimPhase}
                rmsLevel={voiceRms}
                tabIndex={isAndroidSearchActive && !islandExpanded ? 0 : -1}
                onTap={() => {
                  if (!isAndroidSearchActive) return;
                  onToggleVoiceSearch();
                }}
              />
            </div>
          </DynamicIslandAuroraHost>
        </motion.div>
      </div>

      {/* Always-mounted search input container for 0ms synchronous keyboard activation */}
      <div
        data-testid="android-island-expanded-shell"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          top: 'var(--cap-island-top, 31px)',
          paddingLeft: 'var(--cap-safe-left, 0px)',
          paddingRight: 'var(--cap-safe-right, 0px)',
          transformOrigin: 'top center',
          willChange: islandExpanded ? 'transform, opacity' : 'auto',
          contain: 'layout style',
        }}
        className={`fixed inset-x-0 z-[90] mx-auto w-[calc(100%-24px)] max-w-md transition-[opacity,transform] duration-200 ease-out ${
          islandExpanded
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none -translate-y-1.5 scale-95 opacity-0'
        }`}
        aria-hidden={!islandExpanded}
      >
        <AuroraSearchWrapper borderRadius={22} className="!rounded-[22px]" active={activeMobileView === 'home' && beamReady && !typingPause}>
          <div
            className={`taiton-dynamic-island-panel overflow-hidden rounded-[22px] text-white ${
              islandExpanded ? 'ring-1 ring-[#39BDF5]/45' : ''
            }`}
          >
            <form
              onSubmit={handleIslandSubmit}
              className="flex h-[49px] w-full items-center gap-2 px-3.5"
            >
              <Search className="h-4 w-4 shrink-0 text-[#87CEEB]" />
              <input
                ref={inputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={islandQuery}
                onChange={(e) => setAndroidIslandQuery(e.target.value)}
                placeholder="Search TAITON products & categories"
                aria-label="Search TAITON"
                tabIndex={islandExpanded ? 0 : -1}
                className="min-w-0 flex-1 bg-transparent text-sm font-normal text-white placeholder-white/55 focus:outline-none"
              />
              {islandQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAndroidIslandQuery('');
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  tabIndex={islandExpanded ? 0 : -1}
                  className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.12em] text-white/75 hover:text-white"
                >
                  CLEAR
                </button>
              )}
              <VoiceMicButton
                phase={voiceAnimPhase}
                rmsLevel={voiceRms}
                tabIndex={islandExpanded ? 0 : -1}
                onTap={onToggleVoiceSearch}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onCloseIsland();
                }}
                tabIndex={islandExpanded ? 0 : -1}
                aria-label="Close search"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.12] text-white hover:bg-white/25"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </AuroraSearchWrapper>

        {islandExpanded && trimmedSearchQuery.length > 0 && (
          <div
            style={{ contain: 'layout style' }}
            className="taiton-dynamic-island-panel mt-1.5 max-h-[52vh] space-y-3 overflow-y-auto rounded-[22px] border border-white/10 px-3.5 py-3 text-white ring-1 ring-[#39BDF5]/35"
          >
            {matchingSheets.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#87CEEB]">
                  Categories ({matchingSheets.length})
                </div>
                <div className="space-y-1">
                  {matchingSheets.slice(0, 4).map((sheet) => (
                    <button
                      key={sheet.id}
                      type="button"
                      onClick={() => onSelectSearchCategory(sheet)}
                      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left active:bg-white/15"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-medium text-white">
                          {sheet.title}
                        </div>
                        <div className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-white/60">
                          CATEGORY {sheet.indexCode} ·{' '}
                          {sheet.filterCategory === 'all'
                            ? 'TAITON PORTFOLIO'
                            : VIDEO_CATEGORY_GROUP_LABELS[sheet.filterCategory]}
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#87CEEB]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchingVideos.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#87CEEB]">
                  Product Videos ({matchingVideos.length})
                </div>
                <div className="space-y-1">
                  {matchingVideos.slice(0, 8).map((video) => (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => onSelectSearchVideo(video.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left active:bg-white/15"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-medium text-white">
                          {video.title}
                        </div>
                        <div className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-white/60">
                          {VIDEO_CATEGORY_GROUP_LABELS[video.category]}
                        </div>
                      </div>
                      <Play className="h-3.5 w-3.5 shrink-0 text-[#87CEEB]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchingSheets.length === 0 && matchingVideos.length === 0 && (
              <div className="py-3 text-center text-xs text-white/65">
                No categories or videos match &ldquo;{trimmedSearchQuery}&rdquo;
              </div>
            )}
          </div>
        )}
      </div>
    </>,
    document.body,
  );
});

interface TaitonHomepageProps {
  onReturnToShowroom: (targetProgress?: number) => void;
  customerUser?: CustomerUserProfile | null;
  onLogout?: () => void;
  onOpenLogin?: () => void;
  introOverlayPaused?: boolean;
  splashRevealing?: boolean;
  splashHeaderLogoVisible?: boolean;
}

const VIDEO_CATEGORY_GROUP_LABELS: Record<Exclude<HomepageCategory, 'all'>, string> = {
  'doors-pivots': 'Doors & Pivots',
  'shower-enclosures': 'Shower Enclosures',
  'profiles-glass': 'Profiles & Glass',
  partitions: 'Partitions',
};

type CategorySheetMeta = CategoryShowcaseItem;

const HERO_POSTER_MOBILE = `${import.meta.env.BASE_URL}videos/hero-poster-mobile.jpg`;

const HERO_POSTER_WEB =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23172B3A'/%3E%3Cstop offset='55%25' stop-color='%2314367D'/%3E%3Cstop offset='100%25' stop-color='%230E224F'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='9' fill='url(%23g)'/%3E%3C/svg%3E";

interface HeroVideoSlideSpec {
  id: string;
  src: string;
  kind: 'brand-hero' | 'showcase';
}

const HERO_VIDEOS: HeroVideoSlideSpec[] = [
  {
    id: 'taiton-brand-hero',
    src: `${import.meta.env.BASE_URL}videos/hero-banner.mp4`,
    kind: 'brand-hero',
  },
  {
    id: 'taiton-doors-showcase',
    src: `${import.meta.env.BASE_URL}videos/Doors_forming_product_advertisement_0dd8362e_1080p_gwr_video_mvp.mp4`,
    kind: 'showcase',
  },
];

const WEB_NAV_SPRING = { type: 'spring', stiffness: 380, damping: 30, mass: 0.8 } as const;
const WEB_ICON_SPRING = { type: 'spring', stiffness: 420, damping: 28 } as const;

function WebHeaderActiveIndicator({
  isActive,
  shouldReduceMotion,
}: {
  isActive: boolean;
  shouldReduceMotion: boolean;
}) {
  if (!isActive) return null;
  return (
    <motion.span
      layoutId="web-header-active-indicator"
      data-testid="web-header-active-indicator"
      aria-hidden="true"
      transition={
        shouldReduceMotion
          ? { duration: 0.01, layout: { duration: 0.01 } }
          : { ...WEB_NAV_SPRING, layout: WEB_NAV_SPRING }
      }
      style={{ willChange: 'transform' }}
      className="pointer-events-none absolute inset-x-2.5 bottom-[2px] h-[2.5px] rounded-full bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] shadow-[0_0_8px_rgba(57,189,245,0.55)]"
    />
  );
}

const WebHeaderBucketButton = memo(function WebHeaderBucketButton({
  onClick,
  isActive = false,
  shouldReduceMotion = false,
}: {
  onClick: () => void;
  isActive?: boolean;
  shouldReduceMotion?: boolean;
}) {
  const enquiryItems = useShopEnquiryList();
  const totalUnits = getBucketTotalUnits(enquiryItems);
  return (
    <button
      type="button"
      data-testid="web-header-bucket-btn"
      data-nav-active={isActive ? 'true' : 'false'}
      aria-current={isActive ? 'page' : undefined}
      onClick={onClick}
      aria-label={`Open Bucket (${totalUnits} units)`}
      className="relative inline-flex items-center gap-1.5 rounded-b-[14px] border border-[#D5E8F5] bg-[#FFFFFF]/95 px-2.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14367D] shadow-[0_8px_20px_-10px_rgba(20,54,125,0.28)] backdrop-blur-md transition-colors hover:border-[#87CEEB] hover:bg-[#EAF6FF] sm:px-3.5 sm:text-[11px]"
    >
      <WebHeaderActiveIndicator isActive={isActive} shouldReduceMotion={shouldReduceMotion} />
      <motion.span
        initial={false}
        animate={isActive && !shouldReduceMotion ? { y: -1.5, scale: 1.12 } : { y: 0, scale: 1 }}
        transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
        className="inline-flex shrink-0 items-center justify-center"
      >
        <Briefcase className="h-3.5 w-3.5 text-[#14367D]" />
      </motion.span>
      <motion.span
        initial={false}
        animate={isActive && !shouldReduceMotion ? { scale: 1.02, opacity: 1 } : { scale: 1, opacity: 0.94 }}
        transition={{ duration: shouldReduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden sm:inline"
      >
        Bucket
      </motion.span>
      {totalUnits > 0 && (
        <span
          data-testid="web-header-bucket-badge"
          className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14367D] px-1 font-mono text-[9px] font-bold tabular-nums text-[#FFFFFF]"
        >
          {totalUnits}
        </span>
      )}
    </button>
  );
});

const WebHeaderProfileButton = memo(function WebHeaderProfileButton({
  customerUser,
  onClick,
  isActive = false,
  shouldReduceMotion = false,
}: {
  customerUser: CustomerUserProfile | null;
  onClick: () => void;
  isActive?: boolean;
  shouldReduceMotion?: boolean;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => {
    setAvatarFailed(false);
  }, [customerUser?.avatarUrl, customerUser?.id]);
  const hasAvatar = Boolean(customerUser?.avatarUrl && !avatarFailed);
  const label = customerUser?.fullName?.trim() || 'Profile';

  return (
    <button
      type="button"
      data-testid="web-header-profile-btn"
      data-nav-active={isActive ? 'true' : 'false'}
      aria-current={isActive ? 'page' : undefined}
      onClick={onClick}
      aria-label={customerUser ? `Customer Profile (${label})` : 'Customer Profile'}
      className="relative inline-flex items-center gap-1.5 rounded-b-[14px] border border-[#D5E8F5] bg-[#FFFFFF]/95 px-2 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14367D] shadow-[0_8px_20px_-10px_rgba(20,54,125,0.28)] backdrop-blur-md transition-colors hover:border-[#87CEEB] hover:bg-[#EAF6FF] sm:px-3 sm:text-[11px]"
    >
      <WebHeaderActiveIndicator isActive={isActive} shouldReduceMotion={shouldReduceMotion} />
      <motion.span
        initial={false}
        animate={isActive && !shouldReduceMotion ? { y: -1.5, scale: 1.12 } : { y: 0, scale: 1 }}
        transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
        className="inline-flex shrink-0 items-center justify-center"
      >
        {hasAvatar ? (
          <img
            src={customerUser?.avatarUrl || ''}
            alt=""
            aria-hidden="true"
            onError={() => setAvatarFailed(true)}
            className="h-3.5 w-3.5 rounded-full object-cover"
          />
        ) : (
          <UserIcon className="h-3.5 w-3.5 text-[#14367D]" />
        )}
      </motion.span>
      <motion.span
        initial={false}
        animate={isActive && !shouldReduceMotion ? { scale: 1.02, opacity: 1 } : { scale: 1, opacity: 0.94 }}
        transition={{ duration: shouldReduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:inline"
      >
        Profile
      </motion.span>
    </button>
  );
});

export function TaitonHomepage({
  onReturnToShowroom,
  customerUser = null,
  onLogout,
  onOpenLogin,
  introOverlayPaused = false,
  splashRevealing = false,
  splashHeaderLogoVisible = true,
}: TaitonHomepageProps) {
  const { videos: allCategoryVideos } = useCategoryVideoStore();
  const activeCategoryRecords = useActiveCategories();
  const [voiceProducts, setVoiceProducts] = useState<ProductRecord[]>([]);
  const voiceProductsLoadedRef = useRef(false);

  const ensureVoiceProductsLoaded = useCallback(async (): Promise<ProductRecord[]> => {
    if (voiceProductsLoadedRef.current) return voiceProducts;
    try {
      const { mediaService } = await import('../services/mediaService');
      const loaded = mediaService.getActiveShopProducts();
      voiceProductsLoadedRef.current = true;
      setVoiceProducts(loaded);
      return loaded;
    } catch {
      return [];
    }
  }, [voiceProducts]);
  const dynamicCategorySheets = useMemo<CategorySheetMeta[]>(
    () =>
      activeCategoryRecords.map((cat, idx) => ({
        id: cat.id,
        filterCategory: cat.filterGroup,
        indexCode: String(idx + 1).padStart(2, '0'),
        title: cat.name,
        image: cat.image || cat.thumbnail,
      })),
    [activeCategoryRecords],
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<HomepageCategory>('all');
  const [activeSheetId, setActiveSheetId] = useState<string>(
    () => activeCategoryRecords[0]?.id ?? 'glass-door-fittings',
  );
  const isAndroidShell = useMemo(() => isNativeAndroid(), []);
  const shouldReduceMotion = useReducedMotion();
  const initialWebShop = useMemo(
    () =>
      !isAndroidShell && typeof window !== 'undefined'
        ? parseWebShopHash(window.location.hash)
        : { open: false, categoryId: null, productId: null },
    [isAndroidShell],
  );
  const [activeMobileView, setActiveMobileView] = useState<'home' | 'shop' | 'contact'>(() =>
    initialWebShop.open ? 'shop' : 'home',
  );
  const activeMobileViewRef = useRef<'home' | 'shop' | 'contact'>(
    initialWebShop.open ? 'shop' : 'home',
  );
  activeMobileViewRef.current = activeMobileView;
  const [hasOpenedShop, setHasOpenedShop] = useState(() => initialWebShop.open);
  const [shopExitSettled, setShopExitSettled] = useState(() => !initialWebShop.open);
  const [webBucketOpen, setWebBucketOpen] = useState(false);
  const [webProfileOpen, setWebProfileOpen] = useState(false);
  const [webActiveSection, setWebActiveSection] = useState<string | null>(null);
  const webSectionLockUntilRef = useRef<number>(0);
  const [webBucketOpenProductReq, setWebBucketOpenProductReq] = useState<{
    productId: string;
    seq: number;
  } | null>(null);
  const bucketOpenSeqRef = useRef(0);
  const mobileShopLayer = useTransientTransitionLayer({
    transformOrigin: 'center center',
    preserve3d: false,
  });
  const mobileContactLayer = useTransientTransitionLayer<HTMLElement>({
    baseClassName: 'w-full bg-[#EAF6FF]',
    transformOrigin: 'left center',
    preserve3d: true,
  });
  const contactReturnTargetRef = useRef<{ view: 'home' | 'shop'; openProfileSheet: boolean }>({
    view: 'home',
    openProfileSheet: false,
  });

  useEffect(() => {
    if (activeCategoryRecords.length === 0) return;
    if (!activeCategoryRecords.some((cat) => cat.id === activeSheetId)) {
      setActiveSheetId(activeCategoryRecords[0].id);
    }
  }, [activeCategoryRecords, activeSheetId]);
  const [videoGallerySession, setVideoGallerySession] = useState<VideoGallerySession | null>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroSlideCount = HERO_VIDEOS.length;
  const heroVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const heroSlideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const heroAnimationsRef = useRef<Animation[]>([]);
  const heroAnimSeqRef = useRef<number>(0);
  const heroSlideRef = useRef<number>(0);
  const heroNeedsResetRef = useRef<Record<number, boolean>>({ 0: true });
  const heroVelocityRef = useRef(createVelocityTracker());
  const heroLastXRef = useRef(0);
  const heroDragLockedRef = useRef(false);
  const heroVideoModalOpenRef = useRef<boolean>(false);
  const heroFailedSlidesRef = useRef<Set<number>>(new Set());
  const heroErrorTimerRef = useRef<number | null>(null);
  const heroTouchStartRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [heroSlide, setHeroSlide] = useState<number>(0);
  const [outgoingHeroSlide, setOutgoingHeroSlide] = useState<number | null>(null);
  const galleryIntroRef = useRef<HTMLElement>(null);
  const categoryCardsRef = useRef<HTMLDivElement>(null);
  const sheetCardRefs = useRef<Record<string, HTMLElement | null>>({});
  const searchVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [playingSearchVideoId, setPlayingSearchVideoId] = useState<string | null>(null);
  const [webSearchDetailVideo, setWebSearchDetailVideo] = useState<StoredCategoryVideo | null>(null);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [showHeaderSearch, setShowHeaderSearch] = useState(false);
  const [cutoutMetrics, setCutoutMetrics] = useState<DisplayCutoutMetrics | null>(null);
  const handleCloseWebShopFromHistory = useCallback(() => {
    setShopExitSettled(true);
    setActiveMobileView('home');
  }, []);

  useEffect(() => {
    if (isAndroidShell || typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseWebShopHash(window.location.hash);
      if (parsed.open) {
        setHasOpenedShop(true);
        setShopExitSettled(false);
        setActiveMobileView('shop');
      } else if (activeMobileViewRef.current === 'shop') {
        handleCloseWebShopFromHistory();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isAndroidShell, handleCloseWebShopFromHistory]);
  const [belowFoldCatalogReady, setBelowFoldCatalogReady] = useState(
    () => !(isAndroidShell && splashRevealing),
  );
  const [belowFoldFooterReady, setBelowFoldFooterReady] = useState(
    () => !(isAndroidShell && splashRevealing),
  );

  useEffect(() => {
    if (!isAndroidShell) {
      setBelowFoldCatalogReady(true);
      setBelowFoldFooterReady(true);
      return;
    }
    if (splashRevealing) {
      setBelowFoldCatalogReady(false);
      setBelowFoldFooterReady(false);
      return;
    }
    if (belowFoldCatalogReady && belowFoldFooterReady) return;
    let cancelled = false;
    const flushNow = () => {
      if (cancelled) return;
      setBelowFoldCatalogReady(true);
      setBelowFoldFooterReady(true);
    };
    window.addEventListener('touchstart', flushNow, { passive: true, once: true });
    window.addEventListener('scroll', flushNow, { passive: true, once: true });
    const t1 = window.setTimeout(() => {
      if (!cancelled) setBelowFoldCatalogReady(true);
    }, 60);
    const t2 = window.setTimeout(() => {
      if (!cancelled) setBelowFoldFooterReady(true);
    }, 180);
    return () => {
      cancelled = true;
      window.removeEventListener('touchstart', flushNow);
      window.removeEventListener('scroll', flushNow);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isAndroidShell, splashRevealing, belowFoldCatalogReady, belowFoldFooterReady]);
  const heroInViewRef = useRef(true);
  const {
    rmsLevel: voiceRms,
    isListening: isVoiceListening,
    animPhase: voiceAnimPhase,
    cancelVoiceSearch: handleCancelVoiceSearch,
    toggleVoiceSearch: rawToggleVoiceSearch,
  } = useTaitonVoiceSearch({
    products: voiceProducts,
    onPartial: (partialText) => {
      if (activeMobileView !== 'home') return;
      setAndroidIslandQuery(partialText);
      setAndroidIslandExpanded(true);
    },
    onResult: (normalized) => {
      if (activeMobileView !== 'home') return;
      setAndroidIslandQuery(normalized);
      setAndroidIslandExpanded(true);
    },
    onUnavailable: () => {
      handleOpenIsland();
    },
  });

  const handleToggleVoiceSearch = useCallback(() => {
    void ensureVoiceProductsLoaded();
    rawToggleVoiceSearch();
  }, [ensureVoiceProductsLoaded, rawToggleVoiceSearch]);

  useEffect(() => {
    if (activeMobileView !== 'home' && isVoiceListening) {
      void handleCancelVoiceSearch();
    }
  }, [activeMobileView, isVoiceListening, handleCancelVoiceSearch]);
  // Single shared scroll-state condition synchronizing Android logo visibility and Dynamic Island search.
  const isAndroidSearchActive =
    isAndroidShell && headerScrolled && activeMobileView === 'home';

  useEffect(() => {
    if (!isAndroidShell) return;
    let active = true;
    const syncCutoutMetrics = () => {
      void getNativeDisplayCutout().then((metrics) => {
        if (active && metrics) {
          applyCutoutCssVariables(metrics);
          setCutoutMetrics(metrics);
        }
      });
    };
    const onCutoutChange = (e: Event) => {
      const detail = (e as CustomEvent<DisplayCutoutMetrics>).detail;
      if (active && detail) {
        setCutoutMetrics(detail);
      }
    };
    syncCutoutMetrics();
    const delayedSyncTimer = window.setTimeout(syncCutoutMetrics, 250);
    window.addEventListener('resize', syncCutoutMetrics, { passive: true });
    window.addEventListener('taiton:cutout-change', onCutoutChange);
    return () => {
      active = false;
      window.clearTimeout(delayedSyncTimer);
      window.removeEventListener('resize', syncCutoutMetrics);
      window.removeEventListener('taiton:cutout-change', onCutoutChange);
    };
  }, [isAndroidShell]);

  useEffect(() => {
    let rafId = 0;
    const syncScrollState = (allowCollapse: boolean) => {
      rafId = 0;
      if (activeMobileView !== 'home') return;
      if (isAndroidShell && Date.now() < androidIslandFocusGuardUntil) {
        if (Math.abs(window.scrollY - androidIslandSavedScrollY) > 4) {
          window.scrollTo({ top: androidIslandSavedScrollY, behavior: 'auto' });
        }
        return;
      }
      const scrollY = window.scrollY;
      const nextScrolled = scrollY > (isAndroidShell ? 24 : 40);
      setHeaderScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
      if (allowCollapse && !nextScrolled && isAndroidShell) {
        setAndroidIslandExpanded(false);
      }

      if (!isAndroidShell) {
        if (scrollY <= 80 && Date.now() >= webSectionLockUntilRef.current) {
          setWebActiveSection((prev) => (prev === null ? prev : null));
        }
        const galleryEl = galleryIntroRef.current;
        if (galleryEl) {
          const galleryRect = galleryEl.getBoundingClientRect();
          const nextSearchVisible = scrollY > 40 && galleryRect.top <= 104;
          setShowHeaderSearch((prev) => (prev === nextSearchVisible ? prev : nextSearchVisible));
        }
      }
    };
    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => syncScrollState(true));
    };
    const onResize = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => syncScrollState(false));
    };
    syncScrollState(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [isAndroidShell, activeMobileView]);

  const homeDeckHostRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const host = homeDeckHostRef.current;
    if (activeMobileView !== 'home' || !host || (isAndroidShell && !belowFoldFooterReady)) return;
    let detach: (() => void) | undefined;
    const delayMs = isShopSlidingOutRef.current ? 360 : 0;
    let rafId = 0;
    const timerId = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        detach = attachVerticalScrollDeck(host, {
          scrollRoot: null,
          maxVelocityOffsetPx: 22,
          maxVelocityScaleDrop: 0.055,
        });
      });
    }, delayMs);
    return () => {
      window.clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
      detach?.();
    };
  }, [activeMobileView, isAndroidShell, belowFoldFooterReady]);

  useEffect(() => {
    if (!isAndroidShell) return;
    void syncNativeStatusBarStyle(headerScrolled);
  }, [isAndroidShell, headerScrolled]);

  useEffect(() => {
    return startCatalogAutoSync(30_000);
  }, []);

  useEffect(() => {
    if (isAndroidShell || typeof window === 'undefined') return;
    const t = window.setTimeout(() => {
      void import('./ShopDiscoveryScreen');
    }, 350);
    return () => window.clearTimeout(t);
  }, [isAndroidShell]);

  useEffect(() => {
    if (typeof window === 'undefined' || !isAndroidShell || introOverlayPaused || splashRevealing) {
      return;
    }
    const seenUrls = new Set<string>();
    const enqueueWarm = (src: string | undefined) => {
      if (!src || seenUrls.has(src)) return;
      seenUrls.add(src);
      const img = new window.Image();
      img.decoding = 'async';
      img.src = src;
      void img.decode?.().catch(() => {});
    };

    const chunkTimer = window.setTimeout(() => {
      void import('./ShopDiscoveryScreen');
    }, splashRevealing ? 2200 : 750);

    const timer = window.setTimeout(() => {
      // Pre-decode Shop collection thumbnails + primary Featured Series + initial feed while Home is idle
      void Promise.all([
        import('../services/mediaService'),
        import('../services/storage/imageStorageAdapter'),
      ]).then(([{ mediaService }, { imageStorageAdapter, SAFE_FALLBACK_PLACEHOLDER }]) => {
        activeCategoryRecords.forEach((cat) => {
          enqueueWarm(
            imageStorageAdapter.resolveImageUrl(
              cat.image || cat.thumbnail,
              SAFE_FALLBACK_PLACEHOLDER,
            ),
          );
          if (cat.thumbnail && cat.thumbnail !== cat.image) {
            enqueueWarm(
              imageStorageAdapter.resolveImageUrl(cat.thumbnail, SAFE_FALLBACK_PLACEHOLDER),
            );
          }
        });
        const shopProducts = mediaService.getActiveShopProducts();
        const firstFeatured = shopProducts[0];
        if (firstFeatured) {
          const heroRaw =
            firstFeatured.finishes?.[0]?.image ||
            firstFeatured.mediaUrl ||
            firstFeatured.thumbnail;
          enqueueWarm(imageStorageAdapter.resolveImageUrl(heroRaw, SAFE_FALLBACK_PLACEHOLDER));
          firstFeatured.finishes?.slice(0, 4).forEach((fin) => {
            enqueueWarm(
              imageStorageAdapter.resolveImageUrl(fin.thumbnail, SAFE_FALLBACK_PLACEHOLDER),
            );
          });
        }
        shopProducts.slice(0, 6).forEach((prod) => {
          enqueueWarm(
            imageStorageAdapter.resolveImageUrl(
              prod.mediaUrl || prod.thumbnail,
              SAFE_FALLBACK_PLACEHOLDER,
            ),
          );
        });
      }).catch(() => {});
    }, 1050);
    return () => {
      window.clearTimeout(chunkTimer);
      window.clearTimeout(timer);
    };
  }, [isAndroidShell, introOverlayPaused, splashRevealing, activeCategoryRecords]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setAndroidIslandExpanded(false);
        setMobileBottomSheet(null);
      }
    };
    const onAndroidBack = (e: Event) => {
      if (isVoiceListening) {
        e.preventDefault();
        void handleCancelVoiceSearch();
      } else if (menuOpen) {
        e.preventDefault();
        setMenuOpen(false);
      } else if (getAndroidIslandExpanded()) {
        e.preventDefault();
        setAndroidIslandExpanded(false);
      } else if (getMobileBottomSheet() !== null) {
        e.preventDefault();
        setMobileBottomSheet(null);
      } else if (activeMobileView === 'contact') {
        e.preventDefault();
        const target = contactReturnTargetRef.current;
        if (target.view === 'shop') {
          setHasOpenedShop(true);
          setShopExitSettled(false);
        }
        setActiveMobileView(target.view);
        if (target.openProfileSheet) {
          setMobileBottomSheet('profile');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('taiton:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('taiton:android-back', onAndroidBack);
    };
  }, [menuOpen, isVoiceListening, handleCancelVoiceSearch, activeMobileView]);

  const handleOpenIsland = useCallback(() => {
    const savedY = window.scrollY;
    androidIslandSavedScrollY = savedY;
    androidIslandFocusGuardUntil = Date.now() + 450;
    setMobileBottomSheet(null);
    setAndroidIslandExpanded(true);
    androidIslandInputEl?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const input = androidIslandInputEl;
      if (input && document.activeElement !== input) {
        input.focus({ preventScroll: true });
      }
      if (Math.abs(window.scrollY - savedY) > 4) {
        window.scrollTo({ top: savedY, behavior: 'auto' });
      }
    });
  }, []);

  const handleCloseIsland = useCallback(() => {
    if (isVoiceListening) {
      void handleCancelVoiceSearch();
    }
    setAndroidIslandExpanded(false);
  }, [isVoiceListening, handleCancelVoiceSearch]);

  const scrollToSection = useCallback(
    (id: string, drawerKey?: string) => {
      setMenuOpen(false);
      setMobileBottomSheet(null);
      if (!isAndroidShell) {
        webSectionLockUntilRef.current = Date.now() + 950;
        setWebActiveSection(drawerKey || id);
      }
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [isAndroidShell],
  );

  const handleSelectSearchCategory = useCallback((sheet: CategorySheetMeta) => {
    setActiveSheetId(sheet.id);
    setActiveCategory(sheet.filterCategory);
    handleCloseIsland();
    setTimeout(() => {
      const rowEl = document.getElementById(`mobile-cat-${sheet.id}`);
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        scrollToSection('gallery-intro');
      }
    }, 60);
  }, [handleCloseIsland, scrollToSection]);

  const handleSelectSearchVideo = useCallback(
    (videoId: string) => {
      handleCloseIsland();
      setMobileBottomSheet(null);
      setActiveMobileView('home');
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('taiton:open-mobile-video', { detail: { videoId } }),
        );
      }, 60);
    },
    [handleCloseIsland],
  );

  const isShopSlidingOut = hasOpenedShop && activeMobileView === 'home' && !shopExitSettled;
  const isShopSlidingOutRef = useRef(false);
  isShopSlidingOutRef.current = isShopSlidingOut;

  const attemptHeroPlay = useCallback((idx: number, resetToStart: boolean) => {
    const video = heroVideoRefs.current[idx];
    if (
      !video ||
      introOverlayPaused ||
      activeMobileView !== 'home' ||
      isShopSlidingOut ||
      !heroInViewRef.current ||
      (typeof document !== 'undefined' && document.visibilityState === 'hidden') ||
      heroVideoModalOpenRef.current ||
      (isAndroidShell && getAndroidIslandExpanded()) ||
      heroSlideRef.current !== idx
    ) {
      return;
    }

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    if (resetToStart && video.readyState >= 1) {
      try {
        video.currentTime = 0;
        heroNeedsResetRef.current[idx] = false;
      } catch {
        // Seek will retry once metadata is loaded
      }
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }, [activeMobileView, introOverlayPaused, isAndroidShell, isShopSlidingOut]);

  useEffect(() => {
    if (!isAndroidShell) return;
    return subscribeAndroidIsland(() => {
      if (getAndroidIslandExpanded()) {
        heroVideoRefs.current.forEach((video) => {
          if (video && !video.paused) video.pause();
        });
      } else {
        const activeIdx = heroSlideRef.current;
        const activeHero = heroVideoRefs.current[activeIdx];
        if (activeHero && activeHero.paused) {
          attemptHeroPlay(activeIdx, false);
        }
      }
    });
  }, [isAndroidShell, attemptHeroPlay]);

  useEffect(() => {
    if (introOverlayPaused || activeMobileView !== 'home') {
      heroVideoRefs.current.forEach((video) => {
        if (video && !video.paused) video.pause();
      });
      Object.values(searchVideoRefs.current).forEach((el) => {
        if (el && !el.paused) el.pause();
      });
      return;
    }

    // Hold hero video decoder resume until the 340ms Shop -> Home exit slide settles
    if (isShopSlidingOut) return;

    heroVideoRefs.current.forEach((video, idx) => {
      if (!video) return;
      if (idx !== heroSlide && !video.paused) {
        video.pause();
      }
    });

    const resetNeeded = Boolean(heroNeedsResetRef.current[heroSlide]);
    if (hasOpenedShop) {
      const resumeTimer = window.setTimeout(() => {
        attemptHeroPlay(heroSlide, resetNeeded);
      }, 110);
      return () => window.clearTimeout(resumeTimer);
    }
    attemptHeroPlay(heroSlide, resetNeeded);
  }, [heroSlide, activeMobileView, hasOpenedShop, introOverlayPaused, isShopSlidingOut, attemptHeroPlay]);

  // Pause hero video hardware decoding whenever scrolled off-screen or app backgrounded
  useEffect(() => {
    const syncVisibilityPlayback = () => {
      const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (
        hidden ||
        introOverlayPaused ||
        !heroInViewRef.current ||
        activeMobileView !== 'home' ||
        isShopSlidingOutRef.current ||
        heroVideoModalOpenRef.current ||
        (isAndroidShell && getAndroidIslandExpanded())
      ) {
        heroVideoRefs.current.forEach((video) => {
          if (video && !video.paused) video.pause();
        });
      } else {
        attemptHeroPlay(heroSlideRef.current, false);
      }
    };

    document.addEventListener('visibilitychange', syncVisibilityPlayback);
    const heroEl = heroSectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (heroEl && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]) {
            heroInViewRef.current = entries[0].isIntersecting;
            syncVisibilityPlayback();
          }
        },
        { threshold: 0.05 },
      );
      observer.observe(heroEl);
    }

    return () => {
      document.removeEventListener('visibilitychange', syncVisibilityPlayback);
      observer?.disconnect();
    };
  }, [activeMobileView, introOverlayPaused, attemptHeroPlay]);

  useEffect(() => {
    heroSlideRefs.current.forEach((el, idx) => {
      if (!el) return;
      el.style.transform = idx === 0 ? 'translateX(0%)' : 'translateX(100%)';
      el.style.zIndex = idx === 0 ? '2' : '0';
      el.style.pointerEvents = idx === 0 ? 'auto' : 'none';
    });
    return () => {
      if (heroErrorTimerRef.current !== null) {
        window.clearTimeout(heroErrorTimerRef.current);
        heroErrorTimerRef.current = null;
      }
      heroAnimationsRef.current.forEach((anim) => {
        anim.onfinish = null;
        anim.cancel();
      });
    };
  }, []);

  const goToHeroSlide = (targetSlide: number, dir: 1 | -1) => {
    if (heroSlideCount <= 1) return;
    const normalizedTarget = ((targetSlide % heroSlideCount) + heroSlideCount) % heroSlideCount;
    const current = heroSlideRef.current;
    if (normalizedTarget === current) return;

    if (heroErrorTimerRef.current !== null) {
      window.clearTimeout(heroErrorTimerRef.current);
      heroErrorTimerRef.current = null;
    }

    // Pause outgoing video immediately so two videos never play simultaneously
    const outgoingVideo = heroVideoRefs.current[current];
    if (outgoingVideo && !outgoingVideo.paused) {
      outgoingVideo.pause();
    }

    heroNeedsResetRef.current[normalizedTarget] = true;
    const outgoingEl = heroSlideRefs.current[current];
    const incomingEl = heroSlideRefs.current[normalizedTarget];
    const seq = ++heroAnimSeqRef.current;

    heroAnimationsRef.current.forEach((anim) => {
      anim.onfinish = null;
      anim.cancel();
    });
    heroAnimationsRef.current = [];

    heroSlideRef.current = normalizedTarget;
    setOutgoingHeroSlide(current);
    setHeroSlide(normalizedTarget);

    heroSlideRefs.current.forEach((el, idx) => {
      if (!el || idx === current || idx === normalizedTarget) return;
      el.style.transform = 'translateX(100%)';
      el.style.zIndex = '0';
      el.style.pointerEvents = 'none';
    });

    if (!outgoingEl || !incomingEl) {
      setOutgoingHeroSlide(null);
      return;
    }

    const endOutgoing = `translateX(${-dir * 100}%)`;
    const startIncoming = `translateX(${dir * 100}%)`;

    if (shouldReduceMotion || typeof incomingEl.animate !== 'function') {
      outgoingEl.style.transform = endOutgoing;
      outgoingEl.style.zIndex = '1';
      outgoingEl.style.pointerEvents = 'none';
      incomingEl.style.transform = 'translateX(0%)';
      incomingEl.style.zIndex = '2';
      incomingEl.style.pointerEvents = 'auto';
      setOutgoingHeroSlide(null);
      return;
    }

    outgoingEl.style.transform = 'translateX(0%)';
    outgoingEl.style.zIndex = '1';
    outgoingEl.style.pointerEvents = 'none';
    incomingEl.style.transform = startIncoming;
    incomingEl.style.zIndex = '2';
    incomingEl.style.pointerEvents = 'auto';

    const timing: KeyframeAnimationOptions = {
      duration: 420,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    };

    const outAnim = outgoingEl.animate(
      [{ transform: 'translateX(0%)' }, { transform: endOutgoing }],
      timing
    );
    const inAnim = incomingEl.animate(
      [{ transform: startIncoming }, { transform: 'translateX(0%)' }],
      timing
    );

    heroAnimationsRef.current = [outAnim, inAnim];
    inAnim.onfinish = () => {
      if (heroAnimSeqRef.current !== seq) return;
      outgoingEl.style.transform = endOutgoing;
      incomingEl.style.transform = 'translateX(0%)';
      outgoingEl.style.zIndex = '1';
      incomingEl.style.zIndex = '2';
      outAnim.cancel();
      inAnim.cancel();
      heroAnimationsRef.current = [];
      setOutgoingHeroSlide(null);
    };
  };

  const handleHeroVideoEnded = (idx: number) => {
    if (heroSlideRef.current !== idx) return;
    if (heroSlideCount <= 1) {
      heroNeedsResetRef.current[idx] = true;
      attemptHeroPlay(idx, true);
      return;
    }
    goToHeroSlide((idx + 1) % heroSlideCount, 1);
  };

  const handleHeroVideoError = (idx: number) => {
    if (heroSlideRef.current !== idx || heroSlideCount <= 1) return;
    heroFailedSlidesRef.current.add(idx);

    let nextValid = -1;
    for (let offset = 1; offset < heroSlideCount; offset++) {
      const candidate = (idx + offset) % heroSlideCount;
      if (!heroFailedSlidesRef.current.has(candidate)) {
        nextValid = candidate;
        break;
      }
    }
    if (nextValid === -1) return;

    if (heroErrorTimerRef.current !== null) {
      window.clearTimeout(heroErrorTimerRef.current);
    }
    heroErrorTimerRef.current = window.setTimeout(() => {
      heroErrorTimerRef.current = null;
      if (heroSlideRef.current === idx) {
        goToHeroSlide(nextValid, 1);
      }
    }, 250);
  };

  const handleHeroTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      heroTouchStartRef.current = null;
      return;
    }
    if ((e.target as HTMLElement).closest('button, a')) {
      heroTouchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    heroTouchStartRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
    heroLastXRef.current = touch.clientX;
    heroDragLockedRef.current = false;
    heroVelocityRef.current.reset();
    const activeSlideEl = heroSlideRefs.current[heroSlideRef.current];
    if (activeSlideEl) {
      activeSlideEl.style.transition = 'none';
    }
  };

  const handleHeroTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = heroTouchStartRef.current;
    if (!start || e.touches.length !== 1) return;

    if (getActiveGestureAxis() === 'vertical') {
      heroTouchStartRef.current = null;
      heroDragLockedRef.current = false;
      const activeSlideEl = heroSlideRefs.current[heroSlideRef.current];
      if (activeSlideEl) {
        activeSlideEl.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
        activeSlideEl.style.transform = 'translateX(0%)';
      }
      return;
    }

    const touch = Array.from(e.touches).find((t) => t.identifier === start.id);
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    // Cancel swipe tracking if the user is scrolling vertically or predominantly vertical diagonal
    if (!heroDragLockedRef.current && Math.abs(dy) >= Math.abs(dx) * 1.05 && Math.abs(dy) >= 8) {
      heroTouchStartRef.current = null;
      return;
    }

    if (!heroDragLockedRef.current && Math.abs(dx) >= 8 && Math.abs(dx) >= Math.abs(dy) * 1.18 && heroSlideCount > 1) {
      heroDragLockedRef.current = true;
      setActiveGestureAxis('horizontal');
    }

    if (heroDragLockedRef.current) {
      const frameDx = touch.clientX - heroLastXRef.current;
      heroLastXRef.current = touch.clientX;
      heroVelocityRef.current.push(frameDx);
      const activeSlideEl = heroSlideRefs.current[heroSlideRef.current];
      if (activeSlideEl) {
        const clamped = Math.max(-180, Math.min(180, dx * 0.72));
        activeSlideEl.style.transform = `translate3d(${clamped.toFixed(1)}px, 0, 0)`;
      }
    }
  };

  const handleHeroTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = heroTouchStartRef.current;
    const wasLocked = heroDragLockedRef.current;
    heroTouchStartRef.current = null;
    heroDragLockedRef.current = false;
    if (getActiveGestureAxis() === 'horizontal') {
      setActiveGestureAxis(null);
    }

    const activeSlideEl = heroSlideRefs.current[heroSlideRef.current];
    if (!start) {
      if (activeSlideEl) {
        activeSlideEl.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
        activeSlideEl.style.transform = 'translateX(0%)';
      }
      return;
    }

    const touch = Array.from(e.changedTouches).find((t) => t.identifier === start.id);
    if (!touch) {
      if (activeSlideEl) {
        activeSlideEl.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
        activeSlideEl.style.transform = 'translateX(0%)';
      }
      return;
    }

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const v = heroVelocityRef.current.getVelocityPxPerMs();

    if (
      wasLocked &&
      heroSlideCount > 1 &&
      ((Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.1) || Math.abs(v) >= 0.34)
    ) {
      if (activeSlideEl) activeSlideEl.style.transition = '';
      const dir: 1 | -1 = dx < 0 || v < -0.34 ? 1 : -1;
      const nextSlide = (heroSlideRef.current + dir + heroSlideCount) % heroSlideCount;
      goToHeroSlide(nextSlide, dir);
    } else if (activeSlideEl) {
      activeSlideEl.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
      activeSlideEl.style.transform = 'translateX(0%)';
    }
  };

  const trimmedSearchQuery = searchQuery.trim();

  const matchingVideos = useMemo(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);

    return allCategoryVideos.filter((video) => {
      const sheetTitles = dynamicCategorySheets.filter(
        (sheet) => sheet.filterCategory === video.category
      ).map((sheet) => sheet.title);

      const searchableText = [
        video.title,
        video.description,
        video.filename,
        video.id,
        video.category,
        VIDEO_CATEGORY_GROUP_LABELS[video.category],
        ...sheetTitles,
      ]
        .join(' ')
        .toLowerCase();

      return terms.every((term) => searchableText.includes(term));
    });
  }, [trimmedSearchQuery, allCategoryVideos, dynamicCategorySheets]);

  useEffect(() => {
    if (!trimmedSearchQuery) {
      Object.values(searchVideoRefs.current).forEach((el) => {
        if (el && !el.paused) el.pause();
      });
      setPlayingSearchVideoId(null);
      return;
    }

    if (
      playingSearchVideoId &&
      !matchingVideos.some((video) => video.id === playingSearchVideoId)
    ) {
      const activeEl = searchVideoRefs.current[playingSearchVideoId];
      if (activeEl && !activeEl.paused) activeEl.pause();
      setPlayingSearchVideoId(null);
    }
  }, [trimmedSearchQuery, matchingVideos, playingSearchVideoId]);

  const handleToggleSearchVideoPlay = (id: string) => {
    setPlayingSearchVideoId((prev) => {
      const next = prev === id ? null : id;
      if (next) {
        recordVideoWatched(next);
      }
      Object.entries(searchVideoRefs.current).forEach(([vidKey, el]) => {
        if (!el) return;
        if (vidKey === next) {
          el.muted = false;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              el.muted = true;
              el.play().catch(() => {});
            });
          }
        } else if (!el.paused) {
          el.pause();
        }
      });
      return next;
    });
  };

  const handleVideoModalOpenChange = useCallback((isOpen: boolean) => {
    heroVideoModalOpenRef.current = isOpen;
    if (isOpen) {
      heroVideoRefs.current.forEach((video) => {
        if (video && !video.paused) video.pause();
      });
      return;
    }

    const activeIdx = heroSlideRef.current;
    const activeHero = heroVideoRefs.current[activeIdx];
    if (activeHero && activeHero.paused) {
      attemptHeroPlay(activeIdx, false);
    }
  }, [attemptHeroPlay]);

  const offlineUploadedVideos = useMemo(
    () => allCategoryVideos.filter((v) => Boolean(v.isAdminUpload)),
    [allCategoryVideos]
  );

  const handleOpenCategoryVideos = useCallback((sheet: CategorySheetMeta) => {
    const cardEl = sheetCardRefs.current[sheet.id];
    const rect = cardEl
      ? cardEl.getBoundingClientRect()
      : { left: 0, top: 0, width: window.innerWidth, height: 320 };
    setVideoGallerySession({
      category: sheet.filterCategory,
      categoryTitle: sheet.title,
      categoryLabel: sheet.indexCode,
      coverImage: sheet.image,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      savedScrollY: window.scrollY,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCarouselCategory = useCallback((cat: (typeof activeCategoryRecords)[number]) => {
    setActiveSheetId(cat.id);
    setActiveCategory(cat.filterGroup);
  }, []);

  const handleActivateCarouselCategory = useCallback(
    (cat: (typeof activeCategoryRecords)[number]) => {
      setActiveSheetId(cat.id);
      setActiveCategory(cat.filterGroup);
      if (isAndroidShell) {
        document
          .getElementById(`mobile-cat-${cat.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        scrollToSection('category-video-gallery');
      }
    },
    [isAndroidShell, scrollToSection],
  );

  const handleDoubleClickCarouselCategory = useCallback(
    (cat: (typeof activeCategoryRecords)[number]) => {
      handleOpenCategoryVideos({
        id: cat.id,
        indexCode: String(cat.sortOrder).padStart(2, '0'),
        title: cat.name,
        image: cat.image || cat.thumbnail,
        filterCategory: cat.filterGroup,
      });
    },
    [handleOpenCategoryVideos],
  );

  const handleShopBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setActiveMobileView('home');
  }, []);

  const handleShopJumpToCategory = useCallback(
    (cat: (typeof activeCategoryRecords)[number]) => {
      setActiveSheetId(cat.id);
      setActiveCategory(cat.filterGroup);
      setActiveMobileView('home');
      setTimeout(() => {
        const rowEl = document.getElementById(`mobile-cat-${cat.id}`);
        if (rowEl) {
          rowEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          scrollToSection('gallery-intro');
        }
      }, 120);
    },
    [scrollToSection],
  );

  const openContactUsTransition = useCallback((fromProfileSheet = false) => {
    setMenuOpen(false);
    setAndroidIslandExpanded(false);
    setMobileBottomSheet(null);
    contactReturnTargetRef.current = {
      view: activeMobileView === 'shop' ? 'shop' : 'home',
      openProfileSheet: fromProfileSheet,
    };
    setActiveMobileView('contact');
    window.scrollTo({ top: 0 });
  }, [activeMobileView]);

  const handleContactBack = useCallback(() => {
    const target = contactReturnTargetRef.current;
    if (target.view === 'shop') {
      setHasOpenedShop(true);
      setShopExitSettled(false);
    }
    setActiveMobileView(target.view);
    if (target.openProfileSheet) {
      window.setTimeout(() => setMobileBottomSheet('profile'), 120);
    }
  }, []);

  const renderCadTeamFormCard = (instantHeading = false) => (
    <div className="w-full">
      <div className="font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
        DIRECT SPECIFICATION REQUEST
      </div>
      {instantHeading ? (
        <h3 className="mt-1.5 font-display text-xl font-medium text-[#172B3A]">
          Contact to CAD Team
        </h3>
      ) : (
        <ScaleYHeading
          tag="h3"
          className="mt-1.5 font-display text-xl font-medium text-[#172B3A]"
        >
          Contact to CAD Team
        </ScaleYHeading>
      )}

      <CustomerInquiryFormCard
        variant="cad_team"
        customerUserId={customerUser?.id}
        source={isAndroidShell ? 'android' : 'web'}
      />
    </div>
  );

  const renderContactFormCard = (instantHeading = false) => (
    <div
      className={`bg-[#EAF6FF]/[0.74] p-5 sm:p-10 ${
        isAndroidShell ? 'lg:col-span-12' : 'lg:col-span-7'
      }`}
    >
      <div className="font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
        PROJECT &amp; ARCHITECTURAL INQUIRY
      </div>
      {instantHeading ? (
        <h3 className="mt-1.5 font-display text-xl font-medium text-[#172B3A]">
          Contact for Queries
        </h3>
      ) : (
        <ScaleYHeading
          tag="h3"
          className="mt-1.5 font-display text-xl font-medium text-[#172B3A]"
        >
          Contact for Queries
        </ScaleYHeading>
      )}

      <CustomerInquiryFormCard
        variant="general_query"
        customerUserId={customerUser?.id}
        source={isAndroidShell ? 'android' : 'web'}
      />
    </div>
  );

  const handleBottomSelectHome = useCallback(() => {
    setMobileBottomSheet(null);
    const wasOnHome = activeMobileViewRef.current === 'home';
    if (!wasOnHome && typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setActiveMobileView('home');
    if (wasOnHome) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleBottomSelectShop = useCallback(() => {
    handleCloseIsland();
    setMobileBottomSheet(null);
    heroVideoRefs.current.forEach((video) => {
      if (video && !video.paused) video.pause();
    });
    setHasOpenedShop(true);
    setShopExitSettled(false);
    setActiveMobileView('shop');
    if (
      !isAndroidShell &&
      typeof window !== 'undefined' &&
      !parseWebShopHash(window.location.hash).open
    ) {
      window.history.pushState(
        { ...(window.history.state ?? {}), taitonShopNav: true },
        '',
        `${window.location.pathname}${window.location.search}${buildWebShopHash()}`,
      );
    }
    if (window.scrollY > 0) {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      });
    }
  }, [handleCloseIsland, isAndroidShell]);

  const handleWebShopBack = useCallback(() => {
    if (!isAndroidShell && typeof window !== 'undefined') {
      if (window.history.state?.taitonShopNav) {
        window.history.back();
        return;
      }
      if (parseWebShopHash(window.location.hash).open) {
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    }
    setActiveMobileView('home');
  }, [isAndroidShell]);

  const handleOpenProductFromHomeBucket = useCallback(
    (productId: string) => {
      setWebBucketOpen(false);
      setWebProfileOpen(false);
      setMenuOpen(false);
      heroVideoRefs.current.forEach((video) => {
        if (video && !video.paused) video.pause();
      });
      setHasOpenedShop(true);
      setShopExitSettled(false);
      setActiveMobileView('shop');
      bucketOpenSeqRef.current += 1;
      setWebBucketOpenProductReq({ productId, seq: bucketOpenSeqRef.current });
      if (!isAndroidShell && typeof window !== 'undefined') {
        window.history.pushState(
          {
            ...(window.history.state ?? {}),
            taitonShopNav: true,
            taitonShopCategoryId: null,
            taitonProductStack: [productId],
          },
          '',
          `${window.location.pathname}${window.location.search}${buildWebShopHash({ productId })}`,
        );
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [isAndroidShell],
  );

  const handleBottomOpenShowroom = useCallback(() => {
    onReturnToShowroom(0);
  }, [onReturnToShowroom]);

  const handleBottomNavigateSection = useCallback(
    (sectionId: 'spec-desk' | 'contact-us') => {
      if (sectionId === 'contact-us') {
        openContactUsTransition(false);
        return;
      }
      setActiveMobileView('home');
      setTimeout(() => scrollToSection(sectionId), 60);
    },
    [openContactUsTransition, scrollToSection],
  );

  const webActiveHeaderId: 'home' | 'shop' | 'bucket' | 'profile' | 'spec-desk' = webProfileOpen
    ? 'profile'
    : webBucketOpen
      ? 'bucket'
      : activeMobileView === 'shop'
        ? 'shop'
        : webActiveSection === 'spec-desk'
          ? 'spec-desk'
          : 'home';

  const webDrawerActiveKey: string = webProfileOpen
    ? 'profile'
    : webBucketOpen
      ? 'bucket'
      : activeMobileView === 'shop'
        ? 'shop'
        : webActiveSection || 'home';

  return (
    <div
      className={`min-h-screen bg-[#EAF6FF] text-[#172B3A] selection:bg-[#87CEEB]/40 selection:text-[#14367D] ${
        isAndroidShell && splashRevealing ? 'taiton-cold-reveal' : ''
      }`}
    >
      <div
        className={`${
          isAndroidShell
            ? `origin-center transition-[transform,opacity] duration-300 ease-out ${
                activeMobileView === 'shop'
                  ? 'hidden'
                  : activeMobileView === 'contact'
                    ? 'pointer-events-none hidden scale-[0.94] opacity-0'
                    : 'scale-100 opacity-100'
              }`
            : `transition-opacity duration-300 ease-out ${
                activeMobileView === 'shop' ? 'hidden' : 'opacity-100'
              }`
        }`}
      >
      {/* =====================================================================
          3-ZONE UTILITY HEADER (Official Website Light Palette)
         ===================================================================== */}
      <header
        data-testid="home-header-bar"
        className={`taiton-safe-header fixed inset-x-0 top-0 z-30 transition-all duration-300 ${
          headerScrolled
            ? 'border-b border-[#D5E8F5] bg-[#FFFFFF]/95 shadow-[0_12px_32px_-12px_rgba(20,54,125,0.14)] backdrop-blur-xl'
            : 'border-b border-[#D5E8F5]/75 bg-gradient-to-b from-[#FFFFFF]/[0.92] via-[#EAF6FF]/85 to-[#EAF6FF]/65 backdrop-blur-md'
        }`}
      >
        <MotionConfig reducedMotion="user">
        <LayoutGroup id="web-header-nav">
        <div
          className={`mx-auto flex max-w-[1800px] items-center justify-between gap-3 ${
            isAndroidShell
              ? 'min-h-[40px] px-3.5 py-1.5'
              : 'flex-wrap px-4 py-2.5 sm:px-7 md:flex-nowrap'
          }`}
        >
          {/* Left Zone: 3D Triangle Logo + Brand (Android) / Hamburger + Logo (Web) */}
          {isAndroidShell ? (
            <button
              type="button"
              data-testid="home-header-logo"
              onClick={() => {
                if (isAndroidSearchActive) return;
                setMobileBottomSheet(null);
                onReturnToShowroom(0);
              }}
              aria-label="Open TAITON 3D Showroom"
              aria-hidden={isAndroidSearchActive || !splashHeaderLogoVisible}
              tabIndex={isAndroidSearchActive || !splashHeaderLogoVisible ? -1 : 0}
              className={`order-1 flex shrink-0 items-center gap-1.5 text-left focus:outline-none ${
                splashRevealing
                  ? 'transition-none'
                  : 'transition-[opacity,transform] duration-200 ease-out'
              } ${
                !splashHeaderLogoVisible
                  ? 'pointer-events-none translate-y-0 scale-100 opacity-0'
                  : isAndroidSearchActive
                    ? 'pointer-events-none -translate-y-1 scale-95 opacity-0'
                    : 'pointer-events-auto translate-y-0 scale-100 opacity-100 active:scale-[0.98]'
              }`}
            >
              <TaitonTriangle3D size="header" />
              <TaitonWordmark className="h-7" />
            </button>
          ) : (
            <div className="order-1 flex shrink-0 items-center gap-3.5">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                className={`flex h-11 w-11 items-center justify-center border transition-colors ${
                  headerScrolled
                    ? 'border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] hover:border-[#87CEEB] hover:bg-[#FFFFFF]'
                    : 'border-white/30 bg-[#172B3A]/40 text-[#FFFFFF] backdrop-blur-sm hover:border-[#87CEEB] hover:text-[#87CEEB]'
                }`}
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                data-testid="web-header-home-logo"
                data-nav-active={webActiveHeaderId === 'home' ? 'true' : 'false'}
                aria-current={webActiveHeaderId === 'home' ? 'page' : undefined}
                onClick={() => {
                  webSectionLockUntilRef.current = 0;
                  setWebActiveSection(null);
                  setActiveMobileView('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label="TAITON Architectural Hardware Home"
                className="relative flex items-center pb-1.5 text-left focus:outline-none"
              >
                <WebHeaderActiveIndicator
                  isActive={webActiveHeaderId === 'home'}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
                <motion.img
                  src={taitonLogoImg}
                  alt="TAITON Architectural Hardware"
                  initial={false}
                  animate={
                    webActiveHeaderId === 'home' && !shouldReduceMotion
                      ? { scale: 1.03, y: -1 }
                      : { scale: 1, y: 0 }
                  }
                  transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
                  className="h-8 w-auto object-contain sm:h-10"
                />
              </button>
            </div>
          )}

          {/* Center Zone: BorderBeam Search Bar (web desktop/mobile only; Android uses camera-aligned Dynamic Island) */}
          {showHeaderSearch && !isAndroidShell && (
            <div className="order-3 flex w-full justify-center md:order-2 md:min-w-0 md:flex-1 md:px-3">
              <div className="w-full sm:w-80 md:max-w-[320px] lg:w-96 lg:max-w-none">
                <BorderBeam
                  size="md"
                  colorVariant="colorful"
                  strength={1}
                  brightness={2.15}
                  saturation={1.65}
                  glowSize={1.35}
                  theme="dark"
                  borderRadius={24}
                  css={'[data-beam="{id}"]::after, [data-beam="{id}"] [data-beam-bloom] { padding: 2px; }'}
                  style={
                    {
                      '--beam-stroke-opacity': 3.5,
                      '--beam-inner-opacity': 1.5,
                      '--beam-bloom-opacity': 2.5,
                    } as CSSProperties
                  }
                  className="w-full"
                >
                  <div className="flex h-12 w-full items-center gap-3 rounded-full border border-white/10 bg-[#15161A] px-4 shadow-[0_10px_28px_-10px_rgba(12,18,30,0.45)]">
                    <Search className="h-4 w-4 shrink-0 text-[#8F96A3]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search products, categories, or codes..."
                      aria-label="Search products, categories, or codes"
                      className="w-full bg-transparent text-sm text-white placeholder-[#7C828E] focus:outline-none"
                    />
                  </div>
                </BorderBeam>
              </div>
            </div>
          )}

          {/* Right Zone: Shop + Bucket + Profile + 3D Showroom + Spec Desk CTAs (Web/Desktop/Mobile Web; accessible via Hero CTA & Bottom Nav on Android) */}
          {!isAndroidShell && (
            <div className="order-2 flex shrink-0 items-center gap-1.5 sm:gap-2.5 md:order-3">
              <button
                type="button"
                data-testid="web-header-shop-btn"
                data-nav-active={webActiveHeaderId === 'shop' ? 'true' : 'false'}
                aria-current={webActiveHeaderId === 'shop' ? 'page' : undefined}
                onClick={handleBottomSelectShop}
                className="relative inline-flex items-center gap-1.5 rounded-b-[14px] border border-[#D5E8F5] bg-[#FFFFFF]/95 px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14367D] shadow-[0_8px_20px_-10px_rgba(20,54,125,0.28)] backdrop-blur-md transition-colors hover:border-[#87CEEB] hover:bg-[#EAF6FF] sm:px-4 sm:text-[11px]"
              >
                <WebHeaderActiveIndicator
                  isActive={webActiveHeaderId === 'shop'}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
                <motion.span
                  initial={false}
                  animate={
                    webActiveHeaderId === 'shop' && !shouldReduceMotion
                      ? { y: -1.5, scale: 1.12 }
                      : { y: 0, scale: 1 }
                  }
                  transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
                  className="inline-flex shrink-0 items-center justify-center"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-[#14367D]" />
                </motion.span>
                <motion.span
                  initial={false}
                  animate={
                    webActiveHeaderId === 'shop' && !shouldReduceMotion
                      ? { scale: 1.02, opacity: 1 }
                      : { scale: 1, opacity: 0.94 }
                  }
                  transition={{ duration: shouldReduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  Shop
                </motion.span>
              </button>
              <WebHeaderBucketButton
                onClick={() => setWebBucketOpen(true)}
                isActive={webActiveHeaderId === 'bucket'}
                shouldReduceMotion={Boolean(shouldReduceMotion)}
              />
              <WebHeaderProfileButton
                customerUser={customerUser}
                onClick={() => setWebProfileOpen(true)}
                isActive={webActiveHeaderId === 'profile'}
                shouldReduceMotion={Boolean(shouldReduceMotion)}
              />
              <motion.button
                type="button"
                data-testid="web-header-showroom-btn"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                onClick={() => onReturnToShowroom(0)}
                className="taiton-btn-3d taiton-btn-3d-blue rounded-b-[14px] px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] sm:px-5 sm:text-[11px] sm:tracking-[0.18em]"
              >
                3D Showroom
              </motion.button>
              <button
                type="button"
                data-testid="web-header-spec-btn"
                data-nav-active={webActiveHeaderId === 'spec-desk' ? 'true' : 'false'}
                onClick={() => scrollToSection('spec-desk')}
                className="taiton-btn-3d taiton-btn-3d-gold relative hidden rounded-b-[14px] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] sm:inline-flex sm:px-5 sm:text-[11px]"
              >
                <WebHeaderActiveIndicator
                  isActive={webActiveHeaderId === 'spec-desk'}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
                <motion.span
                  initial={false}
                  animate={
                    webActiveHeaderId === 'spec-desk' && !shouldReduceMotion
                      ? { scale: 1.02, opacity: 1 }
                      : { scale: 1, opacity: 0.96 }
                  }
                  transition={{ duration: shouldReduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  Spec Desk
                </motion.span>
              </button>
            </div>
          )}
        </div>
        </LayoutGroup>
        </MotionConfig>
      </header>

      {/* =====================================================================
          APPLE DYNAMIC ISLAND SEARCH CAPSULE (Android Only, Scroll-Synced; hidden on Contact Us screen)
         ===================================================================== */}
      {isAndroidShell && activeMobileView !== 'contact' && (
        <AndroidDynamicIslandSearch
          activeMobileView={activeMobileView}
          isAndroidSearchActive={isAndroidSearchActive}
          auroraSuspended={Boolean(menuOpen || videoGallerySession || webSearchDetailVideo)}
          cutoutMetrics={cutoutMetrics}
          allCategoryVideos={allCategoryVideos}
          dynamicCategorySheets={dynamicCategorySheets}
          voiceAnimPhase={voiceAnimPhase}
          voiceRms={voiceRms}
          shouldReduceMotion={Boolean(shouldReduceMotion)}
          onOpenIsland={handleOpenIsland}
          onCloseIsland={handleCloseIsland}
          onToggleVoiceSearch={handleToggleVoiceSearch}
          onSelectSearchCategory={handleSelectSearchCategory}
          onSelectSearchVideo={handleSelectSearchVideo}
        />
      )}

      {/* =====================================================================
          OFF-CANVAS FULL-SCREEN NAVIGATION DRAWER (Light Architectural Palette)
         ===================================================================== */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="TAITON Navigation Drawer"
          className="taiton-safe-drawer fixed inset-0 z-[92] flex flex-col justify-between gap-5 overflow-y-auto overscroll-contain bg-[#FFFFFF]/[0.98] p-6 text-[#172B3A] backdrop-blur-xl sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between border-b border-[#D5E8F5] pb-5">
            <span className="font-mono text-xs font-medium tracking-[0.3em] text-[#14367D]">
              TAITON // NAVIGATION INDEX
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-10 w-10 items-center justify-center border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] transition-colors hover:border-[#87CEEB] hover:bg-[#14367D] hover:text-[#FFFFFF]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mx-auto my-auto w-full max-w-4xl shrink-0 space-y-6">
            <div className="flex items-center gap-3 border border-[#D5E8F5] bg-[#EAF6FF] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#14367D]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search architectural systems, alloys, or door finishes..."
                aria-label="Search navigation, categories, and hardware videos"
                data-testid="web-drawer-search-input"
                className="w-full bg-transparent text-sm text-[#172B3A] placeholder-[#476277] focus:outline-none"
              />
              {trimmedSearchQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="web-drawer-search-clear"
                  aria-label="Clear drawer search"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-white text-[#14367D] hover:bg-[#14367D] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {(() => {
              const drawerQueryTerms = trimmedSearchQuery.toLowerCase().split(/\s+/).filter(Boolean);
              const allDrawerItems = [
                {
                  key: 'tpro-studio',
                  label: 'T-Pro AI Room Studio (3D & AR)',
                  keywords: 't-pro tpro ai room studio 3d ar aluminium door tavic telescopic glass handle',
                  testId: 'web-drawer-tpro-btn',
                  isTproFeatured: true,
                  action: () => {
                    setMenuOpen(false);
                    (window as unknown as { __taitonPendingTproOpen?: boolean }).__taitonPendingTproOpen = true;
                    window.dispatchEvent(new CustomEvent('taiton:open-tpro-studio'));
                  },
                },
                {
                  key: 'shop',
                  label: 'Shop Products & Catalogue',
                  keywords: 'shop products catalogue price hinges handles closer locks railings',
                  testId: 'web-drawer-shop-btn',
                  action: () => { setMenuOpen(false); handleBottomSelectShop(); },
                },
                {
                  key: 'bucket',
                  label: 'Bucket & Enquiry List',
                  keywords: 'bucket cart enquiry quote order list',
                  testId: 'web-drawer-bucket-btn',
                  action: () => { setMenuOpen(false); setWebBucketOpen(true); },
                },
                {
                  key: 'profile',
                  label: 'Customer Profile & Account',
                  keywords: 'profile account login customer orders history',
                  testId: 'web-drawer-profile-btn',
                  action: () => { setMenuOpen(false); setWebProfileOpen(true); },
                },
                {
                  key: 'category-video-gallery',
                  label: 'Category Video Galleries',
                  keywords: 'category video gallery architectural hardware showcase',
                  action: () => scrollToSection('category-video-gallery', 'category-video-gallery'),
                },
                {
                  key: 'category-doors-pivots',
                  label: 'Doors & Pivot Systems',
                  keywords: 'doors pivot architectural hardware systems finishes',
                  action: () => { setActiveCategory('doors-pivots'); scrollToSection('category-video-gallery', 'category-doors-pivots'); },
                },
                {
                  key: 'category-profiles-glass',
                  label: 'Anodized Profiles & Wet-Zone Glass',
                  keywords: 'anodized aluminium profiles wet-zone shower glass alloy',
                  action: () => { setActiveCategory('profiles-glass'); scrollToSection('category-video-gallery', 'category-profiles-glass'); },
                },
                {
                  key: 'category-partitions',
                  label: 'Acoustic Partition Systems',
                  keywords: 'acoustic partition office modular glass divider',
                  action: () => { setActiveCategory('partitions'); scrollToSection('category-video-gallery', 'category-partitions'); },
                },
                {
                  key: 'spec-desk',
                  label: 'Specification & CAD Desk',
                  keywords: 'specification cad bim engineering standards desk',
                  testId: 'web-drawer-spec-btn',
                  action: () => scrollToSection('spec-desk', 'spec-desk'),
                },
                {
                  key: 'contact-us',
                  label: 'Contact Us',
                  keywords: 'contact support email studio inquiry',
                  testId: 'web-drawer-contact-btn',
                  action: () => scrollToSection('contact-us', 'contact-us'),
                },
                {
                  key: 'showroom',
                  label: 'Return to 3D Interactive Showroom',
                  keywords: 'showroom 3d webgl walkthrough',
                  testId: 'web-drawer-showroom-btn',
                  action: () => { setMenuOpen(false); onReturnToShowroom(0); },
                },
              ];

              const filteredDrawerItems =
                drawerQueryTerms.length === 0
                  ? allDrawerItems
                  : allDrawerItems.filter((item) => {
                      const hay = `${item.label} ${item.keywords}`.toLowerCase();
                      return drawerQueryTerms.every((t) => hay.includes(t));
                    });

              return (
                <>
                  {filteredDrawerItems.length > 0 && (
                    <LayoutGroup id="web-drawer-nav">
                      <nav aria-label="Homepage sections" className="divide-y divide-[#D5E8F5] border-y border-[#D5E8F5]">
                        {filteredDrawerItems.map((navItem) => {
                          const isActive = !isAndroidShell && webDrawerActiveKey === navItem.key;
                          return (
                            <button
                              key={navItem.label}
                              type="button"
                              data-testid={'testId' in navItem ? navItem.testId : undefined}
                              data-nav-active={isActive ? 'true' : 'false'}
                              aria-current={isActive ? 'page' : undefined}
                              onClick={navItem.action}
                              className={`relative flex w-full items-center justify-between py-3.5 text-left font-display text-lg font-normal tracking-[0.06em] transition-colors hover:text-[#14367D] sm:text-2xl ${
                                isActive ? 'text-[#14367D]' : 'text-[#172B3A]'
                              }`}
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="web-drawer-active-indicator"
                                  data-testid="web-drawer-active-indicator"
                                  aria-hidden="true"
                                  transition={
                                    shouldReduceMotion
                                      ? { duration: 0.01, layout: { duration: 0.01 } }
                                      : { ...WEB_NAV_SPRING, layout: WEB_NAV_SPRING }
                                  }
                                  style={{ willChange: 'transform' }}
                                  className="pointer-events-none absolute inset-y-2 left-0 w-1 rounded-full bg-gradient-to-b from-[#14367D] to-[#39BDF5]"
                                />
                              )}
                              <motion.span
                                initial={false}
                                animate={
                                  !isAndroidShell && !shouldReduceMotion
                                    ? { x: isActive ? 10 : 0, opacity: isActive ? 1 : 0.9 }
                                    : { x: isActive ? 10 : 0, opacity: 1 }
                                }
                                transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
                                className="inline-flex min-w-0 items-center gap-2.5"
                              >
                                {'isTproFeatured' in navItem && navItem.isTproFeatured && (
                                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] p-0.5 shadow-xs">
                                    <img
                                      src={taitonLogo3d}
                                      alt=""
                                      aria-hidden="true"
                                      className="h-full w-full aspect-square object-contain"
                                    />
                                  </span>
                                )}
                                <span className="truncate">{navItem.label}</span>
                                {'isTproFeatured' in navItem && navItem.isTproFeatured && (
                                  <span className="shrink-0 rounded-full bg-[#0071E3] px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.12em] text-white">
                                    3D AI
                                  </span>
                                )}
                              </motion.span>
                              <motion.span
                                initial={false}
                                animate={
                                  !isAndroidShell && isActive && !shouldReduceMotion
                                    ? { x: 2, y: -1.5, scale: 1.12 }
                                    : { x: 0, y: 0, scale: 1 }
                                }
                                transition={shouldReduceMotion ? { duration: 0.01 } : WEB_ICON_SPRING}
                                className="inline-flex shrink-0 items-center justify-center"
                              >
                                <ArrowUpRight className="h-4 w-4 text-[#14367D]" />
                              </motion.span>
                            </button>
                          );
                        })}
                      </nav>
                    </LayoutGroup>
                  )}

                  {trimmedSearchQuery.length > 0 && matchingVideos.length > 0 && (
                    <div
                      data-testid="web-drawer-video-matches"
                      className="space-y-2 rounded-xl border border-[#D5E8F5] bg-[#EAF6FF]/75 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#14367D]">
                          Hardware Video Matches ({matchingVideos.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            scrollToSection('web-search-results');
                          }}
                          className="font-mono text-[10px] font-semibold text-[#0071E3] hover:underline"
                        >
                          View All
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {matchingVideos.slice(0, 4).map((video) => (
                          <button
                            key={video.id}
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setWebSearchDetailVideo(video);
                            }}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#D5E8F5] bg-white px-3 py-2 text-left transition-colors hover:border-[#87CEEB] hover:bg-[#F5FAFF]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[#172B3A]">
                                {video.title}
                              </div>
                              <div className="truncate font-mono text-[10px] text-[#476277]">
                                {VIDEO_CATEGORY_GROUP_LABELS[video.category]}
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#14367D]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {trimmedSearchQuery.length > 0 &&
                    filteredDrawerItems.length === 0 &&
                    matchingVideos.length === 0 && (
                      <div
                        data-testid="web-drawer-search-empty"
                        className="rounded-xl border border-[#D5E8F5] bg-[#EAF6FF]/60 p-4 text-center space-y-2"
                      >
                        <p className="text-sm text-[#476277]">
                          No navigation or hardware video matches for &ldquo;{trimmedSearchQuery}&rdquo;.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="inline-flex items-center rounded-lg border border-[#D5E8F5] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#14367D] hover:bg-[#14367D] hover:text-white"
                        >
                          Reset Search
                        </button>
                      </div>
                    )}
                </>
              );
            })()}
          </div>

          <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between font-mono text-[10px] tracking-[0.24em] text-[#476277]">
            <span>ZÜRICH · MILAN · SINGAPORE</span>
            <span className="text-[#14367D]">SPEC@TAITON-HARDWARE.COM</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          CINEMATIC ARCHITECTURAL HERO BANNER
         ===================================================================== */}
      {isAndroidShell ? (
        <section
          ref={heroSectionRef}
          data-testid="home-reveal-hero"
          aria-label="TAITON Architectural Showcase Hero"
          className="taiton-safe-hero-compact relative z-10 w-full border-b border-[#D5E8F5] bg-gradient-to-b from-[#FFFFFF]/90 via-[#EAF6FF]/[0.88] to-[#DDEAF6]/[0.92] px-3 pb-4"
        >
          {/* Crystal-framed Video-Player Box */}
          <div
            onTouchStart={handleHeroTouchStart}
            onTouchMove={handleHeroTouchMove}
            onTouchEnd={handleHeroTouchEnd}
            onTouchCancel={() => {
              heroTouchStartRef.current = null;
            }}
            className="relative aspect-video w-full touch-pan-y overflow-hidden rounded-[20px] border border-white/35 bg-[#000000] shadow-[0_18px_40px_-14px_rgba(3,14,42,0.7)]"
          >
            {HERO_VIDEOS.map((slide, idx) => {
              const isActive = heroSlide === idx;
              const shouldAttachSource =
                (isActive || outgoingHeroSlide === idx) && !splashRevealing;
              const videoNode = (
                <video
                  ref={(el) => {
                    heroVideoRefs.current[idx] = el;
                  }}
                  className="h-full w-full object-contain"
                  src={shouldAttachSource ? slide.src : undefined}
                  poster={HERO_POSTER_MOBILE}
                  autoPlay={isActive && !splashRevealing}
                  muted
                  loop={heroSlideCount <= 1}
                  playsInline
                  preload={isActive && !splashRevealing ? 'auto' : 'none'}
                  onLoadedMetadata={(e) => {
                    if (heroSlideRef.current === idx && heroNeedsResetRef.current[idx]) {
                      try {
                        e.currentTarget.currentTime = 0;
                        heroNeedsResetRef.current[idx] = false;
                      } catch {
                        // ignore seek error before ready
                      }
                    }
                  }}
                  onCanPlay={() => {
                    if (heroSlideRef.current === idx) {
                      attemptHeroPlay(idx, Boolean(heroNeedsResetRef.current[idx]));
                    }
                  }}
                  onPlaying={() => {
                    heroFailedSlidesRef.current.delete(idx);
                  }}
                  onEnded={() => handleHeroVideoEnded(idx)}
                  onError={() => handleHeroVideoError(idx)}
                  disablePictureInPicture
                />
              );

              return (
                <div
                  key={slide.id}
                  ref={(el) => {
                    heroSlideRefs.current[idx] = el;
                  }}
                  className="absolute inset-0 flex h-full w-full items-center justify-center overflow-hidden bg-[#000000] will-change-transform"
                >
                  {idx === 0 ? (
                    <motion.div
                      aria-hidden="true"
                      initial={
                        shouldReduceMotion || splashRevealing
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0, scale: 1.035 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full w-full will-change-transform"
                    >
                      {videoNode}
                    </motion.div>
                  ) : (
                    videoNode
                  )}
                </div>
              );
            })}

            {/* Hero Slide Indicators (arrows removed on Android hero carousel; touch swipe & dots preserved) */}
            {heroSlideCount > 1 && (
                <div className="absolute bottom-2.5 right-3 z-20 flex items-center gap-2">
                  {HERO_VIDEOS.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => {
                        if (idx !== heroSlideRef.current) {
                          goToHeroSlide(idx, idx > heroSlideRef.current ? 1 : -1);
                        }
                      }}
                      aria-label={`Show hero slide ${idx + 1}`}
                      aria-current={heroSlide === idx ? 'true' : undefined}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        heroSlide === idx
                          ? 'w-7 bg-[#87CEEB] shadow-[0_0_12px_rgba(135,206,235,0.65)]'
                          : 'w-2 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
            )}
          </div>

          {/* Preserved Side-by-Side Hero CTA Buttons in Crystal Liquid Glass */}
          <div className="mt-3 grid w-full grid-cols-2 items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollToSection('gallery-intro')}
              className="flex items-center justify-center whitespace-nowrap rounded-xl border border-[#BDEEFF]/60 bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] px-2.5 py-2.5 font-sans text-[10px] font-semibold uppercase tracking-[0.08em] text-white shadow-[0_10px_22px_-8px_rgba(57,189,245,0.5)] transition-transform active:scale-[0.98]"
            >
              EXPLORE COLLECTION
            </button>
            <button
              type="button"
              onClick={() => onReturnToShowroom(0)}
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] px-2.5 py-2.5 font-sans text-[10px] font-semibold uppercase tracking-[0.06em] text-[#14367D] backdrop-blur-xl transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#EAF6FF] active:scale-[0.98]"
            >
              <span>ENTER 3D SHOWROOM</span>
              <ArrowUpRight className="h-3 w-3 shrink-0 text-[#14367D]" />
            </button>
          </div>
        </section>
      ) : (
      <section
        ref={heroSectionRef}
        aria-label="TAITON Architectural Showcase Hero"
        onTouchStart={handleHeroTouchStart}
        onTouchMove={handleHeroTouchMove}
        onTouchEnd={handleHeroTouchEnd}
        onTouchCancel={() => {
          heroTouchStartRef.current = null;
        }}
        className="relative z-10 min-h-[540px] w-full touch-pan-y overflow-hidden border-b border-[#D5E8F5] bg-[#14367D] lg:min-h-0 lg:aspect-video"
      >
        <div className="relative h-full min-h-[540px] w-full lg:min-h-0 lg:aspect-video">
          {HERO_VIDEOS.map((slide, idx) => {
            const isActive = heroSlide === idx;
            const shouldAttachSource = isActive || outgoingHeroSlide === idx;
            const videoEl = (
              <video
                ref={(el) => {
                  heroVideoRefs.current[idx] = el;
                }}
                className={
                  slide.kind === 'brand-hero'
                    ? 'h-full w-full object-cover object-center lg:object-contain'
                    : 'h-full w-full object-cover object-center'
                }
                src={shouldAttachSource ? slide.src : undefined}
                poster={slide.kind === 'brand-hero' ? HERO_POSTER_WEB : HERO_POSTER_MOBILE}
                autoPlay={isActive}
                muted
                loop={heroSlideCount <= 1}
                playsInline
                preload={isActive ? 'auto' : 'none'}
                onLoadedMetadata={(e) => {
                  if (heroSlideRef.current === idx && heroNeedsResetRef.current[idx]) {
                    try {
                      e.currentTarget.currentTime = 0;
                      heroNeedsResetRef.current[idx] = false;
                    } catch {
                      // ignore seek error before ready
                    }
                  }
                }}
                onCanPlay={() => {
                  if (heroSlideRef.current === idx) {
                    attemptHeroPlay(idx, Boolean(heroNeedsResetRef.current[idx]));
                  }
                }}
                onPlaying={() => {
                  heroFailedSlidesRef.current.delete(idx);
                }}
                onEnded={() => handleHeroVideoEnded(idx)}
                onError={() => handleHeroVideoError(idx)}
                disablePictureInPicture
              />
            );

            if (slide.kind === 'brand-hero') {
              return (
                <div
                  key={slide.id}
                  ref={(el) => {
                    heroSlideRefs.current[idx] = el;
                  }}
                  className={`absolute inset-0 flex h-full w-full items-end overflow-hidden bg-[#14367D]${outgoingHeroSlide !== null ? ' will-change-transform' : ''}`}
                >
                  <motion.div
                    aria-hidden="true"
                    initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.035 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className={`absolute inset-0${outgoingHeroSlide !== null ? ' will-change-transform' : ''}`}
                  >
                    {videoEl}
                  </motion.div>

                  {/* Subtle top gradient for transparent header legibility */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-36"
                    style={{
                      background:
                        'linear-gradient(to bottom, rgba(23,43,58,0.48) 0%, rgba(23,43,58,0.18) 55%, rgba(23,43,58,0) 100%)',
                    }}
                  />

                  {/* Localized lower-left readability vignette (preserves sunset & white facade) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 68% 58% at 18% 88%, rgba(20,54,125,0.62) 0%, rgba(23,43,58,0.28) 55%, rgba(23,43,58,0) 100%)',
                    }}
                  />

                  {/* Subtle bottom edge contrast gradient */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(23,43,58,0.52) 0%, rgba(23,43,58,0.16) 24%, rgba(23,43,58,0) 48%)',
                    }}
                  />

                  {/* Lower-left Editorial Hero Content */}
                  <div className="taiton-safe-hero-content relative z-10 mx-auto flex w-full max-w-[1800px] items-end px-5 pb-10 pt-28 sm:px-8 sm:pb-14 sm:pt-32 lg:pb-16">
                    <motion.div
                      initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.75, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                      className="max-w-2xl"
                    >
                      <div className="mb-2.5 font-mono text-[10px] font-medium tracking-[0.32em] text-[#87CEEB] sm:text-[11px]">
                        TAITON // ARCHITECTURAL HARDWARE
                      </div>
                      <ScaleYHeading
                        tag="h1"
                        className="font-display text-2xl font-medium uppercase leading-[1.08] tracking-[0.08em] text-[#FFFFFF] drop-shadow-[0_2px_18px_rgba(20,54,125,0.6)] sm:text-4xl lg:text-5xl"
                      >
                        ENGINEERED FOR MODERN ARCHITECTURE
                      </ScaleYHeading>
                      <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-[#EAF6FF] drop-shadow-[0_1px_12px_rgba(23,43,58,0.75)] sm:mt-4 sm:text-base">
                        Precision architectural hardware. Designed for exceptional spaces.
                      </p>

                      <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
                        <button
                          type="button"
                          data-testid="web-hero-explore-shop"
                          onClick={handleBottomSelectShop}
                          className="taiton-btn-3d taiton-btn-3d-gold rounded-b-[12px] px-5 py-2.5 font-sans text-[10.5px] font-semibold uppercase tracking-[0.16em] sm:px-6 sm:py-3 sm:text-[11.5px]"
                        >
                          EXPLORE COLLECTION
                        </button>
                        <button
                          type="button"
                          onClick={() => onReturnToShowroom(0)}
                          className="inline-flex items-center gap-2 rounded-b-[12px] border border-[#D5E8F5] bg-[#FFFFFF]/90 px-5 py-2.5 font-sans text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#14367D] backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#EAF6FF] sm:px-6 sm:py-3 sm:text-[11.5px]"
                        >
                          <span>ENTER 3D SHOWROOM</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#14367D]" />
                        </button>
                      </div>
                    </motion.div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={slide.id}
                ref={(el) => {
                  heroSlideRefs.current[idx] = el;
                }}
                className="absolute inset-0 flex h-full w-full items-center justify-center overflow-hidden bg-[#000000] will-change-transform"
              >
                {videoEl}
              </div>
            );
          })}
        </div>

        {/* Hero Slider Navigation Arrows */}
        {heroSlideCount > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                goToHeroSlide((heroSlideRef.current - 1 + heroSlideCount) % heroSlideCount, -1)
              }
              aria-label="Previous hero slide"
              className="absolute left-3 top-[38%] z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-[#172B3A]/45 text-white backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#14367D]/75 hover:text-[#87CEEB] sm:left-5 sm:top-1/2 sm:h-11 sm:w-11"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => goToHeroSlide((heroSlideRef.current + 1) % heroSlideCount, 1)}
              aria-label="Next hero slide"
              className="absolute right-3 top-[38%] z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-[#172B3A]/45 text-white backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#14367D]/75 hover:text-[#87CEEB] sm:right-5 sm:top-1/2 sm:h-11 sm:w-11"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Minimal Hero Slide Indicators */}
            <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 sm:bottom-8 sm:right-8">
              {HERO_VIDEOS.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => {
                    if (idx !== heroSlideRef.current) {
                      goToHeroSlide(idx, idx > heroSlideRef.current ? 1 : -1);
                    }
                  }}
                  aria-label={`Show hero slide ${idx + 1}`}
                  aria-current={heroSlide === idx ? 'true' : undefined}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    heroSlide === idx
                      ? 'w-7 bg-[#87CEEB] shadow-[0_0_12px_rgba(135,206,235,0.65)]'
                      : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>
      )}

      {/* Dynamic Category-Based Architectural Studio Background (Crossfades behind categories & video gallery) */}
      <DynamicCategoryBackground activeSheetId={activeSheetId} />

      {/* =====================================================================
          GALLERY INTRO & FILTER BAR (Layered over dynamic category background)
         ===================================================================== */}
      <main
        ref={homeDeckHostRef}
        data-vscroll-deck-host="true"
        className="relative z-10 mx-auto max-w-[1800px] border-x border-[#D5E8F5]/75 bg-transparent"
      >
        <section
          ref={galleryIntroRef}
          id="gallery-intro"
          data-testid="home-reveal-coverflow"
          className={`scroll-mt-24 border-b border-[#D5E8F5] ${
            isAndroidShell
              ? 'bg-gradient-to-b from-[#FFFFFF]/[0.56] via-[#FFFFFF]/50 to-[#FFFFFF]/[0.46] px-4 py-4'
              : 'bg-[#FFFFFF]/45 px-5 py-8 backdrop-blur-[4px] sm:px-8 sm:py-11'
          }`}
        >
          {!isAndroidShell && (
            <div className="max-w-3xl">
              <div className="font-mono text-[10px] font-medium tracking-[0.3em] text-[#14367D]">
                ARCHITECTURAL HARDWARE GALLERY // EDITION 2026
              </div>
              <ScaleYHeading
                tag="h2"
                className="mt-2 font-display text-3xl font-normal tracking-[0.06em] text-[#172B3A] sm:text-5xl"
              >
                Precision Systems for Contemporary Architecture
              </ScaleYHeading>
            </div>
          )}

          {!isAndroidShell && trimmedSearchQuery.length > 0 && (
            <div className="mt-8" aria-live="polite">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-2.5 font-mono text-[11px] tracking-[0.2em] text-[#A69D95]">
                <span>
                  VIDEO SEARCH RESULTS // {matchingVideos.length}{' '}
                  {matchingVideos.length === 1 ? 'MATCH' : 'MATCHES'}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#E87B35] transition-colors hover:underline"
                >
                  CLEAR SEARCH
                </button>
              </div>

              {matchingVideos.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {matchingVideos.map((video) => {
                    const isPlaying = playingSearchVideoId === video.id;
                    const categoryDisplayLabel = VIDEO_CATEGORY_GROUP_LABELS[video.category];
                    return (
                      <article
                        key={video.id}
                        onClick={() => {
                          if (!isPlaying) {
                            setWebSearchDetailVideo(video);
                          }
                        }}
                        className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#303034] bg-[#141416] text-[#F5F5F5] shadow-[0_16px_38px_-16px_rgba(11,11,13,0.45)] transition-colors hover:border-[#C9A66B]/60"
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-[#0B0B0D]">
                          <video
                            ref={(el) => {
                              searchVideoRefs.current[video.id] = el;
                            }}
                            src={video.videoSrc}
                            preload="metadata"
                            muted={!isPlaying}
                            playsInline
                            controls={isPlaying}
                            disablePictureInPicture
                            onLoadedData={(e) => {
                              const el = e.currentTarget;
                              if (!isPlaying && el.duration > 0) {
                                el.currentTime = Math.min(
                                  video.previewTime,
                                  Math.max(0.05, el.duration - 0.15)
                                );
                              }
                            }}
                            onEnded={() => {
                              setPlayingSearchVideoId((curr) =>
                                curr === video.id ? null : curr
                              );
                            }}
                            className="h-full w-full object-cover object-center"
                          />
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#C9A66B]">
                                {categoryDisplayLabel}
                              </span>
                              <span className="truncate font-mono text-[10px] text-[#A3A3A8]">
                                {video.filename}
                              </span>
                            </div>
                            <ScaleYHeading
                              key={`search-${video.id}`}
                              tag="h3"
                              className="mt-1.5 font-display text-base font-medium leading-snug text-[#F5F5F5]"
                            >
                              {video.title}
                            </ScaleYHeading>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A3A3A8]">
                              {video.description}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSearchVideoPlay(video.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#303034] bg-[#1B1B1E] px-3.5 py-1.5 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#C9A66B] hover:text-[#C9A66B]"
                            >
                              {isPlaying ? (
                                <>
                                  <Pause className="h-3 w-3" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3" />
                                  <span>Play Video</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#303034] bg-[#141416] px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[#F5F5F5]">No videos found</p>
                </div>
              )}
            </div>
          )}

          {/* Dynamic Apple Clear Glass Category Coverflow Carousel */}
          <div
            ref={categoryCardsRef}
            data-testid="home-reveal-coverflow-stage"
            className={!isAndroidShell && trimmedSearchQuery.length > 0 ? 'hidden' : 'scroll-mt-28'}
          >
            <GlassyCoverflowCarousel
              categories={activeCategoryRecords}
              activeId={activeSheetId}
              onSelectCategory={handleSelectCarouselCategory}
              onActivateCategory={handleActivateCarouselCategory}
              onDoubleClickCategory={handleDoubleClickCarouselCategory}
            />
          </div>
        </section>

        {/* ===================================================================
            VIDEO CATALOG (Native Mobile Streaming Rows vs Web Bento Gallery)
            Defer below-the-fold catalog + spec desk + footer during Android cold
            splash reveal so first-frame rasterization stays strictly viewport-sized.
           =================================================================== */}
        {!(isAndroidShell && !belowFoldCatalogReady) && (
          isAndroidShell ? (
            <MobileStreamingCatalog
              activeSheetId={activeSheetId}
              categorySheets={dynamicCategorySheets}
              onVideoModalOpenChange={handleVideoModalOpenChange}
              deferPosterCapture={splashRevealing}
            />
          ) : (
            <CategoryVideoGallerySection
              activeCategory={activeCategory}
              activeSheetId={activeSheetId}
              categorySheets={dynamicCategorySheets}
              onSelectCategory={setActiveCategory}
            />
          )
        )}

        {/* Full-Screen Parapet-Inspired Category Video Gallery (lazy-loaded on demand) */}
        {videoGallerySession && (
          <Suspense fallback={null}>
            <LazyTaitonCategoryVideoGallery
              session={videoGallerySession}
              onCloseComplete={() => setVideoGallerySession(null)}
            />
          </Suspense>
        )}

        {webSearchDetailVideo && (
          <Suspense fallback={null}>
            <LazyMediaDetailModal
              video={webSearchDetailVideo}
              categoryId={getSheetIdForVideo(webSearchDetailVideo)}
              categoryName={
                dynamicCategorySheets.find((s) => s.id === getSheetIdForVideo(webSearchDetailVideo))
                  ?.title ?? VIDEO_CATEGORY_GROUP_LABELS[webSearchDetailVideo.category]
              }
              fallbackImage={
                dynamicCategorySheets.find((s) => s.id === getSheetIdForVideo(webSearchDetailVideo))?.image
              }
              onClose={() => setWebSearchDetailVideo(null)}
              onPlaybackChange={handleVideoModalOpenChange}
              onStartPlayback={(vid) => recordVideoWatched(vid.id)}
            />
          </Suspense>
        )}

        {/* ===================================================================
            SECTION III — ENGINEERING BENCHMARKS & SPECIFICATION DESK
           =================================================================== */}
        {!(isAndroidShell && !belowFoldFooterReady) && (
        <>
        <section id="spec-desk" className="grid scroll-mt-24 grid-cols-1 border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/[0.68] lg:grid-cols-12">
          {!isAndroidShell && (
            <div className="border-b border-[#D5E8F5] p-5 sm:p-10 lg:col-span-7 lg:border-b-0 lg:border-r">
              <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#14367D]">
                03 // ARCHITECTURAL ENGINEERING STANDARDS
              </span>

              <div className="taiton-crystal-surface mt-4 grid grid-cols-2 sm:grid-cols-4">
                {[
                  { val: '±0.05', unit: 'MM CNC TOLERANCE' },
                  { val: '316L', unit: 'MARINE STAINLESS' },
                  { val: '100K', unit: 'CYCLE CERTIFIED' },
                  { val: 'STC 44', unit: 'ACOUSTIC RATING' },
                ].map((stat, idx) => (
                  <div
                    key={stat.unit}
                    className={`p-4 ${idx < 3 ? 'border-b border-[#D5E8F5] sm:border-b-0 sm:border-r' : ''}`}
                  >
                    <div className="font-display text-2xl font-semibold text-[#14367D]">{stat.val}</div>
                    <div className="mt-1 font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                      {stat.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            className={`bg-[#EAF6FF]/[0.74] p-5 sm:p-10 ${
              isAndroidShell ? 'lg:col-span-12' : 'lg:col-span-5'
            }`}
          >
            <VerticalScrollCard index={12}>
              {renderCadTeamFormCard()}
            </VerticalScrollCard>
          </div>
        </section>

        {/* ===================================================================
            SECTION IV — CONTACT US (Using Existing TAITON Project Details)
           =================================================================== */}
        <section
          id="contact-us"
          aria-label="Contact Us"
          className="grid scroll-mt-24 grid-cols-1 border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/[0.68] lg:grid-cols-12"
        >
          {!isAndroidShell && (
            <div className="border-b border-[#D5E8F5] p-5 sm:p-10 lg:col-span-5 lg:border-b-0 lg:border-r">
              <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#14367D]">
                04 // CONTACT US
              </span>

              <div className="taiton-crystal-surface mt-4 space-y-3 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#14367D]" />
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                      SPECIFICATION DESK EMAIL
                    </div>
                    <a
                      href="mailto:spec@taiton-hardware.com"
                      className="mt-0.5 block text-sm font-semibold text-[#14367D] transition-colors hover:underline"
                    >
                      spec@taiton-hardware.com
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-[#D5E8F5] pt-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#14367D]" />
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                      ARCHITECTURAL STUDIOS
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#172B3A]">
                      Zürich · Milan · Singapore
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <VerticalScrollCard index={13} className={isAndroidShell ? 'lg:col-span-12' : 'lg:col-span-7'}>
            <div className="w-full">{renderContactFormCard()}</div>
          </VerticalScrollCard>
        </section>
        </>
        )}
      </main>

      {/* =====================================================================
          FINAL SECTION: COMPACT 3D SHOWROOM ENTRY (Android) / 3-COL FOOTER (Web)
         ===================================================================== */}
      {!(isAndroidShell && !belowFoldFooterReady) && (isAndroidShell ? (
        <footer className="taiton-safe-footer-bar relative z-10 border-t border-[#D5E8F5] bg-[#EAF6FF]/85 px-4 pt-3.5 pb-4 text-center backdrop-blur-xl">
          <div className="font-mono text-[10px] tracking-[0.14em] text-[#476277]">
            © 2026 TAITON Architectural Hardware
          </div>

          <div className="mt-3 flex justify-center">
            <button
              type="button"
              data-testid="home-journey-cta"
              onClick={() => onReturnToShowroom(0)}
              className="taiton-journey-cta group relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-[#BDEEFF]/65 bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white shadow-[0_8px_18px_-8px_rgba(20,54,125,0.45)] transition-all duration-200 active:scale-[0.97]"
            >
              <span
                aria-hidden="true"
                className="taiton-journey-sheen pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
              <span className="relative z-10">THE JOURNEY OF TAITON</span>
              <ArrowUpRight className="relative z-10 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </footer>
      ) : (
      <footer className="relative z-10 overflow-hidden border-t border-[#D5E8F5]/60 bg-[#EAF6FF]/50 backdrop-blur-[1px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 22%, rgba(135,206,235,0.22), transparent 45%), radial-gradient(circle at 82% 72%, rgba(20,54,125,0.06), transparent 48%), linear-gradient(rgba(213,232,245,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(213,232,245,0.35) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 100% 100%, 64px 64px, 64px 64px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#EAF6FF]/35 via-[#EAF6FF]/45 to-[#FFFFFF]/70"
        />

        <div className="relative z-10 mx-auto grid max-w-[1800px] grid-cols-1 gap-6 px-5 py-14 sm:px-8 lg:grid-cols-3 lg:py-20">
          {/* Column 1: Sticky Brand, Studios & Social Icons */}
          <div className="flex flex-col justify-between gap-4 lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center gap-3">
              <svg width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <polygon
                  points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                  stroke="#14367D"
                  strokeWidth="2.0"
                />
                <path d="M14 17H34M24 17V34" stroke="#172B3A" strokeWidth="2.1" />
              </svg>
              <div>
                <span className="block font-display text-lg font-semibold tracking-[0.28em] text-[#14367D]">
                  TAITON
                </span>
                <span className="font-mono text-[10px] tracking-[0.22em] text-[#476277]">
                  ARCHITECTURAL HARDWARE
                </span>
              </div>
            </div>

            <div className="space-y-1 font-sans text-sm font-normal text-[#476277]">
              <div>Zürich · Milan · Singapore</div>
              <div className="font-medium text-[#172B3A]">spec@taiton-hardware.com</div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {['BIM', 'CAD', '3D', 'PDF'].map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => scrollToSection('spec-desk')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF] font-mono text-[9px] font-semibold tracking-[0.08em] text-[#14367D] transition-colors hover:border-[#14367D] hover:bg-[#14367D] hover:text-[#FFFFFF]"
                >
                  {badge}
                </button>
              ))}
            </div>
          </div>

          {/* Column 2: Highlight Card 1 */}
          <button
            type="button"
            onClick={() => scrollToSection('spec-desk')}
            className="group rounded-[9px] border border-[#D5E8F5] bg-[#FFFFFF]/90 p-7 text-left shadow-[0_12px_28px_-14px_rgba(20,54,125,0.12)] transition-all duration-300 hover:border-[#87CEEB] hover:bg-[#FFFFFF]"
          >
            <ScaleYHeading
              tag="h4"
              className="font-display text-2xl font-normal tracking-[0.04em] text-[#14367D]"
            >
              Architects & Specifiers
            </ScaleYHeading>
            <p className="mt-3 text-sm font-normal leading-relaxed text-[#476277]">
              Access multi-chamber profile tolerances, PVD brushed finish kits, acoustic isolation
              ratings, and direct engineering consultation for residential and commercial towers.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#14367D]">
              OPEN SPECIFICATION DESK
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>

          {/* Column 3: Highlight Card 2 */}
          <button
            type="button"
            onClick={() => onReturnToShowroom(0)}
            className="group rounded-[9px] border border-[#D5E8F5] bg-[#FFFFFF]/90 p-7 text-left shadow-[0_12px_28px_-14px_rgba(20,54,125,0.12)] transition-all duration-300 hover:border-[#87CEEB] hover:bg-[#FFFFFF]"
          >
            <ScaleYHeading
              tag="h4"
              className="font-display text-2xl font-normal tracking-[0.04em] text-[#14367D]"
            >
              3D Spatial Showroom
            </ScaleYHeading>
            <p className="mt-3 text-sm font-normal leading-relaxed text-[#476277]">
              Return to the 7-scene WebGL architectural walkthrough to inspect anodized extrusions,
              frameless hydro-glass pivots, and the five-door portal sequence in real-time 3D.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#14367D]">
              ENTER 3D SHOWROOM
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>

        <div className="taiton-safe-footer-bar relative z-10 border-t border-[#D5E8F5]/65 bg-[#FFFFFF]/75 px-4 py-4 text-center font-mono text-[11px] tracking-[0.14em] text-[#476277] backdrop-blur-sm">
          © 2026 TAITON Architectural Hardware · Precision Extrusions · Marine 316L Hardware · BIM & CAD Specification
        </div>
      </footer>
      ))}
      </div>

      <div>
        {hasOpenedShop && (
          <motion.div
            key="mobile-shop-stage"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: '18%', scale: 0.96 }}
            animate={
              activeMobileView === 'shop'
                ? { opacity: 1, x: '0%', scale: 1 }
                : { opacity: 0, x: '14%', scale: 0.97 }
            }
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.34, ease: [0.16, 1, 0.3, 1] }}
            style={{
              ...mobileShopLayer.style,
              display: activeMobileView !== 'shop' && shopExitSettled ? 'none' : undefined,
            }}
            aria-hidden={activeMobileView !== 'shop'}
            className={`${mobileShopLayer.className}${
              activeMobileView !== 'shop'
                ? ' fixed inset-x-0 top-0 z-40 min-h-screen pointer-events-none'
                : ''
            }`.trim()}
            ref={mobileShopLayer.ref}
            onAnimationStart={() => {
              document.documentElement.classList.add('taiton-view-transitioning');
              mobileShopLayer.onAnimationStart();
            }}
            onAnimationComplete={() => {
              document.documentElement.classList.remove('taiton-view-transitioning');
              mobileShopLayer.onAnimationComplete();
              if (activeMobileViewRef.current !== 'shop') {
                setShopExitSettled(true);
              }
            }}
          >
            <Suspense fallback={<div className="min-h-screen w-full bg-[#EAF6FF]" />}>
              <LazyShopDiscoveryScreen
                isActive={activeMobileView === 'shop'}
                onBack={isAndroidShell ? handleShopBack : handleWebShopBack}
                onJumpToCategory={handleShopJumpToCategory}
                initialCategoryId={initialWebShop.categoryId}
                initialProductId={initialWebShop.productId}
                openProductRequest={webBucketOpenProductReq}
              />
            </Suspense>
          </motion.div>
        )}

        <div style={{ perspective: '1200px' }}>
          <AnimatePresence mode="wait">
            {activeMobileView === 'contact' && (
            <motion.section
              key="mobile-contact-stage"
              aria-label="TAITON Contact Us"
              data-testid="taiton-contact-stage"
              initial={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, x: '26%', scale: 0.93, rotateY: -9 }
              }
              animate={{ opacity: 1, x: '0%', scale: 1, rotateY: 0 }}
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: '22%', scale: 0.94, rotateY: -7 }
              }
              transition={{ duration: shouldReduceMotion ? 0.01 : 0.42, ease: [0.16, 1, 0.3, 1] }}
              style={mobileContactLayer.style}
              className={mobileContactLayer.className}
              ref={mobileContactLayer.ref}
              onAnimationStart={mobileContactLayer.onAnimationStart}
              onAnimationComplete={mobileContactLayer.onAnimationComplete}
            >
              <header className="taiton-safe-header sticky top-0 z-30 border-b border-[#D5E8F5] bg-[#FFFFFF]/[0.92] px-4 py-3 backdrop-blur-xl">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={handleContactBack}
                    aria-label="Back from Contact Us"
                    className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90"
                  >
                    <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
                  </button>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-[#0C1933]">
                    Contact Us
                  </h2>
                  <div className="h-9 w-9 shrink-0" aria-hidden="true" />
                </div>
              </header>

              <div
                className="mx-auto max-w-3xl space-y-5 px-3.5 pt-4 sm:px-6"
                style={{ paddingBottom: 'calc(72px + max(0.35rem, var(--cap-safe-bottom, 0px)))' }}
              >
                <section
                  aria-label="Contact to CAD Team"
                  className="overflow-hidden rounded-[24px] border border-[#D5E8F5] bg-[#EAF6FF]/[0.74] p-5 shadow-[0_18px_42px_-16px_rgba(20,54,125,0.16)] sm:p-10"
                >
                  {renderCadTeamFormCard(true)}
                </section>

                <section
                  aria-label="Contact for Queries"
                  className="overflow-hidden rounded-[24px] border border-[#D5E8F5] shadow-[0_18px_42px_-16px_rgba(20,54,125,0.16)]"
                >
                  {renderContactFormCard(true)}
                </section>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
        </div>
      </div>

      {!isAndroidShell && webBucketOpen && (
        <Suspense fallback={null}>
          <LazyBucketScreen
            open={webBucketOpen}
            onClose={() => setWebBucketOpen(false)}
            onOpenProduct={handleOpenProductFromHomeBucket}
          />
        </Suspense>
      )}

      {!isAndroidShell && webProfileOpen && (
        <Suspense fallback={null}>
          <LazyCustomerProfileScreen
            open={webProfileOpen}
            customerUser={customerUser}
            onClose={() => setWebProfileOpen(false)}
            onLogout={onLogout}
            onOpenProduct={handleOpenProductFromHomeBucket}
            onRequestLogin={onOpenLogin}
          />
        </Suspense>
      )}

      {isAndroidShell && (
        <MobileBottomNav
          activeView={activeMobileView}
          onSelectHome={handleBottomSelectHome}
          onSelectShop={handleBottomSelectShop}
          onOpenShowroom={handleBottomOpenShowroom}
          categoryGroupLabels={VIDEO_CATEGORY_GROUP_LABELS}
          onPlayVideo={handleSelectSearchVideo}
          onNavigateSection={handleBottomNavigateSection}
          customerUser={customerUser}
          onLogout={onLogout}
          offlineUploadedVideos={offlineUploadedVideos}
          splashRevealing={splashRevealing}
        />
      )}
    </div>
  );
}
