import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, Minus, Plus, AlertCircle, Trash2 } from 'lucide-react';
import { isNativeAndroid } from '../native/capacitorBridge';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
import {
  CUBE_TRANSITION_VARIANTS,
  NAV_3D_EASE,
  NAV_3D_PERSPECTIVE_PX,
} from '../utils/navigation3dTransitions';
import {
  decrementBucketItemByKey,
  getBucketTotalUnits,
  type ShopEnquiryItem,
  removeShopEnquiryItem,
  updateBucketQuantityByKey,
  useShopEnquiryList,
  clearShopEnquiryList,
} from '../data/shopEnquiryStore';
import {
  submitBucketOrderViaWhatsApp,
  type WhatsAppOrderSubmissionResult,
} from '../services/api/whatsappOrderService';
import { SAFE_FALLBACK_PLACEHOLDER } from '../services/storage/imageStorageAdapter';
import { getFinishVisualFilter } from '../utils/finishVisualFilter';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { TruckSlideConfirmSlider } from './TruckSlideConfirmSlider';
import { TaitonSuccessCheckmark } from './TaitonMotionFeedback';

import { warmBucketAssets } from '../utils/bucketWarmup';
export { warmBucketAssets };

interface BucketScreenProps {
  open: boolean;
  onClose: () => void;
  onOpenProduct?: (productId: string) => void;
}

function formatQuantity(qty: number): string {
  const safe = Math.max(1, Math.floor(qty));
  return safe < 10 ? `0${safe}` : String(safe);
}

interface BucketItemCardProps {
  entry: ShopEnquiryItem;
  index: number;
  onOpenProductItem: (productId: string) => void;
}

const BucketItemCard = memo(function BucketItemCard({
  entry,
  index,
  onOpenProductItem,
}: BucketItemCardProps) {
  const displayCode = entry.productCode || entry.title;
  const finishFilter = getFinishVisualFilter(entry.finishId, entry.finishCode, false);

  return (
    <VerticalScrollCard index={index} revealKey={`bucket-${entry.key}`}>
      <div
        data-bucket-key={entry.key}
        data-testid="bucket-item-row"
        className="flex w-full items-center gap-2"
      >
        <article
          data-bucket-key={entry.key}
          data-testid="bucket-item-card"
          className="taiton-crystal-card flex min-w-0 flex-1 items-center justify-between gap-2 !rounded-[22px] p-2 pr-2.5"
        >
          <button
            type="button"
            onClick={() => onOpenProductItem(entry.productId)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-[#FAFAFC]">
              <ProductHardwareVisual
                src={entry.image || SAFE_FALLBACK_PLACEHOLDER}
                alt={displayCode}
                filter={finishFilter}
                variant="thumb"
                eager
                decoding="async"
                className="h-full w-full p-1"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[13.5px] font-semibold leading-snug text-[#1D1D1F]">
                {displayCode}
              </p>
              {entry.productName && entry.productName !== displayCode && (
                <p className="truncate font-sans text-[11px] text-[#707070]">{entry.productName}</p>
              )}
              <p className="mt-0.5 truncate font-sans text-[10.5px] font-medium text-[#0066CC]">
                {entry.finishName || entry.categoryName}
                {entry.finishCode ? ` (${entry.finishCode})` : ''}
              </p>
            </div>
          </button>

          {/* Quantity Controls inside card: - 01 + */}
          <div
            role="group"
            aria-label={`Quantity for ${displayCode}${entry.finishName ? ` ${entry.finishName}` : ''}`}
            className="flex shrink-0 items-center gap-1"
          >
            <button
              type="button"
              data-testid="bucket-qty-dec"
              onClick={() => decrementBucketItemByKey(entry.key)}
              aria-label={`Decrease quantity for ${displayCode}`}
              className="taiton-bronze-pill-btn flex h-6 w-6 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90"
            >
              <Minus className="h-3 w-3 stroke-[2.4]" />
            </button>

            <span
              data-testid="bucket-item-qty"
              className="min-w-[20px] text-center font-sans text-[12px] font-bold tabular-nums text-[#0066CC]"
            >
              {formatQuantity(entry.quantity)}
            </span>

            <button
              type="button"
              data-testid="bucket-qty-inc"
              onClick={() => updateBucketQuantityByKey(entry.key, entry.quantity + 1)}
              aria-label={`Increase quantity for ${displayCode}`}
              className="taiton-bronze-pill-primary flex h-6 w-6 items-center justify-center rounded-full text-[#FFFFFF] transition-transform active:scale-90"
            >
              <Plus className="h-3 w-3 stroke-[2.4]" />
            </button>
          </div>
        </article>

        {/* Individual Delete button positioned outside the card boundary on the far right */}
        <button
          type="button"
          data-testid="bucket-item-delete"
          onClick={() => removeShopEnquiryItem(entry.key)}
          aria-label={`Remove ${displayCode} from bucket`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#FFFFFF]/90 text-[#707070] shadow-sm transition-colors hover:border-[#FF3B30]/40 hover:bg-[#FFF2F1] hover:text-[#FF3B30] active:scale-90"
        >
          <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
        </button>
      </div>
    </VerticalScrollCard>
  );
});

export function BucketScreen({ open, onClose, onOpenProduct }: BucketScreenProps) {
  const isAndroid = useMemo(() => isNativeAndroid(), []);
  const shouldReduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const items = useShopEnquiryList();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<WhatsAppOrderSubmissionResult | null>(null);
  const bucketScrollerRef = useRef<HTMLDivElement | null>(null);
  const bucketDeckHostRef = useRef<HTMLDivElement | null>(null);
  const [cubeSettled, setCubeSettled] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleOpenProductItem = useCallback(
    (productId: string) => {
      if (onOpenProduct) {
        onClose();
        onOpenProduct(productId);
      }
    },
    [onClose, onOpenProduct],
  );

  useEffect(() => {
    const scroller = bucketScrollerRef.current;
    const host = bucketDeckHostRef.current;
    if (!open || items.length <= 3 || !scroller || !host) return;
    let rafId = 0;
    let detach: (() => void) | undefined;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      detach = attachVerticalScrollDeck(host, {
        scrollRoot: scroller,
        maxVelocityOffsetPx: 20,
        maxVelocityScaleDrop: 0.05,
      });
    });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      detach?.();
    };
  }, [open, items.length]);

  useEffect(() => {
    if (!open) {
      setSubmitting(false);
      setSubmitResult(null);
      setCubeSettled(false);
      setConfirmClearOpen(false);
      return;
    }
    const onAndroidBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (confirmClearOpen) {
        setConfirmClearOpen(false);
        return;
      }
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAndroid && e.key === 'Escape') {
        e.preventDefault();
        if (confirmClearOpen) {
          setConfirmClearOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('taiton:android-back', onAndroidBack, { capture: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('taiton:android-back', onAndroidBack, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, isAndroid, confirmClearOpen]);

  useEffect(() => {
    setSubmitResult(null);
  }, [items.length]);

  if (typeof document === 'undefined') return null;

  const totalUnits = getBucketTotalUnits(items);

  const handleConfirmOrder = async () => {
    if (submitting || items.length === 0) return;
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await submitBucketOrderViaWhatsApp(items);
      setSubmitResult(res);
      if (res.status === 'sent') {
        clearShopEnquiryList();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cubeVariants = shouldReduceMotion
    ? CUBE_TRANSITION_VARIANTS.reduced
    : CUBE_TRANSITION_VARIANTS.forward;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="taiton-bucket-cube-stage"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.12 : 0.28, ease: NAV_3D_EASE }}
          style={{
            perspective: `${NAV_3D_PERSPECTIVE_PX}px`,
            pointerEvents: open ? 'auto' : 'none',
          }}
          className={`fixed inset-0 z-[95] bg-[#1D1D1F]/35 ${
            isAndroid ? '' : 'backdrop-blur-sm'
          }`}
        >
          <motion.div
            key="taiton-bucket-cube-face"
            role="dialog"
            aria-modal="true"
            aria-label="TAITON Bucket"
            initial={cubeVariants.initial}
            animate={cubeVariants.animate}
            exit={cubeVariants.exit}
            transition={{ duration: shouldReduceMotion ? 0.12 : 0.34, ease: NAV_3D_EASE }}
            onAnimationStart={() => {
              setCubeSettled(false);
            }}
            onAnimationComplete={() => {
              setCubeSettled(true);
            }}
            style={{
              transformOrigin: 'right center',
              backfaceVisibility: 'hidden',
              willChange: cubeSettled ? 'auto' : 'transform, opacity',
            }}
            className="flex h-full w-full flex-col bg-[#FFFFFF] text-[#1D1D1F] shadow-[-18px_0_48px_rgba(29,29,31,0.16)]"
          >
      <CrystalLiquidBackdrop />

      {/* Header matching Reference 4: Back button + "Bucket" title (no cart icon) */}
      <header
        className={`taiton-safe-header sticky top-0 z-20 border-b border-[#D6D6D6] ${
          isAndroid ? 'bg-[#FFFFFF]/[0.98]' : 'bg-[#FFFFFF]/95 backdrop-blur-xl'
        }`}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="bucket-back-button"
              onClick={onClose}
              aria-label="Back from Bucket"
              className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
            </button>
            <h1 className="font-display text-[20px] font-semibold tracking-tight text-[#1D1D1F]">
              Bucket
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {items.length > 0 && (
              <button
                type="button"
                data-testid="bucket-clear-all-button"
                onClick={() => setConfirmClearOpen(true)}
                aria-label="Clear all items from Bucket"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#FAFAFC] text-[#707070] transition-colors hover:border-[#FF3B30]/40 hover:bg-[#FFF2F1] hover:text-[#FF3B30] active:scale-90"
              >
                <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
              </button>
            )}
            <span
              data-testid="bucket-item-count"
              className="inline-flex items-center gap-1 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-2.5 py-0.5 font-sans text-[8.5px] font-semibold uppercase tracking-[0.1em] text-[#1D1D1F]"
            >
              <span className="h-1 w-1 rounded-full bg-[#0066CC]" aria-hidden="true" />
              {items.length} {items.length === 1 ? 'Item' : 'Items'}
            </span>
          </div>
        </div>
      </header>

      {/* Scrollable Bucket Items — exact 2px vertical spacing below Bucket header */}
      <div ref={bucketScrollerRef} className="relative z-10 flex-1 overflow-y-auto px-4 pb-6 pt-[2px]">
        <div ref={bucketDeckHostRef} className="taiton-bucket-list mx-auto max-w-2xl space-y-2.5">
          {items.length === 0 ? (
            <div className="taiton-bronze-showcase mt-6 !rounded-[28px] p-8 text-center">
              <p className="font-display text-base font-medium text-[#1D1D1F]">
                Your Bucket is empty
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#707070]">
                Open any TAITON product, select a finish, and tap &ldquo;Add to Bucket&rdquo; to
                build your specification order.
              </p>
            </div>
          ) : (
            items.map((entry: ShopEnquiryItem, idx: number) => (
              <BucketItemCard
                key={entry.key}
                entry={entry}
                index={idx}
                onOpenProductItem={handleOpenProductItem}
              />
            ))
          )}
        </div>
      </div>

      {/* Bottom Summary & Confirm Card */}
      <footer
        data-testid="bucket-confirm-footer"
        className={`relative z-20 rounded-t-[28px] border-t border-[#D6D6D6] px-4 pt-3.5 shadow-[0_-10px_28px_-14px_rgba(29,29,31,0.12)] ${
          isAndroid ? 'bg-[#FFFFFF]/[0.98]' : 'bg-[#FFFFFF]/95 backdrop-blur-xl'
        }`}
        style={{
          paddingBottom: isAndroid
            ? 'calc(max(1rem, var(--cap-safe-bottom, 0px)) + 5px)'
            : 'max(1rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center justify-between px-1 text-[13px]">
            <span className="font-medium text-[#707070]">
              Selected Items ({items.length})
            </span>
            <span className="font-semibold text-[#1D1D1F]">
              Total Qty : <span className="font-sans text-[#0071E3]">{totalUnits}</span>
            </span>
          </div>

          {submitResult && (
            <div
              role="status"
              aria-live="polite"
              data-testid={submitResult.status === 'sent' ? 'bucket-confirm-status' : 'bucket-pending-status'}
              className={`mb-3 flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-[11.5px] leading-snug ${
                submitResult.status === 'sent'
                  ? 'border-[#0066CC]/30 bg-[#0066CC]/[0.06] text-[#1D1D1F]'
                  : 'border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F]'
              }`}
            >
              {submitResult.status === 'sent' ? (
                <TaitonSuccessCheckmark size="sm" title="" testId="bucket-success-animation" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#0066CC]" />
              )}
              <span>{submitResult.message}</span>
            </div>
          )}

          <TruckSlideConfirmSlider
            label="Slide to Confirm"
            confirmingLabel="Confirming..."
            disabled={items.length === 0}
            submitting={submitting}
            resetKey={`${open ? 'open' : 'closed'}-${items.length === 0 ? 'empty' : 'ready'}`}
            onConfirm={() => handleConfirmOrder()}
            transparentHandle
            testId="bucket-slide-confirm"
          />
        </div>
      </footer>

      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bucket-clear-title"
          data-testid="bucket-clear-confirm-dialog"
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#1D1D1F]/40 px-5 backdrop-blur-xs"
          onClick={() => setConfirmClearOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-[24px] border border-[#D6D6D6] bg-[#FFFFFF] p-5 text-center shadow-[0_24px_48px_-12px_rgba(29,29,31,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF2F1] text-[#FF3B30]">
              <Trash2 className="h-5 w-5 stroke-[2]" />
            </div>
            <h2
              id="bucket-clear-title"
              className="mt-3 font-sans text-[16px] font-bold tracking-tight text-[#1D1D1F]"
            >
              Clear all items?
            </h2>
            <p className="mt-1.5 font-sans text-[12.5px] leading-relaxed text-[#707070]">
              This will remove all {items.length} {items.length === 1 ? 'item' : 'items'} from your
              Bucket.
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                data-testid="bucket-clear-cancel"
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-4 py-2 font-sans text-[12.5px] font-semibold text-[#1D1D1F] transition-transform active:scale-95"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="bucket-clear-confirm"
                onClick={() => {
                  clearShopEnquiryList();
                  setConfirmClearOpen(false);
                }}
                className="flex-1 rounded-full bg-[#FF3B30] px-4 py-2 font-sans text-[12.5px] font-semibold text-[#FFFFFF] transition-transform active:scale-95"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
