import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type FormEvent } from 'react';
import { AlertCircle, FileSpreadsheet, FileText, Film, X } from 'lucide-react';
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
import { TaitonOrbitLoader, TaitonSuccessCheckmark } from './TaitonMotionFeedback';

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

  const formRef = useRef<HTMLFormElement | null>(null);
  const activeFieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const preKeyboardScrollYRef = useRef<number | null>(null);
  const maxVpHeightRef = useRef<number>(
    typeof window !== 'undefined'
      ? Math.max(window.innerHeight, window.visualViewport?.height ?? window.innerHeight)
      : 0,
  );
  const settleTimersRef = useRef<number[]>([]);

  const clearSettleTimers = useCallback(() => {
    settleTimersRef.current.forEach((tid) => window.clearTimeout(tid));
    settleTimersRef.current = [];
  }, []);

  const ensureFieldVisibleAboveKeyboard = useCallback(
    (fieldEl: HTMLInputElement | HTMLTextAreaElement, behavior: ScrollBehavior = 'smooth') => {
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      if (!fieldEl || !fieldEl.isConnected) return;

      const vv = window.visualViewport;
      const vpHeight = vv ? vv.height : window.innerHeight;
      if (vpHeight <= 0) return;

      const headerEl =
        document.querySelector('[data-testid="contact-us-header"]') ||
        document.querySelector('header.sticky');
      const navEl = document.querySelector('[data-testid="mobile-bottom-nav"]');

      const headerBottom = headerEl ? Math.max(0, headerEl.getBoundingClientRect().bottom) : 0;
      const navRect = navEl ? navEl.getBoundingClientRect() : null;
      const navVisibleTop =
        navRect && navRect.height > 0 && navRect.top < vpHeight ? navRect.top : vpHeight;

      const safeTop = headerBottom + 12;
      const safeBottom = Math.max(safeTop + 44, navVisibleTop - 14);
      const rect = fieldEl.getBoundingClientRect();

      let delta = 0;
      if (rect.bottom > safeBottom) {
        delta = rect.bottom - safeBottom;
        if (rect.top - delta < safeTop) {
          delta = rect.top - safeTop;
        }
      } else if (rect.top < safeTop) {
        delta = rect.top - safeTop;
      }

      if (Math.abs(delta) > 2) {
        const nextY = Math.max(0, Math.round(window.scrollY + delta));
        window.scrollTo({ top: nextY, behavior });
      }
    },
    [],
  );

  const scheduleVisibilityChecks = useCallback(
    (fieldEl: HTMLInputElement | HTMLTextAreaElement) => {
      clearSettleTimers();
      window.requestAnimationFrame(() => ensureFieldVisibleAboveKeyboard(fieldEl, 'smooth'));
      for (const delay of [160, 320, 480]) {
        const tid = window.setTimeout(() => {
          if (activeFieldRef.current === fieldEl) {
            ensureFieldVisibleAboveKeyboard(fieldEl, delay >= 320 ? 'auto' : 'smooth');
          }
        }, delay);
        settleTimersRef.current.push(tid);
      }
    },
    [clearSettleTimers, ensureFieldVisibleAboveKeyboard],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const handleViewportResize = () => {
      const currentHeight = vv ? vv.height : window.innerHeight;
      if (currentHeight > maxVpHeightRef.current) {
        maxVpHeightRef.current = currentHeight;
      }

      const activeEl = activeFieldRef.current;
      const prevHeight = maxVpHeightRef.current;
      const keyboardLikelyClosed = prevHeight > 0 && prevHeight - currentHeight < 80;

      if (activeEl && !keyboardLikelyClosed) {
        window.requestAnimationFrame(() => ensureFieldVisibleAboveKeyboard(activeEl, 'auto'));
      } else if (keyboardLikelyClosed && preKeyboardScrollYRef.current !== null && !activeEl) {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        const targetY = Math.min(Math.max(0, preKeyboardScrollYRef.current), maxScroll);
        preKeyboardScrollYRef.current = null;
        if (Math.abs(window.scrollY - targetY) > 6) {
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        }
      }
    };

    vv?.addEventListener('resize', handleViewportResize);
    vv?.addEventListener('scroll', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);
    return () => {
      vv?.removeEventListener('resize', handleViewportResize);
      vv?.removeEventListener('scroll', handleViewportResize);
      window.removeEventListener('resize', handleViewportResize);
      clearSettleTimers();
    };
  }, [clearSettleTimers, ensureFieldVisibleAboveKeyboard]);

  const handleFormFocusCapture = useCallback(
    (e: FocusEvent<HTMLFormElement>) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
      if (target instanceof HTMLInputElement && target.type === 'file') return;

      if (preKeyboardScrollYRef.current === null && activeFieldRef.current === null) {
        preKeyboardScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
      }
      activeFieldRef.current = target;
      scheduleVisibilityChecks(target);
    },
    [scheduleVisibilityChecks],
  );

  const handleFormBlurCapture = useCallback(() => {
    window.setTimeout(() => {
      const active = document.activeElement;
      const formEl = formRef.current;
      const stillInThisForm =
        Boolean(formEl && active && formEl.contains(active)) &&
        (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
        !(active instanceof HTMLInputElement && active.type === 'file');

      if (!stillInThisForm) {
        activeFieldRef.current = null;
        clearSettleTimers();
        if (typeof window !== 'undefined') {
          const maxScroll = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight,
          );
          if (window.scrollY > maxScroll + 2) {
            window.scrollTo({ top: maxScroll, behavior: 'smooth' });
          } else if (preKeyboardScrollYRef.current !== null) {
            const vv = window.visualViewport;
            const vpH = vv ? vv.height : window.innerHeight;
            if (maxVpHeightRef.current - vpH < 80) {
              const targetY = Math.min(Math.max(0, preKeyboardScrollYRef.current), maxScroll);
              preKeyboardScrollYRef.current = null;
              if (Math.abs(window.scrollY - targetY) > 12) {
                window.scrollTo({ top: targetY, behavior: 'smooth' });
              }
            }
          }
        }
      }
    }, 60);
  }, [clearSettleTimers]);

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
    'w-full rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] px-3.5 py-2.5 text-xs font-medium text-[#1D1D1F] placeholder-[#86868B] transition-colors focus:border-[#0066CC] focus:bg-[#FFFFFF] focus:ring-2 focus:ring-[#0066CC]/20 focus:outline-none';

  return (
    <div className="mt-4">
      {submittedMessage ? (
        <div
          role="status"
          aria-live="polite"
          data-testid={`inquiry-pending-${variant}`}
          className="taiton-crystal-surface space-y-3 p-5 text-xs text-[#1D1D1F]"
        >
          <div className="flex items-center gap-3">
            <TaitonSuccessCheckmark
              size="sm"
              title=""
              testId={`inquiry-success-${variant}`}
            />
            <div>
              <div className="font-semibold text-[#1D1D1F]">Request Saved (Pending Integration)</div>
              <p className="mt-1 leading-relaxed text-[#707070]">{submittedMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAfterSubmit}
            className="taiton-bronze-pill-btn rounded-full px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
          >
            Submit Another Request
          </button>
        </div>
      ) : (
        <form
          ref={formRef}
          onSubmit={(e) => void handleSubmit(e)}
          onFocusCapture={handleFormFocusCapture}
          onBlurCapture={handleFormBlurCapture}
          onInputCapture={() => {
            if (activeFieldRef.current) {
              window.requestAnimationFrame(() => {
                if (activeFieldRef.current) {
                  ensureFieldVisibleAboveKeyboard(activeFieldRef.current, 'auto');
                }
              });
            }
          }}
          noValidate
          className="space-y-3"
        >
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

          {/* Apple Minimalist Attachment Picker with Folder Icon */}
          <div className="rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] p-2.5">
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
              className="flex cursor-pointer items-center gap-3 rounded-xl p-1 transition-colors hover:bg-[#F5F5F7]"
            >
              <LiquidGlassFolderIcon className="h-10 w-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-[#1D1D1F]">
                  Attach Files
                </div>
                <div className="truncate text-[10.5px] text-[#707070]">
                  JPG, PNG, WEBP, PDF, XLS, XLSX, MP4, MOV • Max 15 MB
                </div>
              </div>
              <span className="taiton-bronze-pill-btn shrink-0 rounded-full px-3 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em]">
                Browse
              </span>
            </label>

            {attachmentError && (
              <p role="alert" className="mt-2 px-1 text-[11px] font-medium text-[#DC2626]">
                {attachmentError}
              </p>
            )}

            {attachments.length > 0 && (
              <div className="mt-2.5 space-y-1.5 border-t border-[#D6D6D6] pt-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#D6D6D6] bg-[#FFFFFF] px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="h-8 w-8 shrink-0 rounded-md border border-[#D6D6D6] object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D6D6D6] bg-[#F5F5F7] text-[#0066CC]">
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
                        <p className="truncate text-[11.5px] font-semibold text-[#1D1D1F]">
                          {att.name}
                        </p>
                        <p className="font-mono text-[9.5px] uppercase text-[#707070]">
                          {att.extension} • {formatFileSize(att.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#707070] hover:bg-red-50 hover:text-red-600"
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
            className="taiton-bronze-pill-primary flex w-full items-center justify-center gap-2 rounded-full py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <TaitonOrbitLoader size="sm" testId={`inquiry-loader-${variant}`} />
                <span>Saving...</span>
              </>
            ) : (
              'SEND'
            )}
          </button>
        </form>
      )}
    </div>
  );
}
