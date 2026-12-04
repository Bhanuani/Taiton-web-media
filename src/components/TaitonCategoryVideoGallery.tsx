import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { ArrowUp, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';

gsap.registerPlugin(ScrollTrigger);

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

const DIVE_END_PROGRESS = 0.24;
const ROW_SPACING_Z = 10.5;

const PARAPET_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PARAPET_SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float y = clamp(d.y, -0.2, 1.0);
    vec3 abyss = vec3(0.024, 0.026, 0.044);
    vec3 twilight = vec3(0.095, 0.068, 0.165);
    vec3 horizonGlow = vec3(0.16, 0.11, 0.21);

    vec3 col = mix(horizonGlow, twilight, smoothstep(-0.05, 0.28, y));
    col = mix(col, abyss, smoothstep(0.24, 0.72, y));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function createCategoryPlaqueTexture(
  code: string,
  label: string,
  isSelected: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isSelected ? '#14367D' : '#12151E';
  ctx.fillRect(0, 0, 512, 360);

  ctx.strokeStyle = isSelected ? '#87CEEB' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = isSelected ? 6 : 3;
  ctx.strokeRect(8, 8, 496, 344);

  ctx.fillStyle = isSelected ? '#87CEEB' : 'rgba(255,255,255,0.55)';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`${code} // CATEGORY`, 34, 58);

  ctx.fillStyle = '#FFFFFF';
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

function createCardMetadataTexture(
  item: CategoryVideoItem,
  isPlaying: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 380;
  const ctx = canvas.getContext('2d')!;

  // Dark card lower body matching supplied screenshot
  ctx.fillStyle = '#0B0D11';
  ctx.fillRect(0, 0, 768, 380);

  // Title row + filename badge
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  const titleLines = wrapCanvasLines(ctx, item.title, 540, 1);
  ctx.fillText(titleLines[0] ?? item.title, 26, 46);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(item.filename, 742, 44);
  ctx.textAlign = 'left';

  // Dark inset monospace description container
  ctx.fillStyle = '#12151C';
  ctx.fillRect(26, 74, 716, 198);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 74, 716, 198);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '400 21px "JetBrains Mono", monospace';
  const descLines = wrapCanvasLines(ctx, item.description, 668, 4);
  descLines.forEach((line, idx) => {
    ctx.fillText(line, 48, 120 + idx * 38);
  });

  // Bottom-right Play / Pause CTA pill matching supplied screenshot's "Generate" button
  const btnX = 548;
  const btnY = 298;
  const btnW = 194;
  const btnH = 54;
  ctx.fillStyle = isPlaying ? '#FFFFFF' : '#12151C';
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeStyle = isPlaying ? '#FFFFFF' : 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(btnX, btnY, btnW, btnH);

  ctx.fillStyle = isPlaying ? '#07080B' : '#FFFFFF';
  ctx.font = '600 21px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isPlaying ? 'Pause Video' : 'Play Video', btnX + btnW / 2, btnY + 34);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface VideoCard3DMeshProps {
  item: CategoryVideoItem;
  position: [number, number, number];
  rowIdx: number;
  colIdx: number;
  totalCols: number;
  isPlaying: boolean;
  shouldActivateVideo: boolean;
  progressRef: React.MutableRefObject<number>;
  totalRows: number;
  onTogglePlay: (id: string) => void;
  onVideoEnded: (id: string) => void;
  registerVideoEl: (id: string, el: HTMLVideoElement | null) => void;
}

function VideoCard3DMesh({
  item,
  position,
  rowIdx,
  colIdx,
  totalCols,
  isPlaying,
  shouldActivateVideo,
  progressRef,
  totalRows,
  onTogglePlay,
  onVideoEnded,
  registerVideoEl,
}: VideoCard3DMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const borderMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const [videoTexture, setVideoTexture] = useState<THREE.VideoTexture | null>(null);
  const [fallbackPosterTex, setFallbackPosterTex] = useState<THREE.CanvasTexture | null>(null);

  const infoTex = useMemo(() => createCardMetadataTexture(item, isPlaying), [item, isPlaying]);

  useEffect(() => {
    return () => {
      infoTex.dispose();
    };
  }, [infoTex]);

  // Subtle dark poster texture while video first frame decodes
  useEffect(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 640, 360);
    g.addColorStop(0, '#0D1322');
    g.addColorStop(1, '#07090E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = 'rgba(135,206,235,0.6)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(item.filename.toUpperCase(), 320, 186);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    setFallbackPosterTex(t);
    return () => t.dispose();
  }, [item.filename]);

  // Create actual HTML5 <video> + THREE.VideoTexture when near active camera rows
  useEffect(() => {
    if (!shouldActivateVideo) {
      registerVideoEl(item.id, null);
      setVideoTexture(null);
      return;
    }

    const vid = document.createElement('video');
    vid.src = `${item.videoSrc}#t=${item.previewTime}`;
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.setAttribute('playsinline', '');

    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const handleFrameReady = () => {
      tex.needsUpdate = true;
    };
    const handleEnded = () => {
      onVideoEnded(item.id);
    };

    vid.addEventListener('loadeddata', handleFrameReady);
    vid.addEventListener('seeked', handleFrameReady);
    vid.addEventListener('ended', handleEnded);
    registerVideoEl(item.id, vid);
    setVideoTexture(tex);

    return () => {
      vid.removeEventListener('loadeddata', handleFrameReady);
      vid.removeEventListener('seeked', handleFrameReady);
      vid.removeEventListener('ended', handleEnded);
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
      registerVideoEl(item.id, null);
      tex.dispose();
    };
  }, [shouldActivateVideo, item.id, item.videoSrc, item.previewTime, onVideoEnded, registerVideoEl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = progressRef.current;

    if (videoTexture && isPlaying) {
      videoTexture.needsUpdate = true;
    }

    if (groupRef.current) {
      // Coordinated 3D Parapet motion: cards start reclined (-72 deg) when overhead & pivot upright as dive lands
      const diveT = THREE.MathUtils.smoothstep(p, 0.04, DIVE_END_PROGRESS);
      const scrollAfterDive = Math.max(0, (p - DIVE_END_PROGRESS) / Math.max(1 - DIVE_END_PROGRESS, 0.01));
      const focusRow = scrollAfterDive * Math.max(totalRows - 1, 0);
      const rowProximity = THREE.MathUtils.clamp(1.25 - Math.abs(rowIdx - focusRow) * 0.42, 0, 1);

      const basePitch = THREE.MathUtils.lerp(-1.22, 0, diveT);
      const hoverLift = hovered ? 0.16 : 0;
      const targetY =
        position[1] + THREE.MathUtils.lerp(-0.9, 0, diveT) + hoverLift + (isPlaying ? 0.12 : 0);

      // Subtle curved amphitheater inward yaw on outer columns
      const centerOffset = colIdx - (totalCols - 1) / 2;
      const targetYaw = -centerOffset * 0.055 * diveT;

      groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 8, dt);
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        basePitch - (1 - rowProximity) * 0.08 * diveT + (hovered ? 0.04 : 0),
        7,
        dt
      );
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetYaw, 7, dt);
      const s = isPlaying ? 1.045 : hovered ? 1.025 : 1.0;
      groupRef.current.scale.setScalar(THREE.MathUtils.damp(groupRef.current.scale.x, s, 8, dt));
    }

    if (borderMatRef.current) {
      const glowTarget = isPlaying ? 0.65 : hovered ? 0.35 : 0.06;
      borderMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        borderMatRef.current.emissiveIntensity,
        glowTarget,
        8,
        dt
      );
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        setHovered(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        setHovered(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onTogglePlay(item.id);
      }}
    >
      {/* 3D Extruded Obsidian Architectural Card Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.48, 3.62, 0.14]} />
        <meshStandardMaterial
          ref={borderMatRef}
          color="#0F1219"
          roughness={0.38}
          metalness={0.62}
          emissive={isPlaying ? '#87CEEB' : '#3B82F6'}
          emissiveIntensity={0.06}
        />
      </mesh>

      {/* Thin Silver Rim Bevel */}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[3.52, 3.66, 0.1]} />
        <meshStandardMaterial color="#2C3547" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Upper 16:9 Actual Uploaded Video Screen (Uncropped & Zero Distortion) */}
      <mesh position={[0, 0.78, 0.078]}>
        <planeGeometry args={[3.24, 1.8225]} />
        <meshBasicMaterial
          map={videoTexture ?? fallbackPosterTex ?? undefined}
          toneMapped={false}
        />
      </mesh>

      {/* Lower Metadata Sheet (Title, Filename, Monospace Description, Play CTA) */}
      <mesh position={[0, -0.94, 0.078]}>
        <planeGeometry args={[3.24, 1.6]} />
        <meshBasicMaterial map={infoTex} toneMapped={false} />
      </mesh>

      {/* Subtle Ground Reflection Glow Disc under Card */}
      <mesh position={[0, -1.86, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 1.1]} />
        <meshBasicMaterial
          color={isPlaying ? '#87CEEB' : '#14367D'}
          transparent
          opacity={isPlaying ? 0.22 : 0.08}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function ParapetGalleryScene({
  session,
  videos,
  isMobile,
  playingId,
  progressRef,
  onTogglePlay,
  onVideoEnded,
  registerVideoEl,
}: {
  session: VideoGallerySession;
  videos: CategoryVideoItem[];
  isMobile: boolean;
  playingId: string | null;
  progressRef: React.MutableRefObject<number>;
  onTogglePlay: (id: string) => void;
  onVideoEnded: (id: string) => void;
  registerVideoEl: (id: string, el: HTMLVideoElement | null) => void;
}) {
  const { camera } = useThree();
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PARAPET_SKY_VERT,
        fragmentShader: PARAPET_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  const selectedDeckMeta = useMemo(
    () => CATEGORY_DECK_META.find((d) => d.id === session.category) ?? CATEGORY_DECK_META[0],
    [session.category]
  );

  const plaqueTextures = useMemo(
    () =>
      CATEGORY_DECK_META.map((d) =>
        createCategoryPlaqueTexture(d.code, d.label, d.id === session.category)
      ),
    [session.category]
  );

  useEffect(() => {
    return () => {
      skyMat.dispose();
      plaqueTextures.forEach((t) => t.dispose());
    };
  }, [skyMat, plaqueTextures]);

  const cols = isMobile ? 1 : 4;
  const rowCount = Math.max(1, Math.ceil(videos.length / cols));
  const cardLayout = useMemo(() => {
    const colSpacing = isMobile ? 0 : 3.85;
    return videos.map((item, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInRow = Math.min(cols, videos.length - row * cols);
      const x = (col - (itemsInRow - 1) / 2) * colSpacing;
      const z = -6.5 - row * ROW_SPACING_Z;
      return {
        item,
        row,
        col,
        itemsInRow,
        position: [x, 1.92, z] as [number, number, number],
      };
    });
  }, [videos, cols, isMobile]);

  // Overhead catenary string-light bulbs matching Parapet reference sky
  const catenaryBulbs = useMemo(() => {
    const bulbs: Array<{ pos: [number, number, number]; spanIdx: number }> = [];
    const spanCount = Math.max(4, rowCount + 2);
    for (let s = 0; s < spanCount; s++) {
      const zCenter = 2.0 - s * 10.2;
      const slant = s % 2 === 0 ? 1.8 : -1.8;
      for (let b = 0; b <= 10; b++) {
        const t = b / 10;
        const x = THREE.MathUtils.lerp(-11, 11, t);
        const sag = -Math.sin(t * Math.PI) * 1.15;
        const y = (isMobile ? 6.8 : 7.4) + sag;
        const z = zCenter + (t - 0.5) * slant;
        bulbs.push({ pos: [x, y, z], spanIdx: s });
      }
    }
    return bulbs;
  }, [rowCount, isMobile]);

  const [activeRowWindow, setActiveRowWindow] = useState(0);

  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const camPos = useMemo(() => new THREE.Vector3(), []);

  // Synchronize Three.js camera directly with GSAP ScrollTrigger progress [0..1]
  useFrame(() => {
    const p = progressRef.current;

    // 1. Parapet dive segment [0 .. DIVE_END_PROGRESS]: 86-deg top-down over clicked category plaque -> swoops down into gallery
    const diveT = THREE.MathUtils.clamp(p / DIVE_END_PROGRESS, 0, 1);
    const diveEase = diveT * diveT * (3 - 2 * diveT);

    // 2. Gallery corridor scroll [DIVE_END_PROGRESS .. 1]: advance forward down -Z rows
    const corridorT = THREE.MathUtils.clamp((p - DIVE_END_PROGRESS) / (1 - DIVE_END_PROGRESS), 0, 1);
    const maxCorridorAdvance = Math.max(0, (rowCount - 1) * ROW_SPACING_Z + 1.5);
    const corridorZ = corridorT * maxCorridorAdvance;

    // Start overhead above clicked category bay
    const startX = selectedDeckMeta.x * 0.72;
    const startY = isMobile ? 21.0 : 19.5;
    const startZ = 4.6;

    // Landed gallery camera eye-level looking slightly downward across 3D cards & horizon
    const landedX = 0;
    const landedY = isMobile ? 2.55 : 2.95;
    const landedZ = (isMobile ? 1.8 : 4.2) - corridorZ;

    // Curved mid-swoop arc (Parapet signature swoop down + forward)
    const arcLiftY = Math.sin(diveEase * Math.PI) * 1.4;
    camPos.set(
      THREE.MathUtils.lerp(startX, landedX, diveEase),
      THREE.MathUtils.lerp(startY, landedY, diveEase) - arcLiftY * (1 - diveEase),
      THREE.MathUtils.lerp(startZ, landedZ, diveEase)
    );

    const startTargetX = selectedDeckMeta.x;
    const startTargetY = 0;
    const startTargetZ = 3.8;

    const landedTargetX = 0;
    const landedTargetY = 1.95;
    const landedTargetZ = -8.0 - corridorZ;

    camTarget.set(
      THREE.MathUtils.lerp(startTargetX, landedTargetX, diveEase),
      THREE.MathUtils.lerp(startTargetY, landedTargetY, diveEase),
      THREE.MathUtils.lerp(startTargetZ, landedTargetZ, diveEase)
    );

    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = THREE.MathUtils.lerp(isMobile ? 46 : 36, isMobile ? 54 : 43, diveEase);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    const approxRow = Math.round(corridorT * Math.max(rowCount - 1, 0));
    if (approxRow !== activeRowWindow) {
      setActiveRowWindow(approxRow);
    }
  });

  return (
    <>
      <color attach="background" args={['#07080D']} />
      <fogExp2 attach="fog" args={['#080910', 0.015]} />

      {/* Twilight Purple-to-Obsidian Parapet Sky Dome */}
      <mesh position={[0, 0, -16]} material={skyMat}>
        <sphereGeometry args={[120, 32, 24]} />
      </mesh>

      {/* Studio & Warm String-Light Illumination */}
      <ambientLight intensity={0.45} color="#B8C4E0" />
      <directionalLight position={[6, 14, 8]} intensity={1.35} color="#EEF3FF" />
      <directionalLight position={[-8, 9, -20]} intensity={0.95} color="#87CEEB" />
      <pointLight position={[0, 7, -6]} intensity={42} distance={36} color="#FFD7A3" />

      {/* Architectural Rooftop Deck Floor & Parapet Edging */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -24]} receiveShadow>
        <planeGeometry args={[46, 110]} />
        <meshStandardMaterial color="#0D0F16" roughness={0.55} metalness={0.38} />
      </mesh>

      {/* Low Architectural Parapet Boundary Rails along Left & Right Terrace Edges */}
      {[-10.2, 10.2].map((x) => (
        <mesh key={x} position={[x, 0.35, -20]}>
          <boxGeometry args={[0.28, 0.7, 92]} />
          <meshStandardMaterial color="#181C26" roughness={0.45} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.32, 6.8]}>
        <boxGeometry args={[20.6, 0.64, 0.32]} />
        <meshStandardMaterial color="#181C26" roughness={0.45} metalness={0.5} />
      </mesh>

      {/* Foreground Category Deck Plaques (2D-to-3D Extruded Launch Row matching Parapet Map) */}
      {CATEGORY_DECK_META.map((cat, idx) => {
        const isSelected = cat.id === session.category;
        return (
          <mesh
            key={cat.id}
            position={[cat.x, isSelected ? 0.14 : 0.06, 3.8]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <boxGeometry args={[2.55, 1.8, isSelected ? 0.24 : 0.1]} />
            <meshStandardMaterial
              map={plaqueTextures[idx]}
              roughness={0.35}
              metalness={0.25}
              emissive={isSelected ? '#1E4EA8' : '#000000'}
              emissiveIntensity={isSelected ? 0.38 : 0}
            />
          </mesh>
        );
      })}

      {/* Overhead Catenary Warm String Lights across Twilight Sky */}
      {catenaryBulbs.map((bulb, i) => (
        <mesh key={i} position={bulb.pos}>
          <sphereGeometry args={[0.095, 10, 10]} />
          <meshBasicMaterial color="#FFE1A8" toneMapped={false} />
        </mesh>
      ))}

      {/* Uploaded Category Video 3D Showcase Cards */}
      {cardLayout.map(({ item, row, col, itemsInRow, position }) => (
        <VideoCard3DMesh
          key={`${session.category}-${item.id}`}
          item={item}
          position={position}
          rowIdx={row}
          colIdx={col}
          totalCols={itemsInRow}
          isPlaying={playingId === item.id}
          shouldActivateVideo={Math.abs(row - activeRowWindow) <= 2 || playingId === item.id}
          progressRef={progressRef}
          totalRows={rowCount}
          onTogglePlay={onTogglePlay}
          onVideoEnded={onVideoEnded}
          registerVideoEl={registerVideoEl}
        />
      ))}
    </>
  );
}

export function TaitonCategoryVideoGallery({
  session,
  onCloseComplete,
}: TaitonCategoryVideoGalleryProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [mutedAudio, setMutedAudio] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [diveSettled, setDiveSettled] = useState(false);
  const [exitingVisual, setExitingVisual] = useState(false);
  const [scrollContainerNode, setScrollContainerNode] = useState<HTMLDivElement | null>(null);

  const scrollElRef = useRef<HTMLDivElement | null>(null);
  const setScrollRefs = useCallback((node: HTMLDivElement | null) => {
    scrollElRef.current = node;
    setScrollContainerNode(node);
  }, []);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const videoElementsRef = useRef<Record<string, HTMLVideoElement | null>>({});
  const introTweenRef = useRef<gsap.core.Tween | null>(null);
  const hasEnteredDiveRef = useRef(false);
  const isClosingRef = useRef(false);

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

  const cols = isMobile ? 1 : 4;
  const rowCount = Math.max(1, Math.ceil(categoryVideos.length / cols));
  const trackHeightVh = 180 + rowCount * 115;

  const registerVideoEl = useCallback((id: string, el: HTMLVideoElement | null) => {
    videoElementsRef.current[id] = el;
  }, []);

  const pauseAllVideos = useCallback(() => {
    Object.values(videoElementsRef.current).forEach((el) => {
      if (el && !el.paused) el.pause();
    });
  }, []);

  const finishReverseExit = useCallback(() => {
    if (isClosingRef.current || !session) return;
    isClosingRef.current = true;
    pauseAllVideos();
    setPlayingId(null);
    setExitingVisual(true);

    window.setTimeout(() => {
      document.body.style.overflow = '';
      window.scrollTo({ top: session.savedScrollY, behavior: 'auto' });
      onCloseComplete();
    }, 320);
  }, [session, pauseAllVideos, onCloseComplete]);

  const handleTriggerSmoothReverseReturn = useCallback(() => {
    const scroller = scrollElRef.current;
    if (!scroller || isClosingRef.current) return;
    if (introTweenRef.current) {
      introTweenRef.current.kill();
      introTweenRef.current = null;
    }
    pauseAllVideos();
    setPlayingId(null);
    setDiveSettled(false);

    gsap.to(scroller, {
      scrollTop: 0,
      duration: 1.05,
      ease: 'power3.inOut',
      onComplete: finishReverseExit,
    });
  }, [pauseAllVideos, finishReverseExit]);

  // Synchronize GSAP ScrollTrigger inside internal gallery scroller + auto-run initial Parapet 3D dive
  useEffect(() => {
    if (!session) return;

    const scroller = scrollElRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;

    isClosingRef.current = false;
    hasEnteredDiveRef.current = false;
    progressRef.current = 0;
    setDiveSettled(false);
    setExitingVisual(false);
    setPlayingId(null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    scroller.scrollTop = 0;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        scroller,
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.55,
        onUpdate: (self) => {
          progressRef.current = self.progress;

          if (self.progress >= DIVE_END_PROGRESS - 0.03) {
            hasEnteredDiveRef.current = true;
            setDiveSettled(true);
          } else if (self.progress < DIVE_END_PROGRESS - 0.08) {
            setDiveSettled(false);
          }

          // Reverse return when user scrolls back to top (p -> 0) after entering gallery
          if (
            hasEnteredDiveRef.current &&
            self.direction === -1 &&
            self.progress <= 0.02 &&
            !isClosingRef.current
          ) {
            finishReverseExit();
          }
        },
      });
    }, track);

    // Launch Parapet 3D camera dive automatically from top-down overhead into landed gallery row
    const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
    const diveTargetScroll = maxScroll * DIVE_END_PROGRESS;

    const diveTimer = window.setTimeout(() => {
      introTweenRef.current = gsap.to(scroller, {
        scrollTop: diveTargetScroll,
        duration: 1.35,
        ease: 'power3.inOut',
        onComplete: () => {
          hasEnteredDiveRef.current = true;
          setDiveSettled(true);
          introTweenRef.current = null;
        },
      });
    }, 60);

    const cancelIntroOnUserInput = () => {
      if (introTweenRef.current) {
        introTweenRef.current.kill();
        introTweenRef.current = null;
        hasEnteredDiveRef.current = true;
      }
    };

    scroller.addEventListener('wheel', cancelIntroOnUserInput, { passive: true });
    scroller.addEventListener('touchstart', cancelIntroOnUserInput, { passive: true });

    return () => {
      window.clearTimeout(diveTimer);
      if (introTweenRef.current) introTweenRef.current.kill();
      scroller.removeEventListener('wheel', cancelIntroOnUserInput);
      scroller.removeEventListener('touchstart', cancelIntroOnUserInput);
      ctx.revert();
      document.body.style.overflow = prevOverflow;
      document.body.style.cursor = 'auto';
    };
  }, [session, finishReverseExit, trackHeightVh]);

  const handleTogglePlay = useCallback(
    (id: string) => {
      setPlayingId((prev) => {
        const next = prev === id ? null : id;
        Object.entries(videoElementsRef.current).forEach(([vidId, el]) => {
          if (!el) return;
          if (vidId === next) {
            el.muted = mutedAudio;
            const p = el.play();
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                el.muted = true;
                setMutedAudio(true);
                el.play().catch(() => {});
              });
            }
          } else if (!el.paused) {
            el.pause();
          }
        });
        return next;
      });
    },
    [mutedAudio]
  );

  const handleVideoEnded = useCallback((id: string) => {
    setPlayingId((curr) => (curr === id ? null : curr));
  }, []);

  const handleToggleMute = () => {
    const nextMuted = !mutedAudio;
    setMutedAudio(nextMuted);
    if (playingId && videoElementsRef.current[playingId]) {
      videoElementsRef.current[playingId]!.muted = nextMuted;
    }
  };

  if (!session) return null;

  const activeVideoMeta = playingId
    ? categoryVideos.find((v) => v.id === playingId) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${session.categoryTitle} 3D Video Gallery`}
      className={`fixed inset-0 z-50 bg-[#07080D] transition-opacity duration-300 ${
        exitingVisual ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Full-Screen WebGL 3D Parapet Stage */}
      <div className="pointer-events-auto absolute inset-0">
        <Canvas
          shadows
          eventSource={scrollContainerNode ?? undefined}
          eventPrefix="client"
          dpr={[1, 1.75]}
          camera={{ position: [0, 19.5, 4.6], fov: 38, near: 0.1, far: 160 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <ParapetGalleryScene
            session={session}
            videos={categoryVideos}
            isMobile={isMobile}
            playingId={playingId}
            progressRef={progressRef}
            onTogglePlay={handleTogglePlay}
            onVideoEnded={handleVideoEnded}
            registerVideoEl={registerVideoEl}
          />
        </Canvas>
      </div>

      {/* Scrollable GSAP ScrollTrigger Overlay (Drives Real-Time 3D Camera Trajectory) */}
      <div
        ref={setScrollRefs}
        className="relative z-10 h-full w-full overflow-y-auto overscroll-contain"
      >
        <div ref={trackRef} className="w-full" style={{ height: `${trackHeightVh}vh` }} />
      </div>

      {/* Minimal Parapet-Inspired Floating Top HUD (Fades in after dive settles) */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 transition-all duration-500 sm:px-8 ${
          diveSettled ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={handleTriggerSmoothReverseReturn}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/55 px-4 py-2 font-mono text-[10px] tracking-[0.2em] text-white backdrop-blur-md transition-colors hover:border-white hover:bg-white hover:text-[#07080D]"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          <span>SCROLL UP TO RETURN</span>
        </button>

        <div className="pointer-events-none flex items-center gap-2.5 rounded-full border border-white/15 bg-black/55 px-4 py-2 font-mono text-[10px] tracking-[0.2em] text-white backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-[#87CEEB]" />
          <span>
            {session.categoryTitle.toUpperCase()} · {categoryVideos.length} VIDEOS
          </span>
        </div>
      </div>

      {/* Accessible Interactive Video Selector Strip & Active Player Controls */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 px-4 pb-5 transition-all duration-500 sm:px-8 ${
          diveSettled ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        {activeVideoMeta && (
          <div className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-4 rounded-2xl border border-white/20 bg-[#0D1018]/90 px-4 py-3 text-white shadow-2xl backdrop-blur-lg">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {activeVideoMeta.title}
              </div>
              <div className="truncate font-mono text-[10px] text-[#87CEEB]">
                {activeVideoMeta.filename} · NOW PLAYING
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={mutedAudio ? 'Unmute video' : 'Mute video'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white hover:text-black"
              >
                {mutedAudio ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleTogglePlay(activeVideoMeta.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#07080D] hover:bg-[#87CEEB]"
              >
                <Pause className="h-3 w-3" />
                <span>PAUSE</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick Chapter Pills to Jump/Play Any Uploaded Video in the Category */}
        {categoryVideos.length > 0 ? (
          <div className="pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto rounded-full border border-white/15 bg-black/65 px-3 py-2 backdrop-blur-md">
            {categoryVideos.map((vid, idx) => {
              const isPlaying = playingId === vid.id;
              return (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => handleTogglePlay(vid.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] tracking-[0.14em] transition-colors ${
                    isPlaying
                      ? 'border-[#87CEEB] bg-[#87CEEB] font-semibold text-[#07080D]'
                      : 'border-white/15 bg-white/5 text-white/80 hover:border-white/40 hover:text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                  <span>
                    {String(idx + 1).padStart(2, '0')} · {vid.title}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pointer-events-auto rounded-full border border-white/15 bg-black/70 px-5 py-2 font-mono text-[10px] tracking-[0.2em] text-white/75 backdrop-blur-md">
            NO UPLOADED VIDEOS IN THIS CATEGORY · SCROLL UP TO RETURN
          </div>
        )}
      </div>
    </div>
  );
}
