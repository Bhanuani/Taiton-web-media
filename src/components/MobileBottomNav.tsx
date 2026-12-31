import { memo, useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Play, X } from 'lucide-react';
import type { CustomerUserProfile } from '../native/taitonAuthBridge';
import { CustomerProfileScreen } from './CustomerProfileScreen';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
import type { HomepageCategory } from '../data/homepageCatalog';
import type { StoredCategoryVideo } from '../data/videoStore';
import { useDownloadedVideos } from '../data/downloadedVideosStore';
import { flushOfflineInquiryQueue, readQueuedInquiries } from '../services/api/remoteSyncEngine';
import {
  ContactUsLiquidGlassIcon,
  HomeLiquidGlassIcon,
  ProfileLiquidGlassIcon,
  ShopLiquidGlassIcon,
  TaitonLiquidGlassLogo,
} from './LiquidGlassNavIcons';

export type MobileBottomSheetTab = 'profile' | 'downloads' | null;
export type MobileBottomNavView = 'home' | 'shop' | 'contact';

// Isolated external store so toggling Profile/Downloads never re-renders TaitonHomepage.
let activeMobileBottomSheetState: MobileBottomSheetTab = null;
const mobileSheetListeners = new Set<() => void>();

export function getMobileBottomSheet(): MobileBottomSheetTab {
  return activeMobileBottomSheetState;
}

export function setMobileBottomSheet(next: MobileBottomSheetTab): void {
  if (activeMobileBottomSheetState === next) return;
  activeMobileBottomSheetState = next;
  mobileSheetListeners.forEach((listener) => listener());
}

export function toggleMobileBottomSheet(sheet: Exclude<MobileBottomSheetTab, null>): void {
  setMobileBottomSheet(activeMobileBottomSheetState === sheet ? null : sheet);
}

function subscribeMobileBottomSheet(listener: () => void): () => void {
  mobileSheetListeners.add(listener);
  return () => {
    mobileSheetListeners.delete(listener);
  };
}

export function useMobileBottomSheet(): MobileBottomSheetTab {
  return useSyncExternalStore(
    subscribeMobileBottomSheet,
    getMobileBottomSheet,
    () => null,
  );
}

interface DownloadsSheetContentProps {
  sheetScrollerRef: React.RefObject<HTMLElement | null>;
  categoryGroupLabels: Record<Exclude<HomepageCategory, 'all'>, string>;
  onPlayVideo: (videoId: string) => void;
  offlineUploadedVideos: StoredCategoryVideo[];
}

function DownloadsSheetContent({
  sheetScrollerRef,
  categoryGroupLabels,
  onPlayVideo,
  offlineUploadedVideos,
}: DownloadsSheetContentProps) {
  const downloadedVideos = useDownloadedVideos();
  const queuedInquiries = readQueuedInquiries();
  const sheetDeckHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scroller = sheetScrollerRef.current;
    const host = sheetDeckHostRef.current;
    if (!scroller || !host) return;
    return attachVerticalScrollDeck(host, {
      scrollRoot: scroller,
      maxVelocityOffsetPx: 18,
      maxVelocityScaleDrop: 0.045,
    });
  }, [sheetScrollerRef, downloadedVideos.length, offlineUploadedVideos.length, queuedInquiries.length]);

  return (
    <div ref={sheetDeckHostRef} className="space-y-3">
      {downloadedVideos.length > 0 && (
        <>
          <p className="text-xs font-medium text-[#334E68]">
            Saved in Downloads/TAITON ({downloadedVideos.length}) — available offline:
          </p>
          <div className="space-y-1.5">
            {downloadedVideos.map((dl, idx) => (
              <VerticalScrollCard key={`dl-${dl.videoId}`} index={idx}>
                <button
                  type="button"
                  onClick={() => onPlayVideo(dl.videoId)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[#D5E8F5] bg-[#FFFFFF]/80 px-3 py-2.5 text-left backdrop-blur-md transition-colors hover:border-[#87CEEB] active:bg-[#EAF6FF]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-[#172B3A]">
                      {dl.title}
                    </div>
                    <div className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-[#14367D]">
                      {dl.publicDisplayPath} · OFFLINE READY
                    </div>
                  </div>
                  <Play className="h-3.5 w-3.5 shrink-0 text-[#14367D]" />
                </button>
              </VerticalScrollCard>
            ))}
          </div>
        </>
      )}

      {offlineUploadedVideos.length > 0 && (
        <>
          <p className="text-xs font-medium text-[#334E68]">
            Locally uploaded category videos stored on this device ({offlineUploadedVideos.length}):
          </p>
          <div className="space-y-1.5">
            {offlineUploadedVideos.map((video, idx) => (
              <VerticalScrollCard key={video.id} index={downloadedVideos.length + idx}>
                <button
                  type="button"
                  onClick={() => onPlayVideo(video.id)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[#D5E8F5] bg-[#FFFFFF]/80 px-3 py-2.5 text-left backdrop-blur-md transition-colors hover:border-[#87CEEB] active:bg-[#EAF6FF]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-semibold text-[#172B3A]">
                      {video.title}
                    </div>
                    <div className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-[#476277]">
                      {categoryGroupLabels[video.category]} · DEVICE STORAGE
                    </div>
                  </div>
                  <Play className="h-3.5 w-3.5 shrink-0 text-[#14367D]" />
                </button>
              </VerticalScrollCard>
            ))}
          </div>
        </>
      )}

      {downloadedVideos.length === 0 && offlineUploadedVideos.length === 0 && (
        <div className="rounded-2xl border border-[#D5E8F5] bg-[#FFFFFF]/75 p-3.5 text-xs leading-relaxed text-[#334E68]">
          <div className="font-semibold text-[#172B3A]">No Downloaded Videos Yet</div>
          <p className="mt-1 text-[#476277]">
            Tap Download on any media detail screen to save videos into your phone&apos;s Downloads/TAITON folder for offline playback.
          </p>
        </div>
      )}

      {queuedInquiries.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#87CEEB] bg-[#EAF6FF] px-3 py-2.5 text-xs">
          <div>
            <div className="font-semibold text-[#14367D]">
              {queuedInquiries.length} Pending Offline Inquiry
              {queuedInquiries.length > 1 ? 'ies' : ''}
            </div>
            <div className="text-[11px] text-[#334E68]">
              Queued locally until network returns.
            </div>
          </div>
          <button
            type="button"
            onClick={() => void flushOfflineInquiryQueue()}
            className="rounded-xl border border-[#87CEEB] bg-[#14367D] px-2.5 py-1 font-mono text-[10px] uppercase text-white"
          >
            Retry Sync
          </button>
        </div>
      )}
    </div>
  );
}

interface MobileNavTabButtonProps {
  label: string;
  isActive: boolean;
  shouldReduceMotion: boolean;
  onClick: () => void;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  testId?: string;
  trackingWide?: boolean;
  icon: ReactNode;
}

const NAV_TAB_SPRING = { type: 'spring', stiffness: 420, damping: 26 } as const;
const NAV_FLUID_CARRIER_SPRING = { type: 'spring', stiffness: 360, damping: 28, mass: 0.85 } as const;
const NAV_FLUID_WAVE_SETTLE_SPRING = { type: 'spring', stiffness: 320, damping: 20 } as const;

function MobileNavTabButton({
  label,
  isActive,
  shouldReduceMotion,
  onClick,
  ariaLabel,
  ariaExpanded,
  testId,
  trackingWide = false,
  icon,
}: MobileNavTabButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      className="relative flex h-full flex-col items-center justify-center gap-0.5 text-center transition-colors focus:outline-none active:scale-95"
    >
      <motion.span
        initial={false}
        animate={isActive ? { y: -6, scale: 1.12 } : { y: 0, scale: 1 }}
        transition={shouldReduceMotion ? { duration: 0.01 } : NAV_TAB_SPRING}
        style={{ willChange: 'transform' }}
        className="relative z-10 flex items-center justify-center"
      >
        {icon}
      </motion.span>
      <span
        className={`relative z-10 whitespace-nowrap font-sans text-[9.5px] leading-none transition-all duration-200 ${
          trackingWide ? 'tracking-[0.04em] ' : ''
        }${
          isActive
            ? 'translate-y-[1.5px] font-semibold text-[#FFFFFF] opacity-100 drop-shadow-[0_1px_4px_rgba(4,16,42,0.55)]'
            : 'translate-y-0 font-normal text-[#C8E9FF]/75 opacity-80'
        }`}
      >
        {label}
      </span>
    </button>
  );
}

interface MobileBottomNavProps {
  activeView?: MobileBottomNavView;
  activeSheet?: MobileBottomSheetTab;
  onSelectHome: () => void;
  onSelectShop: () => void;
  onOpenShowroom: () => void;
  onToggleSheet?: (sheet: Exclude<MobileBottomSheetTab, null>) => void;
  onCloseSheet?: () => void;
  categoryGroupLabels: Record<Exclude<HomepageCategory, 'all'>, string>;
  onPlayVideo: (videoId: string) => void;
  onNavigateSection: (sectionId: 'spec-desk' | 'contact-us') => void;
  customerUser?: CustomerUserProfile | null;
  onLogout?: () => void;
  offlineUploadedVideos: StoredCategoryVideo[];
  splashRevealing?: boolean;
}

export const MobileBottomNav = memo(function MobileBottomNav({
  activeView = 'home',
  activeSheet: controlledSheet,
  onSelectHome,
  onSelectShop,
  onOpenShowroom,
  onToggleSheet,
  onCloseSheet,
  categoryGroupLabels,
  onPlayVideo,
  onNavigateSection,
  customerUser = null,
  onLogout,
  offlineUploadedVideos,
  splashRevealing = false,
}: MobileBottomNavProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const waveGradId = useId().replace(/:/g, '');
  const storeSheet = useMobileBottomSheet();
  const activeSheet = controlledSheet !== undefined ? controlledSheet : storeSheet;
  const handleCloseSheet = onCloseSheet ?? (() => setMobileBottomSheet(null));
  const handleToggleSheet = onToggleSheet ?? toggleMobileBottomSheet;
  const sheetScrollerRef = useRef<HTMLElement | null>(null);

  if (typeof document === 'undefined') return null;

  const indicatorColumn =
    activeSheet === 'profile'
      ? 3
      : activeView === 'contact' && activeSheet === null
        ? 4
        : activeView === 'home' && activeSheet === null
          ? 0
          : activeView === 'shop' && activeSheet === null
            ? 2
            : -1;

  return createPortal(
    <>
      <AnimatePresence>
        {activeSheet === 'downloads' && (
          <motion.div
            key="mobile-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.18 }}
            onClick={(e) => {
              e.stopPropagation();
              handleCloseSheet();
            }}
            style={{ willChange: 'opacity', contain: 'strict' }}
            className="fixed inset-0 z-[73] bg-[#04112E]/55 backdrop-blur-[3px]"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeSheet === 'downloads' && (
          <motion.section
            ref={sheetScrollerRef}
            key={`sheet-${activeSheet}`}
            role="dialog"
            aria-modal="true"
            aria-label="Local & Offline Videos"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{
              bottom: 'calc(64px + max(0.35rem, var(--cap-safe-bottom, 0px)))',
              willChange: 'transform, opacity',
              contain: 'layout style',
            }}
            className="taiton-crystal-surface fixed inset-x-2.5 z-[74] max-h-[72vh] overflow-y-auto !rounded-[24px] px-4 pb-5 pt-4 text-[#172B3A] shadow-[0_-18px_40px_-14px_rgba(20,54,125,0.45)] backdrop-blur-xl sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#D5E8F5] pb-2.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#14367D]">
                SAVED OFFLINE VIDEOS
              </span>
              <button
                type="button"
                onClick={handleCloseSheet}
                aria-label="Close panel"
                className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <DownloadsSheetContent
              sheetScrollerRef={sheetScrollerRef}
              categoryGroupLabels={categoryGroupLabels}
              onPlayVideo={onPlayVideo}
              offlineUploadedVideos={offlineUploadedVideos}
            />
          </motion.section>
        )}
      </AnimatePresence>

      {/* Full-Screen Customer Profile Experience (Reference Image 7 + Image 6 Logout, no bottom tab nav) */}
      <CustomerProfileScreen
        open={activeSheet === 'profile'}
        customerUser={customerUser}
        onClose={handleCloseSheet}
        onLogout={onLogout}
      />

      {/* Fixed 5-Item Floating Crystal Liquid Glass Bottom Navigation (HOME · TAITON · SHOP · PROFILE · CONTACT US) */}
      {activeSheet !== 'profile' && (
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile bottom navigation"
        className={`taiton-bottom-nav fixed inset-x-2.5 bottom-[max(0.25rem,var(--cap-safe-bottom,0px))] z-[75] mx-auto max-w-lg rounded-[22px] border border-[#D5E8F5]/45 bg-[#14367D]/[0.92] text-[#FFFFFF] shadow-[0_14px_34px_-10px_rgba(20,54,125,0.48),inset_0_1px_0.5px_rgba(255,255,255,0.35)] backdrop-blur-xl ${
          splashRevealing ? 'taiton-cold-reveal-nav' : ''
        }`}
      >
        {/* Fluid sliding active indicator: subtle top-edge wave bulge + floating blue/cyan highlight disc */}
        {indicatorColumn >= 0 && (
          <div className="pointer-events-none absolute inset-0 z-[1] overflow-visible">
            <motion.div
              data-testid="mobile-nav-fluid-indicator"
              aria-hidden="true"
              initial={false}
              animate={{ x: `${indicatorColumn * 100}%` }}
              transition={shouldReduceMotion ? { duration: 0.01 } : NAV_FLUID_CARRIER_SPRING}
              style={{ willChange: 'transform' }}
              className="relative flex h-full w-1/5 justify-center"
            >
              {/* Traveling fluid upper-boundary dome that glides with the active column */}
              <motion.div
                key={`wave-${indicatorColumn}`}
                initial={shouldReduceMotion ? false : { scaleY: 0.76, scaleX: 1.1 }}
                animate={{ scaleY: 1, scaleX: 1 }}
                transition={shouldReduceMotion ? { duration: 0.01 } : NAV_FLUID_WAVE_SETTLE_SPRING}
                style={{ transformOrigin: '50% 100%', willChange: 'transform' }}
                className="absolute -top-[10px] flex justify-center"
              >
                <svg
                  width="66"
                  height="14"
                  viewBox="0 0 66 14"
                  fill="none"
                  className="overflow-visible"
                >
                  <defs>
                    <linearGradient id={`wave-fill-${waveGradId}`} x1="0" y1="7" x2="66" y2="7" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#14367D" stopOpacity="0" />
                      <stop offset="16%" stopColor="#17449B" stopOpacity="0.96" />
                      <stop offset="50%" stopColor="#1B56BA" stopOpacity="0.99" />
                      <stop offset="84%" stopColor="#17449B" stopOpacity="0.96" />
                      <stop offset="100%" stopColor="#14367D" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id={`wave-rim-${waveGradId}`} x1="0" y1="7" x2="66" y2="7" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#D5E8F5" stopOpacity="0" />
                      <stop offset="22%" stopColor="#39BDF5" stopOpacity="0.72" />
                      <stop offset="50%" stopColor="#E6F7FF" stopOpacity="0.95" />
                      <stop offset="78%" stopColor="#39BDF5" stopOpacity="0.72" />
                      <stop offset="100%" stopColor="#D5E8F5" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 11C12 11 18.5 1.5 33 1.5C47.5 1.5 54 11 66 11V14H0V11Z"
                    fill={`url(#wave-fill-${waveGradId})`}
                  />
                  <path
                    d="M0 11C12 11 18.5 1.5 33 1.5C47.5 1.5 54 11 66 11"
                    stroke={`url(#wave-rim-${waveGradId})`}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                </svg>
              </motion.div>

              {/* Floating rounded circular highlight bubble framing the lifted active icon */}
              <motion.span
                key={`disc-${indicatorColumn}`}
                initial={shouldReduceMotion ? false : { scale: 0.86, opacity: 0.88 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={shouldReduceMotion ? { duration: 0.01 } : NAV_FLUID_WAVE_SETTLE_SPRING}
                style={{ willChange: 'transform, opacity' }}
                className="absolute -top-[2px] h-[34px] w-[34px] rounded-full border border-[#87CEEB]/60 bg-[#14367D] bg-[radial-gradient(circle_at_32%_24%,rgba(57,189,245,0.48),rgba(21,88,189,0.96)_62%,rgba(14,43,110,1)_100%)] shadow-[0_6px_14px_-4px_rgba(6,20,56,0.72),0_0_12px_rgba(57,189,245,0.42),inset_0_1px_1px_rgba(255,255,255,0.48)]"
              />
            </motion.div>
          </div>
        )}

        <div className="relative z-10 grid h-[54px] grid-cols-5 items-center">
          {/* 1. HOME */}
          <MobileNavTabButton
            testId="mobile-nav-home"
            label="Home"
            isActive={activeView === 'home' && activeSheet === null}
            shouldReduceMotion={shouldReduceMotion}
            onClick={() => {
              handleCloseSheet();
              onSelectHome();
            }}
            icon={<HomeLiquidGlassIcon active={activeView === 'home' && activeSheet === null} />}
          />

          {/* 2. TAITON (Exact Original Triangle Logo inside 3D Crystal Liquid Glass Housing -> 3D Showroom) */}
          <MobileNavTabButton
            testId="mobile-nav-taiton"
            label="TAITON"
            isActive={false}
            shouldReduceMotion={shouldReduceMotion}
            ariaLabel="Open TAITON 3D Showroom"
            trackingWide
            onClick={() => {
              handleCloseSheet();
              onOpenShowroom();
            }}
            icon={<TaitonLiquidGlassLogo />}
          />

          {/* 3. SHOP (Category Discovery & Category Products) */}
          <MobileNavTabButton
            testId="mobile-nav-shop"
            label="Shop"
            isActive={activeView === 'shop' && activeSheet === null}
            shouldReduceMotion={shouldReduceMotion}
            ariaLabel="Open TAITON Shop"
            onClick={() => {
              handleCloseSheet();
              onSelectShop();
            }}
            icon={<ShopLiquidGlassIcon active={activeView === 'shop' && activeSheet === null} />}
          />

          {/* 4. PROFILE */}
          <MobileNavTabButton
            testId="mobile-nav-profile"
            label="Profile"
            isActive={false}
            shouldReduceMotion={shouldReduceMotion}
            ariaExpanded={false}
            onClick={() => handleToggleSheet('profile')}
            icon={<ProfileLiquidGlassIcon active={false} />}
          />

          {/* 5. CONTACT US (Exact supplied 3D Customer Support icon) */}
          <MobileNavTabButton
            testId="mobile-nav-contact-us"
            label="Contact Us"
            isActive={activeView === 'contact' && activeSheet === null}
            shouldReduceMotion={shouldReduceMotion}
            ariaLabel="Contact Us"
            onClick={() => {
              handleCloseSheet();
              onNavigateSection('contact-us');
            }}
            icon={<ContactUsLiquidGlassIcon active={activeView === 'contact' && activeSheet === null} />}
          />
        </div>
      </nav>
      )}
    </>,
    document.body
  );
});
