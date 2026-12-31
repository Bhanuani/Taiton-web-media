import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Lock,
  RotateCcw,
  Scan,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { OpeningDrawingEditor } from './OpeningDrawingEditor';
import {
  getCompatibleKitsForConfig,
  getTelescopicConfigurations,
  getTelescopicHardwareOptions,
  getValidFinishesForVariant,
  getVariantPriceForFinish,
  validateTelescopicConfigurationForOpening,
} from './telescopicCatalogAdapter';
import {
  analyzeOpeningWithGemini,
  validateAndLoadRoomImage,
  type ValidatedRoomImage,
} from './telescopicOpeningAnalyzer';
import {
  DIMENSION_VALIDATION_MESSAGE,
  TELESCOPIC_CATEGORY_OPTIONS,
  TELESCOPIC_FINISH_META,
  TELESCOPIC_MISSING_SPECS,
  type OpeningAnalysisResult,
  type OpeningSelection,
  type TelescopicFinishCode,
  type TelescopicHardwareGroup,
  type TelescopicSelectedHardware,
} from './telescopicTypes';

const LazyTelescopicDoorViewer3D = lazy(() =>
  import('./TelescopicDoorViewer3D').then((m) => ({ default: m.TelescopicDoorViewer3D })),
);

type StudioStep =
  | 'upload'
  | 'category'
  | 'system'
  | 'draw'
  | 'analyze'
  | 'preview';

interface TelescopicDoorStudioProps {
  onExitToGeneralStudio: () => void;
}

const STEP_LABELS: ReadonlyArray<{ id: StudioStep; num: number; short: string }> = [
  { id: 'upload', num: 1, short: 'Photo' },
  { id: 'category', num: 2, short: 'Category' },
  { id: 'system', num: 3, short: 'System' },
  { id: 'draw', num: 4, short: 'Opening' },
  { id: 'analyze', num: 5, short: 'Analysis' },
  { id: 'preview', num: 6, short: '3D Studio' },
];

const HW_TABS: ReadonlyArray<{ id: TelescopicHardwareGroup; label: string }> = [
  { id: 'track', label: 'Track' },
  { id: 'handle', label: 'Handle' },
  { id: 'lock', label: 'Lock' },
  { id: 'connector', label: 'Connector' },
  { id: 'fixed_hardware', label: 'Fixed' },
  { id: 'kit', label: 'Kit' },
  { id: 'strip', label: 'Strips' },
];

export function TelescopicDoorStudio({ onExitToGeneralStudio }: TelescopicDoorStudioProps) {
  const configs = useMemo(() => getTelescopicConfigurations(), []);
  const allHardware = useMemo(() => getTelescopicHardwareOptions(), []);

  const [step, setStep] = useState<StudioStep>('upload');
  const [roomImage, setRoomImage] = useState<ValidatedRoomImage | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [selectedConfigCode, setSelectedConfigCode] = useState<string>(configs[0]?.code ?? 'TAV - 1+0 - SYS');
  const selectedConfig = useMemo(
    () => configs.find((c) => c.code === selectedConfigCode) ?? configs[0],
    [configs, selectedConfigCode],
  );

  const [selectedVariantLabel, setSelectedVariantLabel] = useState<string>(
    selectedConfig?.variants[0]?.label ?? '',
  );
  const validFinishes = useMemo(
    () => getValidFinishesForVariant(selectedConfig, selectedVariantLabel),
    [selectedConfig, selectedVariantLabel],
  );
  const [selectedFinish, setSelectedFinish] = useState<TelescopicFinishCode>(
    validFinishes[0] ?? 'BM',
  );

  const [hardware, setHardware] = useState<TelescopicSelectedHardware>({
    trackCoverCode: 'TAV-HD-TT-COVER',
    handleCode: 'TAV-HL-35',
    lockCode: null,
    connectorCode: 'TAV-35-L-CNTR',
    fixedHardwareCode: null,
    kitCode: 'TAV-1-AL KIT',
    stripCodes: [],
  });
  const [hwTab, setHwTab] = useState<TelescopicHardwareGroup>('track');

  const [openingSelection, setOpeningSelection] = useState<OpeningSelection | null>(null);

  // Step 5/6 Analysis & Manual Dimensions
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<OpeningAnalysisResult | null>(null);
  const [manualWidthMm, setManualWidthMm] = useState<string>('');
  const [manualHeightMm, setManualHeightMm] = useState<string>('');
  const analysisAbortRef = useRef<AbortController | null>(null);

  // Step 7 Viewer state (product-only 360° rotation; conceptual preview strictly off by default)
  const [productYaw, setProductYaw] = useState(0);
  const [productPitch, setProductPitch] = useState(0);
  const [conceptualOpen, setConceptualOpen] = useState(false);
  const [showMissingSpecs, setShowMissingSpecs] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Keep variant, finish, and kit strictly valid whenever configuration changes
  useEffect(() => {
    if (!selectedConfig) return;
    const matchedVariant =
      selectedConfig.variants.find((v) => v.label === selectedVariantLabel) ??
      selectedConfig.variants[0];
    if (matchedVariant && matchedVariant.label !== selectedVariantLabel) {
      setSelectedVariantLabel(matchedVariant.label);
    }
    const allowedFinishes = matchedVariant?.availableFinishes ?? [];
    if (allowedFinishes.length > 0 && !allowedFinishes.includes(selectedFinish)) {
      setSelectedFinish(allowedFinishes[0]);
    }
    const duty = matchedVariant?.duty ?? 'Normal';
    const kits = getCompatibleKitsForConfig(selectedConfig, duty);
    if (kits.length > 0 && !kits.some((k) => k.code === hardware.kitCode)) {
      setHardware((prev) => ({ ...prev, kitCode: kits[0].code }));
    }
    if (selectedConfig.secondSlotCount === 0 && hardware.fixedHardwareCode) {
      setHardware((prev) => ({ ...prev, fixedHardwareCode: null }));
    }
  }, [selectedConfig, selectedVariantLabel, selectedFinish, hardware.kitCode, hardware.fixedHardwareCode]);

  // Revoke object URLs cleanly on replace/unmount
  useEffect(() => {
    return () => {
      analysisAbortRef.current?.abort();
    };
  }, []);

  const roomImageUrlRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = roomImageUrlRef.current;
    if (prev && prev !== roomImage?.objectUrl) {
      URL.revokeObjectURL(prev);
    }
    roomImageUrlRef.current = roomImage?.objectUrl ?? null;
  }, [roomImage]);

  useEffect(() => {
    return () => {
      if (roomImageUrlRef.current) {
        URL.revokeObjectURL(roomImageUrlRef.current);
      }
    };
  }, []);

  const handleFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);
    const res = await validateAndLoadRoomImage(file);
    if (!res.ok) {
      setUploadError(res.error);
      return;
    }
    setRoomImage(res.data);
    setOpeningSelection(null);
    setAnalysis(null);
  };

  const handleRemoveImage = () => {
    setRoomImage(null);
    setOpeningSelection(null);
    setAnalysis(null);
    setUploadError(null);
    setStep('upload');
  };

  const runOpeningAnalysis = async (selectionOverride?: OpeningSelection) => {
    const sel = selectionOverride ?? openingSelection;
    if (!roomImage || !sel) return;
    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setAnalyzing(true);
    try {
      const result = await analyzeOpeningWithGemini({
        imageUrl: roomImage.objectUrl,
        selection: sel,
        selectedConfigCode: selectedConfig.code,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setAnalysis(result);
        if (result.estimatedWidthMm && !manualWidthMm) {
          setManualWidthMm(String(result.estimatedWidthMm));
        }
        if (result.estimatedHeightMm && !manualHeightMm) {
          setManualHeightMm(String(result.estimatedHeightMm));
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setAnalyzing(false);
      }
    }
  };

  const currentPriceLabel = getVariantPriceForFinish(
    selectedConfig,
    selectedVariantLabel,
    selectedFinish,
  );
  const currentVariant =
    selectedConfig.variants.find((v) => v.label === selectedVariantLabel) ??
    selectedConfig.variants[0];

  const validation = validateTelescopicConfigurationForOpening(
    selectedConfig,
    selectedVariantLabel,
    selectedFinish,
    manualWidthMm ? Number(manualWidthMm) : null,
    manualHeightMm ? Number(manualHeightMm) : null,
  );

  const visibleHardwareOptions = useMemo(() => {
    if (hwTab === 'kit') {
      return getCompatibleKitsForConfig(selectedConfig, currentVariant?.duty ?? 'Normal');
    }
    return allHardware.filter((h) => h.group === hwTab);
  }, [allHardware, hwTab, selectedConfig, currentVariant]);

  const handleSelectHardware = (code: string, group: TelescopicHardwareGroup) => {
    setHardware((prev) => {
      if (group === 'track') {
        return { ...prev, trackCoverCode: prev.trackCoverCode === code ? null : code };
      }
      if (group === 'handle') {
        return { ...prev, handleCode: prev.handleCode === code ? null : code };
      }
      if (group === 'lock') {
        return { ...prev, lockCode: prev.lockCode === code ? null : code };
      }
      if (group === 'connector') {
        return { ...prev, connectorCode: prev.connectorCode === code ? null : code };
      }
      if (group === 'fixed_hardware') {
        return { ...prev, fixedHardwareCode: prev.fixedHardwareCode === code ? null : code };
      }
      if (group === 'kit') {
        return { ...prev, kitCode: code };
      }
      const exists = prev.stripCodes.includes(code);
      return {
        ...prev,
        stripCodes: exists
          ? prev.stripCodes.filter((c) => c !== code)
          : [...prev.stripCodes, code],
      };
    });
  };

  const isHardwareSelected = (code: string, group: TelescopicHardwareGroup): boolean => {
    if (group === 'track') return hardware.trackCoverCode === code;
    if (group === 'handle') return hardware.handleCode === code;
    if (group === 'lock') return hardware.lockCode === code;
    if (group === 'connector') return hardware.connectorCode === code;
    if (group === 'fixed_hardware') return hardware.fixedHardwareCode === code;
    if (group === 'kit') return hardware.kitCode === code;
    return hardware.stripCodes.includes(code);
  };

  return (
    <div
      data-testid="telescopic-door-studio"
      className="flex h-full flex-col overflow-hidden bg-[#F5F5F7]"
    >
      {/* Compact Step Bar */}
      <div className="shrink-0 border-b border-[#E6E6E8] bg-white px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExitToGeneralStudio}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-2.5 py-1 text-[10.5px] font-semibold text-[#1D1D1F]"
          >
            <ArrowLeft className="h-3 w-3" />
            All Modes
          </button>
          <div className="flex items-center gap-1 overflow-x-auto">
            {STEP_LABELS.map((s) => {
              const isCurrent = step === s.id;
              const isReachable =
                s.id === 'upload' ||
                (s.id === 'category' && Boolean(roomImage)) ||
                (s.id === 'system' && Boolean(roomImage)) ||
                (s.id === 'draw' && Boolean(roomImage)) ||
                (s.id === 'analyze' && Boolean(openingSelection?.confirmed)) ||
                (s.id === 'preview' && Boolean(openingSelection?.confirmed));
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!isReachable}
                  onClick={() => isReachable && setStep(s.id)}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                    isCurrent
                      ? 'bg-[#0066CC] text-white'
                      : isReachable
                        ? 'bg-[#F0F7FF] text-[#0066CC]'
                        : 'text-[#86868B] opacity-55'
                  }`}
                >
                  {s.num}. {s.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* STEP 1: UPLOAD ROOM PHOTOGRAPH */}
      {step === 'upload' && (
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto max-w-xl space-y-4">
            <div className="rounded-[24px] border border-[#D6D6D6] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0066CC]">
                <Sparkles className="h-4 w-4" />
                Step 1 · Room Photograph
              </div>
              <h3 className="mt-1 text-lg font-bold text-[#1D1D1F]">
                Upload Your Room Photograph
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#707070]">
                Supports JPG, JPEG, PNG, and WEBP (max 15 MB). Your original photo is preserved untouched.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                data-testid="telescopic-file-input"
                className="hidden"
                onChange={(e) => {
                  void handleFileChange(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {uploadError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {!roomImage ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0066CC]/40 bg-[#F0F7FF]/60 px-4 py-10 text-center transition hover:border-[#0066CC]"
                >
                  <ImagePlus className="h-8 w-8 text-[#0066CC]" />
                  <span className="mt-2 text-sm font-semibold text-[#1D1D1F]">
                    Tap to Upload Room Photo
                  </span>
                  <span className="mt-1 text-[11px] text-[#707070]">
                    Original aspect ratio preserved
                  </span>
                </button>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="overflow-hidden rounded-2xl border border-[#D6D6D6] bg-[#101826]">
                    <img
                      src={roomImage.objectUrl}
                      alt="Uploaded room"
                      className="max-h-72 w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#707070]">
                    <span className="truncate font-medium text-[#1D1D1F]">
                      {roomImage.fileName}
                    </span>
                    <span className="font-mono">
                      {roomImage.width}×{roomImage.height}px · {(roomImage.sizeBytes / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-2 text-xs font-semibold text-[#1D1D1F]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="telescopic-step1-next"
                disabled={!roomImage}
                onClick={() => setStep('category')}
                className="mt-4 w-full rounded-full bg-[#0066CC] px-5 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-40"
              >
                Continue to Category Selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: SELECT PRODUCT CATEGORY */}
      {step === 'category' && (
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto max-w-xl space-y-4">
            <div className="rounded-[24px] border border-[#D6D6D6] bg-white p-5 shadow-sm">
              <h3 className="text-lg font-bold text-[#1D1D1F]">
                What would you like to install?
              </h3>
              <p className="mt-1 text-xs text-[#707070]">
                Phase 1 enables verified TAVIC Aluminium Door Telescopic Sliding Systems.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {TELESCOPIC_CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`telescopic-cat-${cat.id}`}
                    disabled={!cat.enabled}
                    onClick={() => cat.enabled && setStep('system')}
                    className={`relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                      cat.enabled
                        ? 'border-[#0066CC] bg-[#F0F7FF] text-[#1D1D1F] shadow-sm active:scale-[0.98]'
                        : 'border-[#E6E6E8] bg-[#FAFAFC] text-[#86868B] opacity-75'
                    }`}
                  >
                    <span
                      className={`mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${
                        cat.enabled
                          ? 'bg-[#0066CC] text-white'
                          : 'bg-[#E6E6E8] text-[#707070]'
                      }`}
                    >
                      {!cat.enabled && <Lock className="h-2.5 w-2.5" />}
                      {cat.badge}
                    </span>
                    <span className="text-sm font-bold leading-snug">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: SELECT TAVIC TELESCOPIC SYSTEM */}
      {step === 'system' && (
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-[24px] border border-[#D6D6D6] bg-white p-4 shadow-sm">
              <h3 className="text-base font-bold text-[#1D1D1F]">
                Select Aluminium Telescopic Sliding System
              </h3>
              <p className="mt-0.5 text-[11px] text-[#707070]">
                8 verified TAVIC catalogue configurations. Source: TAVIC CATALOGUE #EDITION-06.pdf.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {configs.map((cfg) => {
                  const active = cfg.code === selectedConfig.code;
                  return (
                    <button
                      key={cfg.code}
                      type="button"
                      data-testid={`telescopic-config-${cfg.notation.replace(/\s+/g, '-')}`}
                      onClick={() => setSelectedConfigCode(cfg.code)}
                      className={`flex flex-col overflow-hidden rounded-2xl border p-2 text-left transition ${
                        active
                          ? 'border-[#0066CC] bg-[#F0F7FF] ring-2 ring-[#0066CC]/25'
                          : 'border-[#D6D6D6] bg-white'
                      }`}
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#FAFAFC]">
                        {cfg.thumbnail ? (
                          <img
                            src={cfg.thumbnail}
                            alt={cfg.code}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] text-[#86868B]">
                            {cfg.notation}
                          </div>
                        )}
                      </div>
                      <span className="mt-1.5 text-xs font-bold text-[#1D1D1F]">
                        {cfg.notation}
                      </span>
                      <span className="truncate font-mono text-[9.5px] text-[#0066CC]">
                        {cfg.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Configuration Variant & Verified Finishes */}
              <div className="mt-4 space-y-3 rounded-2xl border border-[#E6E6E8] bg-[#FAFAFC] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#1D1D1F]">
                      {selectedConfig.code}
                    </div>
                    <div className="text-[11px] text-[#707070]">
                      {selectedConfig.name} · Manifest p.{selectedConfig.manifestSourcePage ?? '—'} / Price List p.{selectedConfig.pricingSourcePage ?? '—'}
                    </div>
                  </div>
                  <span
                    data-testid="telescopic-selected-price"
                    className="shrink-0 font-mono text-sm font-bold text-[#0066CC]"
                  >
                    {currentPriceLabel}
                  </span>
                </div>

                {/* Variant / Kit selector */}
                <div className="flex flex-wrap gap-1.5">
                  {selectedConfig.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariantLabel(v.label)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        v.label === selectedVariantLabel
                          ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                          : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                {/* Variant-validated finishes ONLY */}
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#707070]">
                    Verified Finishes for This Variant ({validFinishes.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {validFinishes.map((fc) => {
                      const meta = TELESCOPIC_FINISH_META[fc];
                      const active = fc === selectedFinish;
                      return (
                        <button
                          key={fc}
                          type="button"
                          data-testid={`telescopic-finish-${fc}`}
                          onClick={() => setSelectedFinish(fc)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-[#0066CC] bg-[#F0F7FF] text-[#0066CC]'
                              : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: meta.swatchHex }}
                          />
                          <span>{fc}</span>
                          <span className="text-[10px] font-normal text-[#707070]">
                            {meta.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[10.5px] leading-snug text-amber-900">
                  <strong>Note:</strong> Movement sequence, track cross-section dimensions, and stacking CAD drawings are marked <code className="font-mono font-bold">NOT_VERIFIED</code> pending <span className="font-medium">TAVIC CATALOGUE #EDITION-06.pdf</span>.
                </div>
              </div>

              <button
                type="button"
                data-testid="telescopic-step3-next"
                onClick={() => setStep('draw')}
                className="mt-4 w-full rounded-full bg-[#0066CC] px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Next: Mark Wall Opening Area
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: EDITABLE WALL-OPENING DRAWING TOOL */}
      {step === 'draw' && roomImage && (
        <div className="flex-1 overflow-hidden">
          <OpeningDrawingEditor
            imageUrl={roomImage.objectUrl}
            imageWidth={roomImage.width}
            imageHeight={roomImage.height}
            initialSelection={openingSelection}
            onBack={() => setStep('system')}
            onConfirmSelection={(sel) => {
              setOpeningSelection(sel);
              setStep('analyze');
              void runOpeningAnalysis(sel);
            }}
          />
        </div>
      )}

      {/* STEP 5 & 6: ROOM/OPENING ANALYSIS + CONFIGURATION VALIDATION */}
      {step === 'analyze' && openingSelection && (
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="mx-auto max-w-xl space-y-3.5">
            <div className="rounded-[24px] border border-[#D6D6D6] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#1D1D1F]">
                  Room &amp; Opening Analysis
                </h3>
                <button
                  type="button"
                  onClick={() => setStep('draw')}
                  className="rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-1 text-[10.5px] font-semibold text-[#1D1D1F]"
                >
                  Edit Selection
                </button>
              </div>

              <p className="mt-1 font-mono text-[10.5px] text-[#707070]">
                Selected opening (normalized): w={(openingSelection.bounds.width * 100).toFixed(1)}% · h={(openingSelection.bounds.height * 100).toFixed(1)}% · {openingSelection.points.length} pts
              </p>

              {analyzing && (
                <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-[#0066CC]/25 bg-[#F0F7FF] p-3 text-xs font-medium text-[#0066CC]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing room photograph and selected opening via Gemini Vision…
                </div>
              )}

              {!analyzing && analysis?.status === 'gemini_ok' && (
                <div className="mt-3 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-[#1D1D1F]">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Gemini Vision Analysis ({analysis.modelUsed})
                  </div>
                  {analysis.roomGeometry && <p><strong>Room:</strong> {analysis.roomGeometry}</p>}
                  {analysis.wallFloorBoundaries && <p><strong>Boundaries:</strong> {analysis.wallFloorBoundaries}</p>}
                  {analysis.existingOpening && <p><strong>Opening:</strong> {analysis.existingOpening}</p>}
                  {analysis.perspectiveNotes && <p><strong>Perspective:</strong> {analysis.perspectiveNotes}</p>}
                  {analysis.lightingAndShadows && <p><strong>Lighting:</strong> {analysis.lightingAndShadows}</p>}
                  {analysis.obstructions && analysis.obstructions.length > 0 && (
                    <p><strong>Obstructions:</strong> {analysis.obstructions.join(', ')}</p>
                  )}
                  <p className="text-[11px] text-[#707070]">
                    Dimension confidence: <strong>{analysis.dimensionConfidence ?? 'low'}</strong>. Confirm exact opening measurements below before installation.
                  </p>
                </div>
              )}

              {!analyzing && analysis && analysis.status !== 'gemini_ok' && (
                <div
                  role="alert"
                  data-testid="opening-analysis-error"
                  className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-1">
                    <div className="font-bold">
                      {analysis.status === 'manual_only'
                        ? 'AI Vision Not Configured (Manual Mode)'
                        : `Gemini Vision Unavailable (${analysis.errorCode})`}
                    </div>
                    <p>{analysis.errorMessage}</p>
                    <button
                      type="button"
                      onClick={() => void runOpeningAnalysis()}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-amber-900"
                    >
                      <Scan className="h-3 w-3" />
                      Retry AI Analysis
                    </button>
                  </div>
                </div>
              )}

              {/* Manual Opening Dimensions */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-[11px] font-semibold text-[#1D1D1F]">
                  <span>Opening Width (mm)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={300}
                    max={15000}
                    value={manualWidthMm}
                    onChange={(e) => setManualWidthMm(e.target.value)}
                    placeholder="e.g. 2400"
                    className="w-full rounded-xl border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-2 font-mono text-xs text-[#1D1D1F] outline-none focus:border-[#0066CC] focus:bg-white"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-semibold text-[#1D1D1F]">
                  <span>Opening Height (mm)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1000}
                    max={6000}
                    value={manualHeightMm}
                    onChange={(e) => setManualHeightMm(e.target.value)}
                    placeholder="e.g. 2400"
                    className="w-full rounded-xl border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-2 font-mono text-xs text-[#1D1D1F] outline-none focus:border-[#0066CC] focus:bg-white"
                  />
                </label>
              </div>

              {/* STEP 6: Honest Configuration Validation */}
              <div
                data-testid="dimension-validation-banner"
                className="mt-4 rounded-2xl border border-[#D6D6D6] bg-[#FAFAFC] p-3 text-xs text-[#1D1D1F]"
              >
                <div className="font-bold text-[#1D1D1F]">Configuration Validation</div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-amber-800">
                  {DIMENSION_VALIDATION_MESSAGE}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  {validation.confirmedByCatalogue.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                data-testid="telescopic-open-3d-preview"
                onClick={() => setStep('preview')}
                className="mt-4 w-full rounded-full bg-[#0066CC] px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Open 3D Product Placement Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 7: CLEAN 2-LAYER 3D VIEWER (60–62%) + LOWER CUSTOMIZATION PANEL */}
      {step === 'preview' && roomImage && openingSelection && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* UPPER 60% CLEAN 3D VIEWPORT — STRICTLY ZERO TEXT / LABELS / BUTTONS INSIDE */}
          <div className="h-[60%] min-h-[260px] w-full shrink-0 overflow-hidden bg-[#101826]">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#101826]">
                  <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                </div>
              }
            >
              <LazyTelescopicDoorViewer3D
                imageUrl={roomImage.objectUrl}
                imageWidth={roomImage.width}
                imageHeight={roomImage.height}
                selection={openingSelection}
                config={selectedConfig}
                finish={selectedFinish}
                hardware={hardware}
                productYaw={productYaw}
                productPitch={productPitch}
                onRotateProduct={(y, p) => {
                  setProductYaw(y);
                  setProductPitch(p);
                }}
                conceptualPreviewOpen={conceptualOpen}
              />
            </Suspense>
          </div>

          {/* LOWER CUSTOMIZATION PANEL (Remaining ~40% height, safely outside 3D viewport) */}
          <div className="flex-1 overflow-y-auto border-t border-[#D6D6D6] bg-white px-3.5 py-3 pb-6">
            <div className="mx-auto max-w-2xl space-y-3">
              {/* Top info & actions bar (OUTSIDE viewport) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#1D1D1F]">
                    {selectedConfig.code} · {selectedFinish}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0066CC]">
                    {currentPriceLabel} · {currentVariant?.loadRating}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="telescopic-reset-angle"
                    onClick={() => {
                      setProductYaw(0);
                      setProductPitch(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-2.5 py-1 text-[10.5px] font-semibold text-[#1D1D1F]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset 360°
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('draw')}
                    className="rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#1D1D1F]"
                  >
                    Edit Opening
                  </button>
                </div>
              </div>

              {/* Honest Preview Notice & Optional Conceptual Shutter Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10.5px] text-amber-900">
                <span>
                  Drag the door to rotate product 360° (room stays fixed). Conceptual preview — mechanics <code className="font-mono font-bold">NOT_VERIFIED</code>.
                </span>
                <button
                  type="button"
                  data-testid="telescopic-conceptual-toggle"
                  onClick={() => setConceptualOpen((v) => !v)}
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 font-semibold ${
                    conceptualOpen
                      ? 'border-[#0066CC] bg-[#0066CC] text-white'
                      : 'border-amber-400 bg-white text-amber-900'
                  }`}
                >
                  {conceptualOpen ? 'Preview: Open' : 'Preview: Closed'}
                </button>
              </div>

              {/* Configuration Switcher (8 verified configs) */}
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#707070]">
                  Telescopic Configuration
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {configs.map((cfg) => (
                    <button
                      key={cfg.code}
                      type="button"
                      onClick={() => setSelectedConfigCode(cfg.code)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                        cfg.code === selectedConfig.code
                          ? 'border-[#0066CC] bg-[#0066CC] text-white'
                          : 'border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F]'
                      }`}
                    >
                      {cfg.notation}
                    </button>
                  ))}
                </div>
              </div>

              {/* Normal / Heavy Duty Kit Switcher */}
              {selectedConfig.variants.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedConfig.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariantLabel(v.label)}
                      className={`rounded-full border px-3 py-1 text-[10.5px] font-semibold ${
                        v.label === selectedVariantLabel
                          ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                          : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Variant-validated Finish Selector */}
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#707070]">
                  Finish (updates product only)
                </div>
                <div className="flex flex-wrap gap-2">
                  {validFinishes.map((fc) => {
                    const meta = TELESCOPIC_FINISH_META[fc];
                    const active = fc === selectedFinish;
                    return (
                      <button
                        key={fc}
                        type="button"
                        data-testid={`studio-finish-${fc}`}
                        onClick={() => setSelectedFinish(fc)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? 'border-[#0066CC] bg-[#F0F7FF] text-[#0066CC]'
                            : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: meta.swatchHex }}
                        />
                        {fc}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Verified Hardware Tabs & Grid */}
              <div>
                <div className="mb-1.5 flex gap-1 overflow-x-auto pb-1">
                  {HW_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHwTab(t.id)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                        hwTab === t.id
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#707070]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {visibleHardwareOptions.map((hw) => {
                    const selected = isHardwareSelected(hw.code, hw.group);
                    return (
                      <button
                        key={hw.code}
                        type="button"
                        onClick={() => handleSelectHardware(hw.code, hw.group)}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                          selected
                            ? 'border-[#0066CC] bg-[#F0F7FF]'
                            : 'border-[#E6E6E8] bg-white'
                        }`}
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#FAFAFC]">
                          {hw.thumbnail ? (
                            <img
                              src={hw.thumbnail}
                              alt={hw.code}
                              className="h-full w-full object-contain p-0.5"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[8px] text-[#86868B]">
                              N/A
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-mono text-[10px] font-bold text-[#1D1D1F]">
                            {hw.code}
                          </div>
                          <div className="truncate text-[10px] text-[#707070]">{hw.name}</div>
                          <div className="font-mono text-[9.5px] font-semibold text-[#0066CC]">
                            {hw.priceLabel}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Unverified Specs Accordion */}
              <div className="rounded-xl border border-[#E6E6E8] bg-[#FAFAFC]">
                <button
                  type="button"
                  onClick={() => setShowMissingSpecs((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-[#1D1D1F]"
                >
                  <span>Unverified Technical Specs ({TELESCOPIC_MISSING_SPECS.length})</span>
                  {showMissingSpecs ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {showMissingSpecs && (
                  <ul className="space-y-1 border-t border-[#E6E6E8] px-3 py-2 text-[10.5px] text-[#707070]">
                    {TELESCOPIC_MISSING_SPECS.map((spec) => (
                      <li key={spec}>• {spec}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TelescopicDoorStudio;
