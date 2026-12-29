import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Minus, Plus, AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { isNativeAndroid } from '../native/capacitorBridge';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
import taitonAceConfirmImg from '../assets/taiton-ace-confirm.png';
import {
  decrementBucketItemByKey,
  getBucketTotalUnits,
  removeShopEnquiryItem,
  type ShopEnquiryItem,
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
import { TruckSlideConfirmSlider } from './TruckSlideConfirmSlider';

let bucketConfirmImgWarmed = false;

export function warmBucketAssets(): void {
  if (bucketConfirmImgWarmed || typeof window === 'undefined') return;
  bucketConfirmImgWarmed = true;
  const img = new window.Image();
  img.decoding = 'async';
  img.src = taitonAceConfirmImg;
  void img.decode?.().catch(() => {});
}

interface BucketScreenProps {
  open: boolean;
  onClose: () => void;
  onOpenProduct?: (productId: string) => void;
}

function formatQuantity(qty: number): string {
  const safe = Math.max(1, Math.floor(qty));
  return safe < 10 ? `0${safe}` : String(safe);
}

export function BucketScreen({ open, onClose, onOpenProduct }: BucketScreenProps) {
  const isAndroid = useMemo(() => isNativeAndroid(), []);
  const items = useShopEnquiryList();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<WhatsAppOrderSubmissionResult | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const bucketScrollerRef = useRef<HTMLDivElement | null>(null);
  const bucketDeckHostRef = useRef<HTMLDivElement | null>(null);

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
      setConfirmClearOpen(false);
      return;
    }
    const onAndroidBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAndroid && e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('taiton:android-back', onAndroidBack, { capture: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('taiton:android-back', onAndroidBack, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, isAndroid]);

  useEffect(() => {
    setSubmitResult(null);
  }, [items.length]);

  if (!open || typeof document === 'undefined') return null;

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="TAITON Bucket"
      style={{ contain: 'layout style', transform: 'translateZ(0)' }}
      className="fixed inset-0 z-[95] flex flex-col bg-[#F5FAFF] text-[#172B3A]"
    >
      <CrystalLiquidBackdrop />

      {/* Header matching Reference 4: Back button + "Bucket" title (no cart icon) */}
      <header className="taiton-safe-header sticky top-0 z-20 border-b border-[#D5E8F5]/85 bg-[#FFFFFF]/[0.92] backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="bucket-back-button"
              onClick={onClose}
              aria-label="Back from Bucket"
              className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#14367D] transition-transform active:scale-90"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
            </button>
            <h1 className="font-display text-[20px] font-semibold tracking-tight text-[#172B3A]">
              Bucket
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                data-testid="bucket-clear-all-button"
                onClick={() => setConfirmClearOpen(true)}
                aria-label="Clear all items from Bucket"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#476277] transition-colors hover:border-[#FF3B30]/40 hover:bg-[#FFF2F1] hover:text-[#FF3B30] active:scale-90"
              >
                <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
              </button>
            )}
            <span
              data-testid="bucket-item-count"
              className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#476277]"
            >
              {items.length} {items.length === 1 ? 'Item' : 'Items'}
            </span>
          </div>
        </div>
      </header>

      {/* Scrollable Bucket Items */}
      <div ref={bucketScrollerRef} className="relative z-10 flex-1 overflow-y-auto px-4 pb-6 pt-3">
        <div ref={bucketDeckHostRef} className="mx-auto max-w-2xl space-y-2.5">
          {items.length === 0 ? (
            <div className="taiton-crystal-card mt-6 !rounded-[24px] p-8 text-center">
              <p className="font-display text-base font-medium text-[#172B3A]">
                Your Bucket is empty
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#476277]">
                Open any TAITON product, select a finish, and tap &ldquo;Add to Bucket&rdquo; to
                build your specification order.
              </p>
            </div>
          ) : (
            items.map((entry: ShopEnquiryItem, idx: number) => {
              const displayCode = entry.productCode || entry.title;
              const finishFilter = getFinishVisualFilter(entry.finishId, entry.finishCode, false);

              return (
                <VerticalScrollCard key={entry.key} index={idx}>
                  <div className="flex w-full items-center gap-2">
                  <article
                    data-bucket-key={entry.key}
                    className="taiton-crystal-card flex min-w-0 flex-1 items-center justify-between gap-3 !rounded-[20px] p-2.5 pr-3"
                  >
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenProduct) {
                        onClose();
                        onOpenProduct(entry.productId);
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[14px] border border-[#D5E8F5] bg-[#FFFFFF]">
                      <img
                        src={entry.image || SAFE_FALLBACK_PLACEHOLDER}
                        alt={displayCode}
                        loading="lazy"
                        draggable={false}
                        style={finishFilter ? { filter: finishFilter } : undefined}
                        onError={(e) => {
                          if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                            e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                          }
                        }}
                        className="h-full w-full object-contain p-1"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[14px] font-semibold leading-snug text-[#172B3A]">
                        {displayCode}
                      </p>
                      {entry.productName && entry.productName !== displayCode && (
                        <p className="truncate text-[11px] text-[#476277]">{entry.productName}</p>
                      )}
                      <p className="mt-0.5 truncate font-mono text-[10.5px] font-medium text-[#14367D]">
                        {entry.finishName || entry.categoryName}
                        {entry.finishCode ? ` (${entry.finishCode})` : ''}
                      </p>
                    </div>
                  </button>

                  {/* Quantity Controls matching Reference 4: - 01 + */}
                  <div
                    role="group"
                    aria-label={`Quantity for ${displayCode}${entry.finishName ? ` ${entry.finishName}` : ''}`}
                    className="flex shrink-0 items-center gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => decrementBucketItemByKey(entry.key)}
                      aria-label={`Decrease quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] transition-transform active:scale-90"
                    >
                      <Minus className="h-3.5 w-3.5 stroke-[2.4]" />
                    </button>

                    <span
                      data-testid="bucket-item-qty"
                      className="min-w-[22px] text-center font-mono text-[12px] font-bold tabular-nums text-[#172B3A]"
                    >
                      {formatQuantity(entry.quantity)}
                    </span>

                    <button
                      type="button"
                      onClick={() => updateBucketQuantityByKey(entry.key, entry.quantity + 1)}
                      aria-label={`Increase quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] transition-transform active:scale-90"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.4]" />
                    </button>
                  </div>
                  </article>

                  <button
                    type="button"
                    data-testid="bucket-item-delete"
                    onClick={() => removeShopEnquiryItem(entry.key)}
                    aria-label={`Remove ${displayCode} from bucket`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#476277] shadow-sm transition-colors hover:border-[#FF3B30]/40 hover:bg-[#FFF2F1] hover:text-[#FF3B30] active:scale-90"
                  >
                    <Trash2 className="h-4 w-4 stroke-[2]" />
                  </button>
                  </div>
                </VerticalScrollCard>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Summary & Confirm Card matching Reference 4 + Reference 5 Tata Ace */}
      <footer
        data-testid="bucket-confirm-footer"
        className="relative z-20 rounded-t-[28px] border-t border-[#D5E8F5] bg-[#FFFFFF]/[0.96] px-4 pt-3.5 shadow-[0_-14px_34px_-16px_rgba(20,54,125,0.22)] backdrop-blur-xl"
        style={{
          paddingBottom: isAndroid
            ? 'calc(max(1rem, var(--cap-safe-bottom, 0px)) + 5px)'
            : 'max(1rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center justify-between px-1 text-[13px]">
            <span className="font-medium text-[#476277]">
              Selected Items ({items.length})
            </span>
            <span className="font-semibold text-[#172B3A]">
              Total Qty : <span className="font-mono text-[#14367D]">{totalUnits}</span>
            </span>
          </div>

          {submitResult && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[11.5px] leading-snug ${
                submitResult.status === 'sent'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50/95 text-[#78350F]'
              }`}
            >
              {submitResult.status === 'sent' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>{submitResult.message}</span>
            </div>
          )}

          <TruckSlideConfirmSlider
            label="Slide to Confirm"
            confirmingLabel="Confirming..."
            disabled={items.length === 0}
            submitting={submitting}
            resetKey={`${open ? 'open' : 'closed'}-${items.length}`}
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
          aria-labelledby="web-bucket-clear-title"
          data-testid="bucket-clear-confirm-dialog"
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#172B3A]/40 px-5 backdrop-blur-sm"
          onClick={() => setConfirmClearOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-[24px] border border-[#D5E8F5] bg-[#FFFFFF] p-5 text-center shadow-[0_24px_48px_-12px_rgba(20,54,125,0.25)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF2F1] text-[#FF3B30]">
              <Trash2 className="h-5 w-5 stroke-[2]" />
            </div>
            <h2
              id="web-bucket-clear-title"
              className="mt-3 font-display text-[16px] font-bold tracking-tight text-[#172B3A]"
            >
              Clear all items?
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#476277]">
              This will remove all {items.length} {items.length === 1 ? 'item' : 'items'} from your
              Bucket.
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                data-testid="bucket-clear-cancel"
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 rounded-full border border-[#D5E8F5] bg-[#F5FAFF] px-4 py-2 text-[12.5px] font-semibold text-[#172B3A] transition-transform active:scale-95"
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
                className="flex-1 rounded-full bg-[#FF3B30] px-4 py-2 text-[12.5px] font-semibold text-[#FFFFFF] transition-transform active:scale-95"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
