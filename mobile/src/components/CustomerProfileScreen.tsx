import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  ChevronRight,
  LogOut,
  Package,
} from 'lucide-react';
import taitonProfile3dImg from '../assets/taiton-profile-3d.png';
import type { CustomerUserProfile } from '../native/taitonAuthBridge';
import {
  getBucketTotalUnits,
  type ShopEnquiryItem,
  useShopEnquiryList,
} from '../data/shopEnquiryStore';
import {
  syncCustomerOrdersFromApi,
  useCustomerOrders,
} from '../data/customerOrdersStore';
import { SAFE_FALLBACK_PLACEHOLDER } from '../services/storage/imageStorageAdapter';
import { getFinishVisualFilter } from '../utils/finishVisualFilter';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { isNativeAndroid } from '../native/capacitorBridge';
import {
  CUBE_TRANSITION_VARIANTS,
  NAV_3D_EASE,
  NAV_3D_PERSPECTIVE_PX,
} from '../utils/navigation3dTransitions';
const LazyBucketScreen = lazy(() =>
  import('./BucketScreen').then((m) => ({ default: m.BucketScreen })),
);

interface CustomerProfileScreenProps {
  open: boolean;
  customerUser: CustomerUserProfile | null;
  onClose: () => void;
  onLogout?: () => void;
  onOpenProduct?: (productId: string) => void;
  onRequestLogin?: () => void;
  onSettledChange?: (settled: boolean) => void;
  androidBackHandlerRef?: MutableRefObject<(() => boolean) | null>;
}

function formatShortDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function CustomerProfileScreen({
  open,
  customerUser,
  onClose,
  onLogout,
  onOpenProduct,
  onRequestLogin,
  onSettledChange,
  androidBackHandlerRef,
}: CustomerProfileScreenProps) {
  const isAndroid = isNativeAndroid();
  const shouldReduceMotion = useReducedMotion();
  const bucketItems = useShopEnquiryList();
  const totalBucketUnits = getBucketTotalUnits(bucketItems);
  const customerOrders = useCustomerOrders(customerUser?.id);
  const [activeTab, setActiveTab] = useState<'orders' | 'bucket'>('orders');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [bucketModalOpen, setBucketModalOpen] = useState(false);
  const hasOpenedBucketRef = useRef(false);
  if (bucketModalOpen) hasOpenedBucketRef.current = true;
  const profileSurfaceRef = useRef<HTMLDivElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const onSettledChangeRef = useRef(onSettledChange);
  onSettledChangeRef.current = onSettledChange;

  useEffect(() => {
    setAvatarFailed(false);
  }, [customerUser?.avatarUrl, customerUser?.id]);

  // Synchronously reveal underlying views before paint as soon as Profile starts closing
  useLayoutEffect(() => {
    if (!open) {
      onSettledChangeRef.current?.(false);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('taiton-view-transitioning');
      onSettledChangeRef.current?.(false);
    };
  }, []);

  useEffect(() => {
    if (androidBackHandlerRef) {
      androidBackHandlerRef.current = () => {
        if (!open) return false;
        if (bucketModalOpen) {
          setBucketModalOpen(false);
          return true;
        }
        onClose();
        return true;
      };
    }
    return () => {
      if (androidBackHandlerRef) {
        androidBackHandlerRef.current = null;
      }
    };
  }, [androidBackHandlerRef, open, bucketModalOpen, onClose]);

  useEffect(() => {
    if (!open) {
      setBucketModalOpen(false);
      return;
    }
    const onBack = (e: Event) => {
      if (androidBackHandlerRef || bucketModalOpen) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAndroid && !bucketModalOpen && e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    if (!androidBackHandlerRef) {
      window.addEventListener('taiton:android-back', onBack, { capture: true });
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (!androidBackHandlerRef) {
        window.removeEventListener('taiton:android-back', onBack, { capture: true });
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, bucketModalOpen, customerUser?.id, onClose, isAndroid, androidBackHandlerRef]);

  if (typeof document === 'undefined') return null;

  const isAuthenticated = Boolean(customerUser && customerUser.id);
  const displayName = !isAndroid && !isAuthenticated
    ? 'Not Signed In'
    : customerUser?.fullName?.trim() ||
      (customerUser?.email ? customerUser.email.split('@')[0] : '') ||
      customerUser?.mobileNumber ||
      'TAITON Customer';
  const contactSubtitle = customerUser?.email || customerUser?.mobileNumber || '';
  const hasAvatar = Boolean(isAuthenticated && customerUser?.avatarUrl && !avatarFailed);
  const containerWidthClass = isAndroid ? 'max-w-lg' : 'max-w-lg md:max-w-2xl';

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="taiton-profile-perspective-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.1 : 0.24, ease: NAV_3D_EASE }}
            style={{
              ...(!isAndroid ? { perspective: `${NAV_3D_PERSPECTIVE_PX}px` } : {}),
              pointerEvents: open ? 'auto' : 'none',
            }}
            className="fixed inset-0 z-[94] bg-[#1D1D1F]/35 backdrop-blur-sm"
          >
            <motion.div
              key="taiton-customer-profile-screen"
              ref={profileSurfaceRef}
              role="dialog"
              aria-modal="true"
              aria-label="Customer Profile"
              data-testid="customer-profile-screen"
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : isAndroid
                    ? { opacity: 0.35, x: '20%', scale: 0.975 }
                    : CUBE_TRANSITION_VARIANTS.forward.initial
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : isAndroid
                    ? { opacity: 1, x: '0%', scale: 1 }
                    : CUBE_TRANSITION_VARIANTS.forward.animate
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : isAndroid
                    ? { opacity: 0.2, x: '18%', scale: 0.975 }
                    : CUBE_TRANSITION_VARIANTS.forward.exit
              }
              transition={{
                duration: shouldReduceMotion ? 0.1 : isAndroid ? 0.26 : 0.36,
                ease: NAV_3D_EASE,
              }}
              onAnimationStart={() => {
                document.documentElement.classList.add('taiton-view-transitioning');
                if (profileSurfaceRef.current) {
                  profileSurfaceRef.current.style.willChange = 'transform, opacity';
                }
              }}
              onAnimationComplete={() => {
                document.documentElement.classList.remove('taiton-view-transitioning');
                if (profileSurfaceRef.current) {
                  profileSurfaceRef.current.style.willChange = 'auto';
                }
                if (openRef.current) {
                  onSettledChangeRef.current?.(true);
                  void syncCustomerOrdersFromApi(customerUser?.id);
                }
              }}
              style={{
                background: '#FFFFFF',
                transformOrigin: isAndroid ? 'center center' : 'right center',
                backfaceVisibility: 'hidden',
                isolation: 'isolate',
                contain: 'layout style paint',
              }}
              className="isolate flex h-full w-full flex-col overflow-hidden text-[#1D1D1F]"
            >
            {/* Subtle Apple Mist decorative backdrop shapes */}
            <div
              aria-hidden="true"
              style={{ contain: 'strict' }}
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div
                className="absolute -left-14 -top-12 h-56 w-56 rounded-full opacity-90"
                style={{
                  background:
                    'radial-gradient(circle at 38% 36%, rgba(0,102,204,0.08) 0%, rgba(245,245,247,0.65) 56%, rgba(255,255,255,0) 100%)',
                }}
              />
              <div
                className="absolute -right-12 top-24 h-36 w-36 rounded-full opacity-85"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, rgba(0,113,227,0.06) 0%, rgba(230,230,232,0.5) 62%, rgba(255,255,255,0) 100%)',
                }}
              />
              <div
                className="absolute -left-10 bottom-20 h-40 w-40 rounded-full opacity-80"
                style={{
                  background:
                    'radial-gradient(circle at 42% 38%, rgba(245,245,247,0.85) 0%, rgba(230,230,232,0.4) 62%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>

            {/* Header: Centered "Profile" */}
            <header
              data-testid="profile-header-bar"
              className="taiton-safe-header relative z-10 shrink-0 px-4 pb-2 pt-2"
            >
              <div className={`mx-auto flex ${containerWidthClass} items-center justify-center`}>
                <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1D1D1F]">
                  Profile
                </h1>
              </div>
            </header>

            {/* Scrollable Body */}
            <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6 pt-2">
              <div className={`mx-auto flex ${containerWidthClass} flex-col items-center`}>
                {/* Circular Studio Silver Avatar */}
                <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-[#FFFFFF] bg-[#F5F5F7] shadow-[0_12px_32px_-12px_rgba(29,29,31,0.18)] ring-1 ring-[#D6D6D6]">
                  {hasAvatar ? (
                    <img
                      src={customerUser?.avatarUrl || ''}
                      alt={displayName}
                      decoding="async"
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#FAFAFC] p-1">
                      <img
                        src={taitonProfile3dImg}
                        alt={displayName}
                        decoding="async"
                        className="h-full w-full select-none object-contain"
                      />
                    </div>
                  )}
                </div>

                {/* Actual Authenticated Customer Name */}
                <h2
                  data-testid="profile-customer-name"
                  className="mt-4 text-center font-display text-[25px] font-bold leading-tight tracking-tight text-[#1D1D1F]"
                >
                  {displayName}
                </h2>
                {isAndroid ? (
                  contactSubtitle && (
                    <p className="mt-1 max-w-full truncate rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3.5 py-1 text-[12px] font-medium text-[#707070]">
                      {contactSubtitle}
                    </p>
                  )
                ) : isAuthenticated ? (
                  <div className="mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-1.5">
                    {customerUser?.email && (
                      <p
                        data-testid="profile-customer-email"
                        className="max-w-full truncate rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3.5 py-1 text-[12px] font-medium text-[#707070]"
                      >
                        {customerUser.email}
                      </p>
                    )}
                    {customerUser?.mobileNumber && (
                      <p
                        data-testid="profile-customer-mobile"
                        className="max-w-full truncate rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3.5 py-1 text-[12px] font-medium text-[#707070]"
                      >
                        {customerUser.mobileNumber}
                      </p>
                    )}
                  </div>
                ) : (
                  <p
                    data-testid="profile-logged-out-notice"
                    className="mt-1.5 max-w-md text-center text-[12.5px] leading-relaxed text-[#707070]"
                  >
                    Sign in with Google or Email to access your TAITON profile and confirmed order history.
                  </p>
                )}

                {/* Summary Glass Card: Last Orders | Bucket List */}
                <div
                  className="taiton-profile-glass-card taiton-bronze-showcase mt-5 grid w-full grid-cols-2 divide-x divide-[#D6D6D6] !rounded-[26px] py-3.5 backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`flex items-center justify-center gap-3 px-3 py-1 transition-opacity ${
                      activeTab === 'orders' ? 'opacity-100' : 'opacity-65 hover:opacity-95'
                    }`}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF] text-[#0066CC] shadow-sm">
                      <Package className="h-5 w-5 stroke-[1.9]" />
                      {activeTab === 'orders' && (
                        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#0066CC] ring-1 ring-[#FFFFFF]" aria-hidden="true" />
                      )}
                    </span>
                    <div className="text-left">
                      <div className="font-display text-[22px] font-bold leading-none text-[#1D1D1F]">
                        {customerOrders.length}
                      </div>
                      <div className="mt-1 text-[12px] font-medium text-[#707070]">
                        Last Orders
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('bucket')}
                    className={`flex items-center justify-center gap-3 px-3 py-1 transition-opacity ${
                      activeTab === 'bucket' ? 'opacity-100' : 'opacity-65 hover:opacity-95'
                    }`}
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF] text-[#0066CC] shadow-sm">
                      <Briefcase className="h-5 w-5 stroke-[1.9]" />
                      {(activeTab === 'bucket' || bucketItems.length > 0) && (
                        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#0066CC] ring-1 ring-[#FFFFFF]" aria-hidden="true" />
                      )}
                    </span>
                    <div className="text-left">
                      <div className="font-display text-[22px] font-bold leading-none text-[#1D1D1F]">
                        {bucketItems.length}
                      </div>
                      <div className="mt-1 text-[12px] font-medium text-[#707070]">
                        Bucket List
                      </div>
                    </div>
                  </button>
                </div>

                {/* Section 1: Recently Ordered (honest confirmed orders or empty state) */}
                {activeTab === 'orders' && (
                  <section className="mt-6 w-full" aria-label="Recently Ordered">
                    <div className="mb-3 flex items-center justify-between px-0.5">
                      <h3 className="font-display text-[19px] font-bold tracking-tight text-[#1D1D1F]">
                        Recently Ordered
                      </h3>
                      {bucketItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('bucket')}
                          className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]"
                        >
                          View Bucket ({totalBucketUnits})
                        </button>
                      )}
                    </div>

                    {customerOrders.length === 0 ? (
                      <div
                        data-testid="profile-orders-empty"
                        className="taiton-profile-glass-card taiton-crystal-card rounded-[24px] p-5 text-center backdrop-blur-md"
                      >
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF] text-[#0066CC] shadow-sm">
                          <Package className="h-5 w-5 stroke-[1.8]" />
                        </div>
                        <p className="mt-3 text-[14px] font-semibold text-[#1D1D1F]">
                          No confirmed orders yet
                        </p>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#707070]">
                          {!isAndroid && !isAuthenticated
                            ? 'Sign in to view genuinely confirmed orders synced to your account.'
                            : 'Confirmed TAITON orders will appear here once order history is synced with your account.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {customerOrders.map((order) => {
                          const leadItem = order.items[0];
                          const extraCount = Math.max(0, order.items.length - 1);
                          return (
                            <div
                              key={order.id}
                              className="taiton-crystal-card flex items-center justify-between gap-3 rounded-[22px] p-3"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] bg-[#FAFAFC]">
                                  <ProductHardwareVisual
                                    src={leadItem?.image || SAFE_FALLBACK_PLACEHOLDER}
                                    alt={leadItem?.productName || 'Order item'}
                                    variant="thumb"
                                    className="h-full w-full p-1"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[#1D1D1F]">
                                    {leadItem?.productCode || leadItem?.productName || `Order #${order.id.slice(-6)}`}
                                    {extraCount > 0 ? ` +${extraCount} more` : ''}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11.5px] text-[#707070]">
                                    Qty {order.totalUnits} • {formatShortDate(order.createdAt)}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#86868B]" />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                {/* Section 2: Bucket List (real useShopEnquiryList store items) */}
                {activeTab === 'bucket' && (
                  <section className="mt-6 w-full" aria-label="Bucket List">
                    <div className="mb-3 flex items-center justify-between px-0.5">
                      <h3 className="font-display text-[19px] font-bold tracking-tight text-[#1D1D1F]">
                        Bucket List
                      </h3>
                      <span className="font-mono text-[11px] font-semibold text-[#0066CC]">
                        {totalBucketUnits} Total Units
                      </span>
                    </div>

                    {bucketItems.length === 0 ? (
                      <div className="taiton-crystal-card rounded-[24px] p-5 text-center">
                        <p className="text-[14px] font-semibold text-[#1D1D1F]">
                          Your Bucket List is empty
                        </p>
                        <p className="mt-1 text-[12px] text-[#707070]">
                          Add architectural hardware from Shop to see it saved here.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {bucketItems.map((entry: ShopEnquiryItem) => {
                          const code = entry.productCode || entry.title;
                          const filter = getFinishVisualFilter(
                            entry.finishId,
                            entry.finishCode,
                            false,
                          );
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              data-testid="profile-bucket-item"
                              onClick={() => {
                                if (!isAndroid && onOpenProduct) {
                                  onClose();
                                  onOpenProduct(entry.productId);
                                } else {
                                  setBucketModalOpen(true);
                                }
                              }}
                              className="taiton-crystal-card flex w-full items-center justify-between gap-3 rounded-[22px] p-3 text-left transition-transform active:scale-[0.99]"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] bg-[#FAFAFC]">
                                  <ProductHardwareVisual
                                    src={entry.image || SAFE_FALLBACK_PLACEHOLDER}
                                    alt={code}
                                    filter={filter}
                                    variant="thumb"
                                    className="h-full w-full p-1"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[#1D1D1F]">
                                    {code}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11.5px] text-[#707070]">
                                    {entry.finishName || entry.categoryName} • Qty {entry.quantity} • {formatShortDate(entry.addedAt)}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#0066CC]" />
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          data-testid="profile-view-bucket-btn"
                          onClick={() => setBucketModalOpen(true)}
                          className="taiton-bronze-pill-btn mt-1 flex w-full items-center justify-center rounded-full py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
                        >
                          {isAndroid ? 'Open Bucket Confirmation' : 'View Bucket'}
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>

            {/* Bottom Logout Bar */}
            <footer
              className="relative z-10 shrink-0 px-5 pt-2"
              style={{
                paddingBottom: isAndroid
                  ? 'max(1.1rem, var(--cap-safe-bottom, 0px))'
                  : 'max(1.1rem, env(safe-area-inset-bottom, 0px))',
              }}
            >
              <div className={`mx-auto ${containerWidthClass}`}>
                {!isAndroid && !isAuthenticated ? (
                  <button
                    type="button"
                    data-testid="profile-signin-button"
                    onClick={() => {
                      onClose();
                      onRequestLogin?.();
                    }}
                    className="taiton-bronze-pill-primary flex h-[48px] w-full items-center justify-center gap-2 rounded-full px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.16em] transition-transform active:scale-[0.98]"
                  >
                    <span>Sign In</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="profile-logout-button"
                    onClick={() => {
                      onClose();
                      onLogout?.();
                    }}
                    className="taiton-bronze-pill-btn flex h-[48px] w-full items-center justify-center gap-2 rounded-full px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.16em] transition-transform active:scale-[0.98]"
                  >
                    <span>Log Out</span>
                    <LogOut className="h-4 w-4 text-[#0066CC]" />
                  </button>
                )}
              </div>
            </footer>
          </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {hasOpenedBucketRef.current && (
        <Suspense fallback={null}>
          <LazyBucketScreen
            open={bucketModalOpen}
            onClose={() => setBucketModalOpen(false)}
            onOpenProduct={onOpenProduct}
          />
        </Suspense>
      )}
    </>,
    document.body,
  );
}
