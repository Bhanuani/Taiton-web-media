export type CustomerAttachmentKind = 'image' | 'pdf' | 'excel' | 'video';

export const MAX_CUSTOMER_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

export const CUSTOMER_ATTACHMENT_ACCEPT =
  '.jpg,.jpeg,.png,.webp,.pdf,.xls,.xlsx,.mp4,.mov,image/jpeg,image/png,image/webp,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,video/mp4,video/quicktime';

const EXTENSION_TO_KIND: Record<string, CustomerAttachmentKind> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  pdf: 'pdf',
  xls: 'excel',
  xlsx: 'excel',
  mp4: 'video',
  mov: 'video',
};

const MIME_TO_KIND: Record<string, CustomerAttachmentKind> = {
  'image/jpeg': 'image',
  'image/jpg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'application/pdf': 'pdf',
  'application/vnd.ms-excel': 'excel',
  'application/msexcel': 'excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'excel',
  'video/mp4': 'video',
  'video/quicktime': 'video',
};

export interface CustomerAttachmentMetadata {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  kind: CustomerAttachmentKind;
  storageStatus: 'pending_upload_backend';
  remoteUrl: string | null;
}

export interface SelectedCustomerAttachment {
  id: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  kind: CustomerAttachmentKind;
  previewUrl: string | null;
}

export interface AttachmentUploadResult {
  uploaded: boolean;
  status: 'pending_backend_configuration' | 'failed';
  message: string;
  attachments: CustomerAttachmentMetadata[];
}

function getFileExtension(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function validateCustomerAttachmentFile(file: File):
  | { valid: true; kind: CustomerAttachmentKind; extension: string; mimeType: string }
  | { valid: false; reason: string } {
  if (!file || typeof file.name !== 'string') {
    return { valid: false, reason: 'Invalid file selected.' };
  }

  const ext = getFileExtension(file.name);
  const extKind = EXTENSION_TO_KIND[ext];
  const rawMime = (file.type || '').trim().toLowerCase();
  const mimeKind = MIME_TO_KIND[rawMime];

  if (!extKind) {
    return {
      valid: false,
      reason: `"${file.name}" is unsupported. Allowed: JPG, JPEG, PNG, WEBP, PDF, XLS, XLSX, MP4, MOV.`,
    };
  }

  if (rawMime && rawMime !== 'application/octet-stream') {
    if (!mimeKind || mimeKind !== extKind) {
      return {
        valid: false,
        reason: `"${file.name}" MIME type (${rawMime}) does not match allowed formats.`,
      };
    }
  }

  if (file.size <= 0) {
    return { valid: false, reason: `"${file.name}" appears to be empty.` };
  }

  if (file.size > MAX_CUSTOMER_ATTACHMENT_BYTES) {
    return {
      valid: false,
      reason: `"${file.name}" exceeds the 15 MB per-file limit (${formatFileSize(file.size)}).`,
    };
  }

  return {
    valid: true,
    kind: extKind,
    extension: ext,
    mimeType: rawMime || (extKind === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
  };
}

export function createSelectedAttachments(files: FileList | File[]): {
  accepted: SelectedCustomerAttachment[];
  errors: string[];
} {
  const list = Array.from(files);
  const accepted: SelectedCustomerAttachment[] = [];
  const errors: string[] = [];

  for (const file of list) {
    const check = validateCustomerAttachmentFile(file);
    if (!check.valid) {
      errors.push(check.reason);
      continue;
    }

    const previewUrl =
      check.kind === 'image' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : null;

    accepted.push({
      id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      name: file.name,
      size: file.size,
      mimeType: check.mimeType,
      extension: check.extension,
      kind: check.kind,
      previewUrl,
    });
  }

  return { accepted, errors };
}

export function revokeAttachmentPreviews(items: readonly SelectedCustomerAttachment[]): void {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return;
  for (const item of items) {
    if (item.previewUrl) {
      try {
        URL.revokeObjectURL(item.previewUrl);
      } catch {
        // Ignore already revoked URLs
      }
    }
  }
}

export function toAttachmentMetadataList(
  items: readonly SelectedCustomerAttachment[],
): CustomerAttachmentMetadata[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    size: item.size,
    mimeType: item.mimeType,
    extension: item.extension,
    kind: item.kind,
    storageStatus: 'pending_upload_backend',
    remoteUrl: null,
  }));
}

/**
 * Abstraction for future authenticated customer attachment uploads (e.g. Supabase Storage RLS or R2).
 * Does NOT call admin upload routes or fabricate upload success.
 */
export async function prepareCustomerAttachmentUpload(
  items: readonly SelectedCustomerAttachment[],
): Promise<AttachmentUploadResult> {
  const metadata = toAttachmentMetadataList(items);
  if (metadata.length === 0) {
    return {
      uploaded: false,
      status: 'pending_backend_configuration',
      message: 'No attachments selected.',
      attachments: [],
    };
  }
  return {
    uploaded: false,
    status: 'pending_backend_configuration',
    message:
      'Selected attachment metadata saved locally. File upload requires customer storage backend configuration.',
    attachments: metadata,
  };
}
