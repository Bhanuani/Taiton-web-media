import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Heart,
  Minus,
  Package,
  Plus,
  Ruler,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import taitonAcePickupImg from '../assets/taiton-ace-pickup.png';
import { BucketScreen } from './BucketScreen';
import { remoteCatalogClient } from '../services/api/remoteCatalogClient';
import { isNativeAndroid } from '../native/capacitorBridge';
import { QuotationSubmitButton, type QuotationAnimationPhase } from './QuotationSubmitButton';
import { TruckSlideConfirmSlider } from './TruckSlideConfirmSlider';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';
import { VerticalScrollCard } from './VerticalScrollCard';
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
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import {
  createVelocityTracker,
  getActiveGestureAxis,
  setActiveGestureAxis,
} from '../utils/smoothScrollMotion';
import { shareProductOrCopyLink, useShareFeedback } from '../utils/shareProductLink';
import {
  buildCatalogueFinishesForProduct,
  getCataloguePricingEntry,
  resolveCataloguePriceDisplay,
} from '../data/productPricingCatalogue';
import { getCatalogueProductSummary } from '../data/productCatalogueSummaries';
import { recordRecentlyViewedProduct } from '../data/recentlyViewedStore';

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
      className="fixed inset-0 z-[95] flex items-end justify-center bg-[#172B3A]/45 px-2 pt-3 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div
        data-testid="quotation-sheet-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: sheetMaxHeight, willChange: 'transform, opacity', contain: 'layout style' }}
        className="taiton-crystal-surface flex w-full max-w-md flex-col overflow-hidden !rounded-[24px] !bg-[#FFFFFF]/[0.96] p-5 text-[#172B3A] shadow-2xl sm:!rounded-[28px]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#D5E8F5] pb-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#14367D]">
              QUOTATION &amp; SPECIFICATION
            </span>
            <h3 className="mt-1 font-display text-lg font-medium text-[#172B3A]">{displayCode}</h3>
            {activeFinishName && (
              <p className="text-xs text-[#476277]">Finish: {activeFinishName}</p>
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
            className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-[#D5E8F5] bg-[#EAF6FF] p-4 text-xs"
          >
            <div className="py-1">
              <QuotationSubmitButton phase="settled" settledLabel="Ready!" />
            </div>
            <p className="text-center font-medium text-[#172B3A]">
              Quotation prepared for WhatsApp (+91 91777 34775).
            </p>
            <p className="text-center text-[11px] leading-relaxed text-[#476277]">
              Please review your pre-filled product and contact details in WhatsApp and tap{' '}
              <strong className="font-semibold text-[#14367D]">Send</strong> manually to complete delivery.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <a
                href={quoteWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="quotation-wa-link"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#87CEEB] bg-[#14367D] py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors hover:bg-[#0F2961]"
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
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14367D]"
                >
                  {quoteCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{quoteCopied ? 'Copied Details' : 'Copy Details'}</span>
                </button>
                <button
                  type="button"
                  data-testid="quotation-edit-btn"
                  onClick={() => setQuoteSubmitted(false)}
                  className="inline-flex items-center justify-center rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#476277]"
                >
                  Edit
                </button>
              </div>
            </div>
            {quoteCloudNotice && (
              <p className="rounded-xl border border-[#D5E8F5] bg-[#FFFFFF]/85 px-3 py-2 text-[10.5px] leading-snug text-[#476277]">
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
                  className="w-full rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                {quoteCustomerError && (
                  <p role="alert" className="mt-1 px-1 text-[11px] font-medium text-[#B45309]">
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
                  className="w-full rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                {quoteMobileError && (
                  <p role="alert" className="mt-1 px-1 text-[11px] font-medium text-[#B45309]">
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
                className="w-full rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
              />
              <textarea
                rows={2}
                value={quoteNotes}
                onFocus={scrollFieldIntoView}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="Finish, glass thickness, or project notes..."
                aria-label="Finish, glass thickness, or project notes"
                className="w-full rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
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
    () => pricingEntry?.variants[0] ?? '',
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [truckPreviewOpen, setTruckPreviewOpen] = useState(false);
  const [localBucketOpen, setLocalBucketOpen] = useState(false);
  const [truckAnimSeq, setTruckAnimSeq] = useState(0);

  const galleryContainerRef = useRef<HTMLDivElement | null>(null);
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
    const host = detailDeckHostRef.current;
    if (!host) return;
    return attachVerticalScrollDeck(host, {
      scrollRoot: null,
      maxVelocityOffsetPx: 20,
      maxVelocityScaleDrop: 0.05,
    });
  }, [product.id]);

  useEffect(() => {
    setSelectedFinishId(finishes[0]?.id ?? '');
    setSelectedVariant(pricingEntry?.variants[0] ?? '');
    setSlideIndex(0);
    setQuoteModalOpen(false);
    recordRecentlyViewedProduct(product.id);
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
  const displayCode = product.productCode || product.title;
  const productImageFallback = product.mediaUrl || product.thumbnail;
  const catalogueSummary = useMemo(
    () => getCatalogueProductSummary(displayCode),
    [displayCode],
  );
  const priceDisplay = useMemo(
    () =>
      resolveCataloguePriceDisplay(
        pricingEntry,
        selectedVariant || pricingEntry?.variants[0] || null,
        activeFinish?.code ?? null,
      ),
    [pricingEntry, selectedVariant, activeFinish?.code],
  );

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
      const topClearance = isAndroid ? 8 : 68;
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

  const finishSwipeGesture = (endX: number, endY: number) => {
    if (swipeStartX.current === null || swipeStartY.current === null || swipeHandledRef.current) {
      resetTrackTransform(true);
      return;
    }
    const dx = endX - swipeStartX.current;
    const dy = endY - swipeStartY.current;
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
    const sameCategory = allProducts.filter(
      (item) => item.id !== product.id && item.categoryId === product.categoryId,
    );
    const otherCategories = allProducts.filter(
      (item) => item.id !== product.id && item.categoryId !== product.categoryId,
    );
    return [...sameCategory, ...otherCategories].slice(0, 8);
  }, [allProducts, product.id, product.categoryId]);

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

  const handleAddFirstToBucket = () => {
    setBucketItemQuantity(bucketInput, 1);
    setTruckAnimSeq((seq) => seq + 1);
  };

  const handleIncrementBucket = () => {
    incrementBucketItem(bucketInput);
    setTruckAnimSeq((seq) => seq + 1);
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

  const availabilityText =
    product.availabilityLabel ||
    (product.availability === 'in_stock'
      ? 'In Stock'
      : product.availability === 'made_to_order'
        ? 'Made to Order'
        : product.availability === 'unavailable'
          ? 'Unavailable'
          : 'Enquire for Specs');

  return (
    <div
      className={`relative min-h-screen w-full [overflow-x:clip] bg-[#FFFFFF] text-[#172B3A] ${
        isAndroid ? 'pb-36' : 'pb-24'
      }`}
    >
      <CrystalLiquidBackdrop />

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
            className="taiton-liquid-control flex h-9 w-9 items-center justify-center rounded-full text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.28)] transition-transform active:scale-90 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
          </button>
          <button
            type="button"
            data-testid="detail-bucket-button"
            onClick={handleOpenBucketScreen}
            aria-label={`Open Bucket confirmation (${totalBucketUnits} units)`}
            className="taiton-liquid-control relative flex h-9 w-9 items-center justify-center rounded-full text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.28)] transition-transform active:scale-90 sm:h-10 sm:w-10"
          >
            <Briefcase className="h-4 w-4 text-[#14367D]" />
            {totalBucketUnits > 0 && (
              <span
                data-testid="detail-bucket-badge"
                className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14367D] px-1 font-mono text-[9px] font-bold tabular-nums text-[#FFFFFF]"
              >
                {totalBucketUnits}
              </span>
            )}
          </button>
        </div>
      )}
      <div ref={detailDeckHostRef} className={isAndroid ? 'px-3.5 pt-2 sm:px-6 sm:pt-5' : 'px-3.5 pt-1 sm:px-6 sm:pt-2'}>
        {/* Balanced top clearance for Android fixed top-right Bucket control */}
        {isAndroid && <div className="mb-2 h-9 sm:mb-3" aria-hidden="true" />}
        {/* ====================================================================
            TOP BAR + FULL-BLEED SPOTLIGHT PRODUCT IMAGE BOX
           ==================================================================== */}
        <div
          ref={galleryContainerRef}
          data-testid="product-detail-hero-box"
          onTouchStart={handleGalleryTouchStart}
          onTouchMove={handleGalleryTouchMove}
          onTouchEnd={handleGalleryTouchEnd}
          onTouchCancel={handleGalleryTouchEnd}
          onPointerDown={handleGalleryPointerDown}
          onPointerMove={handleGalleryPointerMove}
          onPointerUp={handleGalleryPointerUp}
          onPointerCancel={handleGalleryPointerUp}
          className="relative touch-pan-y select-none overflow-hidden rounded-[28px] border border-[#D5E8F5] bg-[#FFFFFF] shadow-[0_18px_42px_-14px_rgba(20,54,125,0.16)]"
        >
          {/* Floating Top-Right Controls: Vertical Share + Favourite (Back arrow removed from image box) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-end bg-gradient-to-b from-[#EAF6FF]/55 via-[#FFFFFF]/10 to-transparent px-3.5 pb-6 pt-3.5">
            <div className="pointer-events-auto flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleShareProduct()}
                aria-label="Share product"
                className="taiton-liquid-control flex h-8 w-8 items-center justify-center rounded-full !bg-[#FFFFFF]/[0.92] text-[#14367D] transition-transform active:scale-90"
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => onToggleFavorite(product.id, e)}
                aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
                aria-pressed={isFavorite}
                className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all active:scale-90 ${
                  isFavorite
                    ? 'border-[#87CEEB] bg-[#14367D] text-[#FFFFFF] shadow-md'
                    : 'border-[#D5E8F5] bg-[#FFFFFF]/[0.92] text-[#14367D]'
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${isFavorite ? 'fill-[#FFFFFF] text-[#FFFFFF]' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Full-Box Swipeable Product Visual (Sharp un-blurred image) */}
          <div
            ref={galleryTrackRef}
            className="relative aspect-[5/6] max-h-[480px] w-full overflow-hidden bg-[#FFFFFF] will-change-transform"
          >
            <AnimatePresence mode="sync">
              <motion.div
                key={`${selectedFinishId}-${safeSlideIndex}-${currentGallerySrc}`}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0.72 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.72 }}
                transition={{ duration: shouldReduceMotion ? 0.01 : 0.14, ease: 'easeOut' }}
                className="absolute inset-0 h-full w-full"
              >
                <img
                  src={currentGallerySrc}
                  alt={`${displayCode}${activeFinish ? ` — ${activeFinish.name}` : ''}`}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  style={
                    heroShouldApplyFinishFilter && activeFinishFilter
                      ? { filter: activeFinishFilter }
                      : undefined
                  }
                  onError={(e) => {
                    if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                      e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                    }
                  }}
                  className="h-full w-full object-contain object-center"
                />
              </motion.div>
            </AnimatePresence>

            {!isAndroid && gallerySlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrevSlide}
                  aria-label="Previous product image"
                  data-testid="detail-gallery-prev"
                  className="taiton-liquid-control absolute left-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full !bg-[#FFFFFF]/90 text-[#14367D] shadow-md transition-transform hover:scale-105 sm:flex"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextSlide}
                  aria-label="Next product image"
                  data-testid="detail-gallery-next"
                  className="taiton-liquid-control absolute right-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full !bg-[#FFFFFF]/90 text-[#14367D] shadow-md transition-transform hover:scale-105 sm:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Gallery Progress Segments */}
        {gallerySlides.length > 1 && (
          <div className="mt-3 flex items-center justify-center gap-1.5">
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
                        ? 'w-7 bg-[#14367D]'
                        : 'w-2.5 bg-[#D5E8F5] hover:bg-[#87CEEB]'
                    }`}
                />
              );
            })}
          </div>
        )}

        {/* ====================================================================
            PRODUCT INFORMATION CARD BELOW IMAGE (Crystal Liquid Glass Panel)
           ==================================================================== */}
        <VerticalScrollCard index={0}>
        <section className="taiton-crystal-card mt-4 w-full !rounded-[24px] p-5">
          <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-[#14367D]">
            {category?.name ?? 'TAITON HARDWARE'}
          </div>

          <h1 className="mt-1.5 font-display text-[24px] font-semibold leading-tight tracking-tight text-[#172B3A] sm:text-[28px]">
            {displayCode}
          </h1>

          {/* ==================================================================
              PRODUCT FINISH THUMBNAILS (Directly below product code)
             ================================================================== */}
          {finishes.length > 0 && (
            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#476277]">
                  Finishes
                </span>
                {activeFinish && (
                  <span className="truncate font-sans text-xs font-medium text-[#14367D]">
                    {activeFinish.name}
                    {activeFinish.code ? ` (${activeFinish.code})` : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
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
                      className={`group relative flex flex-col items-center overflow-hidden rounded-xl border p-1 text-center transition-all active:scale-95 ${
                        isSelected
                          ? 'border-[#14367D] bg-[#EAF6FF] shadow-[0_0_0_1px_rgba(20,54,125,0.28),0_8px_18px_-8px_rgba(20,54,125,0.28)]'
                          : 'border-[#D5E8F5] bg-[#FFFFFF]/85 hover:border-[#87CEEB]'
                      }`}
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#FFFFFF]">
                        <img
                          src={thumbSrc}
                          alt={`${displayCode} — ${finish.name}`}
                          draggable={false}
                          style={thumbFilter ? { filter: thumbFilter } : undefined}
                          onError={(e) => {
                            if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                              e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                            }
                          }}
                          className="h-full w-full object-contain p-0.5 transition-transform duration-300 group-hover:scale-105"
                        />
                        {isSelected && (
                          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#14367D] text-[#FFFFFF] shadow">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-1 line-clamp-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em] ${
                          isSelected ? 'text-[#14367D]' : 'text-[#476277]'
                        }`}
                      >
                        {finish.code || finish.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(catalogueSummary || product.description) && (
            <p className="mt-3 text-[13.5px] leading-relaxed text-[#476277]">
              {catalogueSummary || product.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span
              data-testid="detail-hero-price"
              className={`font-sans leading-none tracking-tight ${
                priceDisplay.matched
                  ? 'text-[24px] font-bold text-[#172B3A] sm:text-[26px]'
                  : 'text-[16px] font-semibold text-[#476277]'
              }`}
            >
              {priceDisplay.label}
            </span>
            <span className="font-sans text-[13px] font-medium text-[#14367D]">
              {availabilityText}
            </span>
            {product.subtitle && (
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#476277]">
                {product.subtitle}
              </span>
            )}
          </div>

          {pricingEntry && pricingEntry.variants.length > 1 && (
            <div
              data-testid="detail-variant-selector"
              className="mt-3 flex flex-wrap items-center gap-1.5"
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
                        ? 'border-[#14367D] bg-[#14367D] text-[#FFFFFF]'
                        : 'border-[#D5E8F5] bg-[#FFFFFF]/85 text-[#172B3A] hover:border-[#87CEEB]'
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>
          )}
        </section>
        </VerticalScrollCard>

        {/* ====================================================================
            PRODUCT SPECIFICATIONS & TECHNICAL DOCUMENTS
           ==================================================================== */}
        {product.specifications && product.specifications.length > 0 && (
          <VerticalScrollCard index={1}>
          <section
            aria-label="Product specifications"
            className="taiton-crystal-surface mt-4 w-full !rounded-[24px] p-5"
          >
            <h2 className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#14367D]">
              ARCHITECTURAL SPECIFICATIONS
            </h2>
            <div className="divide-y divide-[#D5E8F5]">
              {product.specifications.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-4 py-2.5 text-xs"
                >
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#476277]">
                    {spec.label}
                  </span>
                  <span className="text-right font-sans font-medium text-[#172B3A]">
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
                className="taiton-crystal-surface flex w-full items-center justify-between gap-3 !rounded-2xl px-4 py-3 text-xs text-[#172B3A] transition-colors hover:border-[#87CEEB]"
              >
                <span className="flex items-center gap-2.5 font-medium">
                  <FileText className="h-4 w-4 text-[#14367D]" />
                  {doc.title}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#14367D]">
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
              <h2 className="font-display text-lg font-medium tracking-tight text-[#172B3A]">
                You May Also Like
              </h2>
              <span className="taiton-liquid-control flex h-7 w-7 items-center justify-center rounded-full text-[#14367D]">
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
                    <div className="relative aspect-[4/4.3] w-full overflow-hidden rounded-[14px] bg-[#FFFFFF]/95">
                      <img
                        src={relImg}
                        alt={rel.title}
                        loading="lazy"
                        draggable={false}
                        onError={(e) => {
                          if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                            e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                          }
                        }}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between px-1 pb-1 pt-2.5">
                      <div>
                        <p className="line-clamp-2 text-[12px] font-semibold leading-snug text-[#172B3A]">
                          {rel.productCode || rel.title}
                        </p>
                        <p className="mt-0.5 line-clamp-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#476277]">
                          {relCatName}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-medium text-[#14367D]">
                          {rel.availabilityLabel || 'Enquire'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => onToggleFavorite(rel.id, e)}
                          aria-label={
                            relFav ? 'Remove related item from favourites' : 'Save related item'
                          }
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] active:scale-90"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              relFav ? 'fill-[#14367D] text-[#14367D]' : 'text-[#476277]'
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

        {/* ====================================================================
            HARDWARE ASSURANCE STRIP
           ==================================================================== */}
        <VerticalScrollCard index={3}>
        <section
          aria-label="TAITON Hardware Standards"
          className="taiton-crystal-surface mt-5 grid w-full grid-cols-3 gap-2 !rounded-2xl p-3"
        >
          <div className="flex flex-col items-center text-center">
            <ShieldCheck className="h-4 w-4 text-[#14367D]" />
            <span className="mt-1 text-[10.5px] font-semibold text-[#172B3A]">EN / DIN Tested</span>
            <span className="text-[9.5px] text-[#476277]">Certified Precision</span>
          </div>
          <div className="flex flex-col items-center border-x border-[#D5E8F5] px-1 text-center">
            <Sparkles className="h-4 w-4 text-[#14367D]" />
            <span className="mt-1 text-[10.5px] font-semibold text-[#172B3A]">Custom Finishes</span>
            <span className="text-[9.5px] text-[#476277]">PVD Sample Kits</span>
          </div>
          <div className="flex flex-col items-center text-center">
            <Ruler className="h-4 w-4 text-[#14367D]" />
            <span className="mt-1 text-[10.5px] font-semibold text-[#172B3A]">CAD &amp; Spec Desk</span>
            <span className="text-[9.5px] text-[#476277]">Studio Support</span>
          </div>
        </section>
        </VerticalScrollCard>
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
            <div className="mx-auto flex max-w-3xl items-center justify-end pr-[15px]">
              <button
                type="button"
                data-testid="detail-bucket-button"
                onClick={handleOpenBucketScreen}
                aria-label={`Open Bucket confirmation (${totalBucketUnits} units)`}
                className="taiton-liquid-control pointer-events-auto relative flex h-8 w-8 items-center justify-center rounded-full text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.28)] transition-transform active:scale-90"
              >
                <Briefcase className="h-4 w-4 text-[#14367D]" />
                {totalBucketUnits > 0 && (
                  <span
                    data-testid="detail-bucket-badge"
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14367D] px-1 font-mono text-[9px] font-bold tabular-nums text-[#FFFFFF]"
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
          STICKY BOTTOM CRYSTAL ACTIONS (MINIATURE TRUCK + "ADD TO BUCKET" + "REQUEST QUOTATION")
          Rendered via portal so parent motion transforms never trap position: fixed.
         ====================================================================== */}
      {isActive &&
        isPresent &&
        !quoteModalOpen &&
        !truckPreviewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="product-sticky-actions"
            className="fixed inset-x-0 z-40 border-t border-[#D5E8F5] bg-[#FFFFFF]/[0.92] px-3.5 py-2 backdrop-blur-xl"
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
                  className="inline-flex h-[38px] flex-1 items-center justify-between gap-1 rounded-xl border border-[#14367D] bg-[#EAF6FF] px-1.5 text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.24)] sm:h-[40px] sm:px-2"
                >
                  <div className="relative flex items-center">
                    {truckAnimSeq > 0 && !shouldReduceMotion && (
                      <motion.span
                        key={`pkg-fly-${truckAnimSeq}`}
                        aria-hidden="true"
                        initial={{ opacity: 0.95, x: 24, y: -22, scale: 0.72 }}
                        animate={{
                          opacity: [0.95, 1, 0],
                          x: [24, 8, 0],
                          y: [-22, -9, 1],
                          scale: [0.72, 1.05, 0.55],
                        }}
                        transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute left-1/2 top-0 z-30 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-[#87CEEB] bg-[#FFFFFF] shadow-sm"
                      >
                        <Package className="h-3 w-3 text-[#14367D]" />
                      </motion.span>
                    )}
                    <motion.button
                      type="button"
                      key={`truck-btn-${truckAnimSeq}`}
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
                      className="flex h-7 shrink-0 items-center justify-center rounded-lg bg-[#FFFFFF] px-1.5 shadow-[0_2px_6px_-2px_rgba(20,54,125,0.18)] transition-transform active:scale-90"
                    >
                      <img
                        src={taitonAcePickupImg}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="h-[19px] w-auto shrink-0 object-contain"
                      />
                    </motion.button>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-1 px-0.5">
                    <button
                      type="button"
                      onClick={handleDecrementBucket}
                      aria-label={`Decrease quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E8F5] bg-[#FFFFFF] text-[#14367D] transition-transform active:scale-90"
                    >
                      <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>

                    <span
                      data-testid="detail-bucket-qty"
                      className="min-w-[18px] text-center font-mono text-[12px] font-bold tabular-nums text-[#14367D]"
                    >
                      {bucketQuantity}
                    </span>

                    <button
                      type="button"
                      onClick={handleIncrementBucket}
                      aria-label={`Increase quantity for ${displayCode}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#14367D] text-[#FFFFFF] transition-transform active:scale-90"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleAddFirstToBucket}
                  className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#14367D] bg-[#14367D] px-2.5 font-sans text-[10px] font-bold uppercase tracking-[0.06em] leading-none text-[#FFFFFF] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.45)] transition-all active:scale-[0.98] sm:h-[40px] sm:text-[11px] sm:tracking-[0.1em]"
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0" />
                  <span>Add to Bucket</span>
                </button>
              )}

              <button
                type="button"
                data-testid="detail-request-quotation-btn"
                onClick={() => setQuoteModalOpen(true)}
                className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D5E8F5] bg-[#EAF6FF] px-2.5 font-sans text-[10px] font-semibold uppercase tracking-[0.06em] leading-none text-[#14367D] transition-all hover:border-[#87CEEB] active:scale-[0.98] sm:h-[40px] sm:text-[11px] sm:tracking-[0.1em]"
              >
                <Send className="h-3.5 w-3.5 shrink-0 text-[#14367D]" />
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
            className="fixed inset-0 z-[95] flex items-end justify-center bg-[#172B3A]/45 px-2.5 pt-4 backdrop-blur-md sm:items-center sm:p-4"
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
              className="taiton-crystal-surface flex w-full max-w-md flex-col overflow-hidden !rounded-[24px] !bg-[#FFFFFF]/[0.96] p-4 text-[#172B3A] shadow-2xl sm:!rounded-[28px]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D5E8F5] pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={taitonAcePickupImg}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="h-7 w-auto shrink-0 object-contain"
                  />
                  <div>
                    <h3 className="font-display text-[17px] font-semibold leading-tight text-[#172B3A]">
                      Truck Preview
                    </h3>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#476277]">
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
                  <X className="h-4 w-4 text-[#14367D]" />
                </button>
              </div>

              <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5">
                {enquiryList.length === 0 ? (
                  <div className="rounded-2xl border border-[#D5E8F5] bg-[#EAF6FF]/65 p-6 text-center">
                    <p className="font-display text-sm font-semibold text-[#172B3A]">
                      Truck is empty
                    </p>
                    <p className="mt-1 text-xs text-[#476277]">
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
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#D5E8F5] bg-[#FFFFFF]/90 p-2.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#D5E8F5] bg-white">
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
                            <p className="truncate text-[13px] font-semibold text-[#172B3A]">
                              {code}
                            </p>
                            <p className="truncate font-mono text-[10px] text-[#14367D]">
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
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[18px] text-center font-mono text-[11px] font-bold tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateBucketQuantityByKey(entry.key, entry.quantity + 1)}
                            aria-label={`Increase quantity for ${code}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeShopEnquiryItem(entry.key)}
                            aria-label={`Remove ${code}`}
                            className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[#476277] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-3 shrink-0 border-t border-[#D5E8F5] pt-3">
                <button
                  type="button"
                  onClick={handleOpenBucketScreen}
                  className="flex h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#14367D] bg-[#14367D] px-4 font-sans text-[13px] font-semibold text-white shadow-sm transition-transform active:scale-[0.98]"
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
                : 'border-[#87CEEB] bg-[#14367D]/95 text-white'
            }`}
          >
            {shareFeedback.text}
          </div>,
          document.body,
        )}

      {!onOpenBucket && (
        <BucketScreen
          open={localBucketOpen}
          onClose={() => setLocalBucketOpen(false)}
        />
      )}
    </div>
  );
}
