import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  MessageSquare,
  Send,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeRoomImageForDoor,
  askTProAssistant,
  clearGeminiAnalysisCaches,
  clearGeminiSettingsPersistent,
  generateDoorPlacementPlan,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  hydrateGeminiSettings,
  saveGeminiSettingsPersistent,
} from './tproAnalyzer';
import { TProAreaSelector } from './TProAreaSelector';
import { TProRoomScene3D } from './TProRoomScene3D';
import { TProUploadCategoryStep } from './TProUploadCategoryStep';
import { TelescopicConfigurationPanel } from './telescopic-sliding/components/TelescopicConfigurationPanel';
import { TProGlobalLogoMenu } from './components/TProGlobalLogoMenu';
import { TProFullScreenAnalysisLoader } from './components/TProFullScreenAnalysisLoader';
import { TelescopicSetupStep } from './telescopic-sliding/components/TelescopicSetupStep';
import {
  getTelescopicConfigSpec,
  getTelescopicSupportedFinishes,
  validateTelescopicDimensions,
} from './telescopic-sliding/data/tavicTelescopicCatalog';
import {
  DEFAULT_WALL_INSTALLATION_CONFIG,
  getWallPlacementModeLabel,
} from './utils/wallPlacementMath';
import type {
  TelescopicFeatureId,
  TelescopicSystemState,
} from './telescopic-sliding/data/tavicTelescopicTypes';
import { recommendTelescopicDirection } from './telescopic-sliding/engine/telescopicKinematics';
import { TProTelescopicScene3D } from './telescopic-sliding/scene/TProTelescopicScene3D';
import { DoorCatalogueGrid } from './aluminium-doors/components/DoorCatalogueGrid';
import { DoorConfigurationPanel } from './aluminium-doors/components/DoorConfigurationPanel';
import { DoorTypeAndSizeStep } from './aluminium-doors/components/DoorTypeAndSizeStep';
import { getDesignsForCategoryMode } from './aluminium-doors/data/aluminiumDoorCatalog';
import { getProfileSpec, TRILLIONS_PROFILE_SERIES } from './aluminium-doors/data/aluminiumDoorDimensions';
import { getFinishSwatch } from './aluminium-doors/data/aluminiumDoorFinishes';
import {
  getHardwareFinishHex,
  resolveHandleVariant,
  resolveHingeCompatibleOptions,
} from './aluminium-doors/data/aluminiumDoorHardware';
import type {
  OpeningDimensionInput,
  TrillionsDoorDesignRecord,
  TrillionsProfileCode,
} from './aluminium-doors/data/aluminiumDoorTypes';
import { validateDoorSelection } from './aluminium-doors/data/aluminiumDoorValidation';
import type { StudioInteractionMode } from './aluminium-doors/scene/DoorInteractionController';
import {
  estimateAutoDoorAlignment,
  type TProDoorAlignment,
} from './aluminium-doors/utils/doorPerspectiveAligner';
import { TProOrbitalLoader } from './components/TProOrbitalLoader';
import type {
  TProAluminiumDoorProductSpec,
  TProAnimationLifecycleState,
  TProChatMessage,
  TProDetailedRoomAnalysis,
  TProDoorPlacementResult,
  TProFlowStep,
  TProGeminiModel,
  TProProductCategoryId,
  TProRoomImageAsset,
  TProSelectionRegion,
  TProWallInstallationConfig,
} from './tproTypes';

interface TProStudioModalProps {
  open: boolean;
  onClose: () => void;
}

type StudioBottomTab = 'customize' | 'analysis' | 'chat';

const GEMINI_MODELS: readonly { id: TProGeminiModel; label: string }[] = [
  { id: 'gemini-helium', label: 'Gemini Helium (Room Intelligence)' },
];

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
    roomSummary:
      'Local preservation mode active. Original uploaded photograph remains unaltered outside the marked opening.',
    wallBoundaries: ['Existing surrounding wall surfaces preserved.'],
    floorBoundary: 'Door threshold aligns along the bottom line of the user selection.',
    ceilingBoundary: 'Original ceiling and upper architectural trim remain untouched.',
    existingDoorsAndWindows: ['Unmarked openings remain unchanged.'],
    availableInstallArea: 'User-entered site dimensions & Pen/Polygon opening region.',
    perspectiveAndAngle: {
      summary: 'Preserved original room photograph perspective.',
      cameraElevation: 'eye-level',
      horizontalTiltDeg: 0,
      verticalTiltDeg: 0,
    },
    lightingAndShadows: {
      summary: 'Neutral indoor directional fill preserving room lighting.',
      ambientBrightness: 0.75,
      lightDirection: 'top',
      shadowDirection: 'Soft downward threshold contact shadow.',
      colorTemperatureHex: '#FFFFFF',
    },
    existingObjects: ['Furniture and surrounding fixtures preserved untouched.'],
    architecturalElements: ['Walls, flooring, and trim retained unaltered.'],
    estimatedDimensions: `Source image ${asset.width}x${asset.height}px — visual proportion reference only (actual site dimensions entered manually).`,
    measurementDisclaimer:
      'Dimensions estimated visually from a single photo cannot replace site measurement. Confirm plumb wall jambs and finished opening tolerances on site.',
    warnings: ['Verify plumb jambs, floor level, and opening direction clearance on site.'],
    recommendations: ['Switch between Room Mode and 360° Inspect below the viewport.'],
    metrics: {
      brightness: 0.75,
      warmth: 0,
      coolToneRatio: 0.5,
      edgeDensity: 0.3,
      dominantHex: '#E5E7EB',
      wallHex: '#F3F4F6',
      floorHex: '#D1D5DB',
      accentHex: '#1C1E22',
      aspectRatio: asset.width / Math.max(1, asset.height),
    },
    analyzedAt: Date.now(),
  };
}

function buildAnalyzerDoorAdapter(
  design: TrillionsDoorDesignRecord,
  profileCode: TrillionsProfileCode,
  finishCode: string,
  dims: OpeningDimensionInput
): TProAluminiumDoorProductSpec {
  const profile = getProfileSpec(profileCode);
  return {
    id: design.productId,
    isDevelopmentPlaceholder: false,
    productCode: `${design.productCode} / Series ${profile.profileCode}`,
    name: `${design.productName} (Series ${profile.profileCode}, ${profile.doorLeafThicknessMm}mm leaf / ${profile.frameSizeMm}mm frame)`,
    subtitle: `${design.collectionName} · Finish ${finishCode} · ${dims.widthMm}x${dims.heightMm}mm · Opening: ${dims.openingDirection}`,
    defaultMechanism: 'hinged',
    defaultHingeSide: dims.hingeSide,
    defaultOptions: {
      profileFinish: finishCode,
    },
    customizationGroups: [],
  };
}

function buildAnalyzerTelescopicAdapter(
  state: TelescopicSystemState
): TProAluminiumDoorProductSpec {
  const cfg = getTelescopicConfigSpec(state.configId);
  return {
    id: `tavic-telescopic-${state.configId}`,
    isDevelopmentPlaceholder: false,
    productCode: cfg.catalogueCode,
    name: `${cfg.catalogueCode} — ${cfg.label}`,
    subtitle: `${cfg.trackCount} Tracks · ${state.finishCode} · Handle ${state.handleSku} (${state.opening.handleSide}) · ${state.opening.widthMm}x${state.opening.heightMm}mm`,
    defaultMechanism: 'sliding',
    defaultHingeSide: state.opening.handleSide,
    defaultOptions: {
      profileFinish: state.finishCode,
    },
    customizationGroups: [],
  };
}

export const TProStudioModal: React.FC<TProStudioModalProps> = ({ open, onClose }) => {
  const [step, setStep] = useState<TProFlowStep>('upload');
  const [imageAsset, setImageAsset] = useState<TProRoomImageAsset | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<TProProductCategoryId | null>(null);
  const [roomAnalysis, setRoomAnalysis] = useState<TProDetailedRoomAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [selectionRegion, setSelectionRegion] = useState<TProSelectionRegion | null>(null);
  const [placementResult, setPlacementResult] = useState<TProDoorPlacementResult | null>(null);
  const [placementError, setPlacementError] = useState<string | null>(null);
  const [isDecodingRoomPhoto, setIsDecodingRoomPhoto] = useState(false);

  // Step 3 & 4 Catalogue-Driven Configuration State
  const [isDoubleDoor, setIsDoubleDoor] = useState(false);
  const [dimensions, setDimensions] = useState<OpeningDimensionInput>({
    unit: 'mm',
    widthMm: 915,
    heightMm: 2134,
    wallDepthMm: null,
    openingDirection: 'inside',
    hingeSide: 'left',
  });

  const [selectedDesign, setSelectedDesign] = useState<TrillionsDoorDesignRecord>(
    () => getDesignsForCategoryMode(false)[0]
  );
  const [selectedProfileCode, setSelectedProfileCode] = useState<TrillionsProfileCode>('50-38');
  const [selectedFinishCode, setSelectedFinishCode] = useState<string>(
    () => getDesignsForCategoryMode(false)[0].defaultFinishCode
  );
  const [handleSku, setHandleSku] = useState<string>('TR-L5-76');
  const [handleFinishCode, setHandleFinishCode] = useState<string>('Black');
  const [hingeSku, setHingeSku] = useState<string>('TA-3DCH');
  const [hingeFinishCode, setHingeFinishCode] = useState<string>('BLACK');

  // 3D Viewport Interaction & Alignment State
  const [doorAlignment, setDoorAlignment] = useState<TProDoorAlignment | null>(null);
  const [autoAlignmentBaseline, setAutoAlignmentBaseline] =
    useState<TProDoorAlignment | null>(null);
  const [isEditingCorners, setIsEditingCorners] = useState(false);
  const [interactionMode, setInteractionMode] = useState<StudioInteractionMode>('room-placement');
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [orbitResetSignal, setOrbitResetSignal] = useState(0);
  const [orbitState, setOrbitState] = useState({
    yawDeg: 0,
    zoom: 1,
    roomYawDeg: 0,
    roomPitchDeg: 0,
    roomZoom: 1,
  });
  const [bottomTab, setBottomTab] = useState<StudioBottomTab>('customize');

  // Telescopic Sliding System Configuration State (separate from Aluminium Door)
  const [wallPlacement, setWallPlacement] = useState<TProWallInstallationConfig>(
    DEFAULT_WALL_INSTALLATION_CONFIG
  );
  const [telescopicState, setTelescopicState] = useState<TelescopicSystemState>({
    configId: '2+1',
    duty: 'normal-60kg',
    finishCode: 'BM',
    handleSku: 'TAV-HL-35',
    handleFinishCode: 'BM',
    glassTypeId: 'aqua-tint',
    includeLock: false,
    opening: {
      unit: 'mm',
      widthMm: 2400,
      heightMm: 2400,
      handleSide: 'right',
      directionConfirmedByUser: false,
    },
    wallPlacement: DEFAULT_WALL_INSTALLATION_CONFIG,
  });
  const [telescopicFeature, setTelescopicFeature] = useState<TelescopicFeatureId>('configuration');
  const [aluminiumLogoFeature, setAluminiumLogoFeature] = useState<string>('adjustment');
  const [aluminiumLogoActionSeq, setAluminiumLogoActionSeq] = useState<number>(0);
  const [analysisStage, setAnalysisStage] = useState<number>(1);
  const [logoMenuOpen, setLogoMenuOpen] = useState(false);
  const [telescopicViewMode, setTelescopicViewMode] = useState<'room' | '360'>('room');
  const [showOriginalReference, setShowOriginalReference] = useState(false);
  const [telescopicRoomPresetSignal, setTelescopicRoomPresetSignal] = useState<{
    yawDeg: number;
    pitchDeg: number;
    zoom: number;
    panX: number;
    panY: number;
    seq: number;
  } | null>(null);
  const [telescopicPresetSignal, setTelescopicPresetSignal] = useState<{
    yawDeg: number;
    pitchDeg: number;
    zoom: number;
    seq: number;
  } | null>(null);
  const [telescopicTelemetry, setTelescopicTelemetry] = useState({
    openPercent: 0,
    roomYawDeg: 0,
    roomPitchDeg: 0,
    roomZoom: 1,
    roomPanX: 0,
    roomPanY: 0,
    productYawDeg: 0,
    productPitchDeg: 0,
    productZoom: 1,
  });

  // Settings & Chat
  const [showKeySettings, setShowKeySettings] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(() => Boolean(getSavedGeminiApiKey()));
  const [selectedModel, setSelectedModel] = useState<TProGeminiModel>(() => getSavedGeminiModel());
  const [keyActionError, setKeyActionError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<TProChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Hydrate encrypted AndroidKeyStore / IndexedDB Gemini API key immediately on mount & studio open
  useEffect(() => {
    let active = true;
    void hydrateGeminiSettings().then((hydrated) => {
      if (!active) return;
      if (hydrated.hasKey) {
        setHasSavedKey(true);
      } else {
        setHasSavedKey(Boolean(getSavedGeminiApiKey()));
      }
      setSelectedModel(hydrated.model);
    });
    return () => {
      active = false;
    };
  }, [open]);

  const cancelPendingRequest = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  useEffect(() => {
    return () => cancelPendingRequest();
  }, [cancelPendingRequest]);

  // Keep active profile & hinge synchronized whenever design/dimensions change
  const activeProfile = useMemo(() => {
    const val = validateDoorSelection(dimensions, selectedDesign.isDoubleDoor, selectedDesign);
    const curValid = val.compatibleProfiles.find(
      (c) => c.compatible && c.profile.profileCode === selectedProfileCode
    );
    if (curValid) return curValid.profile;
    const firstValid = val.compatibleProfiles.find((c) => c.compatible);
    return firstValid ? firstValid.profile : getProfileSpec(selectedDesign.defaultProfileCode);
  }, [dimensions, selectedDesign, selectedProfileCode]);

  const syncHardwareForProfile = useCallback(
    (profCode: TrillionsProfileCode) => {
      const prof = getProfileSpec(profCode);
      const hinges = resolveHingeCompatibleOptions(prof.hingeCodes);
      if (hinges.length > 0 && !hinges.some((h) => h.sku === hingeSku)) {
        setHingeSku(hinges[0].sku);
        setHingeFinishCode(hinges[0].finishCodes[0] ?? 'BM');
      }
    },
    [hingeSku]
  );

  const handleChangeDoorType = useCallback((doubleMode: boolean) => {
    setIsDoubleDoor(doubleMode);
    setDimensions((prev) => ({
      ...prev,
      widthMm: doubleMode
        ? prev.widthMm <= 1220
          ? 1800
          : prev.widthMm
        : prev.widthMm > 1220
        ? 915
        : prev.widthMm,
    }));
    const firstMatching = getDesignsForCategoryMode(doubleMode)[0];
    if (firstMatching) {
      setSelectedDesign(firstMatching);
      setSelectedFinishCode(firstMatching.defaultFinishCode);
      setSelectedProfileCode(firstMatching.defaultProfileCode);
      setHandleSku(firstMatching.defaultHandleSku);
    }
    setLeftOpen(false);
    setRightOpen(false);
  }, []);

  const handleSelectDesign = useCallback(
    (design: TrillionsDoorDesignRecord) => {
      setSelectedDesign(design);
      setSelectedFinishCode(design.defaultFinishCode);
      const val = validateDoorSelection(dimensions, design.isDoubleDoor, design);
      const nextProf =
        val.compatibleProfiles.find(
          (c) => c.compatible && c.profile.profileCode === design.defaultProfileCode
        )?.profile.profileCode ??
        val.compatibleProfiles.find((c) => c.compatible)?.profile.profileCode ??
        design.defaultProfileCode;
      setSelectedProfileCode(nextProf);
      syncHardwareForProfile(nextProf);
      setLeftOpen(false);
      setRightOpen(false);
    },
    [dimensions, syncHardwareForProfile]
  );

  // Android Hardware Back & Escape Navigation across all 6 workflow steps
  useEffect(() => {
    if (!open) return;

    const handleAndroidBack = (event: Event) => {
      event.preventDefault();
      if (logoMenuOpen) {
        setLogoMenuOpen(false);
        return;
      }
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
        setStep(selectedCategory === 'telescopic-sliding' ? 'telescopic-setup' : 'design-select');
        return;
      }
      if (step === 'telescopic-setup') {
        setStep('category-select');
        return;
      }
      if (step === 'design-select') {
        setStep('door-type-size');
        return;
      }
      if (step === 'door-type-size') {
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
      if (logoMenuOpen) {
        setLogoMenuOpen(false);
      } else if (showKeySettings) {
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
  }, [cancelPendingRequest, logoMenuOpen, onClose, open, selectedCategory, showKeySettings, step]);

  const handleImageReady = useCallback(
    (asset: TProRoomImageAsset) => {
      cancelPendingRequest();
      setImageAsset(asset);
      setSelectedCategory(null);
      setRoomAnalysis(null);
      setAnalysisError(null);
      setSelectionRegion(null);
      setDoorAlignment(null);
      setAutoAlignmentBaseline(null);
      setIsEditingCorners(false);
      setPlacementResult(null);
      setPlacementError(null);
      setLeftOpen(false);
      setRightOpen(false);
      setTelescopicFeature('configuration');
      setLogoMenuOpen(false);
      setTelescopicViewMode('room');
      setShowOriginalReference(false);
      setTelescopicRoomPresetSignal(null);
      setTelescopicPresetSignal(null);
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
    async (asset: TProRoomImageAsset, categoryOverride?: TProProductCategoryId) => {
      const targetCategory = categoryOverride ?? selectedCategory ?? 'aluminium-door';
      cancelPendingRequest();
      const ctrl = new AbortController();
      abortControllerRef.current = ctrl;

      setStep('analyzing');
      setAnalysisStage(1);
      setAnalysisError(null);

      try {
        const result = await analyzeRoomImageForDoor({
          imageAsset: asset,
          signal: ctrl.signal,
          onStageChange: (stage) => {
            if (!ctrl.signal.aborted) {
              setAnalysisStage(stage);
            }
          },
        });
        if (ctrl.signal.aborted) return;
        setRoomAnalysis(result);
        setAnalysisError(null);

        if (targetCategory === 'telescopic-sliding') {
          setTelescopicState((prev) => {
            if (prev.opening.directionConfirmedByUser) return prev;
            const rec = recommendTelescopicDirection(
              prev.configId,
              result.suggestedInstallBox,
              result
            );
            return {
              ...prev,
              opening: {
                ...prev.opening,
                handleSide: rec.recommendedHandleSide,
              },
            };
          });
          setStep('telescopic-setup');
        } else {
          setStep('door-type-size');
        }
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'Room analysis failed. Verify Gemini settings or continue with site measurements.'
        );
      }
    },
    [cancelPendingRequest, selectedCategory]
  );

  const handleSelectCategory = useCallback(
    (categoryId: TProProductCategoryId) => {
      if (
        (categoryId !== 'aluminium-door' && categoryId !== 'telescopic-sliding') ||
        !imageAsset
      ) {
        return;
      }
      setSelectedCategory(categoryId);
      void runRoomAnalysis(imageAsset, categoryId);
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
      if (region.wallPlacement) {
        setWallPlacement(region.wallPlacement);
        setTelescopicState((prev) => ({
          ...prev,
          wallPlacement: region.wallPlacement!,
        }));
        if (region.wallPlacement.wallThicknessMm !== null) {
          setDimensions((prev) => ({
            ...prev,
            wallDepthMm: region.wallPlacement!.wallThicknessMm,
          }));
        }
      }
      setPlacementError(null);
      setStep('placing');

      const analysisForPlacement = roomAnalysis ?? createOfflineAnalysisStub(imageAsset);
      if (!roomAnalysis) {
        setRoomAnalysis(analysisForPlacement);
      }

      const isTelescopic = selectedCategory === 'telescopic-sliding';
      const adapterSpec = isTelescopic
        ? buildAnalyzerTelescopicAdapter(telescopicState)
        : buildAnalyzerDoorAdapter(
            selectedDesign,
            activeProfile.profileCode,
            selectedFinishCode,
            dimensions
          );
      const optionFinish = isTelescopic ? telescopicState.finishCode : selectedFinishCode;

      try {
        const [placed, autoAlign] = await Promise.all([
          generateDoorPlacementPlan({
            imageAsset,
            roomAnalysis: analysisForPlacement,
            selectionRegion: region,
            doorProduct: adapterSpec,
            selectedOptions: { profileFinish: optionFinish },
            signal: ctrl.signal,
          }),
          estimateAutoDoorAlignment(imageAsset, region, analysisForPlacement),
        ]);
        if (ctrl.signal.aborted) return;
        setPlacementResult(placed);
        setDoorAlignment(autoAlign);
        setAutoAlignmentBaseline(autoAlign);
        setIsEditingCorners(false);
        if (placed.apiStatus === 'api-error') {
          setPlacementError(
            placed.apiErrorMessage || 'Gemini placement verification returned an error.'
          );
        }
        setInteractionMode('room-placement');
        setLeftOpen(false);
        setRightOpen(false);
        setLogoMenuOpen(false);
        setShowOriginalReference(false);
        setTelescopicViewMode('room');
        setTelescopicFeature(autoAlign.needsUserCorrection ? 'adjustment' : 'configuration');
        setOrbitResetSignal((n) => n + 1);
        setBottomTab('customize');
        setStep('studio');
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const fallbackAlign = await estimateAutoDoorAlignment(
          imageAsset,
          region,
          analysisForPlacement
        );
        setDoorAlignment(fallbackAlign);
        setAutoAlignmentBaseline(fallbackAlign);
        setIsEditingCorners(false);
        setPlacementError(
          err instanceof Error ? err.message : 'Unable to fetch Gemini placement guidance.'
        );
        setInteractionMode('room-placement');
        setLeftOpen(false);
        setRightOpen(false);
        setLogoMenuOpen(false);
        setShowOriginalReference(false);
        setTelescopicViewMode('room');
        setTelescopicFeature(fallbackAlign.needsUserCorrection ? 'adjustment' : 'configuration');
        setOrbitResetSignal((n) => n + 1);
        setBottomTab('customize');
        setStep('studio');
      }
    },
    [
      activeProfile.profileCode,
      cancelPendingRequest,
      dimensions,
      imageAsset,
      roomAnalysis,
      selectedCategory,
      selectedDesign,
      selectedFinishCode,
      telescopicState,
    ]
  );

  const activeSwatch = useMemo(
    () => getFinishSwatch(selectedFinishCode),
    [selectedFinishCode]
  );

  const resolvedHandleHex = useMemo(
    () => resolveHandleVariant(handleSku, handleFinishCode).hex,
    [handleFinishCode, handleSku]
  );

  const resolvedHingeHex = useMemo(
    () => getHardwareFinishHex(hingeFinishCode),
    [hingeFinishCode]
  );

  const handleSaveApiSettings = useCallback(async () => {
    setKeyActionError(null);
    const trimmed = keyInput.trim();
    const res = await saveGeminiSettingsPersistent({
      ...(trimmed ? { apiKey: trimmed } : {}),
      model: selectedModel,
    });
    if (trimmed) {
      clearGeminiAnalysisCaches();
    }
    setHasSavedKey(res.hasKey || Boolean(getSavedGeminiApiKey()));
    if (trimmed) {
      setKeyInput('');
    }
    setShowKeySettings(false);
  }, [keyInput, selectedModel]);

  const handleClearApiKey = useCallback(async () => {
    setKeyActionError(null);
    try {
      await clearGeminiSettingsPersistent();
      clearGeminiAnalysisCaches();
      setHasSavedKey(false);
      setKeyInput('');
    } catch (err) {
      clearGeminiAnalysisCaches();
      setKeyActionError(
        err instanceof Error
          ? err.message
          : 'Failed to clear persisted key from browser storage. Retry Clear Key.'
      );
    }
  }, []);

  const handleSendChat = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = chatInput.trim();
      if (!trimmed || chatLoading || !imageAsset) return;

      const analysisForChat = roomAnalysis ?? createOfflineAnalysisStub(imageAsset);
      const isTelescopic = selectedCategory === 'telescopic-sliding';
      const adapterSpec = isTelescopic
        ? buildAnalyzerTelescopicAdapter(telescopicState)
        : buildAnalyzerDoorAdapter(
            selectedDesign,
            activeProfile.profileCode,
            selectedFinishCode,
            dimensions
          );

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
          doorProduct: adapterSpec,
          selectedOptions: { profileFinish: selectedFinishCode },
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
      activeProfile.profileCode,
      chatInput,
      chatLoading,
      chatMessages,
      dimensions,
      imageAsset,
      placementResult,
      roomAnalysis,
      selectedCategory,
      selectedDesign,
      selectedFinishCode,
      telescopicState,
    ]
  );

  if (!open) return null;

  const lifecycleState: TProAnimationLifecycleState =
    analysisError &&
    (step === 'analyzing' || step === 'upload' || step === 'category-select')
      ? 'ERROR'
      : step === 'analyzing' ||
        (isDecodingRoomPhoto && (step === 'upload' || step === 'category-select'))
      ? 'ROOM_ANALYSIS'
      : step === 'placing'
      ? 'RECONSTRUCTION'
      : 'READY';

  const headerSubtitle =
    step === 'upload'
      ? 'Step 1 · Upload your room photo'
      : step === 'category-select'
      ? 'Step 2 · Choose product category'
      : step === 'analyzing'
      ? 'Reading room lighting & perspective'
      : step === 'telescopic-setup'
      ? 'Step 3 · TAVIC Configuration & Opening Size'
      : step === 'door-type-size'
      ? 'Step 3 · Single/Double & Opening Size'
      : step === 'design-select'
      ? 'Step 4 · Select Catalogue Design'
      : step === 'pen-select'
      ? 'Draw & adjust wall opening before confirming'
      : step === 'placing'
      ? selectedCategory === 'telescopic-sliding'
        ? 'Placing TAVIC Telescopic Sliding System'
        : 'Step 6 · Reconstructing 3D Aluminium Door'
      : selectedCategory === 'telescopic-sliding'
      ? telescopicViewMode === '360'
        ? `TAVIC ${telescopicState.configId} · 360° Product View · Drag to spin`
        : `TAVIC ${telescopicState.configId} · Drag sliding panel to slide`
      : 'Step 6 · Rotate door 360° · Tap door to open';

  const supportedDirectionsText = TRILLIONS_PROFILE_SERIES.filter(
    (p) => p.profileCode === activeProfile.profileCode
  )[0]?.supportedOpeningDirections.join(' / ');

  return (
    <div
      className="fixed inset-0 z-[120] bg-white flex flex-col overflow-hidden text-[#1D1D1F]"
      role="dialog"
      aria-modal="true"
      aria-label="T-Pro AI Room Studio"
      data-testid="tpro-studio-modal"
      data-tpro-lifecycle-state={lifecycleState}
    >
      {/* COMPACT REFERENCE HEADER */}
      <header
        className="taiton-safe-header shrink-0 px-3.5 pb-2.5 bg-white border-b border-[#E5E5EA] flex items-center justify-between gap-2 relative z-20"
        style={{ paddingTop: 'max(0.625rem, var(--cap-safe-top, 0px))' }}
      >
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
            aria-label="Upload or replace room photo"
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
            title="Gemini API settings"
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

        {/* GEMINI API KEY POPOVER */}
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
                Gemini API Key (browser local storage)
              </label>
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={hasSavedKey ? '•••••••• (Saved on device)' : 'Paste Gemini API key'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6D6D6] text-xs focus:outline-none focus:border-[#0071E3]"
                data-testid="tpro-api-key-input"
              />
              <p
                data-testid="tpro-key-security-warning"
                className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] leading-snug text-amber-900"
              >
                Website keys are stored unencrypted in this browser&apos;s storage (unlike Android KeyStore) and are readable by same-origin scripts. Use a restricted key and clear it on shared devices.
              </p>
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

            {keyActionError && (
              <p
                role="alert"
                data-testid="tpro-key-error"
                className="rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[10px] leading-snug text-red-700"
              >
                {keyActionError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              {hasSavedKey ? (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  data-testid="tpro-clear-key-btn"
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

      {/* STEP 1 & 2: UPLOAD + CATEGORY SELECTION */}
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
          onPhotoProcessingChange={setIsDecodingRoomPhoto}
        />
      )}

      {/* AI ANALYSIS GATE */}
      {step === 'analyzing' && (
        <div
          className={`flex-1 flex flex-col ${
            analysisError
              ? 'items-center justify-center p-6 text-center bg-[#FAFAFC]'
              : 'min-h-0 overflow-hidden bg-white'
          }`}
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
                    setStep(selectedCategory === 'telescopic-sliding' ? 'telescopic-setup' : 'door-type-size');
                  }}
                  data-testid="tpro-offline-continue-pen-btn"
                  className="w-full py-2.5 px-3 rounded-xl border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] text-xs font-semibold"
                >
                  Continue with Site Dimensions
                </button>
              </div>
            </div>
          ) : (
            <TProFullScreenAnalysisLoader
              activeStage={analysisStage}
              roomImageUrl={imageAsset?.dataUrl}
              onSkip={() => {
                cancelPendingRequest();
                if (imageAsset && !roomAnalysis) {
                  setRoomAnalysis(createOfflineAnalysisStub(imageAsset));
                }
                setStep(selectedCategory === 'telescopic-sliding' ? 'telescopic-setup' : 'door-type-size');
              }}
            />
          )}
        </div>
      )}

      {/* STEP 3A: TELESCOPIC SLIDING SYSTEM SETUP */}
      {step === 'telescopic-setup' && (
        <TelescopicSetupStep
          configId={telescopicState.configId}
          onChangeConfig={(id) => {
            const nextCfg = getTelescopicConfigSpec(id);
            setTelescopicState((prev) => {
              const nextDuty = nextCfg.supportedDuties.includes(prev.duty)
                ? prev.duty
                : nextCfg.defaultDuty;
              const okFinishes = getTelescopicSupportedFinishes(id, nextDuty);
              const nextFin = okFinishes.some((f) => f.code === prev.finishCode)
                ? prev.finishCode
                : okFinishes[0]?.code ?? 'BM';
              return {
                ...prev,
                configId: id,
                duty: nextDuty,
                finishCode: nextFin,
              };
            });
          }}
          duty={telescopicState.duty}
          onChangeDuty={(duty) =>
            setTelescopicState((prev) => {
              const okFinishes = getTelescopicSupportedFinishes(prev.configId, duty);
              const nextFin = okFinishes.some((f) => f.code === prev.finishCode)
                ? prev.finishCode
                : okFinishes[0]?.code ?? 'BM';
              return { ...prev, duty, finishCode: nextFin };
            })
          }
          opening={telescopicState.opening}
          onChangeOpening={(opening) =>
            setTelescopicState((prev) => ({ ...prev, opening }))
          }
          roomAnalysis={roomAnalysis}
          suggestedBox={roomAnalysis?.suggestedInstallBox ?? null}
          onContinueToMarkArea={() => setStep('pen-select')}
          onBack={() => setStep('category-select')}
        />
      )}

      {/* STEP 3B: ALUMINIUM DOOR SINGLE / DOUBLE + ACTUAL DIMENSIONS */}
      {step === 'door-type-size' && (
        <DoorTypeAndSizeStep
          isDoubleDoor={isDoubleDoor}
          onChangeDoorType={handleChangeDoorType}
          dimensions={dimensions}
          onChangeDimensions={setDimensions}
          roomAnalysis={roomAnalysis}
          onContinue={() => setStep('design-select')}
          onBack={() => setStep('category-select')}
        />
      )}

      {/* STEP 4: ORIGINAL CATALOGUE DESIGN PICKER */}
      {step === 'design-select' && (
        <DoorCatalogueGrid
          isDoubleDoor={isDoubleDoor}
          selectedDesignId={selectedDesign.productId}
          onSelectDesign={handleSelectDesign}
          onContinueToMarkArea={() => setStep('pen-select')}
          onBack={() => setStep('door-type-size')}
        />
      )}

      {/* STEP 5: CONTROLLED DRAW + EDIT HANDLES + PERSP + CONFIRM */}
      {step === 'pen-select' && imageAsset && (
        <TProAreaSelector
          imageAsset={imageAsset}
          initialSelection={selectionRegion}
          suggestedBox={roomAnalysis?.suggestedInstallBox ?? null}
          initialWallPlacement={wallPlacement}
          blockingValidationError={
            selectedCategory === 'telescopic-sliding'
              ? validateTelescopicDimensions(
                  telescopicState.configId,
                  telescopicState.opening.widthMm,
                  telescopicState.opening.heightMm
                ).blockingReason ?? null
              : null
          }
          onConfirmSelection={(region) => {
            void runDoorPlacement(region);
          }}
          onBackStep={() =>
            setStep(
              selectedCategory === 'telescopic-sliding' ? 'telescopic-setup' : 'design-select'
            )
          }
        />
      )}

      {/* PLACING INDICATOR */}
      {step === 'placing' && (
        <div
          className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#FAFAFC]"
          data-testid="tpro-placing-step"
        >
          <TProOrbitalLoader
            lifecycleState="RECONSTRUCTION"
            label={`Preparing ${
              selectedCategory === 'telescopic-sliding'
                ? getTelescopicConfigSpec(telescopicState.configId).catalogueCode
                : selectedDesign.productName
            } in 3D Room`}
            sublabel={
              selectedCategory === 'telescopic-sliding'
                ? `${getTelescopicConfigSpec(telescopicState.configId).trackCount} parallel track lanes · Aligning perspective to marked opening`
                : `Series ${activeProfile.profileCode} (${activeProfile.doorLeafThicknessMm}mm leaf / ${activeProfile.frameSizeMm}mm frame) · Building 3D room placement`
            }
          />
        </div>
      )}

      {/* STEP 6: RESPONSIVE ZERO-TEXT 3D VIEWPORT + SIDE/BOTTOM CUSTOMIZATION PANEL */}
      {step === 'studio' && imageAsset && selectionRegion && (
        <div
          className="flex-1 min-h-0 flex flex-col lg:flex-row"
          data-testid="tpro-studio-workspace"
        >
          {/* 3D VIEWPORT (~64dvh ON MOBILE STACKED, FULL-HEIGHT LEFT WORKSPACE ON DESKTOP) */}
          <div className="w-full shrink-0 relative h-[64dvh] min-h-[300px] lg:h-full lg:flex-1 lg:min-w-0">
            <TProGlobalLogoMenu
              categoryId={selectedCategory}
              activeFeature={
                selectedCategory === 'telescopic-sliding'
                  ? telescopicFeature
                  : interactionMode === 'inspection'
                  ? 'view-360'
                  : aluminiumLogoFeature
              }
              isOpen={logoMenuOpen}
              onToggleOpen={() => setLogoMenuOpen((prev) => !prev)}
              onClose={() => setLogoMenuOpen(false)}
              onSelectFeature={(featureId) => {
                setLogoMenuOpen(false);
                setBottomTab('customize');
                if (selectedCategory === 'telescopic-sliding') {
                  const tavicId = featureId as TelescopicFeatureId;
                  setTelescopicFeature(tavicId);
                  if (tavicId === 'view-360') {
                    setIsEditingCorners(false);
                    setShowOriginalReference(false);
                    setTelescopicViewMode('360');
                  } else if (tavicId === 'adjustment' && telescopicViewMode === '360') {
                    setTelescopicViewMode('room');
                  }
                } else {
                  setAluminiumLogoFeature(featureId);
                  if (featureId === 'view-360') {
                    setIsEditingCorners(false);
                    setInteractionMode('inspection');
                  } else {
                    setInteractionMode('room-placement');
                    setAluminiumLogoActionSeq((n) => n + 1);
                  }
                }
              }}
            />
            {selectedCategory === 'telescopic-sliding' ? (
              <TProTelescopicScene3D
                imageAsset={imageAsset}
                selectionRegion={selectionRegion}
                alignment={doorAlignment}
                isEditingCorners={isEditingCorners}
                onChangeAlignment={setDoorAlignment}
                telescopicState={telescopicState}
                lightingTone={deriveLightingTone(roomAnalysis)}
                orbitResetSignal={orbitResetSignal}
                viewMode={telescopicViewMode}
                showOriginalReference={showOriginalReference}
                roomPreset={telescopicRoomPresetSignal}
                orbitPreset={telescopicPresetSignal}
                onStateReport={(rep) =>
                  setTelescopicTelemetry((prev) =>
                    prev.openPercent === rep.openPercent &&
                    prev.roomYawDeg === rep.roomYawDeg &&
                    prev.roomPitchDeg === rep.roomPitchDeg &&
                    prev.roomZoom === rep.roomZoom &&
                    prev.roomPanX === rep.roomPanX &&
                    prev.roomPanY === rep.roomPanY &&
                    prev.productYawDeg === (rep.productYawDeg ?? 0) &&
                    prev.productPitchDeg === (rep.productPitchDeg ?? 0) &&
                    prev.productZoom === (rep.productZoom ?? 1)
                      ? prev
                      : {
                          openPercent: rep.openPercent,
                          roomYawDeg: rep.roomYawDeg,
                          roomPitchDeg: rep.roomPitchDeg,
                          roomZoom: rep.roomZoom,
                          roomPanX: rep.roomPanX,
                          roomPanY: rep.roomPanY,
                          productYawDeg: rep.productYawDeg ?? 0,
                          productPitchDeg: rep.productPitchDeg ?? 0,
                          productZoom: rep.productZoom ?? 1,
                        }
                  )
                }
              />
            ) : (
              <TProRoomScene3D
                imageAsset={imageAsset}
                selectionRegion={selectionRegion}
                alignment={doorAlignment}
                isEditingCorners={isEditingCorners}
                onChangeAlignment={setDoorAlignment}
                design={selectedDesign}
                profile={activeProfile}
                finish={activeSwatch}
                handleSku={handleSku}
                handleFinishHex={resolvedHandleHex}
                hingeSku={hingeSku}
                hingeFinishHex={resolvedHingeHex}
                hingeSide={dimensions.hingeSide}
                openingDirection={dimensions.openingDirection}
                openingWidthMm={dimensions.widthMm}
                openingHeightMm={dimensions.heightMm}
                interactionMode={interactionMode}
                leftOpen={leftOpen}
                rightOpen={rightOpen}
                onToggleLeft={() => setLeftOpen((prev) => !prev)}
                onToggleRight={() => setRightOpen((prev) => !prev)}
                lightingTone={deriveLightingTone(roomAnalysis)}
                orbitResetSignal={orbitResetSignal}
                wallPlacement={wallPlacement}
                onOrbitStateChange={(next) =>
                  setOrbitState((prev) =>
                    prev.yawDeg === next.yawDeg &&
                    prev.zoom === next.zoom &&
                    prev.roomYawDeg === next.roomYawDeg &&
                    prev.roomPitchDeg === next.roomPitchDeg &&
                    prev.roomZoom === next.roomZoom
                      ? prev
                      : {
                          yawDeg: next.yawDeg,
                          zoom: next.zoom,
                          roomYawDeg: next.roomYawDeg,
                          roomPitchDeg: next.roomPitchDeg,
                          roomZoom: next.roomZoom,
                        }
                  )
                }
              />
            )}
          </div>

          <div className="flex-1 min-h-0 flex flex-col lg:w-[410px] xl:w-[440px] lg:flex-none lg:h-full lg:border-l lg:border-[#E5E5EA] bg-[#FAFAFC]">
          {/* TABS */}
          <nav
            className="shrink-0 grid grid-cols-3 border-t lg:border-t-0 border-b border-[#E5E5EA] bg-white"
            aria-label="Catalogue details and customization"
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

          {/* INDEPENDENTLY SCROLLABLE LOWER CUSTOMIZATION PANEL */}
          <div
            className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 bg-[#FAFAFC]"
            style={{ paddingBottom: 'max(0.85rem, var(--cap-safe-bottom, 0px))' }}
          >
            {bottomTab === 'customize' && selectedCategory === 'telescopic-sliding' && (
              <TelescopicConfigurationPanel
                activeFeature={telescopicFeature}
                state={telescopicState}
                openPercent={telescopicTelemetry.openPercent}
                roomYawDeg={telescopicTelemetry.roomYawDeg}
                roomPitchDeg={telescopicTelemetry.roomPitchDeg}
                roomZoom={telescopicTelemetry.roomZoom}
                roomPanX={telescopicTelemetry.roomPanX}
                roomPanY={telescopicTelemetry.roomPanY}
                viewMode={telescopicViewMode}
                showOriginalReference={showOriginalReference}
                productYawDeg={telescopicTelemetry.productYawDeg}
                productZoom={telescopicTelemetry.productZoom}
                alignment={doorAlignment}
                isEditingCorners={isEditingCorners}
                onChangeState={(updater) =>
                  setTelescopicState((prev) => {
                    const next = typeof updater === 'function' ? updater(prev) : updater;
                    if (next.wallPlacement && next.wallPlacement !== prev.wallPlacement) {
                      setWallPlacement(next.wallPlacement);
                    }
                    return next;
                  })
                }
                onChangeViewMode={(mode) => {
                  if (mode === '360') {
                    setIsEditingCorners(false);
                    setShowOriginalReference(false);
                  }
                  setTelescopicViewMode(mode);
                }}
                onToggleOriginalReference={() => setShowOriginalReference((v) => !v)}
                onApplyRoomPreset={(yawDeg, pitchDeg, zoom, panX, panY) =>
                  setTelescopicRoomPresetSignal((prev) => ({
                    yawDeg,
                    pitchDeg,
                    zoom,
                    panX,
                    panY,
                    seq: (prev?.seq ?? 0) + 1,
                  }))
                }
                onApply360Preset={(yawDeg, pitchDeg, zoom) =>
                  setTelescopicPresetSignal((prev) => ({
                    yawDeg,
                    pitchDeg,
                    zoom,
                    seq: (prev?.seq ?? 0) + 1,
                  }))
                }
                onResetRoomOrbit={() => {
                  setShowOriginalReference(false);
                  setOrbitResetSignal((n) => n + 1);
                }}
                onRedrawArea={() => {
                  setShowOriginalReference(false);
                  setTelescopicViewMode('room');
                  setStep('pen-select');
                }}
                onToggleEditCorners={() => {
                  setShowOriginalReference(false);
                  setTelescopicViewMode('room');
                  setIsEditingCorners((v) => !v);
                }}
                onChangeAlignment={setDoorAlignment}
                onResetAlignment={() => {
                  if (autoAlignmentBaseline) {
                    setDoorAlignment({ ...autoAlignmentBaseline, confirmed: false });
                  }
                  setIsEditingCorners(false);
                }}
                onConfirmAlignment={() => {
                  setIsEditingCorners(false);
                  setDoorAlignment((prev) => (prev ? { ...prev, confirmed: true } : prev));
                }}
              />
            )}

            {bottomTab === 'customize' && selectedCategory !== 'telescopic-sliding' && (
              <DoorConfigurationPanel
                design={selectedDesign}
                profile={activeProfile}
                finishCode={selectedFinishCode}
                handleSku={handleSku}
                handleFinishCode={handleFinishCode}
                hingeSku={hingeSku}
                hingeFinishCode={hingeFinishCode}
                dimensions={dimensions}
                wallPlacement={wallPlacement}
                onChangeWallPlacement={(cfg) => {
                  setWallPlacement(cfg);
                  setTelescopicState((prev) => ({ ...prev, wallPlacement: cfg }));
                }}
                interactionMode={interactionMode}
                leftOpen={leftOpen}
                rightOpen={rightOpen}
                orbitYawDeg={orbitState.yawDeg}
                roomYawDeg={orbitState.roomYawDeg}
                alignment={doorAlignment}
                isEditingCorners={isEditingCorners}
                onChangeAlignment={setDoorAlignment}
                onResetAlignment={() => {
                  if (autoAlignmentBaseline) {
                    setDoorAlignment({ ...autoAlignmentBaseline, confirmed: false });
                  }
                  setIsEditingCorners(false);
                }}
                onConfirmAlignment={() => {
                  setIsEditingCorners(false);
                  setDoorAlignment((prev) => (prev ? { ...prev, confirmed: true } : prev));
                }}
                onToggleEditCorners={() => setIsEditingCorners((v) => !v)}
                onChangeDoorType={handleChangeDoorType}
                onChangeDesign={handleSelectDesign}
                onChangeProfile={(code) => {
                  setSelectedProfileCode(code);
                  syncHardwareForProfile(code);
                }}
                onChangeFinishCode={setSelectedFinishCode}
                onChangeHandle={(sku, fin) => {
                  setHandleSku(sku);
                  setHandleFinishCode(fin);
                }}
                onChangeHinge={(sku, fin) => {
                  setHingeSku(sku);
                  setHingeFinishCode(fin);
                }}
                onChangeDirection={(dir) =>
                  setDimensions((prev) => ({ ...prev, openingDirection: dir }))
                }
                onChangeHingeSide={(side) =>
                  setDimensions((prev) => ({ ...prev, hingeSide: side }))
                }
                onChangeInteractionMode={(mode) => {
                  if (mode === 'inspection') {
                    setIsEditingCorners(false);
                  }
                  setInteractionMode(mode);
                }}
                onToggleLeft={() => setLeftOpen((prev) => !prev)}
                onToggleRight={() => setRightOpen((prev) => !prev)}
                onToggleBoth={() => {
                  const target = !(leftOpen && rightOpen);
                  setLeftOpen(target);
                  setRightOpen(target);
                }}
                onResetOrbit={() => setOrbitResetSignal((n) => n + 1)}
                onRedrawArea={() => setStep('pen-select')}
                onChangeDimensionsStep={() => setStep('door-type-size')}
                activeLogoFeature={aluminiumLogoFeature}
                logoActionSeq={aluminiumLogoActionSeq}
              />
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
                        'Running in local preservation mode (no active Gemini key).'}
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
                    <p className="text-xs font-bold text-[#1D1D1F]">Placement Alignment Notes</p>
                    <p className="text-xs text-[#424245] leading-relaxed">
                      {placementResult.placementGuidance}
                    </p>
                    <p className="text-[11px] text-[#707070]">
                      {selectedCategory === 'telescopic-sliding'
                        ? `Active System: ${getTelescopicConfigSpec(telescopicState.configId).catalogueCode} (${getTelescopicConfigSpec(telescopicState.configId).trackCount} tracks · Panel 600–950mm W × max 3000mm H · Handle ${telescopicState.opening.handleSide}).`
                        : `Active Profile: ${activeProfile.profileCode} (${supportedDirectionsText} opening · Max single ${activeProfile.singleSizeLimits.map((l) => `${l.maxHeightMm}x${l.maxWidthMm} mm`).join(' / ')}).`}
                    </p>
                  </div>
                )}

                {roomAnalysis && (
                  <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-[#F0F0F4]">
                      <span className="font-bold text-[#1D1D1F]">
                        Source:{' '}
                        {roomAnalysis.source === 'gemini-vision'
                          ? `Gemini (${roomAnalysis.modelUsed ?? 'gemini-helium'})`
                          : 'Local CV Fallback'}
                      </span>
                      {typeof roomAnalysis.openingGeometry?.detectionConfidence === 'number' && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F5F5F7] text-[10.5px] font-semibold text-[#55555C]">
                          Confidence {Math.round(roomAnalysis.openingGeometry.detectionConfidence * 100)}%
                        </span>
                      )}
                    </div>
                    {roomAnalysis.lowConfidenceWarning && (
                      <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                        {roomAnalysis.lowConfidenceWarning}
                      </p>
                    )}
                    <div>
                      <span className="font-semibold text-[#707070]">Installation Position: </span>
                      <span className="text-[#1D1D1F]">
                        {getWallPlacementModeLabel(
                          (selectedCategory === 'telescopic-sliding'
                            ? telescopicState.wallPlacement?.mode
                            : wallPlacement.mode) ?? 'middle-wall'
                        )}
                        {wallPlacement.wallThicknessMm
                          ? ` (${wallPlacement.wallThicknessMm} mm wall thickness)`
                          : ' (Visual reveal depth — enter mm if measured on site)'}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#707070]">Confirmed Opening Size: </span>
                      <span className="text-[#1D1D1F]">
                        {selectedCategory === 'telescopic-sliding'
                          ? `${telescopicState.opening.widthMm} × ${telescopicState.opening.heightMm} mm (${telescopicState.configId} Telescopic Sliding)`
                          : `${dimensions.widthMm} × ${dimensions.heightMm} mm (${selectedDesign.isDoubleDoor ? 'Double Door' : 'Single Door'})`}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                      {roomAnalysis.measurementDisclaimer}
                    </p>
                    <div>
                      <span className="font-semibold text-[#707070]">Walls / Floor / Ceiling: </span>
                      <span>
                        {roomAnalysis.wallBoundaries.join(', ')}; {roomAnalysis.floorBoundary};{' '}
                        {roomAnalysis.ceilingBoundary}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#707070]">Perspective & Light: </span>
                      <span>
                        {roomAnalysis.perspectiveAndAngle.summary} ·{' '}
                        {roomAnalysis.lightingAndShadows.summary}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {bottomTab === 'chat' && (
              <div className="space-y-3" data-testid="tpro-panel-chat">
                <div className="space-y-2">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-[#707070] bg-white border border-[#E2E2E7] rounded-2xl p-3">
                      {selectedCategory === 'telescopic-sliding'
                        ? `Ask about ${getTelescopicConfigSpec(telescopicState.configId).catalogueCode} tracks, ${telescopicState.finishCode} finish, ${telescopicState.handleSku} handle, or stacking clearance.`
                        : `Ask about Series ${activeProfile.profileCode} limits, ${selectedFinishCode} finish, ${handleSku}/${hingeSku} compatibility, or installation clearance.`}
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
                    placeholder="Ask about Series specs or site fit…"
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
        </div>
      )}
    </div>
  );
};

export default TProStudioModal;
