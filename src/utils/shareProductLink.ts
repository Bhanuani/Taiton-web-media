import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { isNativeAndroid } from '../native/capacitorBridge';

export type ShareProductOutcome =
  | { status: 'shared' }
  | { status: 'copied'; message: string }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

const CANONICAL_PUBLIC_WEB_URL = 'https://bhanuani.github.io/Taiton-web-media/';

export interface ParsedWebShopHash {
  open: boolean;
  categoryId: string | null;
  productId: string | null;
}

export function parseWebShopHash(hash: string): ParsedWebShopHash {
  if (!hash || !hash.startsWith('#shop')) {
    return { open: false, categoryId: null, productId: null };
  }
  const queryIdx = hash.indexOf('?');
  if (queryIdx < 0) {
    return { open: true, categoryId: null, productId: null };
  }
  const params = new URLSearchParams(hash.slice(queryIdx + 1));
  return {
    open: true,
    categoryId: params.get('cat')?.trim() || null,
    productId: params.get('product')?.trim() || null,
  };
}

export function buildWebShopHash(options?: {
  categoryId?: string | null;
  productId?: string | null;
}): string {
  const params = new URLSearchParams();
  if (options?.categoryId) {
    params.set('cat', options.categoryId);
  }
  if (options?.productId) {
    params.set('product', options.productId);
  }
  const qs = params.toString();
  return qs ? `#shop?${qs}` : '#shop';
}

export function buildProductShareUrl(
  productId: string,
  categoryId?: string | null,
): string {
  const hash = buildWebShopHash({ categoryId: categoryId ?? null, productId });
  if (typeof window !== 'undefined' && !isNativeAndroid()) {
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }
  return `${CANONICAL_PUBLIC_WEB_URL}${hash}`;
}

/**
 * Shares a TAITON product via Capacitor native chooser / Web Share API when supported,
 * or copies the product URL to the system clipboard on desktop browsers with honest
 * confirmation/error reporting.
 */
export async function shareProductOrCopyLink(params: {
  productId: string;
  title: string;
  categoryId?: string | null;
  categoryName?: string | null;
  finishName?: string | null;
}): Promise<ShareProductOutcome> {
  const shareTitle = `${params.title} — TAITON Architectural Hardware`;
  const shareText = `${params.title}${params.categoryName ? ` (${params.categoryName})` : ''}${
    params.finishName ? ` • Finish: ${params.finishName}` : ''
  }`;
  const productUrl = buildProductShareUrl(params.productId, params.categoryId);

  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title: shareTitle,
        text: shareText,
        url: productUrl,
        dialogTitle: 'Share TAITON Product',
      });
      return { status: 'shared' };
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('cancel')) {
        return { status: 'cancelled' };
      }
      // Fall through to Web Share / clipboard if native share sheet unavailable
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: productUrl,
      });
      return { status: 'shared' };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Fall through to clipboard when desktop navigator.share rejects for non-cancel reasons
    }
  }

  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return {
      status: 'failed',
      message: 'Clipboard access is unavailable in this browser context.',
    };
  }

  try {
    await navigator.clipboard.writeText(productUrl);
    return {
      status: 'copied',
      message: 'Product link copied to clipboard.',
    };
  } catch {
    return {
      status: 'failed',
      message: 'Could not copy link. Please allow clipboard access in your browser.',
    };
  }
}

export function useShareFeedback(durationMs = 3200) {
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showFromOutcome = useCallback(
    (outcome: ShareProductOutcome) => {
      if (outcome.status !== 'copied' && outcome.status !== 'failed') return;
      setFeedback({
        kind: outcome.status === 'copied' ? 'ok' : 'err',
        text: outcome.message,
      });
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setFeedback(null);
      }, durationMs);
    },
    [durationMs],
  );

  return { feedback, showFromOutcome };
}
