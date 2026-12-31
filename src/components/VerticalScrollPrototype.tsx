import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Heart } from 'lucide-react';
import type { ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import { useActiveCategories, useActiveProducts } from '../services/useCatalogData';
import { CrystalLiquidBackdrop } from './CrystalLiquidBackdrop';
import { attachVerticalScrollDeck } from '../utils/verticalScrollEngine';

interface VerticalScrollPrototypeProps {
  onExit: () => void;
}

/**
 * Isolated vertical scroll animation prototype (`#__vscroll_proto`) matching `shop scrolling.mp4`.
 * Uses existing TAITON Crystal Liquid Glass card styles + real catalogue data without altering
 * any production screens until Phase 6 approval.
 */
export function VerticalScrollPrototype({ onExit }: VerticalScrollPrototypeProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const deckHostRef = useRef<HTMLDivElement | null>(null);
  const velHudRef = useRef<HTMLSpanElement | null>(null);

  const products = useActiveProducts();
  const categories = useActiveCategories();
  const [selectedProduct, setSelectedProduct] = useState<ProductRecord | null>(null);
  const savedScrollTopRef = useRef(0);

  const categoryMap = useMemo(() => {
    const m = new Map<string, string>();
    categories.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [categories]);

  const demoProducts = useMemo(() => products.slice(0, 36), [products]);

  useEffect(() => {
    const host = deckHostRef.current;
    const scroller = scrollContainerRef.current;
    if (!host || !scroller || demoProducts.length === 0) return;

    return attachVerticalScrollDeck(host, {
      scrollRoot: scroller,
      maxVelocityOffsetPx: 24,
      maxVelocityScaleDrop: 0.06,
      onTelemetryChange: (stats) => {
        if (velHudRef.current) {
          velHudRef.current.textContent = `v=${stats.velocityNorm.toFixed(2)} | vis=${stats.visibleCount}`;
        }
      },
    });
  }, [demoProducts.length]);

  useEffect(() => {
    const onBack = (e: Event) => {
      if (selectedProduct) {
        e.preventDefault();
        setSelectedProduct(null);
        return;
      }
      e.preventDefault();
      onExit();
    };
    window.addEventListener('taiton:android-back', onBack);
    return () => window.removeEventListener('taiton:android-back', onBack);
  }, [selectedProduct, onExit]);

  const openDetail = useCallback((p: ProductRecord) => {
    if (scrollContainerRef.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    setSelectedProduct(p);
  }, []);

  const closeDetail = useCallback(() => {
    setSelectedProduct(null);
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
      }
    });
  }, []);

  return (
    <div
      data-vscroll-proto="true"
      className="vscroll-proto-root relative h-screen w-full overflow-hidden bg-[#EAF6FF] text-[#172B3A]"
    >
      <CrystalLiquidBackdrop />

      {/* Header */}
      <header className="taiton-safe-header sticky top-0 z-30 border-b border-[#D5E8F5] bg-[#FFFFFF]/90 px-3.5 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit Prototype"
            className="taiton-liquid-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#14367D] active:scale-90"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 text-center">
            <h1 className="font-display text-[15px] font-semibold tracking-tight text-[#14367D]">
              Vertical Stack Prototype
            </h1>
            <span
              ref={velHudRef}
              className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#476277]"
            >
              v=0.00 | vis=0
            </span>
          </div>

          <div className="rounded-full border border-[#D5E8F5] bg-[#EAF6FF] px-2.5 py-1 font-mono text-[9px] font-semibold text-[#14367D]">
            {demoProducts.length} CARDS
          </div>
        </div>
      </header>

      {/* Scrollable Stacked Card Container */}
      <div
        ref={scrollContainerRef}
        id="vscroll-proto-scroller"
        className="relative z-10 h-[calc(100vh-58px)] w-full overflow-y-auto overflow-x-hidden px-3.5 pb-28 pt-4"
      >
        <div ref={deckHostRef} className="mx-auto grid max-w-2xl grid-cols-2 gap-3.5">
          {demoProducts.map((product, idx) => {
            const imgSrc = imageStorageAdapter.resolveImageUrl(
              product.thumbnail || product.mediaUrl,
              SAFE_FALLBACK_PLACEHOLDER,
            );
            const code = product.productCode || product.title;
            const catName = categoryMap.get(product.categoryId) ?? 'TAITON';

            return (
              <div
                key={product.id}
                data-vproto-card="true"
                data-vproto-idx={idx}
                className="vproto-spatial-slot"
              >
                <div data-vproto-entry="true">
                  <div data-vproto-vel="true">
                    <article
                      onClick={() => openDetail(product)}
                      className="taiton-crystal-card group flex cursor-pointer flex-col overflow-hidden p-2 active:scale-[0.98]"
                    >
                      <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-[15px] border border-white/25 bg-[#FFFFFF]/95">
                        <img
                          src={imgSrc}
                          alt={code}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="h-full w-full object-contain object-center"
                        />
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/90 text-[#14367D]">
                          <Heart className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      <div className="px-1.5 pb-1 pt-2.5">
                        <p className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-[#172B3A]">
                          {code}
                        </p>
                        {product.description && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#476277]">
                            {product.description}
                          </p>
                        )}
                        <div className="mt-2 border-t border-[#D5E8F5] pt-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#14367D]">
                          {catName}
                        </div>
                      </div>
                    </article>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simple Isolated Preview Modal */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071D49]/65 p-5 backdrop-blur-sm"
          onClick={closeDetail}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="taiton-crystal-surface w-full max-w-sm !rounded-[26px] p-5 text-[#172B3A]"
          >
            <div className="aspect-square w-full overflow-hidden rounded-[18px] bg-[#FFFFFF]">
              <img
                src={imageStorageAdapter.resolveImageUrl(
                  selectedProduct.mediaUrl || selectedProduct.thumbnail,
                  SAFE_FALLBACK_PLACEHOLDER,
                )}
                alt={selectedProduct.productCode || selectedProduct.title}
                className="h-full w-full object-contain"
              />
            </div>
            <h2 className="mt-3 font-display text-lg font-semibold text-[#14367D]">
              {selectedProduct.productCode || selectedProduct.title}
            </h2>
            {selectedProduct.description && (
              <p className="mt-1.5 text-xs leading-relaxed text-[#476277]">
                {selectedProduct.description}
              </p>
            )}
            <button
              type="button"
              onClick={closeDetail}
              className="mt-4 w-full rounded-xl bg-[#14367D] py-2.5 font-sans text-xs font-semibold text-white active:scale-[0.98]"
            >
              Return to Prototype List
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
