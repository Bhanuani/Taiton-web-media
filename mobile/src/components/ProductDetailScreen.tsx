import React, { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useIsPresent, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Heart,
  Minus,
  Plus,
  Send,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  getCatalogueProductSummary,
  sanitizeCatalogueAvailability,
} from '../data/productCatalogueSummaries';
import taitonAcePickupImg from '../assets/taiton-ace-pickup.png';
const LazyBucketScreen = lazy(() =>
  import('./BucketScreen').then((m) => ({ default: m.BucketScreen })),
);
import { remoteCatalogClient } from '../services/api/remoteCatalogClient';
import { isNativeAndroid } from '../native/capacitorBridge';
import { QuotationSubmitButton, type QuotationAnimationPhase } from './QuotationSubmitButton';
import { TruckSlideConfirmSlider } from './TruckSlideConfirmSlider';
import { TaitonOrbitLoader, TaitonSuccessCheckmark } from './TaitonMotionFeedback';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { ProductHardwareVisual } from './perf/ProductHardwareVisual';
import { useStudioCutout } from '../utils/studioCutoutCache';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
import { InstagramHeartOverlay, useDoubleTapLike } from './InstagramLikeInteraction';
import type {
  CategoryRecord,
  ProductFinishRecord,
  ProductRecord,
} from '../domain/catalogModels';
import {
  decrementBucketItemByKey,
  getBucketQuantity,
  getBucketTotalUnits,
  incrementBucketItem,
  makeEnquiryKey,
  removeShopEnquiryItem,
  setBucketItemQuantity,
  type ShopEnquiryItem,
  updateBucketQuantityByKey,
  useShopEnquiryList,
} from '../data/shopEnquiryStore';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import {
  getFinishVisualFilter,
  resolveProductFinishThumbRawUrl,
} from '../utils/finishVisualFilter';
import { recordRecentlyViewedProduct } from '../data/recentlyViewedStore';
import {
  buildCatalogueFinishesForProduct,
  getCataloguePricingEntry,
  resolveCataloguePriceDisplay,
} from '../data/productPricingCatalogue';
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import {
  createVelocityTracker,
  getActiveGestureAxis,
  setActiveGestureAxis,
} from '../utils/smoothScrollMotion';
import { shareProductOrCopyLink, useShareFeedback } from '../utils/shareProductLink';

export interface OriginRectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ProductDetailScreenProps {
  product: ProductRecord;
  category: CategoryRecord | null;
  isFavorite: boolean;
  favoriteIds?: string[];
  onToggleFavorite: (productId: string, event?: React.MouseEvent) => void;
  onSelectProduct?: (product: ProductRecord, originRect?: OriginRectSnapshot | null) => void;
  onOpenBucket?: () => void;
  isActive?: boolean;
  onBack: () => void;
}

interface QuotationSheetModalProps {
  open: boolean;
  onClose: () => void;
  productId: string;
  displayCode: string;
  categoryName: string;
  activeFinishName: string;
}

const QuotationSheetModal = memo(function QuotationSheetModal({
  open,
  onClose,
  productId,
  displayCode,
  categoryName,
  activeFinishName,
}: QuotationSheetModalProps) {
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [quoteAnimPhase, setQuoteAnimPhase] = useState<QuotationAnimationPhase>('idle');
  const [quoteStudio, setQuoteStudio] = useState('');
  const [quoteCustomerError, setQuoteCustomerError] = useState('');
  const [quoteMobile, setQuoteMobile] = useState('');
  const [quoteMobileError, setQuoteMobileError] = useState('');
  const [quoteQuantity, setQuoteQuantity] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteWhatsAppUrl, setQuoteWhatsAppUrl] = useState('');
  const [quoteWhatsAppText, setQuoteWhatsAppText] = useState('');
  const [quoteCloudNotice, setQuoteCloudNotice] = useState('');
  const [quoteCopied, setQuoteCopied] = useState(false);
  const [quoteInputFocused, setQuoteInputFocused] = useState(false);
  const [quoteViewportHeight, setQuoteViewportHeight] = useState<number | null>(null);

  const quoteAnimTimersRef = useRef<number[]>([]);
  const quoteBaselineHeightRef = useRef<number>(0);

  const clearQuoteTimers = useCallback(() => {
    quoteAnimTimersRef.current.forEach((id) => window.clearTimeout(id));
    quoteAnimTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearQuoteTimers();
    };
  }, [clearQuoteTimers]);

  useEffect(() => {
    clearQuoteTimers();
    setQuoteAnimPhase('idle');
    setQuoteSubmitted(false);
    setQuoteCustomerError('');
    setQuoteMobileError('');
  }, [open, productId, activeFinishName, clearQuoteTimers]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') {
      setQuoteInputFocused(false);
      setQuoteViewportHeight(null);
      return;
    }
    const vv = window.visualViewport;
    const syncViewport = () => {
      const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
      quoteBaselineHeightRef.current = Math.max(quoteBaselineHeightRef.current, h);
      setQuoteViewportHeight(h);
    };
    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    window.addEventListener('resize', syncViewport, { passive: true });
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onBackEvent = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isNativeAndroid() && e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('taiton:android-back', onBackEvent, { capture: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('taiton:android-back', onBackEvent, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const validateQuotationFields = (): boolean => {
    if (quoteAnimPhase !== 'idle') return false;

    const trimmedName = quoteStudio.trim();
    const digitsOnly = quoteMobile.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setQuoteCustomerError('Please enter Customer Name (minimum 2 characters).');
      return false;
    }
    setQuoteCustomerError('');

    if (digitsOnly.length !== 10) {
      setQuoteMobileError('Mobile Number must be exactly 10 numeric digits.');
      return false;
    }
    setQuoteMobileError('');
    return true;
  };

  const executeSubmitQuotation = () => {
    if (!validateQuotationFields()) return;

    const trimmedName = quoteStudio.trim();
    const digitsOnly = quoteMobile.replace(/\D/g, '');

    const finishLabel = activeFinishName || 'Standard';
    const quantityTimeline = quoteQuantity.trim() || 'Not specified';
    const notesText = quoteNotes.trim() || 'None';
    const clientRequestId = `qt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    const structuredMessage = [
      '*TAITON Architectural Hardware — Quotation Request*',
      `Customer Name: ${trimmedName}`,
      `Customer Mobile Number: +91${digitsOnly}`,
      `Product Code: ${displayCode}`,
      `Product Category: ${categoryName}`,
      `Selected Finish: ${finishLabel}`,
      `Estimated Quantity / Project Timeline: ${quantityTimeline}`,
      `Additional Project Notes: ${notesText}`,
    ].join('\n');

    const waUrl = `https://wa.me/919177734775?text=${encodeURIComponent(structuredMessage)}`;
    setQuoteWhatsAppText(structuredMessage);
    setQuoteWhatsAppUrl(waUrl);
    setQuoteCopied(false);
    setQuoteCloudNotice('Automated WhatsApp Cloud API integration is awaiting configuration.');

    try {
      const storageKey = 'taiton_quotation_requests_v1';
      const existing = JSON.parse(window.localStorage.getItem(storageKey) || '[]') as unknown[];
      existing.unshift({
        id: clientRequestId,
        productId,
        productCode: displayCode,
        productTitle: displayCode,
        productCategory: categoryName,
        finishName: finishLabel,
        customerName: trimmedName,
        mobileNumber: digitsOnly,
        quantity: quantityTimeline,
        notes: notesText,
        createdAt: Date.now(),
      });
      window.localStorage.setItem(storageKey, JSON.stringify(existing.slice(0, 50)));
    } catch {
      // Non-fatal
    }

    if (remoteCatalogClient.isConfigured()) {
      void remoteCatalogClient
        .submitQuotation({
          clientRequestId,
          customerName: trimmedName,
          customerMobile: digitsOnly,
          productId,
          productName: displayCode,
          productCode: displayCode,
          productCategory: categoryName,
          selectedFinish: finishLabel,
          estimatedQuantity: quantityTimeline,
          additionalNotes: notesText,
          source: isNativeAndroid() ? 'android' : 'web',
        })
        .then((res) => {
          if (res?.whatsapp?.message) {
            setQuoteCloudNotice(res.whatsapp.message);
          }
        })
        .catch(() => {
          // Offline / disconnected fallback already sets awaiting notice
        });
    }

    clearQuoteTimers();
    setQuoteAnimPhase('launching');
    quoteAnimTimersRef.current.push(
      window.setTimeout(() => setQuoteAnimPhase('morphing'), 280),
      window.setTimeout(() => setQuoteAnimPhase('checked'), 720),
      window.setTimeout(() => setQuoteAnimPhase('settled'), 1080),
      window.setTimeout(() => {
        setQuoteSubmitted(true);
        setQuoteAnimPhase('idle');
        try {
          window.open(waUrl, '_blank', 'noopener,noreferrer');
        } catch {
          // Handled gracefully with explicit button inside confirmation card
        }
      }, 1520),
    );
  };

  const baselineH =
    quoteBaselineHeightRef.current ||
    (typeof window !== 'undefined' ? window.innerHeight : 800);
  const isAndroid = isNativeAndroid();
  const isQuoteKeyboardOpen =
    quoteInputFocused ||
    (quoteViewportHeight !== null && quoteViewportHeight < baselineH * 0.78);
  const sheetBottomReserve = isQuoteKeyboardOpen
    ? 'max(0.5rem, env(safe-area-inset-bottom, 0px))'
    : isAndroid
      ? 'calc(66px + max(0.35rem, var(--cap-safe-bottom, 0px)))'
      : 'max(0.75rem, env(safe-area-inset-bottom, 0px))';
  const sheetMaxHeight = quoteViewportHeight
    ? `${Math.max(240, quoteViewportHeight - (isQuoteKeyboardOpen ? 16 : isAndroid ? 96 : 32))}px`
    : isQuoteKeyboardOpen
      ? 'calc(100dvh - 16px)'
      : isAndroid
        ? 'calc(100dvh - 88px - max(0.35rem, var(--cap-safe-bottom, 0px)))'
        : 'calc(100dvh - 32px)';

  const scrollFieldIntoView = (e: React.FocusEvent<HTMLElement>) => {
    const target = e.currentTarget;
    window.setTimeout(() => {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 120);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Request Product Quotation"
      data-testid="quotation-sheet-overlay"
      onClick={(e) => {
        if (!isAndroid && quoteAnimPhase === 'idle' && e.target === e.currentTarget) {
          onClose();
        }
      }}
      style={{ paddingBottom: sheetBottomReserve, willChange: 'opacity', contain: 'strict' }}
      className="fixed inset-0 z-[95] flex items-end justify-center bg-[#1D1D1F]/35 px-2 pt-3 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div
        data-testid="quotation-sheet-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: sheetMaxHeight, willChange: 'transform, opacity', contain: 'layout style' }}
        className="taiton-bronze-showcase flex w-full max-w-md flex-col overflow-hidden !rounded-[28px] p-5 text-[#1D1D1F] shadow-2xl backdrop-blur-xl sm:!rounded-[32px]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#D6D6D6] pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0066CC]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0066CC]" aria-hidden="true" />
              QUOTATION &amp; SPECIFICATION
            </span>
            <h3 className="mt-1 font-display text-lg font-medium text-[#1D1D1F]">{displayCode}</h3>
            {activeFinishName && (
              <p className="text-xs text-[#707070]">Finish: {activeFinishName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quotation request"
            className="taiton-liquid-control flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {quoteSubmitted ? (
          <div
            data-testid="quotation-confirm-card"
            className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] p-4 text-xs"
          >
            <div className="flex justify-center py-1">
              <TaitonSuccessCheckmark
                title="Quotation Ready!"
                size="md"
                testId="quotation-success-animation"
              />
            </div>
            <p className="text-center font-medium text-[#1D1D1F]">
              Quotation prepared for WhatsApp (+91 91777 34775).
            </p>
            <p className="text-center text-[11px] leading-relaxed text-[#707070]">
              Please review your pre-filled product and contact details in WhatsApp and tap{' '}
              <strong className="font-semibold text-[#0066CC]">Send</strong> manually to complete delivery.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <a
                href={quoteWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="quotation-wa-link"
                className="taiton-bronze-pill-primary flex w-full items-center justify-center gap-2 rounded-full py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-transform active:scale-[0.98]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Open WhatsApp to Review &amp; Send</span>
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="quotation-copy-btn"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      void navigator.clipboard
                        .writeText(quoteWhatsAppText)
                        .then(() => setQuoteCopied(true))
                        .catch(() => {});
                    }
                  }}
                  className="taiton-bronze-pill-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                >
                  {quoteCopied ? <Check className="h-3.5 w-3.5 text-[#0066CC]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{quoteCopied ? 'Copied Details' : 'Copy Details'}</span>
                </button>
                <button
                  type="button"
                  data-testid="quotation-edit-btn"
                  onClick={() => setQuoteSubmitted(false)}
                  className="taiton-bronze-pill-btn inline-flex items-center justify-center rounded-full px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#707070]"
                >
                  Edit
                </button>
              </div>
            </div>
            {quoteCloudNotice && (
              <p className="rounded-xl border border-[#D6D6D6] bg-[#FFFFFF] px-3 py-2 text-[10.5px] leading-snug text-[#707070]">
                {quoteCloudNotice}
              </p>
            )}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              validateQuotationFields();
            }}
            onFocusCapture={() => setQuoteInputFocused(true)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setQuoteInputFocused(false);
              }
            }}
            className="mt-4 flex min-h-0 flex-1 flex-col"
            noValidate
          >
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-0.5">
              <div>
                <input
                  type="text"
                  required
                  value={quoteStudio}
                  onFocus={scrollFieldIntoView}
                  onChange={(e) => {
                    setQuoteStudio(e.target.value);
                    if (quoteCustomerError) setQuoteCustomerError('');
                  }}
                  placeholder="Customer Name"
                  aria-label="Customer Name"
                  className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3.5 py-2.5 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:border-[#0066CC] focus:ring-2 focus:ring-[#0066CC]/20 focus:outline-none"
                />
                {quoteCustomerError && (
                  <p role="alert" className="mt-1 px-1 text-[11px] font-medium text-[#DC2626]">
                    {quoteCustomerError}
                  </p>
                )}
              </div>
              <div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  autoComplete="tel-national"
                  required
                  value={quoteMobile}
                  onFocus={scrollFieldIntoView}
                  onChange={(e) => {
                    const nextDigits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setQuoteMobile(nextDigits);
                    if (quoteMobileError) setQuoteMobileError('');
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData?.getData('text') || '';
                    if (/[^\d]/.test(pasted) || pasted.length > 10) {
                      e.preventDefault();
                      const nextDigits = `${quoteMobile}${pasted}`.replace(/\D/g, '').slice(0, 10);
                      setQuoteMobile(nextDigits);
                      if (quoteMobileError) setQuoteMobileError('');
                    }
                  }}
                  placeholder="Mobile Number"
                  aria-label="Mobile Number"
                  className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3.5 py-2.5 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:border-[#0066CC] focus:ring-2 focus:ring-[#0066CC]/20 focus:outline-none"
                />
                {quoteMobileError && (
                  <p role="alert" className="mt-1 px-1 text-[11px] font-medium text-[#DC2626]">
                    {quoteMobileError}
                  </p>
                )}
              </div>
              <input
                type="text"
                value={quoteQuantity}
                onFocus={scrollFieldIntoView}
                onChange={(e) => setQuoteQuantity(e.target.value)}
                placeholder="Estimated Quantity / Project Timeline"
                aria-label="Estimated Quantity / Project Timeline"
                className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3.5 py-2.5 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:border-[#0066CC] focus:ring-2 focus:ring-[#0066CC]/20 focus:outline-none"
              />
              <textarea
                rows={2}
                value={quoteNotes}
                onFocus={scrollFieldIntoView}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="Finish, glass thickness, or project notes..."
                aria-label="Finish, glass thickness, or project notes"
                className="w-full rounded-xl border border-[#D6D6D6] bg-[#FAFAFC] px-3.5 py-2.5 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:border-[#0066CC] focus:ring-2 focus:ring-[#0066CC]/20 focus:outline-none"
              />
            </div>
            <div className="shrink-0 pt-2.5">
              {quoteAnimPhase === 'idle' ? (
                <TruckSlideConfirmSlider
                  label="Slide to Confirm"
                  confirmingLabel="Confirming..."
                  onBeforeConfirm={validateQuotationFields}
                  onConfirm={executeSubmitQuotation}
                  resetKey={`${open ? 'open' : 'closed'}-${productId}`}
                  testId="quotation-slide-confirm"
                />
              ) : (
                <QuotationSubmitButton
                  phase={quoteAnimPhase}
                  label="Confirm Quotation Request"
                  settledLabel="Ready!"
                />
              )}
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
});

export function ProductDetailScreen({
  product,
  category,
  isFavorite,
  favoriteIds = [],
  onToggleFavorite,
  onSelectProduct,
  onOpenBucket,
  isActive = true,
  onBack,
}: ProductDetailScreenProps) {
  const shouldReduceMotion = useReducedMotion();
  const isAndroid = useMemo(() => isNativeAndroid(), []);
  const isPresent = useIsPresent();
  const { feedback: shareFeedback, showFromOutcome: showShareOutcome } = useShareFeedback();
  const allProducts = useActiveProducts();
  const allCategories = useActiveCategories();
  const enquiryList = useShopEnquiryList();

  const pricingEntry = useMemo(
    () => getCataloguePricingEntry(product.productCode || product.title),
    [product.productCode, product.title],
  );

  const finishes = useMemo<ProductFinishRecord[]>(() => {
    const baseFinishes = product.finishes ?? [];
    if (!pricingEntry || pricingEntry.finishes.length === 0) {
      return baseFinishes;
    }
    const baseImage = product.mediaUrl || product.thumbnail;
    return buildCatalogueFinishesForProduct(pricingEntry, baseImage).map((catFinish) => {
      const existingExact = baseFinishes.find(
        (f) => (f.code ?? '').toUpperCase() === (catFinish.code ?? '').toUpperCase(),
      );
      if (!existingExact) return catFinish;
      const hasDedicatedThumb =
        Boolean(existingExact.thumbnail && !existingExact.thumbnail.startsWith('data:image/svg+xml')) &&
        existingExact.thumbnail !== baseImage;
      const hasDedicatedImage = Boolean(existingExact.image && existingExact.image !== baseImage);
      return {
        ...catFinish,
        thumbnail: hasDedicatedThumb ? existingExact.thumbnail : catFinish.thumbnail,
        image: hasDedicatedImage ? existingExact.image : catFinish.image,
      };
    });
  }, [pricingEntry, product.finishes, product.mediaUrl, product.thumbnail]);

  const [selectedFinishId, setSelectedFinishId] = useState<string>(
    () => finishes[0]?.id ?? '',
  );
  const [selectedVariant, setSelectedVariant] = useState<string>(
    () => pricingEntry?.variants[0] ?? 'Standard',
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [truckPreviewOpen, setTruckPreviewOpen] = useState(false);
  const [localBucketOpen, setLocalBucketOpen] = useState(false);
  const hasOpenedLocalBucketRef = useRef(false);
  if (localBucketOpen) hasOpenedLocalBucketRef.current = true;
  const [truckAnimSeq, setTruckAnimSeq] = useState(0);
  const flyAnimLockUntilRef = useRef(0);
  // Defer below-the-fold sections on Android until the 3D carousel morph finishes
  // (~470ms mount + 520ms settle = ~990ms) or the user scrolls, keeping hero mount lean.
  const [belowFoldReady, setBelowFoldReady] = useState(() => !isAndroid);

  const galleryContainerRef = useRef<HTMLDivElement | null>(null);
  const heroStageAnimRef = useRef<HTMLDivElement | null>(null);
  const heroAnimInitializedRef = useRef(false);
  const detailDeckHostRef = useRef<HTMLDivElement | null>(null);
  const galleryTrackRef = useRef<HTMLDivElement | null>(null);
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const swipeLastX = useRef<number>(0);
  const swipeLockRef = useRef<'pending' | 'horizontal' | 'yield-vertical'>('pending');
  const swipeSourceRef = useRef<'touch' | 'pointer' | null>(null);
  const swipeHandledRef = useRef(false);
  const galleryVelocityRef = useRef(createVelocityTracker());

  useEffect(() => {
    if (!isAndroid) {
      setBelowFoldReady(true);
      return;
    }
    setBelowFoldReady(false);
    let cancelled = false;
    let idleId: number | null = null;
    const revealBelowFold = () => {
      if (cancelled) return;
      setBelowFoldReady(true);
    };
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(revealBelowFold, { timeout: 120 });
      } else {
        revealBelowFold();
      }
    }, 520);
    const onEarlyScroll = () => revealBelowFold();
    window.addEventListener('scroll', onEarlyScroll, { passive: true, once: true });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onEarlyScroll);
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [product.id, isAndroid]);

  useEffect(() => {
    const host = detailDeckHostRef.current;
    if (!host || !belowFoldReady) return;
    return attachVerticalScrollDeck(host, {
      scrollRoot: null,
      maxVelocityOffsetPx: 20,
      maxVelocityScaleDrop: 0.05,
    });
  }, [product.id, belowFoldReady]);

  useEffect(() => {
    if (isActive && product?.id) {
      recordRecentlyViewedProduct(product.id);
    }
  }, [isActive, product?.id]);

  useEffect(() => {
    if (typeof document === 'undefined' || !isActive) return;
    document.documentElement.dataset.taitonDetailOpen = 'true';
    window.dispatchEvent(new CustomEvent('taiton:detail-open-change', { detail: true }));
    return () => {
      delete document.documentElement.dataset.taitonDetailOpen;
      window.dispatchEvent(new CustomEvent('taiton:detail-open-change', { detail: false }));
    };
  }, [isActive]);

  useEffect(() => {
    setSelectedFinishId(finishes[0]?.id ?? '');
    setSelectedVariant(pricingEntry?.variants[0] ?? 'Standard');
    setSlideIndex(0);
    setQuoteModalOpen(false);
  }, [product.id, finishes, pricingEntry]);

  useEffect(() => {
    if (isAndroid || !truckPreviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setTruckPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAndroid, truckPreviewOpen]);

  const handleCloseQuoteModal = useCallback(() => {
    setQuoteModalOpen(false);
  }, []);

  const activeFinish = useMemo(
    () => finishes.find((f) => f.id === selectedFinishId) ?? finishes[0] ?? null,
    [finishes, selectedFinishId],
  );

  const priceDisplay = useMemo(
    () =>
      resolveCataloguePriceDisplay(
        pricingEntry,
        selectedVariant,
        activeFinish?.code ?? null,
      ),
    [pricingEntry, selectedVariant, activeFinish?.code],
  );

  const activeFinishHeroImage = useMemo(() => {
    const raw = activeFinish?.image || product.mediaUrl || product.thumbnail;
    return imageStorageAdapter.resolveImageUrl(raw, SAFE_FALLBACK_PLACEHOLDER);
  }, [activeFinish, product.mediaUrl, product.thumbnail]);

  const gallerySlides = useMemo(() => {
    const baseGallery = (product.images ?? [product.mediaUrl]).map((src) =>
      imageStorageAdapter.resolveImageUrl(src, SAFE_FALLBACK_PLACEHOLDER),
    );
    const dedupedRest = baseGallery.filter((src) => src !== activeFinishHeroImage);
    return [activeFinishHeroImage, ...dedupedRest];
  }, [activeFinishHeroImage, product.images, product.mediaUrl]);

  const safeSlideIndex = Math.min(slideIndex, Math.max(0, gallerySlides.length - 1));
  const currentGallerySrc = gallerySlides[safeSlideIndex] ?? activeFinishHeroImage;
  const heroCutout = useStudioCutout(currentGallerySrc, true);
  const displayCode = product.productCode || product.title;
  const productImageFallback = product.mediaUrl || product.thumbnail;

  useEffect(() => {
    const stageEl = heroStageAnimRef.current;
    if (!heroAnimInitializedRef.current) {
      heroAnimInitializedRef.current = true;
      return;
    }
    if (!stageEl || shouldReduceMotion || typeof stageEl.animate !== 'function') return;
    const anim = stageEl.animate(
      [
        { opacity: 0.78, transform: 'translate3d(0, 6px, 0) scale(0.965)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => anim.cancel();
  }, [selectedFinishId, safeSlideIndex, shouldReduceMotion]);

  const activeFinishFilter = useMemo(() => {
    if (!activeFinish) return undefined;
    const { hasDedicatedImage } = resolveProductFinishThumbRawUrl(
      activeFinish,
      productImageFallback,
    );
    return getFinishVisualFilter(activeFinish.id, activeFinish.code, hasDedicatedImage);
  }, [activeFinish, productImageFallback]);

  const heroShouldApplyFinishFilter =
    safeSlideIndex === 0 && currentGallerySrc === activeFinishHeroImage;

  // Preload only adjacent slides (prev + next) so swipe feels instant without decoding all slides at once
  useEffect(() => {
    if (typeof window === 'undefined' || gallerySlides.length <= 1) return;
    const prevIdx = (safeSlideIndex - 1 + gallerySlides.length) % gallerySlides.length;
    const nextIdx = (safeSlideIndex + 1) % gallerySlides.length;
    [prevIdx, nextIdx].forEach((idx) => {
      const src = gallerySlides[idx];
      if (src && src !== currentGallerySrc) {
        const preloader = new window.Image();
        preloader.decoding = 'async';
        preloader.src = src;
      }
    });
  }, [gallerySlides, safeSlideIndex, currentGallerySrc]);

  const goPrevSlide = () => {
    if (gallerySlides.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + gallerySlides.length) % gallerySlides.length);
  };

  const goNextSlide = () => {
    if (gallerySlides.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % gallerySlides.length);
  };

  const handleSelectFinish = (finish: ProductFinishRecord) => {
    setSelectedFinishId(finish.id);
    setSlideIndex(0);
    if (typeof window !== 'undefined' && galleryContainerRef.current) {
      const rect = galleryContainerRef.current.getBoundingClientRect();
      let safeTopPx = 0;
      if (isAndroid) {
        const rawSafe = getComputedStyle(document.documentElement)
          .getPropertyValue('--cap-safe-top')
          .trim();
        const parsed = Number.parseFloat(rawSafe);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed < 100) {
          safeTopPx = parsed;
        }
      }
      // Keep the Hero box (and its top-right Share icon) comfortably below Android's fixed top-right Bucket button
      const topClearance = isAndroid ? safeTopPx + 52 : 68;
      const targetTop = Math.max(0, window.scrollY + rect.top - topClearance);
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  };

  const resetTrackTransform = (animateBack: boolean) => {
    const track = galleryTrackRef.current;
    if (!track) return;
    track.style.transition = animateBack
      ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'none';
    track.style.transform = 'translate3d(0px, 0, 0)';
  };

  const beginGalleryGesture = (x: number, y: number, source: 'touch' | 'pointer') => {
    swipeSourceRef.current = source;
    swipeHandledRef.current = false;
    swipeLockRef.current = 'pending';
    swipeStartX.current = x;
    swipeStartY.current = y;
    swipeLastX.current = x;
    galleryVelocityRef.current.reset();
    resetTrackTransform(false);
  };

  const moveGalleryGesture = (x: number, y: number, preventDefaultFn?: () => void) => {
    if (swipeStartX.current === null || swipeStartY.current === null || swipeHandledRef.current) {
      return;
    }
    if (getActiveGestureAxis() === 'vertical') {
      swipeLockRef.current = 'yield-vertical';
      resetTrackTransform(true);
      return;
    }
    const dx = x - swipeStartX.current;
    const dy = y - swipeStartY.current;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (swipeLockRef.current === 'pending') {
      if (absX < 7 && absY < 7) return;
      if (absY >= absX * 1.05) {
        swipeLockRef.current = 'yield-vertical';
        return;
      }
      if (absX >= absY * 1.18 && gallerySlides.length > 1) {
        swipeLockRef.current = 'horizontal';
        setActiveGestureAxis('horizontal');
      } else {
        return;
      }
    }

    if (swipeLockRef.current !== 'horizontal') return;
    preventDefaultFn?.();

    const frameDx = x - swipeLastX.current;
    swipeLastX.current = x;
    galleryVelocityRef.current.push(frameDx);

    if (galleryTrackRef.current) {
      galleryTrackRef.current.style.transition = 'none';
      const clamped = Math.max(-180, Math.min(180, dx * 0.78));
      galleryTrackRef.current.style.transform = `translate3d(${clamped.toFixed(1)}px, 0, 0)`;
    }
  };

  const suppressHeroTapUntilRef = useRef(0);
  const { burst: heroLikeBurst, handlePointerDownGuard: handleHeroPointerDownGuard, handleTapInteraction: handleHeroTap } =
    useDoubleTapLike({
      productId: product.id,
      isFavorite,
      onToggleFavorite,
    });

  const finishSwipeGesture = (endX: number, endY: number) => {
    if (swipeStartX.current === null || swipeStartY.current === null || swipeHandledRef.current) {
      resetTrackTransform(true);
      return;
    }
    const dx = endX - swipeStartX.current;
    const dy = endY - swipeStartY.current;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      suppressHeroTapUntilRef.current =
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 320;
    }
    const v = galleryVelocityRef.current.getVelocityPxPerMs();
    const wasHorizontal = swipeLockRef.current === 'horizontal';

    if (getActiveGestureAxis() === 'horizontal') {
      setActiveGestureAxis(null);
    }

    if (
      wasHorizontal &&
      gallerySlides.length > 1 &&
      ((Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.1) || Math.abs(v) > 0.34)
    ) {
      swipeHandledRef.current = true;
      swipeStartX.current = null;
      swipeStartY.current = null;
      resetTrackTransform(false);
      if (dx < 0 || v < -0.34) {
        goNextSlide();
      } else {
        goPrevSlide();
      }
    } else {
      resetTrackTransform(true);
    }
    swipeLockRef.current = 'pending';
  };

  const handleGalleryTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    beginGalleryGesture(touch.clientX, touch.clientY, 'touch');
  };

  const handleGalleryTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeSourceRef.current !== 'touch' || e.touches.length !== 1) return;
    const touch = e.touches[0];
    moveGalleryGesture(touch.clientX, touch.clientY);
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeSourceRef.current === 'touch' && e.changedTouches.length > 0) {
      const touch = e.changedTouches[0];
      finishSwipeGesture(touch.clientX, touch.clientY);
    } else {
      resetTrackTransform(true);
    }
    swipeStartX.current = null;
    swipeStartY.current = null;
    swipeSourceRef.current = null;
  };

  const handleGalleryPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    beginGalleryGesture(e.clientX, e.clientY, 'pointer');
  };

  const handleGalleryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || swipeSourceRef.current !== 'pointer') return;
    moveGalleryGesture(e.clientX, e.clientY);
  };

  const handleGalleryPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || swipeSourceRef.current !== 'pointer') return;
    finishSwipeGesture(e.clientX, e.clientY);
    swipeStartX.current = null;
    swipeStartY.current = null;
    swipeSourceRef.current = null;
  };

  const handleShareProduct = async () => {
    const outcome = await shareProductOrCopyLink({
      productId: product.id,
      title: displayCode,
      categoryId: product.categoryId,
      categoryName: category?.name ?? null,
      finishName: activeFinish?.name ?? null,
    });
    showShareOutcome(outcome);
  };

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    allCategories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [allCategories]);

  const relatedProducts = useMemo(() => {
    if (!belowFoldReady) return [];
    const sameCategory: ProductRecord[] = [];
    const otherCategories: ProductRecord[] = [];
    for (let i = 0; i < allProducts.length; i += 1) {
      const item = allProducts[i];
      if (item.id === product.id) continue;
      if (item.categoryId === product.categoryId) {
        sameCategory.push(item);
        if (sameCategory.length >= 8) break;
      } else if (otherCategories.length < 8) {
        otherCategories.push(item);
      }
    }
    if (sameCategory.length >= 8) return sameCategory;
    return [...sameCategory, ...otherCategories].slice(0, 8);
  }, [allProducts, product.id, product.categoryId, belowFoldReady]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const enquiryKey = makeEnquiryKey(product.id, activeFinish?.id);
  const bucketQuantity = getBucketQuantity(enquiryList, product.id, activeFinish?.id);
  const totalBucketUnits = getBucketTotalUnits(enquiryList);

  const bucketInput = {
    productId: product.id,
    productCode: displayCode,
    title: displayCode,
    productName: product.title !== displayCode ? product.title : undefined,
    categoryName: category?.name ?? 'TAITON Hardware',
    finishId: activeFinish?.id,
    finishName: activeFinish?.name,
    finishCode: activeFinish?.code,
    image: activeFinishHeroImage,
  };

  const handleOpenBucketScreen = () => {
    setTruckPreviewOpen(false);
    if (onOpenBucket) {
      onOpenBucket();
    } else {
      setLocalBucketOpen(true);
    }
  };

  const triggerBucketFlyFeedback = () => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < flyAnimLockUntilRef.current) return;
    flyAnimLockUntilRef.current = now + 500;
    setTruckAnimSeq((seq) => seq + 1);
  };

  const handleAddFirstToBucket = () => {
    setBucketItemQuantity(bucketInput, 1);
    triggerBucketFlyFeedback();
  };

  const handleIncrementBucket = () => {
    incrementBucketItem(bucketInput);
    triggerBucketFlyFeedback();
  };

  const handleDecrementBucket = () => {
    decrementBucketItemByKey(enquiryKey);
  };

  useEffect(() => {
    if (!truckPreviewOpen) return;
    const onBackEvent = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setTruckPreviewOpen(false);
    };
    window.addEventListener('taiton:android-back', onBackEvent, { capture: true });
    return () => window.removeEventListener('taiton:android-back', onBackEvent, { capture: true });
  }, [truckPreviewOpen]);

  const rawAvailabilityLabel = sanitizeCatalogueAvailability(product.availabilityLabel);
  const catalogueSummary = useMemo(() => {
    if (product.isPlaceholder) return null;
    const mapped = getCatalogueProductSummary(product.productCode || product.title);
    if (mapped) return mapped;
    const desc = (product.description ?? '').trim();
    if (desc) return desc;
    if (rawAvailabilityLabel) return rawAvailabilityLabel;
    return product.availability === 'in_stock'
      ? 'In Stock'
      : product.availability === 'made_to_order'
        ? 'Made to Order'
        : product.availability === 'unavailable'
          ? 'Unavailable'
          : null;
  }, [
    product.isPlaceholder,
    product.productCode,
    product.title,
    product.description,
    product.availability,
    rawAvailabilityLabel,
  ]);

  return (
    <div
      data-category-theme={product.categoryId}
      className={`relative min-h-screen w-full [overflow-x:clip] bg-transparent text-[#1D1D1F] ${
        isAndroid ? 'pb-36' : 'pb-24'
      }`}
    >
      <CrystalLiquidBackdrop
        categoryId={product.categoryId}
        ambientImageSrc={currentGallerySrc}
        ambientFilter={heroShouldApplyFinishFilter ? activeFinishFilter : undefined}
      />

      <div className="taiton-safe-header relative z-10 mx-auto max-w-3xl">
      {!isAndroid && (
        <div
          className="sticky top-0 z-40 flex items-center justify-between px-3.5 py-2.5 sm:px-6"
          style={{ paddingTop: 'max(0.625rem, env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            data-testid="detail-back-button"
            onClick={onBack}
            aria-label="Back to products"
            className="taiton-liquid-control flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform active:scale-90 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="detail-share-button"
              onClick={() => void handleShareProduct()}
              aria-label="Share product"
              className="taiton-liquid-control flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform active:scale-90 sm:h-10 sm:w-10"
            >
              <Share2 className="h-4 w-4 text-[#1D1D1F]" />
            </button>
            <button
              type="button"
              data-testid="detail-favorite-button"
              onClick={(e) => onToggleFavorite(product.id, e)}
              aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
              aria-pressed={isFavorite}
              className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-all active:scale-90 sm:h-10 sm:w-10 ${
                isFavorite
                  ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                  : 'taiton-liquid-control text-[#1D1D1F]'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#1D1D1F]'}`}
              />
            </button>
            <button
              type="button"
              data-testid="detail-bucket-button"
              onClick={handleOpenBucketScreen}
              aria-label={`Open Bucket confirmation (${totalBucketUnits} units)`}
              className="taiton-liquid-control relative flex h-9 w-9 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform active:scale-90 sm:h-10 sm:w-10"
            >
              <Briefcase className="h-4 w-4 text-[#1D1D1F]" />
              {totalBucketUnits > 0 && (
                <span
                  data-testid="detail-bucket-badge"
                  className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071E3] px-1 font-mono text-[9px] font-bold tabular-nums text-[#FFFFFF] shadow-sm"
                >
                  {totalBucketUnits}
                </span>
              )}
            </button>
          </div>
        </div>
      )}
      <div ref={detailDeckHostRef} className={isAndroid ? 'px-3.5 pt-2 sm:px-6 sm:pt-5' : 'px-3.5 pt-1 sm:px-6 sm:pt-2'}>
        {/* Balanced top clearance for Android fixed top-right Bucket control */}
        {isAndroid && <div className="mb-2.5 h-11 sm:mb-3" aria-hidden="true" />}

        {/* ====================================================================
            UNIFIED APPLE STUDIO WHITE SHOWCASE CARD
           ==================================================================== */}
        <section
          data-testid="product-detail-info-card"
          className="relative overflow-visible px-3.5 pb-5 pt-2 sm:px-6 sm:pb-6 sm:pt-3"
        >
          {/* Paper Frost glass showcase card offset below product top for clean 3D foreground separation */}
          <div
            aria-hidden="true"
            className="taiton-bronze-showcase pointer-events-none absolute inset-x-0 bottom-0 top-7 z-0 overflow-hidden rounded-[34px] backdrop-blur-md"
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(128deg, rgba(255, 255, 255, 0.85) 0%, rgba(250, 250, 252, 0.25) 45%, rgba(0, 102, 204, 0.03) 100%)',
              }}
            />
          </div>

          {/* Dimensional Floating Hardware Presentation Box */}
          <div
            ref={galleryContainerRef}
            data-testid="product-detail-hero-box"
            data-active-finish-code={activeFinish?.code || ''}
            data-active-finish-filter={
              heroShouldApplyFinishFilter && activeFinishFilter ? activeFinishFilter : ''
            }
            data-active-hero-src={heroCutout.src}
            data-active-hero-has-alpha={String(heroCutout.hasAlpha)}
            onTouchStart={handleGalleryTouchStart}
            onTouchMove={handleGalleryTouchMove}
            onTouchEnd={handleGalleryTouchEnd}
            onTouchCancel={handleGalleryTouchEnd}
            onPointerDown={(e) => {
              handleHeroPointerDownGuard(e);
              handleGalleryPointerDown(e);
            }}
            onPointerMove={handleGalleryPointerMove}
            onPointerUp={handleGalleryPointerUp}
            onPointerCancel={handleGalleryPointerUp}
            onClick={(e) => {
              const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
              if (now < suppressHeroTapUntilRef.current) return;
              handleHeroTap(e);
            }}
            className="relative z-10 mt-0 touch-pan-y select-none overflow-hidden rounded-[26px] px-1 pt-0"
          >
            <InstagramHeartOverlay burst={heroLikeBurst} />
            <div
              ref={galleryTrackRef}
              className="relative aspect-[5/4.9] max-h-[410px] w-full overflow-visible"
            >
              <div
                ref={heroStageAnimRef}
                className="relative flex h-full w-full items-center justify-center"
              >
                <div
                  className="relative flex h-full w-full items-center justify-center p-2 sm:p-4"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(255, 255, 255, 0.85) 0%, rgba(245, 245, 247, 0.35) 55%, rgba(250, 250, 252, 0) 80%)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 left-1/2 h-6 w-3/5 -translate-x-1/2 rounded-full bg-[#1D1D1F]/[0.16] blur-md"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1 left-1/2 h-5 w-4/5 -translate-x-1/2 rounded-full bg-[#1D1D1F]/10 blur-xl"
                  />
                  <div
                    className="relative z-10 flex h-full w-full items-center justify-center"
                    style={
                      heroCutout.hasAlpha
                        ? {
                            filter:
                              'contrast(1.04) brightness(1.01) saturate(1.03) drop-shadow(0 18px 22px rgba(29, 29, 31, 0.18)) drop-shadow(0 4px 10px rgba(29, 29, 31, 0.1))',
                          }
                        : undefined
                    }
                  >
                    <img
                      data-testid="product-detail-hero-img"
                      src={heroCutout.src}
                      alt={`${displayCode}${activeFinish ? ` — ${activeFinish.name}` : ''}`}
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      style={{
                        ...(heroCutout.hasAlpha
                          ? {}
                          : {
                              mixBlendMode: 'multiply',
                              WebkitMaskImage:
                                'radial-gradient(ellipse 76% 74% at 50% 50%, #000 50%, rgba(0,0,0,0.68) 70%, transparent 90%)',
                              maskImage:
                                'radial-gradient(ellipse 76% 74% at 50% 50%, #000 50%, rgba(0,0,0,0.68) 70%, transparent 90%)',
                            }),
                        ...(heroShouldApplyFinishFilter && activeFinishFilter
                          ? { filter: activeFinishFilter }
                          : {}),
                        transition: shouldReduceMotion
                          ? undefined
                          : 'filter 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      onError={(e) => {
                        if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                          e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                        }
                      }}
                      className="h-full w-full object-contain object-center select-none"
                    />
                  </div>
                </div>
              </div>

              {!isAndroid && gallerySlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevSlide}
                    aria-label="Previous product image"
                    data-testid="detail-gallery-prev"
                    className="taiton-liquid-control absolute left-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform hover:scale-105 sm:flex"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextSlide}
                    aria-label="Next product image"
                    data-testid="detail-gallery-next"
                    className="taiton-liquid-control absolute right-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform hover:scale-105 sm:flex"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Gallery Progress Segments */}
          {gallerySlides.length > 1 && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {gallerySlides.map((_, idx) => {
                const isCurrent = idx === safeSlideIndex;
                return (
                  <button
                    key={`seg-${idx}`}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`View gallery image ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      isCurrent
                        ? 'w-7 bg-[#0066CC]'
                        : 'w-2.5 bg-[#D6D6D6] hover:bg-[#86868B]'
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Centered Reference-Style Product Identity & Key Summary */}
          <div className="relative z-10 mt-2.5 text-center">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#0066CC]">
              {category?.name ?? 'TAITON HARDWARE'}
            </div>

            <h1 className="mt-1 font-display text-[26px] font-bold leading-tight tracking-tight text-[#1D1D1F] sm:text-[32px]">
              {displayCode}
            </h1>

            {(catalogueSummary || product.subtitle) && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {catalogueSummary && (
                  <span
                    data-testid="detail-catalogue-summary"
                    className="max-w-md font-sans text-[14px] font-semibold leading-snug text-[#0071E3]"
                  >
                    {catalogueSummary}
                  </span>
                )}
                {product.subtitle && (
                  <span className="font-sans text-[10.5px] uppercase tracking-[0.12em] text-[#707070]">
                    {product.subtitle}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Catalogue Price (Roboto bold plain text matching reference) + Size / Variant Selector */}
          <div className="relative z-10 mt-3 flex flex-col items-center">
            <div
              data-testid="detail-hero-price"
              className="text-center font-sans"
            >
              <span
                className={`block font-sans leading-none tracking-tight ${
                  priceDisplay.matched
                    ? 'text-[26px] font-bold text-[#1D1D1F] sm:text-[28px]'
                    : 'text-[17px] font-semibold text-[#707070] sm:text-[18px]'
                }`}
              >
                {priceDisplay.label}
              </span>
            </div>

            {pricingEntry && pricingEntry.variants.length > 1 && (
              <div
                data-testid="detail-variant-selector"
                className="mt-3 flex max-w-full flex-wrap items-center justify-center gap-1.5"
              >
                {pricingEntry.variants.map((variant) => {
                  const isVariantSelected = variant === selectedVariant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => setSelectedVariant(variant)}
                      className={`rounded-full border px-3 py-1 font-mono text-[10.5px] font-semibold transition-all active:scale-95 ${
                        isVariantSelected
                          ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF] shadow-sm'
                          : 'border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F] hover:border-[#0066CC]'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ==================================================================
              HORIZONTAL VARIANT / FINISH CAROUSEL (Preserved Finish Filters)
             ================================================================== */}
          {finishes.length > 0 && (
            <div className="relative z-10 mt-5">
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#707070]">
                  Available Finishes
                </span>
                {activeFinish && (
                  <span className="truncate font-mono text-[10px] font-medium text-[#0066CC]">
                    {activeFinish.code || activeFinish.name}
                  </span>
                )}
              </div>

              <div
                className={`scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-center gap-2 overflow-x-auto px-1 py-1.5 ${
                  finishes.length <= 4 ? 'justify-center' : 'justify-start'
                }`}
              >
                {finishes.map((finish) => {
                  const isSelected = finish.id === activeFinish?.id;
                  const { rawUrl, hasDedicatedImage } = resolveProductFinishThumbRawUrl(
                    finish,
                    productImageFallback,
                  );
                  const thumbSrc = imageStorageAdapter.resolveImageUrl(
                    rawUrl,
                    SAFE_FALLBACK_PLACEHOLDER,
                  );
                  const thumbFilter = getFinishVisualFilter(
                    finish.id,
                    finish.code,
                    hasDedicatedImage,
                  );

                  return (
                    <button
                      key={finish.id}
                      type="button"
                      onClick={() => handleSelectFinish(finish)}
                      aria-pressed={isSelected}
                      aria-label={`Select finish ${finish.name}`}
                      className="group relative flex min-w-[70px] flex-col items-center justify-center px-2 pb-2.5 pt-2 text-center transition-transform active:scale-95"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId={shouldReduceMotion ? undefined : 'detail-active-variant-oval'}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0.01 }
                              : { type: 'spring', stiffness: 380, damping: 30 }
                          }
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full border border-[#0066CC] bg-[#0066CC]/[0.07] shadow-sm"
                        />
                      )}

                      <motion.div
                        animate={
                          shouldReduceMotion
                            ? undefined
                            : { scale: isSelected ? 1.08 : 0.92, y: isSelected ? -2 : 0 }
                        }
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="relative z-10 h-14 w-14 overflow-visible"
                      >
                        <ProductHardwareVisual
                          src={thumbSrc}
                          alt={`${displayCode} — ${finish.name}`}
                          filter={thumbFilter}
                          variant="thumb"
                          decoding="async"
                          className="h-full w-full p-0.5"
                        />
                      </motion.div>

                      <span
                        className={`relative z-10 mt-1 line-clamp-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] ${
                          isSelected ? 'text-[#0066CC]' : 'text-[#707070]'
                        }`}
                      >
                        {finish.code || finish.name}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`relative z-10 mt-1 h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                          isSelected ? 'scale-100 bg-[#0066CC] opacity-100' : 'scale-50 bg-transparent opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Secondary Info Anchor Card (preserves testid contract cleanly) */}
        <VerticalScrollCard index={0}>
        <motion.section
          data-testid="product-detail-selected-config-card"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.26, delay: shouldReduceMotion ? 0 : 0.04, ease: [0.22, 1, 0.36, 1] }}
          className="taiton-crystal-card mt-4 w-full !rounded-[24px] px-5 py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0066CC]">
                SELECTED CONFIGURATION
              </div>
              <div className="mt-0.5 font-display text-[16px] font-semibold text-[#1D1D1F]">
                {displayCode} {activeFinish ? `· ${activeFinish.name}` : ''}
              </div>
            </div>
            {activeFinish?.code && (
              <span className="rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]">
                {activeFinish.code}
              </span>
            )}
          </div>
        </motion.section>
        </VerticalScrollCard>

        {/* ====================================================================
            PRODUCT SPECIFICATIONS, PDF DATASHEETS, RELATED & ASSURANCE (BELOW FOLD)
           ==================================================================== */}
        {belowFoldReady && (
          <>
            {product.specifications && product.specifications.length > 0 && (
              <VerticalScrollCard index={1}>
              <section
                aria-label="Product specifications"
                className="taiton-crystal-surface mt-4 w-full !rounded-[24px] p-5"
              >
                <h2 className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#0066CC]">
                  ARCHITECTURAL SPECIFICATIONS
                </h2>
                <div className="divide-y divide-[#D6D6D6]">
                  {product.specifications.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-4 py-2.5 text-xs"
                    >
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#707070]">
                        {spec.label}
                      </span>
                      <span className="text-right font-sans font-medium text-[#1D1D1F]">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
              </VerticalScrollCard>
            )}

            {(product.pdfUrl || (product.documents && product.documents.length > 0)) && (
              <section aria-label="Technical PDF datasheets" className="mt-4 space-y-2">
                {(product.documents && product.documents.length > 0
                  ? product.documents
                  : product.pdfUrl
                    ? [{ id: 'primary-pdf', title: `${product.title} Datasheet`, url: product.pdfUrl }]
                    : []
                ).map((doc, docIdx) => (
                  <VerticalScrollCard key={doc.id} index={2 + docIdx}>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="taiton-crystal-surface flex w-full items-center justify-between gap-3 !rounded-2xl px-4 py-3 text-xs text-[#1D1D1F] transition-colors hover:border-[#0066CC]"
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <FileText className="h-4 w-4 text-[#0066CC]" />
                      {doc.title}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0066CC]">
                      PDF
                    </span>
                  </a>
                  </VerticalScrollCard>
                ))}
              </section>
            )}

            {/* ====================================================================
                "YOU MAY ALSO LIKE" HORIZONTAL RELATED PRODUCTS
               ==================================================================== */}
            {relatedProducts.length > 0 && (
              <section aria-label="You May Also Like" className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg font-medium tracking-tight text-[#1D1D1F]">
                    You May Also Like
                  </h2>
                  <span className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#1D1D1F]">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>

                <HorizontalMomentumRow className="scrollbar-hide [&::-webkit-scrollbar]:hidden [scrollbar-width:none] flex items-stretch gap-3 overflow-x-auto pb-2">
                  {relatedProducts.map((rel) => {
                    const relImg = imageStorageAdapter.resolveImageUrl(
                      rel.thumbnail || rel.mediaUrl,
                      SAFE_FALLBACK_PLACEHOLDER,
                    );
                    const relFav = favoriteSet.has(rel.id);
                    const relCatName = categoryNameMap.get(rel.categoryId) ?? 'TAITON';

                    return (
                      <article
                        key={rel.id}
                        onClick={(e) => {
                          if (onSelectProduct) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            onSelectProduct(rel, {
                              left: rect.left,
                              top: rect.top,
                              width: rect.width,
                              height: rect.height,
                            });
                          }
                        }}
                        className="taiton-crystal-card group relative flex w-[156px] shrink-0 cursor-pointer flex-col overflow-hidden p-2 transition-transform duration-200 active:scale-[0.97]"
                      >
                        <div className="relative aspect-[4/4.3] w-full overflow-visible rounded-[16px]">
                          <ProductHardwareVisual
                            src={relImg}
                            alt={rel.title}
                            variant="card"
                            className="h-full w-full p-1"
                            imgClassName="transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>

                        <div className="flex flex-1 flex-col justify-between px-1 pb-1 pt-2.5">
                          <div>
                            <p className="line-clamp-2 text-[12px] font-semibold leading-snug text-[#1D1D1F]">
                              {rel.productCode || rel.title}
                            </p>
                            <p className="mt-0.5 line-clamp-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#707070]">
                              {relCatName}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] font-medium text-[#0066CC]">
                              {rel.availabilityLabel || 'Enquire'}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => onToggleFavorite(rel.id, e)}
                              aria-label={
                                relFav ? 'Remove related item from favourites' : 'Save related item'
                              }
                              className={`flex h-6 w-6 items-center justify-center rounded-full border active:scale-90 ${
                                relFav
                                  ? 'border-[#0066CC] bg-[#0066CC]'
                                  : 'border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  relFav ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#707070]'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </HorizontalMomentumRow>
              </section>
            )}

          </>
        )}
      </div>
      </div>

      {/* ======================================================================
          FIXED TOP-RIGHT BUCKET ICON (Android portal; Website uses sticky top bar above)
         ====================================================================== */}
      {isAndroid &&
        isActive &&
        isPresent &&
        !quoteModalOpen &&
        !truckPreviewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="pointer-events-none fixed inset-x-0 z-40 px-3.5 sm:px-6"
            style={{
              top: 'calc(var(--cap-safe-top, 0px) + 0.5rem)',
            }}
          >
            <div className="mx-auto flex max-w-3xl items-center justify-end gap-2 pr-[15px]">
              <button
                type="button"
                data-testid="detail-share-button"
                onClick={() => void handleShareProduct()}
                aria-label="Share product"
                className="taiton-liquid-control pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform active:scale-90"
              >
                <Share2 className="h-3.5 w-3.5 text-[#1D1D1F]" />
              </button>
              <button
                type="button"
                data-testid="detail-favorite-button"
                onClick={(e) => onToggleFavorite(product.id, e)}
                aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
                aria-pressed={isFavorite}
                className={`pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border shadow-sm transition-all active:scale-90 ${
                  isFavorite
                    ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                    : 'taiton-liquid-control text-[#1D1D1F]'
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'text-[#1D1D1F]'}`}
                />
              </button>
              <button
                type="button"
                data-testid="detail-bucket-button"
                onClick={handleOpenBucketScreen}
                aria-label={`Open Bucket confirmation (${totalBucketUnits} units)`}
                className="taiton-liquid-control pointer-events-auto relative flex h-8 w-8 items-center justify-center rounded-full text-[#1D1D1F] shadow-sm transition-transform active:scale-90"
              >
                <Briefcase className="h-4 w-4 text-[#1D1D1F]" />
                {totalBucketUnits > 0 && (
                  <span
                    data-testid="detail-bucket-badge"
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071E3] px-1 font-mono text-[9px] font-bold tabular-nums text-[#FFFFFF] shadow-sm"
                  >
                    {totalBucketUnits}
                  </span>
                )}
              </button>
            </div>
          </div>,
          document.body,
        )}

      {/* ======================================================================
          STICKY BOTTOM ACTIONS (MINIATURE TRUCK + "ADD TO BUCKET" + "REQUEST QUOTATION")
          Rendered via portal so parent motion transforms never trap position: fixed.
         ==================================================================== */}
      {isActive &&
        isPresent &&
        !quoteModalOpen &&
        !truckPreviewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="product-sticky-actions"
            className="fixed inset-x-0 z-40 border-t border-[#D6D6D6] bg-[#FFFFFF]/95 px-3.5 py-2 backdrop-blur-xl"
            style={
              isAndroid
                ? { bottom: 'calc(62px + max(0.35rem, var(--cap-safe-bottom, 0px)))' }
                : {
                    bottom: 0,
                    paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom, 0px))',
                  }
            }
          >
            <div className="mx-auto flex max-w-3xl items-center gap-2">
              {bucketQuantity >= 1 ? (
                <div
                  role="group"
                  data-testid="bucket-qty-control"
                  aria-label={`Quantity in Bucket for ${displayCode}${activeFinish ? ` ${activeFinish.name}` : ''}`}
                  className="taiton-bronze-pill-btn inline-flex h-[38px] flex-1 items-center justify-between gap-1 rounded-full px-1.5 text-[#1D1D1F] sm:h-[40px] sm:px-2"
                >
                  <div className="relative flex items-center">
                    {truckAnimSeq > 0 && !shouldReduceMotion && (
                      <motion.span
                        key={`pkg-fly-${truckAnimSeq}`}
                        data-testid="add-to-bucket-fly"
                        aria-hidden="true"
                        initial={{ opacity: 0.95, x: 84, y: -38, scale: 0.92 }}
                        animate={{
                          opacity: [0.95, 1, 0],
                          x: [84, 34, 0],
                          y: [-38, -56, -2],
                          scale: [0.92, 1.04, 0.24],
                        }}
                        transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute left-1/2 top-0 z-30 flex h-8 w-8 -translate-x-1/2 items-center justify-center overflow-hidden rounded-lg border border-[#0066CC] bg-[#FFFFFF] p-0.5 shadow-md"
                      >
                        <img
                          src={activeFinishHeroImage}
                          alt=""
                          draggable={false}
                          className="h-full w-full object-contain"
                        />
                      </motion.span>
                    )}
                    {truckAnimSeq > 0 && shouldReduceMotion && (
                      <span
                        data-testid="add-to-bucket-fly"
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-6 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#0066CC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#0066CC] shadow-sm"
                      >
                        Added
                      </span>
                    )}
                    <motion.button
                      type="button"
                      data-testid="detail-truck-button"
                      onClick={() => setTruckPreviewOpen(true)}
                      aria-label={`Truck load preview (${totalBucketUnits} units)`}
                      initial={false}
                      animate={
                        truckAnimSeq > 0 && !shouldReduceMotion
                          ? { scale: [1, 1.14, 0.96, 1], x: [0, 2, -2, 0] }
                          : { scale: 1, x: 0 }
                      }
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                      className="flex h-7 min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#FFFFFF] px-1.5 shadow-sm transition-transform active:scale-90"
                    >
                      <img
                        src={taitonAcePickupImg}
                        alt=""
                        aria-hidden="true"
                        width={32}
                        height={19}
                        draggable={false}
                        className="h-[19px] w-[32px] shrink-0 object-contain"
                      />
                    </motion.button>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-1 px-0.5">
                    <button
                      type="button"
                      data-testid="detail-bucket-dec"
                      onClick={handleDecrementBucket}
                      aria-label={`Decrease quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] transition-transform active:scale-90"
                    >
                      <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>

                    <span
                      data-testid="detail-bucket-qty"
                      className="min-w-[18px] text-center font-mono text-[12px] font-bold tabular-nums text-[#0066CC]"
                    >
                      {bucketQuantity}
                    </span>

                    <button
                      type="button"
                      data-testid="detail-bucket-inc"
                      onClick={handleIncrementBucket}
                      aria-label={`Increase quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#0066CC] bg-[#0066CC] text-[#FFFFFF] transition-transform active:scale-90"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="detail-add-to-bucket-button"
                  onClick={handleAddFirstToBucket}
                  className="taiton-bronze-pill-primary inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 font-sans text-[10px] font-bold uppercase tracking-[0.06em] leading-none transition-all active:scale-[0.98] sm:h-[40px] sm:text-[11px] sm:tracking-[0.1em]"
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0" />
                  <span>Add to Bucket</span>
                </button>
              )}

              <button
                type="button"
                data-testid="detail-request-quotation-btn"
                onClick={() => setQuoteModalOpen(true)}
                className="taiton-bronze-pill-btn inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 font-sans text-[10px] font-semibold uppercase tracking-[0.06em] leading-none transition-all active:scale-[0.98] sm:h-[40px] sm:text-[11px] sm:tracking-[0.1em]"
              >
                <Send className="h-3.5 w-3.5 shrink-0 text-[#0066CC]" />
                <span>Request Quotation</span>
              </button>
            </div>
          </div>,
          document.body,
        )}

      <QuotationSheetModal
        open={quoteModalOpen}
        onClose={handleCloseQuoteModal}
        productId={product.id}
        displayCode={displayCode}
        categoryName={category?.name ?? 'TAITON Hardware'}
        activeFinishName={activeFinish?.name ?? ''}
      />

      {/* Truck Preview Popover / Sheet (Displays all Bucket items with qty & removal) */}
      {truckPreviewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Truck Load Preview"
            data-testid="truck-preview-modal"
            style={{
              paddingBottom: isAndroid
                ? 'calc(66px + max(0.35rem, var(--cap-safe-bottom, 0px)))'
                : 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
              contain: 'layout style',
            }}
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#1D1D1F]/35 px-2.5 pt-4 backdrop-blur-md sm:items-center sm:p-4"
            onClick={() => setTruckPreviewOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                maxHeight: isAndroid
                  ? 'calc(100dvh - 96px - max(0.35rem, var(--cap-safe-bottom, 0px)))'
                  : 'calc(100dvh - 32px)',
                contain: 'layout style',
              }}
              className="taiton-bronze-showcase flex w-full max-w-md flex-col overflow-hidden !rounded-[28px] p-4 text-[#1D1D1F] shadow-2xl sm:!rounded-[30px]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D6D6D6] pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={taitonAcePickupImg}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="h-7 w-auto shrink-0 object-contain"
                  />
                  <div>
                    <h3 className="font-display text-[17px] font-semibold leading-tight text-[#1D1D1F]">
                      Truck Preview
                    </h3>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#707070]">
                      {enquiryList.length} {enquiryList.length === 1 ? 'Product' : 'Products'} • {totalBucketUnits} Units
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTruckPreviewOpen(false)}
                  aria-label="Close truck preview"
                  className="taiton-liquid-control flex h-8 w-8 items-center justify-center rounded-full"
                >
                  <X className="h-4 w-4 text-[#1D1D1F]" />
                </button>
              </div>

              <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5">
                {enquiryList.length === 0 ? (
                  <div className="rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] p-6 text-center">
                    <p className="font-display text-sm font-semibold text-[#1D1D1F]">
                      Truck is empty
                    </p>
                    <p className="mt-1 text-xs text-[#707070]">
                      Tap &ldquo;Add to Bucket&rdquo; to load hardware into the truck.
                    </p>
                  </div>
                ) : (
                  enquiryList.map((entry: ShopEnquiryItem) => {
                    const code = entry.productCode || entry.title;
                    const filter = getFinishVisualFilter(entry.finishId, entry.finishCode, false);
                    return (
                      <div
                        key={entry.key}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] p-2.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#D6D6D6] bg-[#FFFFFF]">
                            <img
                              src={entry.image || SAFE_FALLBACK_PLACEHOLDER}
                              alt={code}
                              loading="lazy"
                              style={filter ? { filter, mixBlendMode: 'multiply' } : { mixBlendMode: 'multiply' }}
                              onError={(e) => {
                                if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                                  e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                                }
                              }}
                              className="h-full w-full object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#1D1D1F]">
                              {code}
                            </p>
                            <p className="truncate font-mono text-[10px] text-[#707070]">
                              {entry.finishName || entry.categoryName}
                              {entry.finishCode ? ` (${entry.finishCode})` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => decrementBucketItemByKey(entry.key)}
                            aria-label={`Decrease quantity for ${code}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[18px] text-center font-mono text-[11px] font-bold tabular-nums text-[#0066CC]">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateBucketQuantityByKey(entry.key, entry.quantity + 1)}
                            aria-label={`Increase quantity for ${code}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#FFFFFF] text-[#1D1D1F]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeShopEnquiryItem(entry.key)}
                            aria-label={`Remove ${code}`}
                            className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[#707070] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-3 shrink-0 border-t border-[#D6D6D6] pt-3">
                <button
                  type="button"
                  onClick={handleOpenBucketScreen}
                  className="taiton-bronze-pill-primary flex h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 font-sans text-[13px] font-semibold transition-transform active:scale-[0.98]"
                >
                  <Briefcase className="h-4 w-4" />
                  <span>Open Bucket Confirmation</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {shareFeedback &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role={shareFeedback.kind === 'err' ? 'alert' : 'status'}
            aria-live="polite"
            data-testid="detail-share-feedback"
            style={{
              bottom: isAndroid
                ? 'calc(122px + max(0.35rem, var(--cap-safe-bottom, 0px)))'
                : 'calc(68px + max(0.5rem, env(safe-area-inset-bottom, 0px)))',
            }}
            className={`fixed left-1/2 z-[96] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border px-4 py-2 text-center text-xs font-medium shadow-lg backdrop-blur-md ${
              shareFeedback.kind === 'err'
                ? 'border-red-200 bg-red-50/95 text-red-800'
                : 'border-[#D6D6D6] bg-[#FFFFFF]/95 text-[#1D1D1F]'
            }`}
          >
            {shareFeedback.text}
          </div>,
          document.body,
        )}

      {!onOpenBucket && hasOpenedLocalBucketRef.current && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#FFFFFF]/90">
              <TaitonOrbitLoader label="Loading Bucket" />
            </div>
          }
        >
          <LazyBucketScreen
            open={localBucketOpen}
            onClose={() => setLocalBucketOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
