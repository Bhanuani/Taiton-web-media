import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  DoorOpen,
  KeyRound,
  MessageSquare,
  PenTool,
  RotateCcw,
  Scan,
  Send,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeRoomImageForDoor,
  askTProAssistant,
  clearGeminiApiKey,
  generateDoorPlacementPlan,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  saveGeminiApiKey,
  saveGeminiModel,
} from './tproAnalyzer';
import {
  buildInitialDoorOptions,
  getAvailableAluminiumDoorProducts,
  resolveDoorVisualConfig,
} from './tproDoorCatalog';
import type { TProDoorGeometrySpec } from './tproDoorGeometry';
import { TProAreaSelector } from './TProAreaSelector';
import { TProRoomScene3D } from './TProRoomScene3D';
import { TProUploadCategoryStep } from './TProUploadCategoryStep';
import type {
  TProAluminiumDoorProductSpec,
  TProChatMessage,
  TProDetailedRoomAnalysis,
  TProDoorPlacementResult,
  TProFlowStep,
  TProGeminiModel,
  TProProductCategoryId,
  TProResolvedDoorVisuals,
  TProRoomImageAsset,
  TProSelectedDoorOptions,
  TProSelectionRegion,
} from './tproTypes';

interface TProStudioModalProps {
  open: boolean;
  onClose: () => void;
}

type StudioBottomTab = 'customize' | 'analysis' | 'chat';

const GEMINI_MODELS: readonly { id: TProGeminiModel; label: string }[] = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
];

function mapVisualsToGeometrySpec(
  visuals: TProResolvedDoorVisuals
): Omit<TProDoorGeometrySpec, 'width' | 'height' | 'depth'> {
  const profileStyle: TProDoorGeometrySpec['profileStyle'] =
    visuals.profileStyle === 'framed' ? 'mid-rail' : visuals.profileStyle;

  const handleStyle: TProDoorGeometrySpec['handleStyle'] =
    visuals.handleStyle === 'bar'
      ? 'pull-bar'
      : visuals.handleStyle === 'flush'
      ? 'recessed'
      : 'lever';

  return {
    mechanism: visuals.mechanism,
    leafCount: visuals.panelCount,
    profileStyle,
    profileColorHex: visuals.frameColorHex,
    profileMetalness: visuals.metalness,
    profileRoughness: visuals.roughness,
    glassColorHex: visuals.glassTintHex,
    glassOpacity: visuals.glassOpacity,
    glassRoughness: visuals.frosted ? 0.44 : 0.08,
    handleColorHex:
      visuals.frameColorHex.toLowerCase() === '#25282e' ? '#1B1D22' : '#D0D6DE',
    handleStyle,
    hingeSide: visuals.hingeSide,
  };
}

function deriveLightingTone(
  analysis: TProDetailedRoomAnalysis | null
): 'warm' | 'neutral' | 'cool' {
  if (!analysis) return 'neutral';
  const summary = analysis.lightingAndShadows.summary.toLowerCase();
  const hex = analysis.lightingAndShadows.colorTemperatureHex.toLowerCase();
  if (summary.includes('warm') || summary.includes('amber') || hex === '#fff3dc') {
    return 'warm';
  }
  if (summary.includes('cool') || summary.includes('daylight') || hex === '#eef6ff') {
    return 'cool';
  }
  return 'neutral';
}

function createOfflineAnalysisStub(asset: TProRoomImageAsset): TProDetailedRoomAnalysis {
  return {
    id: `room-offline-${Date.now()}`,
    source: 'local-fallback',
    apiStatus: 'fallback-no-key',
    roomSummary: 'Manual offline mode active. Original uploaded room photograph preserved outside marked door zone.',
    wallBoundaries: ['Wall plane preserved outside selected doorway boundaries.'],
    floorBoundary: 'Align door bottom threshold cleanly along marked opening bottom line.',
    ceilingBoundary: 'Original ceiling preserved untouched.',
    existingDoorsAndWindows: ['Existing structure outside marked area remains unaltered.'],
    availableInstallArea: 'User-confirmed Pen/Polygon opening region.',
    perspectiveAndAngle: {
      summary: 'Preserved original photograph camera perspective.',
      cameraElevation: 'eye-level',
      horizontalTiltDeg: 0,
      verticalTiltDeg: 0,
    },
    lightingAndShadows: {
      summary: 'Neutral studio fill matched to original photograph.',
      ambientBrightness: 0.72,
      lightDirection: 'top',
      shadowDirection: 'Soft downward threshold floor shadow.',
      colorTemperatureHex: '#FFFFFF',
    },
    existingObjects: ['All room furniture and objects preserved untouched.'],
    architecturalElements: ['Existing framing kept intact outside doorway selection.'],
    estimatedDimensions: `Source resolution ${asset.width}x${asset.height}px — visual placement scale only.`,
    measurementDisclaimer:
      'Dimensions cannot be measured reliably from a single 2D photo. Verify exact site opening measurements before ordering.',
    warnings: ['Confirm plumb wall jambs and level finished floor on site before fabrication.'],
    recommendations: ['Drag the door 360° or tap it to inspect hinge/sliding clearance.'],
    metrics: {
      brightness: 0.72,
      warmth: 0,
      coolToneRatio: 0.5,
      edgeDensity: 0.3,
      dominantHex: '#E5E7EB',
      wallHex: '#F3F4F6',
      floorHex: '#D1D5DB',
      accentHex: '#AEB6C0',
      aspectRatio: asset.width / Math.max(1, asset.height),
    },
    analyzedAt: Date.now(),
  };
}

export const TProStudioModal: React.FC<TProStudioModalProps> = ({ open, onClose }) => {
  const availableDoors = useMemo(() => getAvailableAluminiumDoorProducts(), []);

  const [step, setStep] = useState<TProFlowStep>('upload');
  const [imageAsset, setImageAsset] = useState<TProRoomImageAsset | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<TProProductCategoryId | null>(null);
  const [roomAnalysis, setRoomAnalysis] = useState<TProDetailedRoomAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [selectionRegion, setSelectionRegion] = useState<TProSelectionRegion | null>(null);
  const [placementResult, setPlacementResult] = useState<TProDoorPlacementResult | null>(null);
  const [placementError, setPlacementError] = useState<string | null>(null);

  const [activeDoorProduct, setActiveDoorProduct] = useState<TProAluminiumDoorProductSpec>(
    () => availableDoors[0]
  );
  const [selectedOptions, setSelectedOptions] = useState<TProSelectedDoorOptions>(() =>
    buildInitialDoorOptions(availableDoors[0])
  );

  const [isDoorOpen, setIsDoorOpen] = useState(false);
  const [orbitResetSignal, setOrbitResetSignal] = useState(0);
  const [orbitState, setOrbitState] = useState({ yawDeg: 0, zoom: 1 });
  const [bottomTab, setBottomTab] = useState<StudioBottomTab>('customize');

  const [showKeySettings, setShowKeySettings] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(getSavedGeminiApiKey()));
  const [selectedModel, setSelectedModel] = useState<TProGeminiModel>(() => getSavedGeminiModel());

  const [chatMessages, setChatMessages] = useState<TProChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const cancelPendingRequest = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  useEffect(() => {
    return () => cancelPendingRequest();
  }, [cancelPendingRequest]);

  const handleSelectDoorProduct = useCallback((product: TProAluminiumDoorProductSpec) => {
    setActiveDoorProduct(product);
    setSelectedOptions(buildInitialDoorOptions(product));
    setIsDoorOpen(false);
  }, []);

  // Capture-phase Android hardware back button handling
  useEffect(() => {
    if (!open) return;

    const handleAndroidBack = (event: Event) => {
      event.preventDefault();
      if (showKeySettings) {
        setShowKeySettings(false);
        return;
      }
      if (step === 'studio') {
        setStep('pen-select');
        return;
      }
      if (step === 'placing') {
        cancelPendingRequest();
        setStep('pen-select');
        return;
      }
      if (step === 'pen-select') {
        setStep('category-select');
        return;
      }
      if (step === 'analyzing') {
        cancelPendingRequest();
        setStep('category-select');
        return;
      }
      if (step === 'category-select') {
        setStep('upload');
        return;
      }
      onClose();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (showKeySettings) {
        setShowKeySettings(false);
      } else {
        onClose();
      }
    };

    window.addEventListener('taiton:android-back', handleAndroidBack, { capture: true });
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('taiton:android-back', handleAndroidBack, { capture: true });
      window.removeEventListener('keydown', handleEscape);
    };
  }, [cancelPendingRequest, onClose, open, showKeySettings, step]);

  const handleImageReady = useCallback(
    (asset: TProRoomImageAsset) => {
      cancelPendingRequest();
      setImageAsset(asset);
      setSelectedCategory(null);
      setRoomAnalysis(null);
      setAnalysisError(null);
      setSelectionRegion(null);
      setPlacementResult(null);
      setPlacementError(null);
      setIsDoorOpen(false);
      setStep('category-select');
    },
    [cancelPendingRequest]
  );

  const handleRemoveImage = useCallback(() => {
    cancelPendingRequest();
    setImageAsset(null);
    setSelectedCategory(null);
    setRoomAnalysis(null);
    setAnalysisError(null);
    setSelectionRegion(null);
    setPlacementResult(null);
    setStep('upload');
  }, [cancelPendingRequest]);

  const runRoomAnalysis = useCallback(
    async (asset: TProRoomImageAsset) => {
      cancelPendingRequest();
      const ctrl = new AbortController();
      abortControllerRef.current = ctrl;

      setStep('analyzing');
      setAnalysisError(null);

      try {
        const result = await analyzeRoomImageForDoor({
          imageAsset: asset,
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;
        setRoomAnalysis(result);

        // Honest error handling: never silently report success if Gemini API failed
        if (result.apiStatus === 'api-error') {
          setAnalysisError(
            result.apiErrorMessage ||
              'Gemini API request failed while analyzing the uploaded room.'
          );
          return;
        }

        setStep('pen-select');
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Room analysis failed. Please check your Gemini API configuration.';
        setAnalysisError(msg);
      }
    },
    [cancelPendingRequest]
  );

  const handleSelectCategory = useCallback(
    (categoryId: TProProductCategoryId) => {
      if (categoryId !== 'aluminium-door' || !imageAsset) return;
      setSelectedCategory(categoryId);
      void runRoomAnalysis(imageAsset);
    },
    [imageAsset, runRoomAnalysis]
  );

  const runDoorPlacement = useCallback(
    async (region: TProSelectionRegion) => {
      if (!imageAsset) return;
      cancelPendingRequest();
      const ctrl = new AbortController();
      abortControllerRef.current = ctrl;

      setSelectionRegion(region);
      setPlacementError(null);
      setStep('placing');

      const analysisForPlacement = roomAnalysis ?? createOfflineAnalysisStub(imageAsset);
      if (!roomAnalysis) {
        setRoomAnalysis(analysisForPlacement);
      }

      try {
        const placed = await generateDoorPlacementPlan({
          imageAsset,
          roomAnalysis: analysisForPlacement,
          selectionRegion: region,
          doorProduct: activeDoorProduct,
          selectedOptions,
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;
        setPlacementResult(placed);
        if (placed.apiStatus === 'api-error') {
          setPlacementError(
            placed.apiErrorMessage || 'Gemini placement advisory check encountered an error.'
          );
        }
        setIsDoorOpen(false);
        setOrbitResetSignal((n) => n + 1);
        setBottomTab('customize');
        setStep('studio');
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setPlacementError(
          err instanceof Error ? err.message : 'Unable to finalize AI placement notes.'
        );
        setIsDoorOpen(false);
        setOrbitResetSignal((n) => n + 1);
        setStep('studio');
      }
    },
    [activeDoorProduct, cancelPendingRequest, imageAsset, roomAnalysis, selectedOptions]
  );

  const doorVisuals = useMemo(
    () => resolveDoorVisualConfig(activeDoorProduct, selectedOptions),
    [activeDoorProduct, selectedOptions]
  );

  const doorGeometrySpec = useMemo(
    () => mapVisualsToGeometrySpec(doorVisuals),
    [doorVisuals]
  );

  const handleSaveApiSettings = useCallback(() => {
    const trimmed = keyInput.trim();
    if (trimmed) {
      saveGeminiApiKey(trimmed);
      setHasSavedKey(true);
      setKeyInput('');
    }
    saveGeminiModel(selectedModel);
    setShowKeySettings(false);
  }, [keyInput, selectedModel]);

  const handleClearApiKey = useCallback(() => {
    clearGeminiApiKey();
    setHasSavedKey(false);
    setKeyInput('');
  }, []);

  const handleSendChat = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = chatInput.trim();
      if (!trimmed || chatLoading || !imageAsset) return;

      const analysisForChat = roomAnalysis ?? createOfflineAnalysisStub(imageAsset);

      const userMsg: TProChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: Date.now(),
      };
      const nextHistory = [...chatMessages, userMsg];
      setChatMessages(nextHistory);
      setChatInput('');
      setChatLoading(true);

      try {
        const reply = await askTProAssistant({
          question: trimmed,
          roomAnalysis: analysisForChat,
          placementResult,
          doorProduct: activeDoorProduct,
          selectedOptions,
          history: nextHistory,
        });

        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-reply`,
            role: 'assistant',
            text: reply.apiError ? `${reply.apiError}\n\n${reply.text}` : reply.text,
            source: reply.source,
            apiError: reply.apiError,
            timestamp: Date.now(),
          },
        ]);
      } catch (err) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-err`,
            role: 'assistant',
            text:
              err instanceof Error
                ? err.message
                : 'Unable to reach Gemini right now. Please retry shortly.',
            source: 'local',
            apiError: err instanceof Error ? err.message : 'Request failed',
            timestamp: Date.now(),
          },
        ]);
      } finally {
        setChatLoading(false);
      }
    },
    [
      activeDoorProduct,
      chatInput,
      chatLoading,
      chatMessages,
      imageAsset,
      placementResult,
      roomAnalysis,
      selectedOptions,
    ]
  );

  if (!open) return null;

  const headerSubtitle =
    step === 'upload'
      ? 'Upload your room → Select opening'
      : step === 'category-select'
      ? 'Select product to install'
      : step === 'analyzing'
      ? 'Analyzing room geometry & light'
      : step === 'pen-select'
      ? 'Draw area around door opening'
      : step === 'placing'
      ? 'Aligning Aluminium Door in 3D'
      : 'Rotate door 360° · Tap door to open';

  return (
    <div
      className="fixed inset-0 z-[120] bg-white flex flex-col overflow-hidden text-[#1D1D1F]"
      role="dialog"
      aria-modal="true"
      aria-label="T-Pro AI Room Studio"
      data-testid="tpro-studio-modal"
    >
      {/* COMPACT REFERENCE TOP HEADER */}
      <header className="taiton-safe-header shrink-0 px-3.5 pb-2.5 bg-white border-b border-[#E5E5EA] flex items-center justify-between gap-2 relative z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 rounded-full bg-gradient-to-br from-[#0A84FF] to-[#0066CC] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-4.5 h-4.5" />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                hasSavedKey ? 'bg-emerald-500' : 'bg-sky-400'
              }`}
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[15px] font-bold tracking-tight text-[#1D1D1F] leading-tight truncate">
              T-Pro AI Room Studio
            </h1>
            <p className="text-[11px] text-[#707070] leading-tight truncate mt-0.5">
              {headerSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setStep('upload')}
            aria-label="Upload or change room photo"
            title="Upload room image"
            data-testid="tpro-header-upload-btn"
            className="w-8 h-8 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#0071E3] flex items-center justify-center transition-colors"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowKeySettings((prev) => !prev)}
            aria-label="Gemini API settings"
            title="Gemini API key and model settings"
            data-testid="tpro-header-key-btn"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              hasSavedKey
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#1D1D1F]'
            }`}
          >
            <KeyRound className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close T-Pro AI Room Studio"
            title="Close"
            data-testid="tpro-header-close-btn"
            className="w-8 h-8 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#1D1D1F] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* GEMINI SETTINGS POPOVER */}
        {showKeySettings && (
          <div
            className="absolute right-3 top-full mt-1.5 w-72 rounded-2xl border border-[#D6D6D6] bg-white p-3.5 shadow-xl z-40 space-y-3"
            data-testid="tpro-key-popover"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1D1D1F]">Gemini AI Settings</span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  hasSavedKey
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {hasSavedKey ? 'Custom Key Saved' : 'Default Config'}
              </span>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#707070]">
                Gemini API Key (stored locally only)
              </label>
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={hasSavedKey ? '•••••••• (Saved on device)' : 'Paste Gemini API key'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6D6D6] text-xs focus:outline-none focus:border-[#0071E3]"
                data-testid="tpro-api-key-input"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#707070]">
                Gemini Model
              </label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as TProGeminiModel)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6D6D6] text-xs bg-white focus:outline-none focus:border-[#0071E3]"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {hasSavedKey ? (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  className="text-[11px] font-semibold text-red-600 hover:underline"
                >
                  Clear Key
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowKeySettings(false)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#707070] hover:bg-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveApiSettings}
                  data-testid="tpro-save-key-btn"
                  className="px-3 py-1 rounded-lg bg-[#0071E3] text-white text-[11px] font-semibold"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* BODY CONTENT BY STEP */}
      {(step === 'upload' || step === 'category-select') && (
        <TProUploadCategoryStep
          step={step}
          imageAsset={imageAsset}
          selectedCategory={selectedCategory}
          onImageReady={handleImageReady}
          onRemoveImage={handleRemoveImage}
          onProceedToCategory={() => setStep('category-select')}
          onSelectCategory={handleSelectCategory}
          errorMessage={analysisError}
          onClearError={() => setAnalysisError(null)}
        />
      )}

      {step === 'analyzing' && (
        <div
          className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#FAFAFC]"
          data-testid="tpro-analyzing-step"
        >
          {analysisError ? (
            <div className="max-w-sm w-full rounded-2xl border border-amber-200 bg-white p-5 shadow-xs space-y-3 text-left">
              <div className="flex items-start gap-2.5 text-amber-700">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-[#1D1D1F]">
                    Gemini Room Analysis Unavailable
                  </h2>
                  <p className="text-xs text-[#707070] mt-1 leading-relaxed">
                    {analysisError}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                {imageAsset && (
                  <button
                    type="button"
                    onClick={() => void runRoomAnalysis(imageAsset)}
                    data-testid="tpro-retry-analysis-btn"
                    className="w-full py-2.5 px-3 rounded-xl bg-[#0071E3] text-white text-xs font-semibold"
                  >
                    Retry Gemini Analysis
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAnalysisError(null);
                    setStep('pen-select');
                  }}
                  data-testid="tpro-offline-continue-pen-btn"
                  className="w-full py-2.5 px-3 rounded-xl border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] text-xs font-semibold"
                >
                  Continue to Pen Selection Without AI Notes
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-[#0071E3] flex items-center justify-center mx-auto animate-pulse">
                <Scan className="w-6 h-6" />
              </div>
              <h2 className="text-sm font-bold text-[#1D1D1F]">Analyzing Uploaded Room</h2>
              <p className="text-xs text-[#707070] leading-relaxed">
                Reading walls, floor line, lighting direction, and perspective while preserving your original photo.
              </p>
              <button
                type="button"
                onClick={() => {
                  cancelPendingRequest();
                  if (imageAsset && !roomAnalysis) {
                    setRoomAnalysis(createOfflineAnalysisStub(imageAsset));
                  }
                  setStep('pen-select');
                }}
                className="text-xs font-semibold text-[#0071E3] hover:underline pt-1"
              >
                Skip to Manual Pen Tool
              </button>
            </div>
          )}
        </div>
      )}

      {step === 'pen-select' && imageAsset && (
        <TProAreaSelector
          imageAsset={imageAsset}
          initialSelection={selectionRegion}
          suggestedBox={roomAnalysis?.suggestedInstallBox ?? null}
          onConfirmSelection={(region) => {
            void runDoorPlacement(region);
          }}
          onBackToCategory={() => setStep('category-select')}
        />
      )}

      {step === 'placing' && (
        <div
          className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#FAFAFC]"
          data-testid="tpro-placing-step"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-[#0071E3] flex items-center justify-center mx-auto animate-pulse mb-3">
            <DoorOpen className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-bold text-[#1D1D1F]">Placing Aluminium Door in Selected Area</h2>
          <p className="text-xs text-[#707070] mt-1 max-w-xs">
            Preparing 360-degree interactive door model inside your fixed room perspective…
          </p>
        </div>
      )}

      {step === 'studio' && imageAsset && selectionRegion && (
        <div className="flex-1 min-h-0 flex flex-col" data-testid="tpro-studio-workspace">
          {/* MAIN 3D VIEWPORT (~61% OF SCREEN HEIGHT, ZERO TEXT INSIDE) */}
          <div
            className="w-full shrink-0 relative"
            style={{ height: '61dvh', minHeight: '280px' }}
          >
            <TProRoomScene3D
              imageAsset={imageAsset}
              selectionRegion={selectionRegion}
              doorSpec={doorGeometrySpec}
              isDoorOpen={isDoorOpen}
              onToggleDoor={() => setIsDoorOpen((prev) => !prev)}
              lightingTone={deriveLightingTone(roomAnalysis)}
              orbitResetSignal={orbitResetSignal}
              onOrbitStateChange={setOrbitState}
            />
          </div>

          {/* BOTTOM TAB BAR (MATCHES REFERENCE SCREENSHOT) */}
          <nav
            className="shrink-0 grid grid-cols-3 border-t border-b border-[#E5E5EA] bg-white"
            aria-label="Studio details and customization"
          >
            {(
              [
                { id: 'customize', label: 'Customize', Icon: SlidersHorizontal },
                { id: 'analysis', label: 'Room AI', Icon: CheckCircle2 },
                { id: 'chat', label: 'T-Pro Chat', Icon: MessageSquare },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = bottomTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBottomTab(id)}
                  data-testid={`tpro-tab-${id}`}
                  className={`py-2.5 px-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold border-b-2 transition-colors ${
                    active
                      ? 'border-[#0071E3] text-[#0071E3]'
                      : 'border-transparent text-[#707070] hover:text-[#1D1D1F]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* SCROLLABLE BOTTOM PANEL */}
          <div
            className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 bg-[#FAFAFC]"
            style={{ paddingBottom: 'max(0.85rem, var(--cap-safe-bottom, 0px))' }}
          >
            {bottomTab === 'customize' && (
              <div className="space-y-3" data-testid="tpro-panel-customize">
                {/* Interactive Controls Bar (kept outside the 3D viewport) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsDoorOpen((prev) => !prev)}
                    data-testid="tpro-toggle-door-btn"
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      isDoorOpen
                        ? 'bg-[#1D1D1F] text-white'
                        : 'bg-[#0071E3] text-white hover:bg-[#0066CC]'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    {isDoorOpen ? 'Close Door' : 'Open Door'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrbitResetSignal((n) => n + 1)}
                    data-testid="tpro-reset-orbit-btn"
                    className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-medium text-[#1D1D1F] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset ({orbitState.yawDeg}°)
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep('pen-select')}
                    data-testid="tpro-redraw-area-btn"
                    className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-medium text-[#1D1D1F] flex items-center gap-1"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    Redraw Area
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep('upload')}
                    className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-medium text-[#707070] flex items-center gap-1"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    New Photo
                  </button>
                </div>

                {/* Product Summary & Placeholder Notice */}
                <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#1D1D1F]">
                        {activeDoorProduct.name}
                      </p>
                      <p className="text-[11px] text-[#707070] mt-0.5">
                        {activeDoorProduct.subtitle}
                      </p>
                    </div>
                    {activeDoorProduct.isDevelopmentPlaceholder && (
                      <span
                        className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800"
                        data-testid="tpro-dev-placeholder-badge"
                      >
                        Dev Placeholder
                      </span>
                    )}
                  </div>
                </div>

                {/* Product Selector (when supplied entries exist) */}
                {availableDoors.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {availableDoors.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => handleSelectDoorProduct(prod)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                          prod.id === activeDoorProduct.id
                            ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                            : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                        }`}
                      >
                        {prod.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Strictly Data-Driven Customization Groups */}
                {activeDoorProduct.customizationGroups.map((group) => (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2"
                    data-testid={`tpro-field-${group.key}`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.options.map((opt) => {
                        const selected = selectedOptions[group.key] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSelectedOptions((prev) => ({
                                ...prev,
                                [group.key]: opt.id,
                              }))
                            }
                            data-testid={`tpro-option-${group.key}-${opt.id}`}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                              selected
                                ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                                : 'border-[#D6D6D6] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                            }`}
                          >
                            {opt.frameColorHex && (
                              <span
                                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: opt.frameColorHex }}
                              />
                            )}
                            {opt.glassTintHex && !opt.frameColorHex && (
                              <span
                                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: opt.glassTintHex }}
                              />
                            )}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {bottomTab === 'analysis' && (
              <div className="space-y-2.5" data-testid="tpro-panel-analysis">
                {(analysisError ||
                  placementError ||
                  roomAnalysis?.apiStatus === 'api-error' ||
                  roomAnalysis?.apiStatus === 'fallback-no-key') && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                    <p className="font-semibold">
                      {analysisError ||
                        placementError ||
                        roomAnalysis?.apiErrorMessage ||
                        'Running in local offline room-preservation mode (no Gemini key active).'}
                    </p>
                    {imageAsset && (
                      <button
                        type="button"
                        onClick={() => void runRoomAnalysis(imageAsset)}
                        className="text-[11px] font-bold text-[#0071E3] hover:underline"
                      >
                        Run / Retry Gemini Room Analysis
                      </button>
                    )}
                  </div>
                )}

                {placementResult && (
                  <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-1">
                    <p className="text-xs font-bold text-[#1D1D1F]">AI Door Alignment Guidance</p>
                    <p className="text-xs text-[#424245] leading-relaxed">
                      {placementResult.placementGuidance}
                    </p>
                    {placementResult.fitWarnings.length > 0 && (
                      <ul className="pt-1 list-disc list-inside text-[11px] text-[#707070] space-y-0.5">
                        {placementResult.fitWarnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {roomAnalysis ? (
                  <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#707070]">Estimated Dimensions: </span>
                      <span className="text-[#1D1D1F]">{roomAnalysis.estimatedDimensions}</span>
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                      {roomAnalysis.measurementDisclaimer}
                    </p>
                    <div>
                      <span className="font-semibold text-[#707070]">Wall / Floor / Ceiling: </span>
                      <span>
                        {roomAnalysis.wallBoundaries.join(', ')}; {roomAnalysis.floorBoundary};{' '}
                        {roomAnalysis.ceilingBoundary}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#707070]">Perspective & Lighting: </span>
                      <span>
                        {roomAnalysis.perspectiveAndAngle.summary} ·{' '}
                        {roomAnalysis.lightingAndShadows.summary}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#707070]">Existing Room Elements: </span>
                      <span>
                        {roomAnalysis.existingDoorsAndWindows.join(', ')} ·{' '}
                        {roomAnalysis.existingObjects.join(', ')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#707070]">
                    No Gemini room analysis loaded yet. Original room pixels remain completely preserved outside your marked installation box.
                  </p>
                )}
              </div>
            )}

            {bottomTab === 'chat' && (
              <div className="space-y-3" data-testid="tpro-panel-chat">
                <div className="space-y-2">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-[#707070] bg-white border border-[#E2E2E7] rounded-2xl p-3">
                      Ask about doorway clearance, hinged vs sliding opening fit, aluminium profile finish, or site measurement requirements.
                    </p>
                  ) : (
                    chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#0071E3] text-white ml-8'
                            : msg.apiError
                            ? 'bg-red-50 border border-red-200 text-red-800 mr-4'
                            : 'bg-white border border-[#E2E2E7] text-[#1D1D1F] mr-4'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={(e) => void handleSendChat(e)} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask T-Pro about this Aluminium Door…"
                    disabled={chatLoading}
                    data-testid="tpro-chat-input"
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D6D6D6] bg-white text-xs focus:outline-none focus:border-[#0071E3]"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    data-testid="tpro-chat-send-btn"
                    className="px-3 py-2 rounded-xl bg-[#0071E3] text-white text-xs font-semibold disabled:opacity-45 flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {chatLoading ? '…' : 'Send'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TProStudioModal;
