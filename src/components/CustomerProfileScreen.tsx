import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Package,
  User as UserIcon,
} from 'lucide-react';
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
import { isNativeAndroid } from '../native/capacitorBridge';
import { BucketScreen } from './BucketScreen';

interface CustomerProfileScreenProps {
  open: boolean;
  customerUser: CustomerUserProfile | null;
  onClose: () => void;
  onLogout?: () => void;
  onOpenProduct?: (productId: string) => void;
  onRequestLogin?: () => void;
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
}: CustomerProfileScreenProps) {
  const isAndroid = isNativeAndroid();
  const shouldReduceMotion = useReducedMotion();
  const bucketItems = useShopEnquiryList();
  const totalBucketUnits = getBucketTotalUnits(bucketItems);
  const customerOrders = useCustomerOrders(customerUser?.id);
  const [activeTab, setActiveTab] = useState<'orders' | 'bucket'>('orders');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [bucketModalOpen, setBucketModalOpen] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [customerUser?.avatarUrl, customerUser?.id]);

  useEffect(() => {
    if (!open) {
      setBucketModalOpen(false);
      return;
    }
    void syncCustomerOrdersFromApi(customerUser?.id);
    const onBack = (e: Event) => {
      if (bucketModalOpen) return;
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
    window.addEventListener('taiton:android-back', onBack, { capture: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('taiton:android-back', onBack, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, bucketModalOpen, customerUser?.id, onClose, isAndroid]);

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
            key="taiton-customer-profile-screen"
            role="dialog"
            aria-modal="true"
            aria-label="Customer Profile"
            data-testid="customer-profile-screen"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.985 }}
            transition={{
              duration: shouldReduceMotion ? 0.01 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              background:
                'linear-gradient(168deg, #F3F8FF 0%, #E7F2FF 44%, #DCEBFF 76%, #EAF4FF 100%)',
              willChange: 'transform, opacity',
              contain: 'layout style',
            }}
            className="fixed inset-0 z-[94] flex flex-col overflow-hidden text-[#0C1933]"
          >
            {/* Reference Image 7 Soft Liquid-Glass Decorative Spheres */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="absolute -left-14 -top-12 h-56 w-56 rounded-full opacity-90"
                style={{
                  background:
                    'radial-gradient(circle at 38% 36%, rgba(255,255,255,0.92) 0%, rgba(196,222,255,0.48) 54%, rgba(154,196,252,0.18) 80%, transparent 100%)',
                  boxShadow:
                    'inset 0 2px 14px rgba(255,255,255,0.95), 0 18px 40px -20px rgba(32,76,170,0.22)',
                }}
              />
              <div
                className="absolute -right-12 top-24 h-36 w-36 rounded-full opacity-85"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, rgba(219,236,255,0.95) 0%, rgba(156,196,255,0.62) 60%, rgba(124,174,248,0.28) 100%)',
                  boxShadow: 'inset 0 2px 8px rgba(255,255,255,0.9)',
                }}
              />
              <div
                className="absolute -left-10 bottom-20 h-40 w-40 rounded-full opacity-80"
                style={{
                  background:
                    'radial-gradient(circle at 42% 38%, rgba(255,255,255,0.92) 0%, rgba(203,227,255,0.52) 62%, rgba(164,204,255,0.16) 100%)',
                }}
              />
            </div>

            {/* Header: Back arrow + Centered "Profile" (Settings removed as requested) */}
            <header className="taiton-safe-header relative z-10 shrink-0 px-4 pb-2 pt-2">
              <div className={`mx-auto flex ${containerWidthClass} items-center justify-between`}>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back from Profile"
                  className="taiton-liquid-control flex h-10 w-10 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90"
                >
                  <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
                </button>
                <h1 className="font-display text-[22px] font-bold tracking-tight text-[#0C1933]">
                  Profile
                </h1>
                <div className="h-10 w-10" aria-hidden="true" />
              </div>
            </header>

            {/* Scrollable Body */}
            <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6 pt-2">
              <div className={`mx-auto flex ${containerWidthClass} flex-col items-center`}>
                {/* Circular Frosted Glass Avatar */}
                <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white/95 bg-[linear-gradient(155deg,#FFFFFF_0%,#E2EEFF_100%)] shadow-[0_20px_42px_-16px_rgba(20,54,125,0.34),inset_0_2px_6px_rgba(255,255,255,0.95)]">
                  {hasAvatar ? (
                    <img
                      src={customerUser?.avatarUrl || ''}
                      alt={displayName}
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_35%_28%,#FFFFFF_0%,#DBEAFE_58%,#BFDBFE_100%)] text-[#14367D]">
                      <UserIcon className="h-12 w-12 stroke-[1.7]" />
                    </div>
                  )}
                </div>

                {/* Actual Authenticated Customer Name */}
                <h2
                  data-testid="profile-customer-name"
                  className="mt-4 text-center font-display text-[25px] font-bold leading-tight tracking-tight text-[#0C1933]"
                >
                  {displayName}
                </h2>
                {isAndroid ? (
                  contactSubtitle && (
                    <p className="mt-1 max-w-full truncate rounded-full border border-white/90 bg-white/75 px-3.5 py-1 text-[12px] font-medium text-[#476277] shadow-[0_6px_16px_-10px_rgba(20,54,125,0.2)]">
                      {contactSubtitle}
                    </p>
                  )
                ) : isAuthenticated ? (
                  <div className="mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-1.5">
                    {customerUser?.email && (
                      <p
                        data-testid="profile-customer-email"
                        className="max-w-full truncate rounded-full border border-white/90 bg-white/75 px-3.5 py-1 text-[12px] font-medium text-[#476277] shadow-[0_6px_16px_-10px_rgba(20,54,125,0.2)]"
                      >
                        {customerUser.email}
                      </p>
                    )}
                    {customerUser?.mobileNumber && (
                      <p
                        data-testid="profile-customer-mobile"
                        className="max-w-full truncate rounded-full border border-white/90 bg-white/75 px-3.5 py-1 text-[12px] font-medium text-[#476277] shadow-[0_6px_16px_-10px_rgba(20,54,125,0.2)]"
                      >
                        {customerUser.mobileNumber}
                      </p>
                    )}
                  </div>
                ) : (
                  <p
                    data-testid="profile-logged-out-notice"
                    className="mt-1.5 max-w-md text-center text-[12.5px] leading-relaxed text-[#476277]"
                  >
                    Sign in with Google or Email to access your TAITON profile and confirmed order history.
                  </p>
                )}

                {/* Summary Glass Card: Last Orders | Bucket List */}
                <div
                  className="mt-5 grid w-full grid-cols-2 divide-x divide-[#D5E8F5] rounded-[24px] border border-white/95 bg-white/[0.82] py-3.5 shadow-[0_18px_38px_-18px_rgba(20,54,125,0.24),inset_0_1.5px_2px_rgba(255,255,255,0.96)] backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`flex items-center justify-center gap-3 px-3 py-1 transition-opacity ${
                      activeTab === 'orders' ? 'opacity-100' : 'opacity-70 hover:opacity-95'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#14367D]">
                      <Package className="h-5 w-5 stroke-[1.9]" />
                    </span>
                    <div className="text-left">
                      <div className="font-display text-[22px] font-bold leading-none text-[#0C1933]">
                        {customerOrders.length}
                      </div>
                      <div className="mt-1 text-[12px] font-medium text-[#52657F]">
                        Last Orders
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('bucket')}
                    className={`flex items-center justify-center gap-3 px-3 py-1 transition-opacity ${
                      activeTab === 'bucket' ? 'opacity-100' : 'opacity-70 hover:opacity-95'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#14367D]">
                      <Briefcase className="h-5 w-5 stroke-[1.9]" />
                    </span>
                    <div className="text-left">
                      <div className="font-display text-[22px] font-bold leading-none text-[#0C1933]">
                        {bucketItems.length}
                      </div>
                      <div className="mt-1 text-[12px] font-medium text-[#52657F]">
                        Bucket List
                      </div>
                    </div>
                  </button>
                </div>

                {/* Section 1: Recently Ordered (honest confirmed orders or empty state) */}
                {activeTab === 'orders' && (
                  <section className="mt-6 w-full" aria-label="Recently Ordered">
                    <div className="mb-3 flex items-center justify-between px-0.5">
                      <h3 className="font-display text-[19px] font-bold tracking-tight text-[#0C1933]">
                        Recently Ordered
                      </h3>
                      {bucketItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('bucket')}
                          className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#14367D]"
                        >
                          View Bucket ({totalBucketUnits})
                        </button>
                      )}
                    </div>

                    {customerOrders.length === 0 ? (
                      <div
                        data-testid="profile-orders-empty"
                        className="rounded-[22px] border border-white/95 bg-white/80 p-5 text-center shadow-[0_14px_32px_-16px_rgba(20,54,125,0.2)] backdrop-blur-md"
                      >
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#14367D]">
                          <Package className="h-5 w-5 stroke-[1.8]" />
                        </div>
                        <p className="mt-3 text-[14px] font-semibold text-[#0C1933]">
                          No confirmed orders yet
                        </p>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#52657F]">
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
                              className="flex items-center justify-between gap-3 rounded-[20px] border border-white/95 bg-white/[0.84] p-3 shadow-[0_12px_28px_-14px_rgba(20,54,125,0.2)]"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[#D5E8F5] bg-white">
                                  <img
                                    src={leadItem?.image || SAFE_FALLBACK_PLACEHOLDER}
                                    alt={leadItem?.productName || 'Order item'}
                                    loading="lazy"
                                    className="h-full w-full object-contain p-1"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[#0C1933]">
                                    {leadItem?.productCode || leadItem?.productName || `Order #${order.id.slice(-6)}`}
                                    {extraCount > 0 ? ` +${extraCount} more` : ''}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11.5px] text-[#52657F]">
                                    Qty {order.totalUnits} • {formatShortDate(order.createdAt)}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#52657F]" />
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
                      <h3 className="font-display text-[19px] font-bold tracking-tight text-[#0C1933]">
                        Bucket List
                      </h3>
                      <span className="font-mono text-[11px] font-semibold text-[#14367D]">
                        {totalBucketUnits} Total Units
                      </span>
                    </div>

                    {bucketItems.length === 0 ? (
                      <div className="rounded-[22px] border border-white/95 bg-white/80 p-5 text-center shadow-[0_14px_32px_-16px_rgba(20,54,125,0.2)]">
                        <p className="text-[14px] font-semibold text-[#0C1933]">
                          Your Bucket List is empty
                        </p>
                        <p className="mt-1 text-[12px] text-[#52657F]">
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
                              className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-white/95 bg-white/[0.86] p-3 text-left shadow-[0_12px_28px_-14px_rgba(20,54,125,0.2)] transition-transform active:scale-[0.99]"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] border border-[#D5E8F5] bg-white">
                                  <img
                                    src={entry.image || SAFE_FALLBACK_PLACEHOLDER}
                                    alt={code}
                                    loading="lazy"
                                    style={filter ? { filter } : undefined}
                                    onError={(e) => {
                                      if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                                        e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                                      }
                                    }}
                                    className="h-full w-full object-contain p-1"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[#0C1933]">
                                    {code}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11.5px] text-[#52657F]">
                                    {entry.finishName || entry.categoryName} • Qty {entry.quantity} • {formatShortDate(entry.addedAt)}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#52657F]" />
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          data-testid="profile-view-bucket-btn"
                          onClick={() => setBucketModalOpen(true)}
                          className="mt-1 flex w-full items-center justify-center rounded-2xl border border-[#D5E8F5] bg-[#EAF6FF]/95 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#14367D] transition-colors hover:border-[#87CEEB]"
                        >
                          {isAndroid ? 'Open Bucket Confirmation' : 'View Bucket'}
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>

            {/* Bottom Logout Bar (Reference Image 6 button style, NO bottom tab nav) */}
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
                    className="flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#BDEEFF]/65 bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-white shadow-[0_14px_28px_-12px_rgba(20,54,125,0.45)] transition-transform active:scale-[0.98]"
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
                    className="flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#BDEEFF]/65 bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-white shadow-[0_14px_28px_-12px_rgba(20,54,125,0.45)] transition-transform active:scale-[0.98]"
                  >
                    <span>Log Out</span>
                    <LogOut className="h-4 w-4 text-[#EAF8FF]" />
                  </button>
                )}
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      <BucketScreen
        open={bucketModalOpen}
        onClose={() => setBucketModalOpen(false)}
        onOpenProduct={onOpenProduct}
      />
    </>,
    document.body,
  );
}
