import React, { useCallback, useRef, useState } from 'react';
import { PRODUCT_CATEGORY_OPTIONS } from './tproDoorCatalog';
import { TPRO_SAMPLE_ROOMS, type TProSampleRoomAsset } from './tproRoomPresets';
import type {
  TProFlowStep,
  TProProductCategoryId,
  TProRoomImageAsset,
} from './tproTypes';

interface TProUploadCategoryStepProps {
  step: Extract<TProFlowStep, 'upload' | 'category-select'>;
  imageAsset: TProRoomImageAsset | null;
  selectedCategory: TProProductCategoryId | null;
  onImageReady: (asset: TProRoomImageAsset) => void;
  onRemoveImage: () => void;
  onProceedToCategory: () => void;
  onSelectCategory: (categoryId: TProProductCategoryId) => void;
  errorMessage?: string | null;
  onClearError?: () => void;
}

const MAX_UPLOAD_DIMENSION = 1600;
const MAX_RAW_FILE_BYTES = 25 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image from device storage.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const payload = dataUrl.slice(commaIdx + 1);
  if (dataUrl.slice(0, commaIdx).includes(';base64')) {
    return Math.floor((payload.length * 3) / 4);
  }
  return payload.length;
}

async function normalizeImageAsset(
  rawDataUrl: string,
  fileName: string,
  mimeType: string,
  source: TProRoomImageAsset['source']
): Promise<TProRoomImageAsset> {
  const img = await loadHtmlImage(rawDataUrl);
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1200);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 800);

  let finalDataUrl = rawDataUrl;
  let finalMime = mimeType || 'image/jpeg';
  let finalW = naturalW;
  let finalH = naturalH;

  const isSvg = finalMime === 'image/svg+xml' || rawDataUrl.startsWith('data:image/svg+xml');
  const needsResize =
    Math.max(naturalW, naturalH) > MAX_UPLOAD_DIMENSION ||
    (!isSvg && estimateDataUrlBytes(rawDataUrl) > 3 * 1024 * 1024);

  if (!isSvg && needsResize) {
    const scale = Math.min(1, MAX_UPLOAD_DIMENSION / Math.max(naturalW, naturalH));
    finalW = Math.max(1, Math.round(naturalW * scale));
    finalH = Math.max(1, Math.round(naturalH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = finalW;
    canvas.height = finalH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, finalW, finalH);
      finalMime = 'image/jpeg';
      finalDataUrl = canvas.toDataURL('image/jpeg', 0.88);
    }
  }

  return {
    id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dataUrl: finalDataUrl,
    fileName,
    mimeType: finalMime,
    source,
    width: finalW,
    height: finalH,
    bytes: estimateDataUrlBytes(finalDataUrl),
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export const TProUploadCategoryStep: React.FC<TProUploadCategoryStepProps> = ({
  step,
  imageAsset,
  selectedCategory,
  onImageReady,
  onRemoveImage,
  onProceedToCategory,
  onSelectCategory,
  errorMessage,
  onClearError,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const visibleError = localError || errorMessage || null;

  const processSelectedFile = useCallback(
    async (file: File, source: 'gallery' | 'camera') => {
      onClearError?.();
      setLocalError(null);

      if (!file.type.startsWith('image/')) {
        setLocalError('Please choose an image file (JPG, PNG, or WebP).');
        return;
      }
      if (file.size > MAX_RAW_FILE_BYTES) {
        setLocalError('Image exceeds the 25 MB upload limit. Please select a smaller photo.');
        return;
      }

      setIsProcessing(true);
      try {
        const rawUrl = await readFileAsDataUrl(file);
        const asset = await normalizeImageAsset(
          rawUrl,
          file.name || (source === 'camera' ? 'camera-room.jpg' : 'room-photo.jpg'),
          file.type || 'image/jpeg',
          source
        );
        onImageReady(asset);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to load the selected image.');
      } finally {
        setIsProcessing(false);
      }
    },
    [onClearError, onImageReady]
  );

  const handleFileInputChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>, source: 'gallery' | 'camera') => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      await processSelectedFile(file, source);
    },
    [processSelectedFile]
  );

  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (!file) return;
      await processSelectedFile(file, 'gallery');
    },
    [processSelectedFile]
  );

  const handleSelectSampleRoom = useCallback(
    async (sample: TProSampleRoomAsset) => {
      onClearError?.();
      setLocalError(null);
      setIsProcessing(true);
      try {
        const asset = await normalizeImageAsset(
          sample.imageUrl,
          `${sample.id}.svg`,
          'image/svg+xml',
          'sample'
        );
        onImageReady(asset);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to load sample room.');
      } finally {
        setIsProcessing(false);
      }
    },
    [onClearError, onImageReady]
  );

  const showCategoryStep = step === 'category-select' && imageAsset !== null;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FAFAFC]">
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="tpro-gallery-input"
        onChange={(e) => {
          void handleFileInputChange(e, 'gallery');
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="tpro-camera-input"
        onChange={(e) => {
          void handleFileInputChange(e, 'camera');
        }}
      />

      {visibleError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-start justify-between gap-2"
        >
          <span>{visibleError}</span>
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              onClearError?.();
            }}
            className="text-red-500 hover:text-red-700 font-semibold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {imageAsset ? (
        <div
          className="rounded-2xl border border-[#D6D6D6] bg-white overflow-hidden shadow-xs"
          data-testid="tpro-image-preview-card"
        >
          <div
            className={`relative bg-[#F5F5F7] flex items-center justify-center overflow-hidden ${
              showCategoryStep ? 'max-h-[168px]' : 'max-h-[260px]'
            }`}
          >
            <img
              src={imageAsset.dataUrl}
              alt="Uploaded room preview"
              className={`w-full object-contain block ${
                showCategoryStep ? 'max-h-[168px]' : 'max-h-[260px]'
              }`}
              data-testid="tpro-uploaded-room-img"
            />
          </div>

          <div className="px-3.5 py-2.5 border-t border-[#E8E8ED] flex flex-wrap items-center justify-between gap-2 bg-white">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1D1D1F] truncate">{imageAsset.fileName}</p>
              <p className="text-[11px] text-[#707070]">
                {imageAsset.width} x {imageAsset.height}px · {formatBytes(imageAsset.bytes)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => galleryInputRef.current?.click()}
                data-testid="tpro-replace-photo-btn"
                className="px-2.5 py-1.5 rounded-lg border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[11px] font-medium text-[#1D1D1F] transition-colors"
              >
                Replace
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => cameraInputRef.current?.click()}
                data-testid="tpro-retake-camera-btn"
                className="px-2.5 py-1.5 rounded-lg border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[11px] font-medium text-[#1D1D1F] transition-colors"
              >
                Camera
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onRemoveImage}
                data-testid="tpro-remove-photo-btn"
                className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-[11px] font-medium text-red-700 transition-colors"
              >
                Remove
              </button>
            </div>
          </div>

          {!showCategoryStep && (
            <div className="px-3.5 pb-3 pt-1 flex justify-end">
              <button
                type="button"
                onClick={onProceedToCategory}
                data-testid="tpro-continue-to-category-btn"
                className="w-full py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors"
              >
                Continue with this room photo
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            void handleDrop(e);
          }}
          className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors bg-white ${
            isDragging ? 'border-[#0071E3] bg-blue-50/40' : 'border-[#D6D6D6]'
          }`}
          data-testid="tpro-upload-dropzone"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5F5F7] border border-[#E8E8ED] flex items-center justify-center text-[#0071E3] mb-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <h3 className="text-sm font-semibold text-[#1D1D1F]">Upload Your Room Photo</h3>
          <p className="text-xs text-[#707070] mt-1 max-w-xs mx-auto leading-relaxed">
            Your original room stays unchanged. You will mark only the door opening for installation.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => galleryInputRef.current?.click()}
              data-testid="tpro-upload-gallery-btn"
              className="py-2.5 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              {isProcessing ? 'Loading…' : 'Gallery Upload'}
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => cameraInputRef.current?.click()}
              data-testid="tpro-capture-camera-btn"
              className="py-2.5 px-3 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              Take Photo
            </button>
          </div>

          {TPRO_SAMPLE_ROOMS.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#E8E8ED] text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#707070] mb-2">
                Or test with a sample room image
              </p>
              <div className="grid grid-cols-2 gap-2">
                {TPRO_SAMPLE_ROOMS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      void handleSelectSampleRoom(sample);
                    }}
                    data-testid={`tpro-sample-${sample.id}`}
                    className="group rounded-xl border border-[#E2E2E7] bg-[#FAFAFC] hover:border-[#0071E3] p-2 text-left transition-colors"
                  >
                    <div className="h-20 rounded-lg overflow-hidden bg-white border border-[#EAEAEF] mb-1.5">
                      <img
                        src={sample.imageUrl}
                        alt={sample.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-[11px] font-semibold text-[#1D1D1F] truncate group-hover:text-[#0071E3]">
                      {sample.title}
                    </p>
                    <p className="text-[10px] text-[#707070] truncate">{sample.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showCategoryStep && (
        <section
          className="rounded-2xl border border-[#D6D6D6] bg-white p-4 space-y-3 shadow-xs"
          data-testid="tpro-category-selector"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-[#0071E3] text-white flex items-center justify-center text-xs font-bold shrink-0">
              T
            </div>
            <div className="rounded-2xl rounded-tl-xs bg-[#F5F5F7] px-3.5 py-2.5 flex-1">
              <p className="text-xs font-semibold text-[#1D1D1F]">
                What would you like to install in this space?
              </p>
              <p className="text-[11px] text-[#707070] mt-0.5">
                Select a category below to begin AI space analysis and doorway marking.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Product categories">
            {PRODUCT_CATEGORY_OPTIONS.map((option) => {
              const isSelected = selectedCategory === option.id;
              const isDisabled = !option.enabled;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                  onClick={() => {
                    if (option.enabled) {
                      onSelectCategory(option.id);
                    }
                  }}
                  data-testid={`tpro-category-${option.id}`}
                  className={`rounded-xl border px-3 py-2 text-left transition-all flex items-center justify-between gap-2 ${
                    isDisabled
                      ? 'border-[#E8E8ED] bg-[#F5F5F7] text-[#8E8E93] opacity-75 cursor-not-allowed'
                      : isSelected
                      ? 'border-[#0071E3] bg-blue-50/70 text-[#1D1D1F] ring-2 ring-[#0071E3]/20'
                      : 'border-[#D6D6D6] bg-white hover:border-[#0071E3] hover:bg-[#FAFAFC] text-[#1D1D1F]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{option.label}</p>
                    <p className="text-[11px] text-[#707070] mt-0.5 truncate">
                      {option.description}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      option.enabled
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-[#E5E5EA] text-[#6E6E73]'
                    }`}
                  >
                    {option.statusLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
