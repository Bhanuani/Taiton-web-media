import type { CustomerAttachmentMetadata } from '../attachments/customerAttachmentService';

export type CustomerInquiryType = 'cad_team' | 'general_query';

export interface CustomerInquirySubmissionInput {
  inquiryType: CustomerInquiryType;
  customerUserId?: string | null;
  customerName: string;
  mobileNumber: string;
  productNameCode?: string;
  requestText: string;
  attachments: CustomerAttachmentMetadata[];
  source: 'android' | 'web';
}

export interface PendingCustomerInquiryRecord {
  clientRequestId: string;
  userId: string;
  inquiryType: CustomerInquiryType;
  customerName: string;
  mobileNumber: string;
  productNameCode?: string;
  requestText: string;
  attachments: CustomerAttachmentMetadata[];
  source: 'android' | 'web';
  createdAt: number;
  whatsappStatus: 'deferred_unconfigured' | 'sent' | 'failed';
}

export interface CustomerInquirySubmissionResult {
  saved: boolean;
  status: 'pending_whatsapp_integration' | 'failed';
  message: string;
  record?: PendingCustomerInquiryRecord;
}

/**
 * Contract for future server-side WhatsApp Cloud API inquiry delivery.
 * Secrets and Cloud API credentials must always remain server-side.
 */
export interface WhatsAppInquiryDispatchContract {
  endpointPath: '/api/v1/whatsapp/inquiries';
  payload: {
    clientRequestId: string;
    inquiryType: CustomerInquiryType;
    customerName: string;
    customerMobile: string;
    productNameCode?: string;
    requestText: string;
    attachmentUrls: Array<{ name: string; mimeType: string; size: number; url: string }>;
    submittedAtIso: string;
  };
  response: {
    delivered: boolean;
    companyMessageId?: string | null;
    customerMessageId?: string | null;
    status: 'sent' | 'queued' | 'failed';
    retryAfterMs?: number;
    error?: string;
  };
}

const INQUIRY_STORAGE_PREFIX = 'taiton_customer_inquiries_v1_';

function getUserInquiryStorageKey(userId: string | null | undefined): string {
  const safeId = (userId || 'guest').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${INQUIRY_STORAGE_PREFIX}${safeId}`;
}

export function normalizeMobileInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

export function formatMobileDisplay(digits: string): string {
  const clean = normalizeMobileInput(digits);
  if (clean.length <= 5) return clean;
  return `${clean.slice(0, 5)} ${clean.slice(5)}`;
}

export function validateInquiryName(raw: string, label = 'Name / Firm Name'): string | null {
  if (raw.trim().length < 2) {
    return `Please enter ${label} (minimum 2 characters).`;
  }
  return null;
}

export function validateInquiryMobile(rawOrDigits: string): {
  error: string | null;
  normalized: string;
} {
  const trimmed = rawOrDigits.trim();
  const strippedSpaces = trimmed.replace(/\s+/g, '');
  if (!strippedSpaces) {
    return { error: 'Mobile Number is required (10 digits).', normalized: '' };
  }
  if (/[^\d]/.test(strippedSpaces)) {
    return { error: 'Mobile Number must contain digits only.', normalized: '' };
  }
  if (strippedSpaces.length !== 10) {
    return { error: 'Mobile Number must be exactly 10 digits.', normalized: '' };
  }
  return { error: null, normalized: strippedSpaces };
}

export function validateRequiredProductName(raw: string): string | null {
  if (raw.trim().length < 2) {
    return 'Please enter Product Name / Code.';
  }
  return null;
}

export function readScopedPendingInquiries(
  userId: string | null | undefined,
): PendingCustomerInquiryRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getUserInquiryStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const expectedUser = (userId || 'guest').trim() || 'guest';
    return parsed.filter(
      (item): item is PendingCustomerInquiryRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as PendingCustomerInquiryRecord).clientRequestId === 'string' &&
        (item as PendingCustomerInquiryRecord).userId === expectedUser,
    );
  } catch {
    return [];
  }
}

export async function submitCustomerInquiry(
  input: CustomerInquirySubmissionInput,
): Promise<CustomerInquirySubmissionResult> {
  const userId = (input.customerUserId || 'guest').trim() || 'guest';
  const mobileCheck = validateInquiryMobile(input.mobileNumber);
  if (mobileCheck.error) {
    return {
      saved: false,
      status: 'failed',
      message: mobileCheck.error,
    };
  }

  const clientRequestId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `inq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const record: PendingCustomerInquiryRecord = {
    clientRequestId,
    userId,
    inquiryType: input.inquiryType,
    customerName: input.customerName.trim(),
    mobileNumber: mobileCheck.normalized,
    productNameCode: input.productNameCode?.trim() || undefined,
    requestText: input.requestText.trim(),
    attachments: input.attachments,
    source: input.source,
    createdAt: Date.now(),
    whatsappStatus: 'deferred_unconfigured',
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const key = getUserInquiryStorageKey(userId);
      const existing = readScopedPendingInquiries(userId);
      window.localStorage.setItem(key, JSON.stringify([record, ...existing].slice(0, 50)));
    } catch {
      return {
        saved: false,
        status: 'failed',
        message: 'Unable to save your request locally right now.',
      };
    }
  }

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return {
    saved: true,
    status: 'pending_whatsapp_integration',
    message: isOffline
      ? 'Device appears offline. Your request has been saved locally and WhatsApp notifications will be enabled after integration.'
      : 'Your request has been saved. WhatsApp notifications will be enabled after integration.',
    record,
  };
}
