import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { ArrowUp, Pause, Play } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';

export interface VideoGalleryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VideoGallerySession {
  category: HomepageCategory;
  categoryTitle: string;
  categoryLabel: string;
  coverImage: string;
  originRect: VideoGalleryOriginRect;
  savedScrollY: number;
  nonce: number;
}

interface CategoryVideoItem {
  id: string;
  category: Exclude<HomepageCategory, 'all'>;
  title: string;
  filename: string;
  description: string;
  videoSrc: string;
  previewTime: number;
}

interface TaitonCategoryVideoGalleryProps {
  session: VideoGallerySession | null;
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

const UPLOADED_CATEGORY_VIDEOS: CategoryVideoItem[] = [
  {
    id: 'vid-se-01',
    category: 'shower-enclosures',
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
    title: 'Floor-to-Ceiling Acoustic Seal',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Recessed EPDM perimeter gasket isolating studio and sanctuary spaces with refined edge detailing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.5,
  },
];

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

  ctx.fillStyle = isSelected ? '#14367D' : '#FFFFFF';
  ctx.fillRect(0, 0, 512, 360);

  ctx.strokeStyle = isSelected ? '#87CEEB' : '#D5E8F5';
  ctx.lineWidth = isSelected ? 8 : 4;
  ctx.strokeRect(8, 8, 496, 344);

  ctx.fillStyle = isSelected ? '#87CEEB' : '#476277';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`${code} // CATEGORY`, 34, 58);

  ctx.fillStyle = isSelected ? '#FFFFFF' : '#14367D';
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
  ctx.fillStyle = '#F7FBFF';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#D5E8F5';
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
      <color attach="background" args={['#FFFFFF']} />
      <fogExp2 attach="fog" args={['#EAF6FF', 0.014]} />

      <ambientLight intensity={0.95} color="#FFFFFF" />
      <directionalLight position={[8, 16, 10]} intensity={1.15} color="#FFFFFF" />
      <directionalLight position={[-6, 10, -14]} intensity={0.45} color="#87CEEB" />

      {/* Clean TAITON White & Ice-Blue Architectural Floor Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -16]}>
        <planeGeometry args={[56, 84]} />
        <meshStandardMaterial map={floorGridTex} roughness={0.65} metalness={0.08} />
      </mesh>

      {/* Low Architectural Parapet Terrace Trim */}
      {[-10.4, 10.4].map((x) => (
        <mesh key={x} position={[x, 0.3, -14]}>
          <boxGeometry args={[0.24, 0.6, 68]} />
          <meshStandardMaterial color="#EAF6FF" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.28, 6.8]}>
        <boxGeometry args={[21, 0.56, 0.28]} />
        <meshStandardMaterial color="#D5E8F5" roughness={0.5} />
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
                <meshStandardMaterial color="#EAF6FF" roughness={0.45} metalness={0.06} />
              </mesh>
              <mesh position={[0, 0.72, 0.065]}>
                <planeGeometry args={[3.14, 1.76]} />
                <meshBasicMaterial color="#14367D" />
              </mesh>
              <mesh position={[0, -0.96, 0.065]}>
                <planeGeometry args={[3.14, 1.38]} />
                <meshBasicMaterial color="#FFFFFF" />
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
  onCloseComplete,
}: TaitonCategoryVideoGalleryProps) {
  const [mode, setMode] = useState<GalleryMode>('entering-3d');
  const [canvasOpacity, setCanvasOpacity] = useState(1);
  const [gallery2DOpacity, setGallery2DOpacity] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [videoErrors, setVideoErrors] = useState<Record<string, boolean>>({});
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
    if (session.category === 'all') return UPLOADED_CATEGORY_VIDEOS;
    return UPLOADED_CATEGORY_VIDEOS.filter((v) => v.category === session.category);
  }, [session]);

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
      className="fixed inset-0 z-50 bg-[#FFFFFF] text-[#172B3A]"
    >
      {/* 3D Transition Layer — Mounted ONLY during Enter & Exit */}
      {show3DCanvas && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20"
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

      {/* Normal 2D Scrollable Video Gallery Layer (TAITON Theme + AIShotStudio Vertical Scroll) */}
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
        className={`relative z-10 h-full w-full overflow-x-hidden overflow-y-auto bg-[#FFFFFF] ${
          mode !== 'gallery-2d' ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
        style={{ opacity: gallery2DOpacity }}
      >
        {/* Clean Sticky TAITON Gallery Header */}
        <header className="sticky top-0 z-30 border-b border-[#D5E8F5] bg-[#FFFFFF]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1460px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-3">
              <span className="border border-[#D5E8F5] bg-[#EAF6FF] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#14367D]">
                {session.categoryLabel}
              </span>
              <span className="font-display text-base font-medium tracking-[0.04em] text-[#14367D] sm:text-lg">
                {session.categoryTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={triggerReverse3DExit}
              className="inline-flex items-center gap-2 border border-[#D5E8F5] bg-[#EAF6FF] px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#14367D] transition-colors hover:border-[#14367D] hover:bg-[#14367D] hover:text-[#FFFFFF]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>SCROLL UP TO RETURN</span>
            </button>
          </div>
        </header>

        {/* Category Intro Band */}
        <section className="border-b border-[#D5E8F5] bg-[#EAF6FF]/55 px-5 py-8 sm:px-8 sm:py-10">
          <div className="mx-auto flex max-w-[1460px] flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#14367D]">
                TAITON VIDEO GALLERY // {session.categoryLabel}
              </div>
              <h2 className="mt-1.5 font-display text-3xl font-normal tracking-[0.04em] text-[#14367D] sm:text-4xl">
                {session.categoryTitle}
              </h2>
            </div>
            <div className="font-mono text-[11px] tracking-[0.18em] text-[#476277]">
              {categoryVideos.length} {categoryVideos.length === 1 ? 'VIDEO' : 'VIDEOS'} · SCROLL DOWN
              TO EXPLORE
            </div>
          </div>
        </section>

        {/* Stable, Flat 2D Video Grid (AIShotStudio Layout in TAITON Colours) */}
        <main className="mx-auto max-w-[1460px] px-5 py-8 sm:px-8 sm:py-12">
          {categoryVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categoryVideos.map((video) => {
                const isPlaying = playingId === video.id;
                const hasError = Boolean(videoErrors[video.id]);

                return (
                  <article
                    key={`${session.category}-${video.id}`}
                    className="flex flex-col border border-[#D5E8F5] bg-[#EAF6FF]/65 p-4 transition-colors duration-200 hover:border-[#87CEEB] hover:bg-[#EAF6FF]"
                  >
                    {/* 16:9 Actual Uploaded Video Preview — Zero Cropping / Zero Distortion */}
                    <div
                      onClick={() => {
                        if (!hasError && !isPlaying) handleTogglePlay(video.id);
                      }}
                      className={`relative aspect-video w-full overflow-hidden border border-[#D5E8F5] bg-[#0B1526] ${
                        !isPlaying && !hasError ? 'cursor-pointer' : ''
                      }`}
                    >
                      {!hasError ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[video.id] = el;
                          }}
                          src={`${video.videoSrc}#t=${video.previewTime}`}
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
                          className="h-full w-full object-contain object-center"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[10px] tracking-[0.2em] text-white/75">
                          VIDEO UNAVAILABLE
                        </div>
                      )}

                      {!isPlaying && !hasError && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#14367D]/10 transition-colors hover:bg-[#14367D]/20">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/90 text-[#14367D] shadow-md">
                            <Play className="ml-0.5 h-4 w-4" />
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Video Title & Uploaded Filename */}
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <h3 className="truncate font-display text-sm font-medium tracking-[0.02em] text-[#14367D]">
                        {video.title}
                      </h3>
                      <span className="shrink-0 font-mono text-[10px] text-[#476277]">
                        {video.filename}
                      </span>
                    </div>

                    {/* Clean White Inset Description Box */}
                    <div className="mt-2.5 min-h-[78px] flex-1 border border-[#D5E8F5] bg-[#FFFFFF] p-3 font-mono text-[11px] leading-relaxed text-[#476277]">
                      {video.description}
                    </div>

                    {/* Bottom-Right Play Video Button */}
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleTogglePlay(video.id)}
                        disabled={hasError}
                        className={`inline-flex items-center gap-1.5 border px-4 py-1.5 font-mono text-[11px] font-semibold tracking-[0.12em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          isPlaying
                            ? 'border-[#14367D] bg-[#87CEEB] text-[#14367D]'
                            : 'border-[#14367D] bg-[#14367D] text-[#FFFFFF] hover:bg-[#0F2A63]'
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" />
                            <span>Play Video</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="border border-[#D5E8F5] bg-[#EAF6FF]/60 px-6 py-16 text-center">
              <div className="font-mono text-xs tracking-[0.22em] text-[#14367D]">
                NO UPLOADED VIDEOS IN THIS CATEGORY
              </div>
              <p className="mt-2 text-xs text-[#476277]">
                Scroll up to return to the category cards section.
              </p>
            </div>
          )}

          {/* Bottom Footer Return Strip */}
          <div className="mt-14 flex items-center justify-between border-t border-[#D5E8F5] pt-6 font-mono text-[10px] tracking-[0.2em] text-[#476277]">
            <span>TAITON // {session.categoryTitle.toUpperCase()}</span>
            <button
              type="button"
              onClick={triggerReverse3DExit}
              className="font-semibold text-[#14367D] transition-colors hover:text-[#87CEEB]"
            >
              ↑ RETURN TO CATEGORIES
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
