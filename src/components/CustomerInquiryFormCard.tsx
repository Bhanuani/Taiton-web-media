import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, FileText, Film, X } from 'lucide-react';
import {
  CUSTOMER_ATTACHMENT_ACCEPT,
  createSelectedAttachments,
  formatFileSize,
  prepareCustomerAttachmentUpload,
  revokeAttachmentPreviews,
  type SelectedCustomerAttachment,
} from '../services/attachments/customerAttachmentService';
import {
  formatMobileDisplay,
  normalizeMobileInput,
  submitCustomerInquiry,
  validateInquiryMobile,
  validateInquiryName,
  validateRequiredProductName,
  type CustomerInquiryType,
} from '../services/api/customerInquiryService';
import { LiquidGlassFolderIcon } from './LiquidGlassFolderIcon';

interface CustomerInquiryFormCardProps {
  variant: CustomerInquiryType;
  customerUserId?: string | null;
  source: 'android' | 'web';
}

export function CustomerInquiryFormCard({
  variant,
  customerUserId = null,
  source,
}: CustomerInquiryFormCardProps) {
  const isCadTeam = variant === 'cad_team';
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [mobileDigits, setMobileDigits] = useState('');
  const [productNameCode, setProductNameCode] = useState('');
  const [askTaiton, setAskTaiton] = useState('');
  const [attachments, setAttachments] = useState<SelectedCustomerAttachment[]>([]);

  const [formError, setFormError] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const attachmentsRef = useRef<SelectedCustomerAttachment[]>([]);
  attachmentsRef.current = attachments;

  useEffect(() => {
    return () => {
      revokeAttachmentPreviews(attachmentsRef.current);
    };
  }, []);

  const handleMobileChange = (raw: string) => {
    const clean = normalizeMobileInput(raw);
    setMobileDigits(clean);
    if (formError) setFormError(null);
  };

  const handleSelectFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const { accepted, errors } = createSelectedAttachments(fileList);
    if (accepted.length > 0) {
      setAttachments((prev) => [...prev, ...accepted]);
    }
    setAttachmentError(errors.length > 0 ? errors[0] : null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const removed = prev.filter((item) => item.id === id);
      if (removed.length > 0) {
        revokeAttachmentPreviews(removed);
      }
      return prev.filter((item) => item.id !== id);
    });
    setAttachmentError(null);
  };

  const handleResetAfterSubmit = () => {
    revokeAttachmentPreviews(attachments);
    setName('');
    setMobileDigits('');
    setProductNameCode('');
    setAskTaiton('');
    setAttachments([]);
    setFormError(null);
    setAttachmentError(null);
    setSubmittedMessage(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const nameErr = validateInquiryName(name, 'Your Name / Firm Name');
    if (nameErr) {
      setFormError(nameErr);
      return;
    }

    const mobileCheck = validateInquiryMobile(mobileDigits);
    if (mobileCheck.error) {
      setFormError(mobileCheck.error);
      return;
    }

    if (!isCadTeam) {
      const prodErr = validateRequiredProductName(productNameCode);
      if (prodErr) {
        setFormError(prodErr);
        return;
      }
    }

    if (askTaiton.trim().length < 2) {
      setFormError('Please enter your request in Ask Taiton.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const uploadPrep = await prepareCustomerAttachmentUpload(attachments);
      const res = await submitCustomerInquiry({
        inquiryType: variant,
        customerUserId,
        customerName: name,
        mobileNumber: mobileCheck.normalized,
        productNameCode: isCadTeam ? undefined : productNameCode,
        requestText: askTaiton,
        attachments: uploadPrep.attachments,
        source,
      });

      if (!res.saved) {
        setFormError(res.message);
        return;
      }

      revokeAttachmentPreviews(attachments);
      setAttachments([]);
      setSubmittedMessage(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const glassInputClass =
    'w-full rounded-xl border border-white/90 bg-white/[0.82] px-3.5 py-2.5 text-xs font-medium text-[#172B3A] placeholder-[#52657F]/80 shadow-[0_8px_20px_-12px_rgba(20,54,125,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-md transition-colors focus:border-[#14367D] focus:bg-white focus:outline-none';

  return (
    <div className="mt-4">
      {submittedMessage ? (
        <div
          role="status"
          aria-live="polite"
          data-testid={`inquiry-pending-${variant}`}
          className="taiton-crystal-surface space-y-3 p-5 text-xs text-[#172B3A]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#14367D]" />
            <div>
              <div className="font-semibold text-[#14367D]">Request Saved (Pending Integration)</div>
              <p className="mt-1 leading-relaxed text-[#476277]">{submittedMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAfterSubmit}
            className="rounded-xl border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14367D] transition-colors hover:border-[#87CEEB]"
          >
            Submit Another Request
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-3">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/95 px-3 py-2 text-[11.5px] text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="Your Name / Firm Name"
            aria-label="Your Name / Firm Name"
            className={glassInputClass}
          />

          <input
            type="tel"
            inputMode="numeric"
            required
            value={formatMobileDisplay(mobileDigits)}
            onChange={(e) => handleMobileChange(e.target.value)}
            placeholder="Mobile Number"
            aria-label="Mobile Number"
            maxLength={11}
            className={glassInputClass}
          />

          {!isCadTeam && (
            <input
              type="text"
              required
              value={productNameCode}
              onChange={(e) => {
                setProductNameCode(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Product Name / Code"
              aria-label="Product Name / Code"
              className={glassInputClass}
            />
          )}

          <textarea
            rows={3}
            required
            value={askTaiton}
            onChange={(e) => {
              setAskTaiton(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="Ask Taiton"
            aria-label="Ask Taiton"
            className={glassInputClass}
          />

          {/* Liquid-Glass Attachment Picker with Reference Image 5 Folder/File Icon */}
          <div className="rounded-xl border border-white/90 bg-white/75 p-2.5 shadow-[0_8px_20px_-12px_rgba(20,54,125,0.16)] backdrop-blur-md">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              multiple
              accept={CUSTOMER_ATTACHMENT_ACCEPT}
              onChange={(e) => handleSelectFiles(e.target.files)}
              className="sr-only"
            />
            <label
              htmlFor={fileInputId}
              className="flex cursor-pointer items-center gap-3 rounded-lg p-1 transition-colors hover:bg-[#EAF6FF]/75"
            >
              <LiquidGlassFolderIcon className="h-10 w-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-[#14367D]">
                  Attach Files
                </div>
                <div className="truncate text-[10.5px] text-[#52657F]">
                  JPG, PNG, WEBP, PDF, XLS, XLSX, MP4, MOV • Max 15 MB
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[#D5E8F5] bg-white px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#14367D]">
                Browse
              </span>
            </label>

            {attachmentError && (
              <p role="alert" className="mt-2 px-1 text-[11px] font-medium text-red-700">
                {attachmentError}
              </p>
            )}

            {attachments.length > 0 && (
              <div className="mt-2.5 space-y-1.5 border-t border-[#D5E8F5]/75 pt-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#D5E8F5] bg-white/90 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="h-8 w-8 shrink-0 rounded-md border border-[#D5E8F5] object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D]">
                          {att.kind === 'excel' ? (
                            <FileSpreadsheet className="h-4 w-4" />
                          ) : att.kind === 'video' ? (
                            <Film className="h-4 w-4" />
                          ) : (
                            <FileText className="h-4 w-4" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-semibold text-[#172B3A]">
                          {att.name}
                        </p>
                        <p className="font-mono text-[9.5px] uppercase text-[#52657F]">
                          {att.extension} • {formatFileSize(att.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#476277] hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl border border-[#BDEEFF]/60 bg-gradient-to-r from-[#14367D] via-[#0B4F91] to-[#39BDF5] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-white shadow-[0_10px_24px_-8px_rgba(20,54,125,0.35)] transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'SEND'}
          </button>
        </form>
      )}
    </div>
  );
}
