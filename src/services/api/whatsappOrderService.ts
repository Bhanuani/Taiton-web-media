import { getBucketTotalUnits, type ShopEnquiryItem } from '../../data/shopEnquiryStore';

export interface WhatsAppOrderLineItem {
  productId: string;
  productCode: string;
  productName: string;
  finishId?: string;
  finishName: string;
  finishCode?: string;
  quantity: number;
}

export interface WhatsAppOrderConfig {
  configured: boolean;
  endpointUrl: string | null;
  reasonIfUnconfigured?: string;
}

export interface WhatsAppOrderSubmissionResult {
  status: 'sent' | 'configuration_pending' | 'failed';
  message: string;
  summaryText: string;
  items: WhatsAppOrderLineItem[];
}

function getTrimmedEnv(key: string): string {
  const val = (import.meta.env as Record<string, string | undefined> | undefined)?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

function isRealBackendBaseUrl(url: string): boolean {
  if (!url) return false;
  if (!/^https?:\/\//i.test(url)) return false;
  if (url.includes('yourdomain.com') || url.includes('example.com')) return false;
  return true;
}

/**
 * Resolves runtime WhatsApp backend configuration strictly from environment variables.
 * Company WhatsApp phone numbers and Cloud API access tokens must remain on the backend server
 * and are never stored or logged in the frontend bundle.
 */
export function getWhatsAppOrderConfig(): WhatsAppOrderConfig {
  const apiBase = getTrimmedEnv('VITE_API_BASE_URL').replace(/\/+$/, '');
  const orderPath = getTrimmedEnv('VITE_WHATSAPP_ORDER_PATH') || '/api/whatsapp/orders';
  const enabledFlag = getTrimmedEnv('VITE_WHATSAPP_ORDER_ENABLED').toLowerCase() === 'true';

  if (!enabledFlag || !isRealBackendBaseUrl(apiBase)) {
    return {
      configured: false,
      endpointUrl: null,
      reasonIfUnconfigured:
        'WhatsApp company credentials and endpoint are not configured yet. Your Bucket items remain saved.',
    };
  }

  return {
    configured: true,
    endpointUrl: `${apiBase}${orderPath.startsWith('/') ? orderPath : `/${orderPath}`}`,
  };
}

export function mapBucketItemsToOrderLines(
  items: readonly ShopEnquiryItem[],
): WhatsAppOrderLineItem[] {
  return items
    .filter((entry) => entry.quantity >= 1)
    .map((entry) => ({
      productId: entry.productId,
      productCode: entry.productCode || entry.title,
      productName: entry.productName || entry.title,
      finishId: entry.finishId,
      finishName: entry.finishName || 'Standard Finish',
      finishCode: entry.finishCode,
      quantity: Math.max(1, Math.floor(entry.quantity)),
    }));
}

/**
 * Builds a single structured WhatsApp order summary message from all current Bucket entries.
 */
export function buildBucketWhatsAppOrderMessage(items: readonly ShopEnquiryItem[]): {
  summaryText: string;
  lines: WhatsAppOrderLineItem[];
  totalUnits: number;
} {
  const lines = mapBucketItemsToOrderLines(items);
  const totalUnits = getBucketTotalUnits(items);

  if (lines.length === 0) {
    return {
      summaryText: '',
      lines: [],
      totalUnits: 0,
    };
  }

  const formattedRows = lines.map((line, idx) => {
    const finishDisplay = line.finishCode
      ? `${line.finishName} (${line.finishCode})`
      : line.finishName;
    return [
      `${idx + 1}. Code: ${line.productCode}`,
      `   Product: ${line.productName}`,
      `   Finish: ${finishDisplay}`,
      `   Quantity: ${line.quantity}`,
    ].join('\n');
  });

  const summaryText = [
    '*TAITON Architectural Hardware — Bucket Order Summary*',
    ...formattedRows,
    `Total Entries: ${lines.length} | Total Quantity: ${totalUnits}`,
  ].join('\n\n');

  return {
    summaryText,
    lines,
    totalUnits,
  };
}

/**
 * Adapter that submits the single Bucket summary order to the configured backend WhatsApp bridge.
 * Never fabricates success or credentials; preserves Bucket state whenever unconfigured or failed.
 */
export async function submitBucketOrderViaWhatsApp(
  items: readonly ShopEnquiryItem[],
): Promise<WhatsAppOrderSubmissionResult> {
  const { summaryText, lines } = buildBucketWhatsAppOrderMessage(items);
  if (lines.length === 0) {
    return {
      status: 'failed',
      message: 'Your Bucket is empty. Add at least one product before confirming.',
      summaryText: '',
      items: [],
    };
  }

  const config = getWhatsAppOrderConfig();
  if (!config.configured || !config.endpointUrl) {
    return {
      status: 'configuration_pending',
      message:
        config.reasonIfUnconfigured ||
        'WhatsApp confirmation is pending company API configuration. Your Bucket items are safe.',
      summaryText,
      items: lines,
    };
  }

  try {
    const response = await fetch(config.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        source: 'taiton-mobile-bucket',
        items: lines,
        message: summaryText,
        submittedAt: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      return {
        status: 'failed',
        message: `Order submission could not be completed (HTTP ${response.status}). Your Bucket has been preserved.`,
        summaryText,
        items: lines,
      };
    }

    return {
      status: 'sent',
      message: 'Order summary submitted to TAITON WhatsApp desk.',
      summaryText,
      items: lines,
    };
  } catch {
    return {
      status: 'failed',
      message:
        'Unable to reach the TAITON order service right now. Your Bucket items have been preserved.',
      summaryText,
      items: lines,
    };
  }
}
