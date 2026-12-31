import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TProOrbitalLoader } from './components/TProOrbitalLoader';
import { PRODUCT_CATEGORY_OPTIONS } from './tproDoorCatalog';
import { TPRO_SAMPLE_ROOMS, type TProSampleRoomAsset } from './tproRoomPresets';
import {
  captureRoomPhotoWithCamera,
  hasNativeCameraBridge,
  loadRoomImageFile,
  normalizeRoomImageUrlAsset,
  RoomCameraError,
  type RoomCameraErrorCode,
} from './utils/roomImageLoader';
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
  onPhotoProcessingChange?: (processing: boolean) => void;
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
  onPhotoProcessingChange,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [processingSource, setProcessingSource] = useState<'camera' | 'gallery' | 'sample' | null>(null);
  const isProcessing = processingSource !== null;

  useEffect(() => {
    onPhotoProcessingChange?.(isProcessing);
  }, [isProcessing, onPhotoProcessingChange]);

  useEffect(() => () => {
    onPhotoProcessingChange?.(false);
  }, [onPhotoProcessingChange]);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = useState<{
    code: RoomCameraErrorCode;
    message: string;
  } | null>(null);

  const visibleError = localError || errorMessage || null;

  const processSelectedFile = useCallback(
    async (file: File, source: 'gallery' | 'camera') => {
      onClearError?.();
      setLocalError(null);
      setCameraNotice(null);
      setProcessingSource(source);
      try {
        const asset = await loadRoomImageFile(file, source);
        onImageReady(asset);
      } catch (err) {
        setLocalError(
          err instanceof Error
            ? err.message
            : 'Unable to decode the selected image. Supported formats: JPEG, JPG, PNG, WebP, HEIC/HEIF.'
        );
      } finally {
        setProcessingSource(null);
      }
    },
    [onClearError, onImageReady]
  );

  const handleOpenGallery = useCallback(() => {
    onClearError?.();
    setLocalError(null);
    setCameraNotice(null);
    galleryInputRef.current?.click();
  }, [onClearError]);

  const handleTakePhoto = useCallback(async () => {
    onClearError?.();
    setLocalError(null);
    setCameraNotice(null);

    if (!hasNativeCameraBridge()) {
      cameraInputRef.current?.click();
      return;
    }

    setProcessingSource('camera');
    try {
      const asset = await captureRoomPhotoWithCamera();
      onImageReady(asset);
    } catch (err) {
      if (err instanceof RoomCameraError) {
        if (err.code === 'cancelled') {
          return;
        }
        if (
          err.code === 'permission-denied' ||
          err.code === 'permission-permanently-denied' ||
          err.code === 'no-camera'
        ) {
          setCameraNotice({ code: err.code, message: err.message });
          return;
        }
        setLocalError(err.message);
        return;
      }
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Unable to capture photo from camera. Please try again or use Upload from Gallery.'
      );
    } finally {
      setProcessingSource(null);
    }
  }, [onClearError, onImageReady]);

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
      setCameraNotice(null);
      setProcessingSource('sample');
      try {
        const asset = await normalizeRoomImageUrlAsset(
          sample.imageUrl,
          `${sample.id}.svg`,
          'image/svg+xml',
          'sample'
        );
        onImageReady(asset);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to load sample room.');
      } finally {
        setProcessingSource(null);
      }
    },
    [onClearError, onImageReady]
  );

  const showCategoryStep = step === 'category-select' && imageAsset !== null;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 bg-[#FAFAFC]">
      <div className="max-w-3xl mx-auto w-full space-y-4">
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

      {cameraNotice && (
        <div
          role="status"
          data-testid="tpro-camera-permission-alert"
          className="rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-3 text-xs text-[#1D1D1F] space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-semibold text-[#0051A3]">
                {cameraNotice.code === 'no-camera'
                  ? 'Camera Unavailable'
                  : cameraNotice.code === 'permission-permanently-denied'
                  ? 'Camera Permission Turned Off'
                  : 'Camera Access Needed'}
              </p>
              <p className="text-[11px] text-[#3A3A3C] leading-relaxed">
                {cameraNotice.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCameraNotice(null)}
              className="text-[#707070] hover:text-[#1D1D1F] text-[11px] font-semibold shrink-0"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleOpenGallery}
              data-testid="tpro-fallback-gallery-btn"
              className="px-3 py-1.5 rounded-lg bg-[#0071E3] hover:bg-[#0066CC] text-white text-[11px] font-semibold transition-colors"
            >
              Upload from Gallery
            </button>
            {cameraNotice.code !== 'no-camera' && (
              <button
                type="button"
                onClick={() => {
                  void handleTakePhoto();
                }}
                data-testid="tpro-retry-camera-btn"
                className="px-3 py-1.5 rounded-lg border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] text-[11px] font-semibold transition-colors"
              >
                Try Camera Again
              </button>
            )}
          </div>
        </div>
      )}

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
                onClick={() => {
                  void handleTakePhoto();
                }}
                data-testid="tpro-retake-camera-btn"
                className="px-2.5 py-1.5 min-h-[34px] rounded-lg border border-[#0071E3]/40 bg-blue-50/70 hover:bg-blue-100/70 text-[11px] font-semibold text-[#0071E3] transition-colors disabled:opacity-60"
              >
                {processingSource === 'camera' ? 'Opening…' : 'Retake'}
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleOpenGallery}
                data-testid="tpro-replace-photo-btn"
                className="px-2.5 py-1.5 min-h-[34px] rounded-lg border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[11px] font-medium text-[#1D1D1F] transition-colors disabled:opacity-60"
              >
                {processingSource === 'gallery' ? 'Loading…' : 'Replace'}
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onRemoveImage}
                data-testid="tpro-remove-photo-btn"
                className="px-2.5 py-1.5 min-h-[34px] rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-[11px] font-medium text-red-700 transition-colors disabled:opacity-60"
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
              onClick={() => {
                void handleTakePhoto();
              }}
              data-testid="tpro-capture-camera-btn"
              className="min-h-[44px] py-2.5 px-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-[11px] min-[380px]:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shadow-xs"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>{processingSource === 'camera' ? 'Capturing…' : 'Take Photo'}</span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleOpenGallery}
              data-testid="tpro-upload-gallery-btn"
              className="min-h-[44px] py-2.5 px-2.5 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] text-[11px] min-[380px]:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#0071E3]" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span className="leading-tight text-center">
                {processingSource === 'gallery' ? 'Loading…' : 'Upload from Gallery'}
              </span>
            </button>
          </div>

          {isProcessing && (
            <div className="mt-3 rounded-xl border border-[#DCE8F8] bg-[#F5F9FF] px-3 py-2 flex items-center justify-center">
              <TProOrbitalLoader
                compact
                size={38}
                lifecycleState="ROOM_ANALYSIS"
                label={
                  processingSource === 'camera'
                    ? 'Processing camera capture…'
                    : processingSource === 'sample'
                    ? 'Preparing sample room…'
                    : 'Reading room photograph…'
                }
              />
            </div>
          )}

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
                What would you like to install in this area?
              </p>
              <p className="text-[11px] text-[#707070] mt-0.5">
                Choose an active system below to configure dimensions, catalogue specification, and wall opening placement.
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
    </div>
  );
};
