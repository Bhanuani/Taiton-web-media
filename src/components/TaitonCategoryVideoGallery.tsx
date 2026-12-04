import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { ArrowUp, ArrowUpRight, Pause, Play } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';
import { ScaleYHeading } from './ScaleYHeading';

export interface VideoGalleryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VideoGallerySession {
  category: HomepageCategory;
  sheetId?: string;
  categoryTitle: string;
  categoryLabel: string;
  coverImage: string;
  originRect: VideoGalleryOriginRect;
  savedScrollY: number;
  nonce: number;
}

export interface CategoryVideoItem {
  id: string;
  category: Exclude<HomepageCategory, 'all'>;
  sheetId?: string;
  title: string;
  filename: string;
  description: string;
  videoSrc: string;
  previewTime: number;
}

interface TaitonCategoryVideoGalleryProps {
  session: VideoGallerySession | null;
  videos?: CategoryVideoItem[];
  onCloseComplete: () => void;
}

const UPLOADED_VIDEO_FILE = 'hero-banner.mp4';
const UPLOADED_VIDEO_PATH = `${import.meta.env.BASE_URL}videos/${UPLOADED_VIDEO_FILE}`;

const CATEGORY_DECK_META: Array<{ id: HomepageCategory; code: string; label: string; x: number }> = [
  { id: 'all', code: '01', label: 'ALL SYSTEMS', x: -6.2 },
  { id: 'doors-pivots', code: '02', label: 'DOORS & PIVOTS', x: -3.1 },
  { id: 'profiles-glass', code: '03', label: 'PROFILES & GLASS', x: 0 },
  { id: 'partitions', code: '04', label: 'PARTITIONS', x: 3.1 },
  { id: 'shower-enclosures', code: '05', label: 'SHOWER ENCLOSURES', x: 6.2 },
];

export const LEGACY_CATEGORY_TO_SHEET_ID: Record<Exclude<HomepageCategory, 'all'>, string> = {
  'doors-pivots': 'glass-door-fittings',
  'shower-enclosures': 'shower-cubicle-fittings',
  'profiles-glass': 'tavic',
  partitions: 'office-partition',
};

export function videoMatchesCategorySheet(
  video: Pick<CategoryVideoItem, 'category' | 'sheetId'>,
  sheetId: string
): boolean {
  const resolvedSheet = video.sheetId || LEGACY_CATEGORY_TO_SHEET_ID[video.category];
  return resolvedSheet === sheetId;
}

export const UPLOADED_CATEGORY_VIDEOS: CategoryVideoItem[] = [
  {
    id: 'vid-se-01',
    category: 'shower-enclosures',
    sheetId: 'shower-cubicle-fittings',
    title: 'Frameless Pivot Shower Enclosure',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Frameless 10 mm low-iron architectural glass enclosure with brushed gold 316L pivot hardware and marble backdrop.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.4,
  },
  {
    id: 'vid-se-02',
    category: 'shower-enclosures',
    sheetId: 'shower-cubicle-fittings',
    title: 'Brushed Brass Hinge Articulation',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Precision-machined stainless steel pivot hinges carrying dual glass panels with silent self-centering hydraulic action.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.2,
  },
  {
    id: 'vid-dp-01',
    category: 'doors-pivots',
    sheetId: 'glass-door-fittings',
    title: 'Tubular Pull Bar & Pivot Door Leaf',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Full-height tempered architectural door leaf paired with milled vertical pull handle and concealed top pivot track.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.6,
  },
  {
    id: 'vid-dp-02',
    category: 'doors-pivots',
    sheetId: 'door-control-hardware',
    title: 'Synchronized Threshold Motion',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Smooth damped pivot swing and flush threshold seal engineered for residential sanctuaries and hospitality suites.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.0,
  },
  {
    id: 'vid-pg-01',
    category: 'profiles-glass',
    sheetId: 'tavic',
    title: 'Anodized Frame & Perimeter Channel',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Slimline brushed metallic perimeter extrusions uniting concealed wall fixings with edge-polished tempered glazing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 1.5,
  },
  {
    id: 'vid-pg-02',
    category: 'profiles-glass',
    sheetId: 'tavic',
    title: 'Low-Iron Glass Optical Clarity',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Crystal-clear tempered architectural glazing engineered to preserve interior stone veining and warm timber slats.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 4.4,
  },
  {
    id: 'vid-pt-01',
    category: 'partitions',
    sheetId: 'office-partition',
    title: 'Acoustic Glass Enclosure Division',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Modular glass partition geometry separating serene interior zones without breaking spatial light continuity.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.8,
  },
  {
    id: 'vid-pt-02',
    category: 'partitions',
    sheetId: 'office-partition',
    title: 'Timber Baffle & Stone Interior Suite',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimalist corner glazing junction framed between vertical wood battens and dark honed architectural stone walls.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.1,
  },
  {
    id: 'vid-se-03',
    category: 'shower-enclosures',
    sheetId: 'shower-cubicle-fittings',
    title: 'Overhead Rain Head & Splash Study',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Dynamic water containment along flush-mounted floor perimeter seals and beveled frameless corner glass joints.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.8,
  },
  {
    id: 'vid-se-04',
    category: 'shower-enclosures',
    sheetId: 'shower-cubicle-fittings',
    title: 'Evening Marble Spa Reflection',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Warm ambient hospitality lighting reflected across low-iron tempered glass and brushed metallic 316L fittings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.9,
  },
  {
    id: 'vid-dp-03',
    category: 'doors-pivots',
    sheetId: 'hinges',
    title: 'Concealed Hardware Clearance Check',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Calibrated ±0.05 mm hinge reveal maintaining uniform shadow gaps across tall architectural glass openings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.2,
  },
  {
    id: 'vid-pg-03',
    category: 'profiles-glass',
    sheetId: 'tavic',
    title: 'Mitered Metallic Corner Joinery',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Continuous 45-degree extruded corners machined for zero-gap glass retention and refined tactile finish.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 8.4,
  },
  {
    id: 'vid-pt-03',
    category: 'partitions',
    sheetId: 'office-partition',
    title: 'Full-Height Monolithic Sightline',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimal bottom rail and concealed ceiling channel delivering unobstructed full-height transparency.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.9,
  },
  {
    id: 'vid-dp-04',
    category: 'doors-pivots',
    sheetId: 'glass-door-fittings',
    title: 'Vertical Stile Pull Integration',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Ergonomic solid brass and stainless back-to-back tubular pull mounted through precision CNC glass bores.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.7,
  },
  {
    id: 'vid-pg-04',
    category: 'profiles-glass',
    sheetId: 'tavic',
    title: 'PVD Brushed Surface Endurance',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Vapour-deposited metallic coat tested for long-term architectural durability in high-moisture interiors.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.1,
  },
  {
    id: 'vid-pt-04',
    category: 'partitions',
    sheetId: 'acoustic-movable-partition',
    title: 'Floor-to-Ceiling Acoustic Seal',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Recessed EPDM perimeter gasket isolating studio and sanctuary spaces with refined edge detailing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.5,
  },
];

function getReverieBentoSpan(index: number, total: number): string {
  const blockStart = Math.floor(index / 5) * 5;
  const inBlock = index % 5;
  const blockCount = Math.min(5, total - blockStart);

  if (blockCount === 1) {
    return 'sm:col-span-2 lg:col-span-4 lg:row-span-2 min-h-[280px]';
  }
  if (blockCount === 2) {
    return inBlock === 0
      ? 'sm:col-span-1 lg:col-span-3 lg:row-span-2 min-h-[260px]'
      : 'sm:col-span-1 lg:col-span-1 lg:row-span-2 min-h-[260px]';
  }
  if (blockCount === 3) {
    if (inBlock === 0) return 'sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[280px]';
    return 'sm:col-span-1 lg:col-span-2 lg:row-span-1 min-h-[230px]';
  }
  if (blockCount === 4) {
    if (inBlock === 0) return 'sm:col-span-1 sm:row-span-2 lg:col-span-1 lg:row-span-2 min-h-[280px]';
    if (inBlock === 1) return 'sm:col-span-1 lg:col-span-1 lg:row-span-1 min-h-[220px]';
    if (inBlock === 2) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
    return 'sm:col-span-2 lg:col-span-3 lg:row-span-1 min-h-[220px]';
  }
  // Standard 5-card Reverie Bento composition (2 + 1 + 2 + 2 + 1 = 8 grid cells)
  if (inBlock === 0) return 'sm:col-span-1 sm:row-span-2 lg:col-span-1 lg:row-span-2 min-h-[280px]';
  if (inBlock === 1) return 'sm:col-span-1 lg:col-span-1 lg:row-span-1 min-h-[220px]';
  if (inBlock === 2) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
  if (inBlock === 3) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
  return 'sm:col-span-2 lg:col-span-1 lg:row-span-1 min-h-[220px]';
}

type GalleryMode = 'entering-3d' | 'gallery-2d' | 'exiting-3d';

function createTaitonPlaqueTexture(
  code: string,
  label: string,
  isSelected: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isSelected ? '#1B1B1E' : '#141416';
  ctx.fillRect(0, 0, 512, 360);

  ctx.strokeStyle = isSelected ? '#C9A66B' : '#303034';
  ctx.lineWidth = isSelected ? 8 : 4;
  ctx.strokeRect(8, 8, 496, 344);

  ctx.fillStyle = isSelected ? '#C9A66B' : '#A3A3A8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`${code} // CATEGORY`, 34, 58);

  ctx.fillStyle = '#F5F5F5';
  ctx.font = '600 38px Inter, system-ui, sans-serif';
  const words = label.split(' ');
  words.slice(0, 3).forEach((word, i) => {
    ctx.fillText(word, 34, 210 + i * 44);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createArchitecturalGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#303034';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = (i * 512) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean TAITON-themed 3D Parapet-style Transition Scene:
 * Used ONLY while entering (overhead category plaque -> swoop down to gallery hall)
 * and exiting in reverse back to the category cards section.
 */
function TaitonParapetTransitionScene({
  selectedCategory,
  isMobile,
  diveProgressRef,
}: {
  selectedCategory: HomepageCategory;
  isMobile: boolean;
  diveProgressRef: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();
  const cardsGroupRef = useRef<THREE.Group>(null);

  const selectedDeck = useMemo(
    () => CATEGORY_DECK_META.find((d) => d.id === selectedCategory) ?? CATEGORY_DECK_META[0],
    [selectedCategory]
  );

  const plaqueTextures = useMemo(
    () =>
      CATEGORY_DECK_META.map((d) =>
        createTaitonPlaqueTexture(d.code, d.label, d.id === selectedCategory)
      ),
    [selectedCategory]
  );

  const floorGridTex = useMemo(() => createArchitecturalGridTexture(), []);

  useEffect(() => {
    return () => {
      plaqueTextures.forEach((t) => t.dispose());
      floorGridTex.dispose();
    };
  }, [plaqueTextures, floorGridTex]);

  const camPos = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const t = THREE.MathUtils.clamp(diveProgressRef.current, 0, 1);
    const ease = t * t * (3 - 2 * t);

    // Parapet camera dive: overhead 86° above clicked category plaque -> swoop down to eye-level white/ice-blue hall
    const startX = selectedDeck.x * 0.75;
    const startY = isMobile ? 20.5 : 18.8;
    const startZ = 4.5;

    const endX = 0;
    const endY = isMobile ? 2.4 : 2.85;
    const endZ = isMobile ? 1.6 : 3.2;

    const arcDip = Math.sin(ease * Math.PI) * 1.3;
    camPos.set(
      THREE.MathUtils.lerp(startX, endX, ease),
      THREE.MathUtils.lerp(startY, endY, ease) - arcDip * (1 - ease),
      THREE.MathUtils.lerp(startZ, endZ, ease)
    );

    camTarget.set(
      THREE.MathUtils.lerp(selectedDeck.x, 0, ease),
      THREE.MathUtils.lerp(0, 1.8, ease),
      THREE.MathUtils.lerp(3.8, -10.0, ease)
    );

    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    if (camera instanceof THREE.PerspectiveCamera) {
      const fov = THREE.MathUtils.lerp(isMobile ? 46 : 36, isMobile ? 54 : 44, ease);
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }

    // Pivot foreground architectural gallery frames upright cleanly during the dive
    if (cardsGroupRef.current) {
      cardsGroupRef.current.rotation.x = THREE.MathUtils.lerp(-1.2, 0, ease);
      cardsGroupRef.current.position.y = THREE.MathUtils.lerp(-0.9, 0, ease);
    }
  });

  const frameXPositions = isMobile ? [0] : [-5.6, -1.88, 1.88, 5.6];

  return (
    <>
      <color attach="background" args={['#0B0B0D']} />
      <fogExp2 attach="fog" args={['#0B0B0D', 0.014]} />

      <ambientLight intensity={0.85} color="#F5F5F5" />
      <directionalLight position={[8, 16, 10]} intensity={1.05} color="#F5F5F5" />
      <directionalLight position={[-6, 10, -14]} intensity={0.45} color="#C9A66B" />

      {/* Clean TAITON Deep Charcoal Architectural Floor Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -16]}>
        <planeGeometry args={[56, 84]} />
        <meshStandardMaterial map={floorGridTex} roughness={0.65} metalness={0.08} />
      </mesh>

      {/* Low Architectural Parapet Terrace Trim */}
      {[-10.4, 10.4].map((x) => (
        <mesh key={x} position={[x, 0.3, -14]}>
          <boxGeometry args={[0.24, 0.6, 68]} />
          <meshStandardMaterial color="#141416" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.28, 6.8]}>
        <boxGeometry args={[21, 0.56, 0.28]} />
        <meshStandardMaterial color="#303034" roughness={0.5} />
      </mesh>

      {/* Foreground Category Launch Plaques on Deck */}
      {CATEGORY_DECK_META.map((cat, idx) => {
        const isSelected = cat.id === selectedCategory;
        return (
          <mesh
            key={cat.id}
            position={[cat.x, isSelected ? 0.14 : 0.06, 3.8]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <boxGeometry args={[2.55, 1.8, isSelected ? 0.24 : 0.1]} />
            <meshStandardMaterial
              map={plaqueTextures[idx]}
              roughness={0.4}
              metalness={0.08}
            />
          </mesh>
        );
      })}

      {/* 3D Extruded Gallery Preview Frames that Pivot Upright Into the 2D Gallery */}
      <group ref={cardsGroupRef}>
        {[-6.5, -16.5].map((z, rowIdx) =>
          frameXPositions.map((x, colIdx) => (
            <group key={`${rowIdx}-${colIdx}`} position={[x, 1.95, z]}>
              <mesh>
                <boxGeometry args={[3.4, 3.55, 0.12]} />
                <meshStandardMaterial color="#303034" roughness={0.45} metalness={0.06} />
              </mesh>
              <mesh position={[0, 0.72, 0.065]}>
                <planeGeometry args={[3.14, 1.76]} />
                <meshBasicMaterial color="#141416" />
              </mesh>
              <mesh position={[0, -0.96, 0.065]}>
                <planeGeometry args={[3.14, 1.38]} />
                <meshBasicMaterial color="#1B1B1E" />
              </mesh>
            </group>
          ))
        )}
      </group>
    </>
  );
}

export function TaitonCategoryVideoGallery({
  session,
  videos = UPLOADED_CATEGORY_VIDEOS,
  onCloseComplete,
}: TaitonCategoryVideoGalleryProps) {
  const [mode, setMode] = useState<GalleryMode>('entering-3d');
  const [canvasOpacity, setCanvasOpacity] = useState(1);
  const [gallery2DOpacity, setGallery2DOpacity] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [videoErrors, setVideoErrors] = useState<Record<string, boolean>>({});
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const diveProgressRef = useRef(0);
  const activeTweenRef = useRef<gsap.core.Tween | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const isExitingRef = useRef(false);
  const wheelUpAccumRef = useRef(0);
  const wheelDecayTimerRef = useRef<number | null>(null);
  const lastNonTopScrollMsRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchPullAccumRef = useRef(0);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const categoryVideos = useMemo(() => {
    if (!session) return [];
    if (session.sheetId) {
      return videos.filter((v) => videoMatchesCategorySheet(v, session.sheetId!));
    }
    if (session.category === 'all') return videos;
    return videos.filter((v) => v.category === session.category);
  }, [session, videos]);

  // Decode actual real poster frames for all category videos cleanly without blank black cards
  useEffect(() => {
    setThumbnails({});
    if (!session || categoryVideos.length === 0) return;
    let cancelled = false;

    const captureVideoPosters = async () => {
      const grouped = new Map<string, CategoryVideoItem[]>();
      for (const item of categoryVideos) {
        const list = grouped.get(item.videoSrc) ?? [];
        list.push(item);
        grouped.set(item.videoSrc, list);
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      for (const [src, items] of grouped.entries()) {
        if (cancelled) return;
        const probe = document.createElement('video');
        probe.muted = true;
        probe.playsInline = true;
        probe.preload = 'auto';
        probe.src = src;

        await new Promise<void>((resolve) => {
          probe.addEventListener('loadeddata', () => resolve(), { once: true });
          probe.addEventListener('error', () => resolve(), { once: true });
          probe.load();
        });

        if (cancelled || probe.readyState < 2 || !probe.videoWidth || !probe.videoHeight) {
          probe.removeAttribute('src');
          probe.load();
          continue;
        }

        const targetW = 720;
        const targetH = Math.round((targetW * probe.videoHeight) / probe.videoWidth);
        canvas.width = targetW;
        canvas.height = targetH;

        for (const item of items) {
          if (cancelled) break;
          const clampedTime =
            probe.duration > 0
              ? Math.min(item.previewTime, Math.max(0.05, probe.duration - 0.15))
              : item.previewTime;

          await new Promise<void>((resolve) => {
            probe.addEventListener('seeked', () => resolve(), { once: true });
            probe.currentTime = clampedTime;
            window.setTimeout(resolve, 480);
          });

          if (cancelled) break;
          try {
            ctx.drawImage(probe, 0, 0, targetW, targetH);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            setThumbnails((prev) => ({ ...prev, [item.id]: dataUrl }));
          } catch {
            // Ignore frame draw errors cleanly
          }
        }

        probe.removeAttribute('src');
        probe.load();
      }
    };

    captureVideoPosters();
    return () => {
      cancelled = true;
    };
  }, [session, categoryVideos]);

  const pauseAllVideos = useCallback(() => {
    Object.values(videoRefs.current).forEach((el) => {
      if (el && !el.paused) el.pause();
    });
  }, []);

  // Enter sequence: 3D Parapet dive (0 -> 1), then stop all 3D movement and settle into pure 2D gallery
  useEffect(() => {
    if (!session) return;

    isExitingRef.current = false;
    wheelUpAccumRef.current = 0;
    touchPullAccumRef.current = 0;
    diveProgressRef.current = 0;
    setMode('entering-3d');
    setCanvasOpacity(1);
    setGallery2DOpacity(0);
    setPlayingId(null);
    setVideoErrors({});

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (activeTweenRef.current) activeTweenRef.current.kill();
    const animState = { p: 0 };
    activeTweenRef.current = gsap.to(animState, {
      p: 1,
      duration: 1.05,
      ease: 'power3.inOut',
      onUpdate: () => {
        diveProgressRef.current = animState.p;
        // Cross-dissolve smoothly from landed 3D hall into crisp 2D gallery near end of dive
        if (animState.p >= 0.72) {
          const blend = (animState.p - 0.72) / 0.28;
          setGallery2DOpacity(Math.min(1, blend));
          setCanvasOpacity(Math.max(0, 1 - blend));
        }
      },
      onComplete: () => {
        diveProgressRef.current = 1;
        setGallery2DOpacity(1);
        setCanvasOpacity(0);
        setMode('gallery-2d');
        activeTweenRef.current = null;
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      },
    });

    return () => {
      if (activeTweenRef.current) activeTweenRef.current.kill();
      if (wheelDecayTimerRef.current) window.clearTimeout(wheelDecayTimerRef.current);
      document.body.style.overflow = prevOverflow;
    };
  }, [session]);

  // Reverse 3D exit sequence: triggers when user scrolls back to top (scrollTop <= 2) and scrolls up
  const triggerReverse3DExit = useCallback(() => {
    if (isExitingRef.current || !session) return;
    isExitingRef.current = true;

    pauseAllVideos();
    setPlayingId(null);
    setMode('exiting-3d');
    diveProgressRef.current = 1;
    setCanvasOpacity(0.25);
    setGallery2DOpacity(1);

    if (activeTweenRef.current) activeTweenRef.current.kill();
    const animState = { p: 1 };
    activeTweenRef.current = gsap.to(animState, {
      p: 0,
      duration: 0.98,
      ease: 'power3.inOut',
      onUpdate: () => {
        diveProgressRef.current = animState.p;
        if (animState.p >= 0.74) {
          const blend = (1 - animState.p) / 0.26;
          setGallery2DOpacity(Math.max(0, 1 - blend));
          setCanvasOpacity(Math.min(1, 0.25 + blend * 0.75));
        } else {
          setGallery2DOpacity(0);
          setCanvasOpacity(animState.p < 0.14 ? animState.p / 0.14 : 1);
        }
      },
      onComplete: () => {
        activeTweenRef.current = null;
        document.body.style.overflow = '';
        window.scrollTo({ top: session.savedScrollY, behavior: 'auto' });
        onCloseComplete();
      },
    });
  }, [session, pauseAllVideos, onCloseComplete]);

  // Normal 2D gallery scroll listener: ONLY checks boundary scroll-up at top (zero scroll-jacking!)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!session || mode !== 'gallery-2d' || !el) return;

    const onWheel = (e: WheelEvent) => {
      if (isExitingRef.current) return;

      if (el.scrollTop > 4) {
        lastNonTopScrollMsRef.current = performance.now();
        wheelUpAccumRef.current = 0;
        return;
      }

      // Guard briefly against inertial momentum tail right after reaching top from below
      if (performance.now() - lastNonTopScrollMsRef.current < 180) {
        return;
      }

      if (el.scrollTop <= 2 && e.deltaY < 0) {
        e.preventDefault();
        if (wheelDecayTimerRef.current) {
          window.clearTimeout(wheelDecayTimerRef.current);
        }

        wheelUpAccumRef.current += Math.min(Math.abs(e.deltaY), 90);
        if (wheelUpAccumRef.current >= 70) {
          triggerReverse3DExit();
          return;
        }

        wheelDecayTimerRef.current = window.setTimeout(() => {
          wheelUpAccumRef.current = 0;
        }, 200);
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [session, mode, triggerReverse3DExit]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || mode !== 'gallery-2d') return;
    if (el.scrollTop <= 2) {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    } else {
      touchStartYRef.current = null;
    }
    touchPullAccumRef.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || mode !== 'gallery-2d' || touchStartYRef.current === null || isExitingRef.current) return;

    const currentY = e.touches[0]?.clientY ?? touchStartYRef.current;
    const dy = currentY - touchStartYRef.current;
    if (el.scrollTop <= 2 && dy > 0) {
      touchPullAccumRef.current = dy;
    } else {
      touchPullAccumRef.current = 0;
    }
  };

  const handleTouchEnd = () => {
    if (mode === 'gallery-2d' && touchPullAccumRef.current >= 58) {
      triggerReverse3DExit();
    }
    touchStartYRef.current = null;
    touchPullAccumRef.current = 0;
  };

  // Toggle video playback strictly when user clicks Play / Pause
  const handleTogglePlay = (id: string) => {
    setPlayingId((prev) => {
      const next = prev === id ? null : id;
      Object.entries(videoRefs.current).forEach(([vidKey, el]) => {
        if (!el) return;
        if (vidKey === next) {
          el.muted = false;
          const p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              el.muted = true;
              el.play().catch(() => {});
            });
          }
        } else if (!el.paused) {
          el.pause();
        }
      });
      return next;
    });
  };

  if (!session) return null;

  const show3DCanvas = mode === 'entering-3d' || mode === 'exiting-3d';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${session.categoryTitle} Video Gallery`}
      className="fixed inset-0 z-50 bg-[#0A0A0D] text-white"
    >
      {/* 3D Transition Layer — Mounted ONLY during Enter & Exit */}
      {show3DCanvas && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 bg-[#0B0B0D]"
          style={{ opacity: canvasOpacity }}
        >
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [0, 18.8, 4.5], fov: 38, near: 0.1, far: 140 }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
          >
            <TaitonParapetTransitionScene
              selectedCategory={session.category}
              isMobile={isMobile}
              diveProgressRef={diveProgressRef}
            />
          </Canvas>
        </div>
      )}

      {/* Normal 2D Scrollable Dark Charcoal Reverie-Inspired Bento Video Gallery */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 4) {
            lastNonTopScrollMsRef.current = performance.now();
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative z-10 h-full w-full overflow-x-hidden overflow-y-auto bg-[#0A0A0D] ${
          mode !== 'gallery-2d' ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
        style={{ opacity: gallery2DOpacity }}
      >
        {/* Subtle Architectural Film Grain Texture Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 opacity-[0.04] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />

        {/* Minimal Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0A0D]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-3">
              <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.2em] text-[#87CEEB]">
                {session.categoryLabel}
              </span>
              <span className="text-sm font-medium tracking-tight text-white/90 sm:text-base">
                {session.categoryTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={triggerReverse3DExit}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.16em] text-white/85 transition-colors hover:border-white hover:bg-white hover:text-[#0A0A0D]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>SCROLL UP TO RETURN</span>
            </button>
          </div>
        </header>

        {/* Reverie-Style Dual-Tone Editorial Headline Band */}
        <section className="mx-auto max-w-[1400px] px-5 pt-10 pb-6 sm:px-8 sm:pt-12 sm:pb-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <ScaleYHeading
                key={`${session.category}-title`}
                tag="h2"
                enabled={mode === 'gallery-2d'}
                scrollRoot={scrollContainerRef}
                className="font-display text-3xl font-medium tracking-tight text-white sm:text-4xl lg:text-[42px]"
              >
                {`${session.categoryTitle}.`}
              </ScaleYHeading>
              <p className="mt-1 text-xl font-normal tracking-tight text-[#787B83] sm:text-2xl lg:text-[28px]">
                Curated architectural footage · {categoryVideos.length}{' '}
                {categoryVideos.length === 1 ? 'video' : 'videos'}.
              </p>
            </div>

            <button
              type="button"
              onClick={triggerReverse3DExit}
              className="self-start border-b border-white/35 pb-0.5 text-xs font-medium tracking-wide text-white/85 transition-colors hover:border-white hover:text-white sm:self-end"
            >
              Return to Categories
            </button>
          </div>
        </section>

        {/* Asymmetrical Reverie Bento Grid (Adapts dynamically to 1, 2, 4, 5, 10+ videos) */}
        <main className="mx-auto max-w-[1400px] px-5 pb-16 sm:px-8 sm:pb-20">
          {categoryVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[236px] xl:auto-rows-[254px]">
              {categoryVideos.map((video, idx) => {
                const isPlaying = playingId === video.id;
                const hasError = Boolean(videoErrors[video.id]);
                const posterUrl = thumbnails[video.id];
                const spanClasses = getReverieBentoSpan(idx, categoryVideos.length);
                const inBlock = idx % 5;

                return (
                  <article
                    key={`${session.category}-${video.id}`}
                    onClick={() => {
                      if (!hasError && !isPlaying) handleTogglePlay(video.id);
                    }}
                    className={`group relative flex flex-col justify-between overflow-hidden rounded-[18px] border border-white/[0.09] bg-[#121318] shadow-[0_22px_54px_-22px_rgba(0,0,0,0.9)] transition-all duration-300 hover:border-white/25 ${
                      !isPlaying && !hasError ? 'cursor-pointer' : ''
                    } ${spanClasses}`}
                  >
                    {/* Atmospheric Blurred Backdrop + Crisp Uncropped 16:9 Uploaded Video */}
                    <div className="absolute inset-0 overflow-hidden bg-[#0A0B0E]">
                      {posterUrl && !isPlaying && (
                        <img
                          src={posterUrl}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
                        />
                      )}

                      {!hasError ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[video.id] = el;
                          }}
                          src={video.videoSrc}
                          poster={posterUrl}
                          preload="metadata"
                          muted={!isPlaying}
                          playsInline
                          controls={isPlaying}
                          disablePictureInPicture
                          onEnded={() => {
                            setPlayingId((curr) => (curr === video.id ? null : curr));
                          }}
                          onError={() => {
                            setVideoErrors((prev) => ({ ...prev, [video.id]: true }));
                          }}
                          className={`relative z-[1] h-full w-full object-contain object-center transition-transform duration-700 ease-out ${
                            isPlaying ? 'scale-100' : 'group-hover:scale-[1.02]'
                          }`}
                        />
                      ) : (
                        <div className="relative z-[1] flex h-full w-full items-center justify-center font-mono text-[10px] tracking-[0.2em] text-white/55">
                          VIDEO UNAVAILABLE
                        </div>
                      )}
                    </div>

                    {/* Cinematic Gradient Overlay (Fades away smoothly during active playback) */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 z-[2] transition-opacity duration-300 ${
                        isPlaying
                          ? 'opacity-0'
                          : 'bg-gradient-to-b from-black/65 via-black/15 to-black/88 opacity-100 group-hover:via-black/5'
                      }`}
                    />

                    {/* Card Top Strip (Matches Reverie top labels / corner arrow / active Pause control) */}
                    <div className="relative z-10 flex items-start justify-between gap-2 p-4 sm:p-5">
                      {!isPlaying ? (
                        <>
                          <span className="truncate font-mono text-[10px] tracking-[0.16em] text-white/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                            {video.filename}
                          </span>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/85 backdrop-blur-md transition-all duration-300 group-hover:border-white/60 group-hover:bg-white group-hover:text-[#0A0A0D]">
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePlay(video.id);
                          }}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/75 px-3 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-white backdrop-blur-md hover:border-white hover:bg-white hover:text-[#0A0A0D]"
                        >
                          <Pause className="h-3 w-3" />
                          <span>Pause</span>
                        </button>
                      )}
                    </div>

                    {/* Card Bottom Metadata & Play Pill (Hidden cleanly when controls are active) */}
                    <div
                      className={`relative z-10 mt-auto p-4 transition-opacity duration-300 sm:p-5 ${
                        isPlaying ? 'pointer-events-none opacity-0' : 'opacity-100'
                      }`}
                    >
                      <ScaleYHeading
                        key={`${session.category}-${video.id}-title`}
                        tag="h3"
                        enabled={mode === 'gallery-2d'}
                        scrollRoot={scrollContainerRef}
                        className={`font-display font-medium tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] ${
                          inBlock === 0 || inBlock === 3
                            ? 'text-lg leading-snug sm:text-xl'
                            : 'text-base leading-snug sm:text-lg'
                        }`}
                      >
                        {video.title}
                      </ScaleYHeading>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/75 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
                        {video.description}
                      </p>

                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePlay(video.id);
                          }}
                          disabled={hasError}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/50 px-3.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-md transition-all duration-200 hover:border-white hover:bg-white hover:text-[#0A0A0D] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Play className="h-3 w-3" />
                          <span>Play Video</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#121318] px-6 py-16 text-center">
              <div className="font-mono text-xs tracking-[0.22em] text-white/80">
                NO UPLOADED VIDEOS IN THIS CATEGORY
              </div>
              <p className="mt-2 text-xs text-white/50">
                Scroll up to return to the category cards section.
              </p>
            </div>
          )}

          {/* Bottom Footer Return Strip */}
          <div className="mt-14 flex items-center justify-between border-t border-white/10 pt-6 font-mono text-[10px] tracking-[0.2em] text-white/50">
            <span>TAITON // {session.categoryTitle.toUpperCase()}</span>
            <button
              type="button"
              onClick={triggerReverse3DExit}
              className="font-semibold text-white/85 transition-colors hover:text-[#87CEEB]"
            >
              ↑ RETURN TO CATEGORIES
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
