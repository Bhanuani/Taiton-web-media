import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Eye,
  KeyRound,
  Layers,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Send,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeRoomImage,
  askTProAssistant,
  clearGeminiApiKey,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  saveGeminiApiKey,
  saveGeminiModel,
} from './tproAnalyzer';
import { TPRO_ROOM_PRESETS } from './tproRoomPresets';
import { TProRoomScene3D } from './TProRoomScene3D';

const LazyTelescopicDoorStudio = lazy(() =>
  import('./TelescopicDoorStudio').then((m) => ({ default: m.TelescopicDoorStudio })),
);
import {
  TPRO_FINISH_OPTIONS,
  TPRO_ROOM_TYPE_LABELS,
  type TProCameraPreset,
  type TProChatMessage,
  type TProFinishCode,
  type TProGeminiModel,
  type TProPlacementItem,
  type TProRoomAnalysis,
  type TProRoomType,
  type TProViewMode,
} from './tproTypes';

interface TProStudioModalProps {
  open: boolean;
  onClose: () => void;
}

type StudioStage = 'upload' | 'scanning' | 'studio';
type PanelTab = 'should' | 'avoid' | 'enhance' | 'chat';

const SCAN_STEPS = [
  'Reading room geometry & lighting tones',
  'Detecting walls, openings & wet/dry zones',
  'Matching real TAITON catalogue hardware',
  'Running clearance & do-not-place safety rules',
  'Building animated 3D room scene',
];

function BeforeAfterCompare({
  imageUrl,
  analysis,
  activeFinish,
}: {
  imageUrl: string;
  analysis: TProRoomAnalysis;
  activeFinish: TProFinishCode;
}) {
  const [split, setSplit] = useState(50);
  const finishObj =
    TPRO_FINISH_OPTIONS.find((f) => f.code === activeFinish) ??
    TPRO_FINISH_OPTIONS[0];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1a2e] select-none">
      {/* BEFORE: Original Room Photo */}
      <img
        src={imageUrl}
        alt="Original room"
        className="h-full w-full object-cover"
      />

      {/* AFTER: Annotated Fitting Blueprint Overlay clipped by split slider */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      >
        <img
          src={imageUrl}
          alt="Fitted room blueprint"
          className="h-full w-full object-cover brightness-[0.68] contrast-[1.08] saturate-[0.72]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        {/* Projected placement markers mapped across the room photo */}
        {analysis.items.map((item) => {
          const leftPct = Math.max(12, Math.min(88, 50 + item.position.x * 19));
          const topPct = Math.max(18, Math.min(82, 72 - item.position.y * 22 + item.position.z * 8));
          const tone =
            item.verdict === 'should'
              ? 'border-emerald-300 bg-emerald-500/90 text-white'
              : item.verdict === 'avoid'
                ? 'border-red-300 bg-red-600/90 text-white'
                : 'border-sky-300 bg-sky-500/90 text-white';
          return (
            <div
              key={item.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            >
              <motion.div
                animate={{ scale: [1, 1.07, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-lg backdrop-blur-md ${tone}`}
              >
                <span>
                  {item.verdict === 'should' ? '✓' : item.verdict === 'avoid' ? '✕' : '★'}
                </span>
                <span>{item.productCode}</span>
              </motion.div>
            </div>
          );
        })}

        {/* Active finish pill */}
        <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0f172a]/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
          <span
            className="h-2.5 w-2.5 rounded-full border border-white/50"
            style={{ backgroundColor: finishObj.swatchHex }}
          />
          <span>{finishObj.shortName} Plan</span>
        </div>
      </div>

      {/* Labels */}
      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-md">
        Before · Original
      </span>
      <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[10px] text-white/90 backdrop-blur-md">
        Drag divider to compare placement overlay
      </span>

      {/* Divider handle */}
      <div
        className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
        style={{ left: `${split}%` }}
      >
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#0066CC] text-white shadow-xl">
          <SlidersHorizontal className="h-4 w-4" />
        </div>
      </div>

      <input
        type="range"
        min={8}
        max={92}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-label="Compare before and after room fitting overlay"
        className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

export function TProStudioModal({ open, onClose }: TProStudioModalProps) {
  const [studioMode, setStudioMode] = useState<'general' | 'telescopic'>('general');
  const [stage, setStage] = useState<StudioStage>('upload');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [roomTypeOverride, setRoomTypeOverride] = useState<TProRoomType | 'auto'>('auto');
  const [scanStep, setScanStep] = useState(0);
  const [analysis, setAnalysis] = useState<TProRoomAnalysis | null>(null);
  const [activeFinish, setActiveFinish] = useState<TProFinishCode>('SSS');
  const [viewMode, setViewMode] = useState<TProViewMode>('hybrid-photo');
  const [cameraPreset, setCameraPreset] = useState<TProCameraPreset>('isometric');
  const [autoAnimate, setAutoAnimate] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>('should');
  const [isDragging, setIsDragging] = useState(false);

  // Gemini API Key settings popover
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [geminiModel, setGeminiModel] = useState<TProGeminiModel>('gemini-2.5-flash');
  const [hasSavedKey, setHasSavedKey] = useState(false);

  // Chat state
  const [chatMessages, setChatMessages] = useState<TProChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const saved = getSavedGeminiApiKey();
    setApiKeyInput(saved);
    setHasSavedKey(Boolean(saved));
    setGeminiModel(getSavedGeminiModel());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onAndroidBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('taiton:android-back', onAndroidBack, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('taiton:android-back', onAndroidBack, { capture: true });
    };
  }, [open, onClose]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  const runAnalysis = useCallback(
    async (
      nextUrl: string,
      hint = '',
      override: TProRoomType | 'auto' = roomTypeOverride,
    ) => {
      setImageUrl(nextUrl);
      setStage('scanning');
      setScanStep(0);
      setSelectedItemId(null);
      setExplodeAmount(0);

      const result = await analyzeRoomImage({
        imageUrl: nextUrl,
        fileNameHint: hint,
        roomTypeOverride: override,
        onStageChange: (idx) => setScanStep(idx),
      });

      setAnalysis(result);
      setActiveFinish(result.recommendedFinish);
      setViewMode('hybrid-photo');
      setCameraPreset('isometric');
      setActiveTab('should');
      setStage('studio');

      const shouldCodes = result.items
        .filter((i) => i.verdict === 'should')
        .map((i) => i.productCode)
        .join(', ');

      setChatMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          source: result.source === 'gemini-vision' ? 'gemini' : 'local',
          timestamp: Date.now(),
          referencedCodes: result.items.map((i) => i.productCode),
          text: `I analyzed your ${result.roomTitle} (${result.dimensionsEstimate}). Recommended TAITON fittings: ${shouldCodes}. Click any green (✓ should), red (✕ avoid), or blue (★ enhance) pin inside the animated 3D room, or ask me anything before fitting!`,
        },
      ]);
    },
    [roomTypeOverride],
  );

  const handleFileSelected = useCallback(
    (file: File | null | undefined) => {
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          void runAnalysis(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [runAnalysis],
  );

  const handleSaveSettings = () => {
    saveGeminiApiKey(apiKeyInput);
    saveGeminiModel(geminiModel);
    setHasSavedKey(Boolean(apiKeyInput.trim()));
    setSettingsOpen(false);
  };

  const handleClearKey = () => {
    clearGeminiApiKey();
    setApiKeyInput('');
    setHasSavedKey(false);
  };

  const handleSendChat = async (presetText?: string) => {
    if (!analysis || chatLoading) return;
    const text = (presetText ?? chatInput).trim();
    if (!text) return;
    setChatInput('');
    const userMsg: TProChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatLoading(true);
    try {
      const reply = await askTProAssistant({
        question: text,
        analysis,
        history: [...chatMessages, userMsg],
        activeFinish,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.text,
          source: reply.source,
          referencedCodes: reply.referencedCodes,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const selectedItem: TProPlacementItem | null =
    analysis?.items.find((i) => i.id === selectedItemId) ?? null;

  const shouldItems = analysis?.items.filter((i) => i.verdict === 'should') ?? [];
  const avoidItems = analysis?.items.filter((i) => i.verdict === 'avoid') ?? [];
  const enhanceItems = analysis?.items.filter((i) => i.verdict === 'enhance') ?? [];

  const handleFocusItem = (item: TProPlacementItem) => {
    setSelectedItemId(item.id);
    if (viewMode === 'compare') setViewMode('hybrid-photo');
    setAutoOrbit(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="tpro-studio-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[110] flex items-end justify-center bg-[#0b1220]/55 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-[94dvh] w-full max-w-[1260px] flex-col overflow-hidden rounded-t-[28px] border border-white/50 bg-[#FFFFFF] shadow-[0_30px_90px_-15px_rgba(0,0,0,0.45)] sm:h-[90vh] sm:rounded-[28px]"
          >
            {/* Header */}
            <header className="relative z-30 flex shrink-0 items-center justify-between gap-2 border-b border-[#E6E6E8] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-xl sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0066CC] via-[#0071E3] to-[#29b6f6] text-white shadow-[0_6px_18px_-4px_rgba(0,102,204,0.55)]">
                  <Sparkles className="h-[18px] w-[18px]" />
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-bold tracking-tight text-[#1D1D1F] sm:text-base">
                      T-Pro AI Room Studio
                    </h2>
                    <span
                      className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${
                        analysis?.source === 'gemini-vision' || hasSavedKey
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-[#F0F7FF] text-[#0066CC] ring-1 ring-[#0066CC]/20'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          analysis?.source === 'gemini-vision' || hasSavedKey
                            ? 'bg-emerald-500'
                            : 'bg-[#0066CC]'
                        }`}
                      />
                      {hasSavedKey ? 'Gemini Vision Ready' : 'Smart Studio Mode'}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[#707070]">
                    Upload your room → Preview animated 3D TAITON fittings before installation
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {stage === 'studio' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStage('upload');
                      setSelectedItemId(null);
                    }}
                    className="flex items-center gap-1.5 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#E6E6E8]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#0066CC]" />
                    <span className="hidden sm:inline">New Room</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  title="Configure Gemini Pro API Key"
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    hasSavedKey
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {hasSavedKey ? 'Gemini Key Active' : 'Add Gemini Key'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close T-Pro Studio"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#E6E6E8] active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Gemini API Key Settings Popover */}
              <AnimatePresence>
                {settingsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    className="absolute right-4 top-full z-50 mt-2 w-[min(92vw,360px)] rounded-2xl border border-[#D6D6D6] bg-white p-4 shadow-2xl"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1D1D1F]">
                        Gemini Pro / Flash API Key
                      </span>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        className="text-[#86868B] hover:text-[#1D1D1F]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#707070]">
                      Add your Gemini API key to enable live multimodal vision analysis of any uploaded photo. Stored only in your browser&apos;s local storage.
                    </p>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="AIza..."
                      className="mt-2.5 w-full rounded-xl border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-2 text-xs text-[#1D1D1F] outline-none focus:border-[#0066CC] focus:bg-white"
                    />
                    <div className="mt-2.5 flex items-center gap-1.5">
                      {(['gemini-2.5-flash', 'gemini-2.5-pro'] as TProGeminiModel[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setGeminiModel(m)}
                          className={`flex-1 rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                            geminiModel === m
                              ? 'border-[#0066CC] bg-[#0066CC] text-white'
                              : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                          }`}
                        >
                          {m === 'gemini-2.5-pro' ? 'Gemini 2.5 Pro' : 'Gemini 2.5 Flash'}
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      {hasSavedKey ? (
                        <button
                          type="button"
                          onClick={handleClearKey}
                          className="text-[11px] font-medium text-red-600 hover:underline"
                        >
                          Remove key
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#86868B]">Optional — demo works free</span>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveSettings}
                        className="rounded-full bg-[#0066CC] px-4 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#0055ad]"
                      >
                        Save Key
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </header>

            {/* BODY */}
            <div className="relative flex-1 overflow-hidden">
              {studioMode === 'telescopic' ? (
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center bg-[#F5F5F7] text-xs font-semibold text-[#707070]">
                      Loading Telescopic Door Studio…
                    </div>
                  }
                >
                  <LazyTelescopicDoorStudio
                    onExitToGeneralStudio={() => setStudioMode('general')}
                  />
                </Suspense>
              ) : (
              <>
              {/* STAGE 1: UPLOAD & DEMO PRESETS */}
              {stage === 'upload' && (
                <div className="h-full overflow-y-auto bg-gradient-to-b from-[#FFFFFF] via-[#F7FAFF] to-[#F5F5F7] px-4 py-6 sm:px-8 sm:py-8">
                  <div className="mx-auto max-w-4xl space-y-6">
                    {/* New Phase 1 Entry: Aluminium Telescopic Sliding Door Studio */}
                    <button
                      type="button"
                      data-testid="open-telescopic-studio-btn"
                      onClick={() => setStudioMode('telescopic')}
                      className="flex w-full items-center justify-between gap-3 rounded-[22px] border border-[#0066CC]/35 bg-gradient-to-r from-[#F0F7FF] via-white to-[#F0F7FF] p-4 text-left shadow-sm transition hover:border-[#0066CC] active:scale-[0.99]"
                    >
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-1 rounded-full bg-[#0066CC] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white">
                          <Sparkles className="h-2.5 w-2.5" />
                          New · TAVIC Catalogue
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-[#1D1D1F] sm:text-base">
                          Aluminium Telescopic Sliding Door Studio
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[#707070]">
                          8 verified configs (1+0 to 4+1 HD) · Editable opening selector · Product-only 360° preview
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#0066CC] px-3.5 py-1.5 text-xs font-semibold text-white">
                        Launch
                      </span>
                    </button>
                    {/* Hero Upload Dropzone */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        handleFileSelected(e.dataTransfer.files?.[0]);
                      }}
                      className={`relative overflow-hidden rounded-[26px] border-2 border-dashed p-7 text-center transition-all sm:p-10 ${
                        isDragging
                          ? 'scale-[1.01] border-[#0066CC] bg-[#EBF4FF]'
                          : 'border-[#C8D4E3] bg-white shadow-[0_14px_40px_-24px_rgba(0,102,204,0.28)]'
                      }`}
                    >
                      <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[#0071E3]/10 blur-3xl" />
                      <div className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-cyan-400/10 blur-3xl" />

                      <motion.div
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                        className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0066CC] to-[#29b6f6] text-white shadow-[0_14px_30px_-8px_rgba(0,102,204,0.55)]"
                      >
                        <Camera className="h-8 w-8" />
                      </motion.div>

                      <h3 className="text-xl font-bold tracking-tight text-[#1D1D1F] sm:text-2xl">
                        Visualize Your Room in Animated 3D
                      </h3>
                      <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#707070] sm:text-sm">
                        Upload any photo of your bathroom, office cabin, entrance lobby, wardrobe, or puja room. T-Pro analyzes the space and places real animated{' '}
                        <span className="font-semibold text-[#1D1D1F]">TAITON</span> hardware with clear{' '}
                        <span className="font-semibold text-emerald-600">Should Place</span>,{' '}
                        <span className="font-semibold text-red-600">Should NOT</span>, and{' '}
                        <span className="font-semibold text-[#0066CC]">Enhance</span> guides.
                      </p>

                      {/* Optional Room Type Chips */}
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRoomTypeOverride('auto')}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                            roomTypeOverride === 'auto'
                              ? 'bg-[#1D1D1F] text-white'
                              : 'bg-[#F5F5F7] text-[#555] hover:bg-[#E6E6E8]'
                          }`}
                        >
                          Auto Detect
                        </button>
                        {(Object.keys(TPRO_ROOM_TYPE_LABELS) as TProRoomType[]).map((rt) => (
                          <button
                            key={rt}
                            type="button"
                            onClick={() => setRoomTypeOverride(rt)}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                              roomTypeOverride === rt
                                ? 'bg-[#0066CC] text-white'
                                : 'bg-[#F5F5F7] text-[#555] hover:bg-[#E6E6E8]'
                            }`}
                          >
                            {TPRO_ROOM_TYPE_LABELS[rt]}
                          </button>
                        ))}
                      </div>

                      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileSelected(e.target.files?.[0])}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0066CC] to-[#0071E3] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(0,102,204,0.6)] transition hover:brightness-110 active:scale-[0.98]"
                        >
                          <Upload className="h-4 w-4" />
                          Upload Room Image
                        </button>
                      </div>
                    </motion.div>

                    {/* Instant Try Demo Rooms */}
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#707070]">
                          Or Try an Instant 3D Room Demo
                        </span>
                        <span className="text-[11px] text-[#86868B]">
                          Real TAITON catalogue hardware
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {TPRO_ROOM_PRESETS.map((preset) => (
                          <motion.button
                            key={preset.id}
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() =>
                              void runAnalysis(preset.imageUrl, preset.title, preset.roomType)
                            }
                            className="group overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white text-left shadow-sm transition hover:border-[#0066CC] hover:shadow-md"
                          >
                            <div className="relative h-28 w-full overflow-hidden bg-[#E9EEF3]">
                              <img
                                src={preset.imageUrl}
                                alt={preset.title}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                              />
                              <span
                                className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow"
                                style={{ backgroundColor: preset.accentHex }}
                              >
                                {preset.tag}
                              </span>
                            </div>
                            <div className="p-3">
                              <div className="text-xs font-bold text-[#1D1D1F]">
                                {preset.title}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#707070]">
                                {preset.subtitle}
                              </div>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 2: ANIMATED LASER SCANNING */}
              {stage === 'scanning' && (
                <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[#071324] px-4 py-8 text-white">
                  <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-cyan-400/40 bg-[#0d1f36] shadow-[0_0_60px_rgba(14,165,233,0.3)]">
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt="Scanning room"
                        className="h-64 w-full object-cover opacity-75 sm:h-80"
                      />
                    )}
                    {/* Sweeping laser beam */}
                    <motion.div
                      animate={{ top: ['0%', '96%', '0%'] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_24px_8px_rgba(34,211,238,0.65)]"
                    />
                    {/* Blueprint grid shimmer */}
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.18) 1px, transparent 1px)',
                        backgroundSize: '34px 34px',
                      }}
                    />
                    {/* Pulsing corner brackets */}
                    <div className="pointer-events-none absolute left-4 top-4 h-7 w-7 border-l-2 border-t-2 border-cyan-300" />
                    <div className="pointer-events-none absolute right-4 top-4 h-7 w-7 border-r-2 border-t-2 border-cyan-300" />
                    <div className="pointer-events-none absolute bottom-4 left-4 h-7 w-7 border-b-2 border-l-2 border-cyan-300" />
                    <div className="pointer-events-none absolute bottom-4 right-4 h-7 w-7 border-b-2 border-r-2 border-cyan-300" />
                    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-cyan-300/50 bg-[#071324]/85 px-4 py-1.5 text-xs font-semibold text-cyan-200 backdrop-blur-md">
                      <Scan className="h-4 w-4 animate-pulse" />
                      <span>T-Pro Spatial Scan Active…</span>
                    </div>
                  </div>

                  <div className="mt-6 w-full max-w-md space-y-2">
                    {SCAN_STEPS.map((label, idx) => {
                      const done = idx < scanStep;
                      const active = idx === scanStep;
                      return (
                        <div
                          key={label}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs transition-all ${
                            active
                              ? 'bg-cyan-500/20 font-semibold text-cyan-100 ring-1 ring-cyan-400/40'
                              : done
                                ? 'text-emerald-300'
                                : 'text-slate-500'
                          }`}
                        >
                          <CheckCircle2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              done
                                ? 'text-emerald-400'
                                : active
                                  ? 'animate-pulse text-cyan-300'
                                  : 'text-slate-600'
                            }`}
                          />
                          <span>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STAGE 3: INTERACTIVE 3D ANIMATED STUDIO + INTELLIGENCE PANEL */}
              {stage === 'studio' && analysis && (
                <div className="flex h-full flex-col lg:flex-row">
                  {/* LEFT / TOP: HERO 3D ANIMATED VIEWPORT */}
                  <div className="relative h-[48%] min-h-[290px] w-full shrink-0 overflow-hidden bg-[#dbe4ee] lg:h-full lg:flex-1">
                    {viewMode === 'compare' ? (
                      <BeforeAfterCompare
                        imageUrl={imageUrl}
                        analysis={analysis}
                        activeFinish={activeFinish}
                      />
                    ) : (
                      <TProRoomScene3D
                        imageUrl={imageUrl}
                        analysis={analysis}
                        activeFinish={activeFinish}
                        viewMode={viewMode}
                        autoAnimate={autoAnimate}
                        autoOrbit={autoOrbit}
                        explodeAmount={explodeAmount}
                        cameraPreset={cameraPreset}
                        selectedItemId={selectedItemId}
                        onSelectItem={setSelectedItemId}
                        showLabels={showLabels}
                      />
                    )}

                    {/* Top-Left View Mode Switcher */}
                    <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1 rounded-full border border-white/60 bg-white/85 p-1 shadow-lg backdrop-blur-xl">
                      {(
                        [
                          { id: 'hybrid-photo', label: 'Photo + 3D', icon: Layers },
                          { id: '3d-fitted', label: '3D Room', icon: Box },
                          { id: 'compare', label: 'Before/After', icon: SlidersHorizontal },
                          { id: 'blueprint', label: 'X-Ray', icon: Eye },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setViewMode(id)}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition sm:text-[11px] ${
                            viewMode === id
                              ? 'bg-[#0066CC] text-white shadow'
                              : 'text-[#1D1D1F] hover:bg-[#E6E6E8]/80'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Top-Right Finish Swatches */}
                    <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-2.5 py-1.5 shadow-lg backdrop-blur-xl">
                      <span className="hidden text-[10px] font-semibold text-[#707070] sm:inline">
                        Finish
                      </span>
                      {TPRO_FINISH_OPTIONS.map((f) => (
                        <button
                          key={f.code}
                          type="button"
                          title={f.name}
                          onClick={() => setActiveFinish(f.code)}
                          className={`h-5 w-5 rounded-full border-2 transition-transform ${
                            activeFinish === f.code
                              ? 'scale-[1.15] border-[#0066CC] ring-2 ring-[#0066CC]/30'
                              : 'border-white hover:scale-105'
                          }`}
                          style={{ backgroundColor: f.swatchHex }}
                        />
                      ))}
                    </div>

                    {/* Bottom Camera / Animation Control Bar */}
                    {viewMode !== 'compare' && (
                      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/60 bg-white/85 p-1 shadow-lg backdrop-blur-xl">
                          {(['isometric', 'front', 'top', 'walkin'] as TProCameraPreset[]).map(
                            (preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  setCameraPreset(preset);
                                  setSelectedItemId(null);
                                }}
                                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize transition ${
                                  cameraPreset === preset && !selectedItemId
                                    ? 'bg-[#1D1D1F] text-white'
                                    : 'text-[#555] hover:bg-[#E6E6E8]'
                                }`}
                              >
                                {preset === 'walkin' ? 'Walk-In' : preset}
                              </button>
                            ),
                          )}
                        </div>

                        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-2.5 py-1 shadow-lg backdrop-blur-xl">
                          <button
                            type="button"
                            onClick={() => setAutoAnimate((v) => !v)}
                            title="Animate doors, sensors & motion"
                            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              autoAnimate
                                ? 'bg-[#0066CC] text-white'
                                : 'bg-[#F5F5F7] text-[#555]'
                            }`}
                          >
                            {autoAnimate ? (
                              <Pause className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                            <span>Motion</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setAutoOrbit((v) => !v)}
                            title="Auto orbit camera"
                            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              autoOrbit
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#F5F5F7] text-[#555]'
                            }`}
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span className="hidden sm:inline">Orbit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowLabels((v) => !v)}
                            title="Toggle 3D labels"
                            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              showLabels
                                ? 'bg-[#1D1D1F] text-white'
                                : 'bg-[#F5F5F7] text-[#555]'
                            }`}
                          >
                            <Tag className="h-3 w-3" />
                          </button>

                          <div className="hidden items-center gap-1.5 pl-1 sm:flex">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#707070]">
                              Explode
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={explodeAmount}
                              onChange={(e) => setExplodeAmount(Number(e.target.value))}
                              className="h-1 w-16 accent-[#0066CC]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Selected Item Floating HUD Card */}
                    <AnimatePresence>
                      {selectedItem && viewMode !== 'compare' && (
                        <motion.div
                          initial={{ opacity: 0, y: 12, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.96 }}
                          className="absolute bottom-14 left-3 z-30 w-[min(92%,320px)] rounded-2xl border border-white/70 bg-white/95 p-3 shadow-2xl backdrop-blur-xl"
                        >
                          <div className="flex items-start gap-2.5">
                            {selectedItem.catalogMeta?.thumbnail ? (
                              <img
                                src={selectedItem.catalogMeta.thumbnail}
                                alt={selectedItem.productCode}
                                className="h-14 w-14 shrink-0 rounded-xl border border-[#E6E6E8] bg-[#F5F5F7] object-contain p-1"
                              />
                            ) : (
                              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F0F7FF] text-[#0066CC]">
                                <Box className="h-6 w-6" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                    selectedItem.verdict === 'should'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : selectedItem.verdict === 'avoid'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-sky-100 text-sky-700'
                                  }`}
                                >
                                  {selectedItem.verdict === 'should'
                                    ? 'Should Place'
                                    : selectedItem.verdict === 'avoid'
                                      ? 'Do Not Place'
                                      : 'Enhance'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedItemId(null)}
                                  className="text-[#86868B] hover:text-[#1D1D1F]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="mt-1 truncate text-xs font-bold text-[#1D1D1F]">
                                {selectedItem.productCode}
                              </div>
                              <div className="text-[10px] font-medium text-[#0066CC]">
                                {selectedItem.catalogMeta?.priceLabel ?? 'Price on request'}
                              </div>
                            </div>
                          </div>
                          <p className="mt-2 text-[11px] leading-relaxed text-[#4B5563]">
                            {selectedItem.reason}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="rounded-md bg-[#F5F5F7] px-2 py-0.5 font-medium text-[#1D1D1F]">
                              {selectedItem.zone}
                            </span>
                            <span className="rounded-md bg-[#F0F7FF] px-2 py-0.5 font-medium text-[#0066CC]">
                              {selectedItem.clearanceSpec}
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* RIGHT / BOTTOM: INTELLIGENCE & CHATBOT PANEL */}
                  <aside className="flex flex-1 flex-col overflow-hidden border-t border-[#E6E6E8] bg-[#FFFFFF] lg:h-full lg:w-[390px] lg:flex-none lg:border-l lg:border-t-0">
                    {/* Compact Room Analysis Summary */}
                    <div className="shrink-0 border-b border-[#E6E6E8] bg-[#F8FAFC] px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-[#1D1D1F]">
                              {analysis.roomTitle}
                            </span>
                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#0066CC] ring-1 ring-[#0066CC]/20">
                              {analysis.source === 'gemini-vision' ? 'Gemini AI' : 'Smart 3D'}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#707070]">
                            <span>{analysis.dimensionsEstimate}</span>
                            <span>•</span>
                            <span className="font-semibold text-[#1D1D1F]">
                              {analysis.estimatedBudgetRange}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[#555]">
                        {analysis.summary}
                      </p>
                    </div>

                    {/* Panel Tabs */}
                    <div className="grid shrink-0 grid-cols-4 border-b border-[#E6E6E8] bg-white px-2 pt-2">
                      {(
                        [
                          { id: 'should', label: `Should (${shouldItems.length})`, icon: CheckCircle2, tone: 'text-emerald-600' },
                          { id: 'avoid', label: `Avoid (${avoidItems.length})`, icon: AlertTriangle, tone: 'text-red-600' },
                          { id: 'enhance', label: `Enhance`, icon: Sparkles, tone: 'text-[#0066CC]' },
                          { id: 'chat', label: 'T-Pro Chat', icon: MessageSquare, tone: 'text-[#1D1D1F]' },
                        ] as const
                      ).map(({ id, label, icon: Icon, tone }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveTab(id)}
                          className={`flex flex-col items-center justify-center gap-0.5 border-b-2 pb-2 text-[10px] font-semibold transition ${
                            activeTab === id
                              ? `border-[#0066CC] ${tone}`
                              : 'border-transparent text-[#86868B] hover:text-[#1D1D1F]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-y-auto px-3.5 py-3">
                      {activeTab === 'should' && (
                        <div className="space-y-2.5">
                          {shouldItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleFocusItem(item)}
                              className={`flex w-full items-start gap-3 rounded-2xl border p-2.5 text-left transition ${
                                selectedItemId === item.id
                                  ? 'border-emerald-500 bg-emerald-50/70 shadow-sm'
                                  : 'border-[#E6E6E8] bg-white hover:border-emerald-300'
                              }`}
                            >
                              {item.catalogMeta?.thumbnail ? (
                                <img
                                  src={item.catalogMeta.thumbnail}
                                  alt={item.productCode}
                                  className="h-14 w-14 shrink-0 rounded-xl border border-[#E6E6E8] bg-[#FAFAFC] object-contain p-1"
                                />
                              ) : (
                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                  <CheckCircle2 className="h-5 w-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-xs font-bold text-[#1D1D1F]">
                                    {item.productCode}
                                  </span>
                                  <span className="shrink-0 text-[10px] font-semibold text-[#0071E3]">
                                    {item.catalogMeta?.priceLabel ?? 'On request'}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] font-medium text-[#374151]">
                                  {item.label}
                                </div>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  <span className="rounded bg-emerald-100/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-800">
                                    ✓ {item.zone}
                                  </span>
                                  <span className="rounded bg-[#F5F5F7] px-1.5 py-0.5 text-[9.5px] text-[#555]">
                                    {item.clearanceSpec}
                                  </span>
                                </div>
                                <p className="mt-1 text-[10.5px] leading-relaxed text-[#707070]">
                                  {item.reason}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {activeTab === 'avoid' && (
                        <div className="space-y-2.5">
                          {avoidItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleFocusItem(item)}
                              className={`w-full rounded-2xl border p-3 text-left transition ${
                                selectedItemId === item.id
                                  ? 'border-red-500 bg-red-50'
                                  : 'border-red-200 bg-red-50/40 hover:border-red-400'
                              }`}
                            >
                              <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span>{item.label}</span>
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-red-600/90">
                                <span>Zone: {item.zone}</span>
                                <span>•</span>
                                <span>{item.clearanceSpec}</span>
                              </div>
                              <p className="mt-1.5 text-[11px] leading-relaxed text-[#4B5563]">
                                {item.reason}
                              </p>
                              <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 underline">
                                Locate danger zone in 3D →
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {activeTab === 'enhance' && (
                        <div className="space-y-3">
                          {enhanceItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleFocusItem(item)}
                              className={`w-full rounded-2xl border p-3 text-left transition ${
                                selectedItemId === item.id
                                  ? 'border-[#0066CC] bg-[#F0F7FF]'
                                  : 'border-[#CFE4FF] bg-[#F7FBFF] hover:border-[#0066CC]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#0066CC]">
                                  ★ {item.productCode}
                                </span>
                                <span className="text-[10px] font-semibold text-[#1D1D1F]">
                                  {item.catalogMeta?.priceLabel ?? 'Upgrade'}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11.5px] font-semibold text-[#1D1D1F]">
                                {item.label}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#4B5563]">
                                {item.reason}
                              </p>
                            </button>
                          ))}

                          <div className="rounded-2xl border border-[#E6E6E8] bg-[#F5F5F7] p-3">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#707070]">
                              Design Enhancement Checklist
                            </div>
                            <ul className="mt-2 space-y-1.5">
                              {analysis.enhancementChecklist.map((tip) => (
                                <li
                                  key={tip}
                                  className="flex items-start gap-2 text-[11px] leading-relaxed text-[#1D1D1F]"
                                >
                                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#0066CC]" />
                                  <span>{tip}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}

                      {activeTab === 'chat' && (
                        <div className="flex h-full flex-col">
                          <div className="flex-1 space-y-2.5 pb-2">
                            {chatMessages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`flex ${
                                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                                }`}
                              >
                                <div
                                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-[11.5px] leading-relaxed ${
                                    msg.role === 'user'
                                      ? 'bg-[#0066CC] text-white'
                                      : 'border border-[#E6E6E8] bg-[#F5F5F7] text-[#1D1D1F]'
                                  }`}
                                >
                                  {msg.text}
                                  {msg.role === 'assistant' && msg.source && (
                                    <div className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-[#86868B]">
                                      {msg.source === 'gemini' ? 'Gemini Pro' : 'T-Pro Expert'}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                            {chatLoading && (
                              <div className="flex justify-start">
                                <div className="rounded-2xl bg-[#F5F5F7] px-3 py-2 text-[11px] text-[#707070]">
                                  Thinking…
                                </div>
                              </div>
                            )}
                            <div ref={chatEndRef} />
                          </div>

                          {/* Quick Suggested Prompts */}
                          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
                            {[
                              'What should I avoid?',
                              'Best finish for this room?',
                              'Estimated budget?',
                              'How can I enhance it?',
                            ].map((prompt) => (
                              <button
                                key={prompt}
                                type="button"
                                onClick={() => void handleSendChat(prompt)}
                                className="shrink-0 rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 text-[10px] font-medium text-[#1D1D1F] hover:border-[#0066CC] hover:text-[#0066CC]"
                              >
                                {prompt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Chat input pinned when in chat tab */}
                    {activeTab === 'chat' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSendChat();
                        }}
                        className="flex shrink-0 items-center gap-2 border-t border-[#E6E6E8] bg-white px-3 py-2.5"
                      >
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Ask T-Pro about placement, finish, or upgrades…"
                          className="flex-1 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3.5 py-2 text-xs text-[#1D1D1F] outline-none focus:border-[#0066CC] focus:bg-white"
                        />
                        <button
                          type="submit"
                          disabled={chatLoading || !chatInput.trim()}
                          aria-label="Send message"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0066CC] text-white transition hover:bg-[#0055ad] disabled:opacity-40"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </form>
                    )}
                  </aside>
                </div>
              )}
              </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default TProStudioModal;
