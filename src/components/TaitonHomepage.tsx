import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import taitonLogoImg from '../assets/taiton-logo.png';
import { TaitonCategoryBook } from './TaitonCategoryBook';
import { InteractiveWaveSection } from './InteractiveWaveSection';
import { ScaleYHeading } from './ScaleYHeading';
import { CategoryVideoGallerySection } from './CategoryVideoGallerySection';
import {
  TaitonCategoryVideoGallery,
  UPLOADED_CATEGORY_VIDEOS,
  type VideoGallerySession,
} from './TaitonCategoryVideoGallery';
import catAllSystemsImg from '../assets/categories/all-systems.jpg';
import catDoorsPivotsImg from '../assets/categories/doors-pivots.jpg';
import catProfilesGlassImg from '../assets/categories/profiles-glass.jpg';
import catPartitionsImg from '../assets/categories/partitions.jpg';
import catShowerEnclosuresImg from '../assets/categories/shower-enclosures.jpg';
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Layers,
  Menu,
  Pause,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CORE_HARDWARE_SYSTEMS,
  SIGNATURE_DOORS_CATALOG,
  type HomepageCategory,
  type HomepageHardwareItem,
} from '../data/homepageCatalog';

interface TaitonHomepageProps {
  onReturnToShowroom: (targetProgress?: number) => void;
}

const HIDDEN_CATEGORY_TITLES = new Set([
  'Glass Door Fittings',
  'Shower Cubicle Fittings',
  'Door Control Hardware',
  'Hinges',
  'Automatic Sensor Doors',
  'Acoustic Movable Partition',
]);

const VIDEO_CATEGORY_GROUP_LABELS: Record<Exclude<HomepageCategory, 'all'>, string> = {
  'doors-pivots': 'Doors & Pivots',
  'shower-enclosures': 'Shower Enclosures',
  'profiles-glass': 'Profiles & Glass',
  partitions: 'Partitions',
};

interface CategorySheetMeta {
  id: string;
  filterCategory: HomepageCategory;
  indexCode: string;
  title: string;
  image: string;
  restGrow: number;
}

const CATEGORY_SHEETS: CategorySheetMeta[] = [
  {
    id: 'glass-door-fittings',
    filterCategory: 'doors-pivots',
    indexCode: '01',
    title: 'Glass Door Fittings',
    image: catAllSystemsImg,
    restGrow: 1.04,
  },
  {
    id: 'shower-cubicle-fittings',
    filterCategory: 'shower-enclosures',
    indexCode: '02',
    title: 'Shower Cubicle Fittings',
    image: catShowerEnclosuresImg,
    restGrow: 0.98,
  },
  {
    id: 'door-control-hardware',
    filterCategory: 'doors-pivots',
    indexCode: '03',
    title: 'Door Control Hardware',
    image: catDoorsPivotsImg,
    restGrow: 1.02,
  },
  {
    id: 'hinges',
    filterCategory: 'doors-pivots',
    indexCode: '04',
    title: 'Hinges',
    image: catShowerEnclosuresImg,
    restGrow: 0.92,
  },
  {
    id: 'automatic-sensor-doors',
    filterCategory: 'doors-pivots',
    indexCode: '05',
    title: 'Automatic Sensor Doors',
    image: catAllSystemsImg,
    restGrow: 1.06,
  },
  {
    id: 'acoustic-movable-partition',
    filterCategory: 'partitions',
    indexCode: '06',
    title: 'Acoustic Movable Partition',
    image: catPartitionsImg,
    restGrow: 1.08,
  },
  {
    id: 'rfid-card-locks-digital-locks',
    filterCategory: 'doors-pivots',
    indexCode: '07',
    title: 'RFID Card Locks & Digital Locks',
    image: catDoorsPivotsImg,
    restGrow: 1.1,
  },
  {
    id: 'tavic',
    filterCategory: 'profiles-glass',
    indexCode: '08',
    title: 'TAVIC',
    image: catAllSystemsImg,
    restGrow: 0.94,
  },
  {
    id: 'office-partition',
    filterCategory: 'partitions',
    indexCode: '09',
    title: 'Office Partition',
    image: catPartitionsImg,
    restGrow: 1.0,
  },
  {
    id: 'railing',
    filterCategory: 'profiles-glass',
    indexCode: '10',
    title: 'Railing',
    image: catProfilesGlassImg,
    restGrow: 0.96,
  },
  {
    id: '5d-embossed-glass-printing',
    filterCategory: 'profiles-glass',
    indexCode: '11',
    title: '5D Embossed Glass Printing',
    image: catProfilesGlassImg,
    restGrow: 1.08,
  },
];

const CATEGORY_SHEET_ROWS: CategorySheetMeta[][] = [
  CATEGORY_SHEETS.slice(0, 6),
  CATEGORY_SHEETS.slice(6, 11),
];

/**
 * Technical architectural elevation & cutaway preview rendered inside each 16:9 card frame.
 */
function HardwareElevationArt({ item }: { item: HomepageHardwareItem }) {
  const accent = item.accentTone === 'gold' ? '#14367D' : '#87CEEB';

  switch (item.visualType) {
    case 'sliding-folding':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`bg-${item.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#EAF6FF" />
            </linearGradient>
          </defs>
          <rect width="480" height="270" fill={`url(#bg-${item.id})`} />
          <line x1="48" y1="42" x2="432" y2="42" stroke="#14367D" strokeWidth="3" strokeOpacity="0.85" />
          <line x1="48" y1="226" x2="432" y2="226" stroke="#172B3A" strokeWidth="1.2" strokeOpacity="0.35" />
          {/* 4 accordion-folded glass leaves */}
          {[
            { x: 96, w: 62, skew: -14 },
            { x: 162, w: 62, skew: 14 },
            { x: 228, w: 62, skew: -14 },
            { x: 294, w: 62, skew: 14 },
          ].map((leaf, idx) => (
            <g key={idx}>
              <rect
                x={leaf.x}
                y="46"
                width={leaf.w}
                height="178"
                fill="rgba(234,246,255,0.65)"
                stroke="#14367D"
                strokeWidth="1.5"
                strokeOpacity="0.78"
              />
              <rect
                x={leaf.x + 8}
                y="56"
                width={leaf.w - 16}
                height="158"
                fill="rgba(135,206,235,0.22)"
                stroke="#87CEEB"
                strokeWidth="0.9"
                strokeOpacity="0.7"
              />
              <circle cx={leaf.x + leaf.w / 2} cy="42" r="4.5" fill={accent} />
            </g>
          ))}
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            TOP-HUNG BI-FOLD · 160 KG / LEAF
          </text>
        </svg>
      );

    case 'shower-enclosure':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#F5FAFF" />
          <ellipse cx="240" cy="222" rx="145" ry="18" fill="none" stroke="#14367D" strokeOpacity="0.22" />
          {/* Frameless glass enclosure panels */}
          <rect x="135" y="42" width="120" height="178" fill="rgba(135,206,235,0.18)" stroke="#172B3A" strokeOpacity="0.55" />
          <rect x="255" y="42" width="90" height="178" fill="rgba(20,54,125,0.08)" stroke="#14367D" strokeOpacity="0.75" />
          {/* Marine 316L pivot hinges */}
          <rect x="250" y="72" width="12" height="20" fill="#14367D" />
          <rect x="250" y="172" width="12" height="20" fill="#14367D" />
          {/* Vertical pull handle */}
          <line x1="286" y1="102" x2="286" y2="164" stroke="#172B3A" strokeWidth="3" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            10 MM LOW-IRON · 316L PIVOT
          </text>
        </svg>
      );

    case 'office-partition':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#FFFFFF" />
          <rect x="64" y="38" width="352" height="186" fill="#EAF6FF" fillOpacity="0.55" stroke="#172B3A" strokeOpacity="0.45" strokeWidth="2" />
          <rect x="76" y="48" width="102" height="166" fill="rgba(135,206,235,0.16)" stroke="#D5E8F5" strokeWidth="1.5" />
          <rect x="184" y="48" width="112" height="166" fill="rgba(20,54,125,0.07)" stroke={accent} strokeOpacity="0.9" strokeWidth="1.5" />
          <rect x="302" y="48" width="102" height="166" fill="rgba(135,206,235,0.16)" stroke="#D5E8F5" strokeWidth="1.5" />
          <line x1="64" y1="92" x2="416" y2="92" stroke="#14367D" strokeOpacity="0.35" strokeWidth="1.5" />
          <line x1="204" y1="120" x2="204" y2="168" stroke="#14367D" strokeWidth="2.5" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            28 MM SIGHTLINE · STC 44 ACOUSTIC
          </text>
        </svg>
      );

    case 'pt-door':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#F5FAFF" />
          <rect x="150" y="30" width="180" height="196" fill="none" stroke="#14367D" strokeOpacity="0.6" strokeWidth="2" />
          <rect x="164" y="36" width="152" height="186" fill="rgba(135,206,235,0.18)" stroke="#172B3A" strokeOpacity="0.35" />
          {/* Integrated architectural light channel */}
          <line x1="176" y1="42" x2="176" y2="216" stroke="#14367D" strokeWidth="3" />
          <line x1="176" y1="42" x2="176" y2="216" stroke="#87CEEB" strokeWidth="9" strokeOpacity="0.38" />
          {/* Pivot top & bottom axis */}
          <line x1="298" y1="22" x2="298" y2="232" stroke="#14367D" strokeDasharray="4 4" strokeOpacity="0.7" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            3,200 MM SPAN · CONCEALED PIVOT
          </text>
        </svg>
      );

    case 'wardrobe-profile':
    case 't45-extrusion':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#FFFFFF" />
          {/* Multi-chamber anodized extrusion cross-section */}
          <g transform="translate(150, 48)">
            <rect x="0" y="0" width="180" height="152" fill="#EAF6FF" fillOpacity="0.45" stroke={accent} strokeWidth="2" />
            <rect x="14" y="14" width="66" height="52" fill="#FFFFFF" stroke="#14367D" strokeOpacity="0.45" />
            <rect x="100" y="14" width="66" height="52" fill="#FFFFFF" stroke="#14367D" strokeOpacity="0.45" />
            <rect x="14" y="84" width="152" height="52" fill="rgba(135,206,235,0.28)" stroke="#14367D" strokeOpacity="0.65" />
            <rect x="74" y="66" width="32" height="18" fill="#14367D" fillOpacity="0.85" />
          </g>
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            EN AW-6060 T66 · ±0.05 MM TOLERANCE
          </text>
        </svg>
      );

    case 'door-ash':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#F5FAFF" />
          <rect x="184" y="28" width="112" height="198" fill="#8C8074" stroke="#B5A89C" strokeWidth="4" />
          <rect x="218" y="46" width="44" height="44" fill="#CBE0EB" fillOpacity="0.7" stroke="#F3F5F7" strokeWidth="3" />
          {[132, 144, 156, 168, 180, 192].map((y) => (
            <line key={y} x1="216" y1={y} x2="264" y2={y} stroke="#F3F5F7" strokeWidth="3" />
          ))}
          <rect x="196" y="122" width="18" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            ASH-TAUPE TIMBER · VISION & LOUVER
          </text>
        </svg>
      );

    case 'door-white':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#EAF6FF" />
          <rect x="184" y="26" width="112" height="200" fill="#FFFFFF" stroke="#D5E8F5" strokeWidth="4" />
          <line x1="212" y1="36" x2="212" y2="122" stroke="#14367D" strokeWidth="3" />
          <line x1="212" y1="142" x2="212" y2="216" stroke="#14367D" strokeWidth="3" />
          <rect x="196" y="124" width="18" height="4" fill="#172B3A" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            SATIN PURE WHITE · LINEAR INLAY
          </text>
        </svg>
      );

    case 'door-teak':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#F5FAFF" />
          <ellipse cx="240" cy="128" rx="115" ry="96" fill="rgba(135,206,235,0.28)" />
          <rect x="180" y="24" width="120" height="204" fill="#C97124" stroke="#A65514" strokeWidth="5" />
          <line x1="218" y1="120" x2="294" y2="120" stroke="#14171C" strokeWidth="3" />
          <line x1="218" y1="130" x2="294" y2="130" stroke="#14171C" strokeWidth="3" />
          <line x1="218" y1="140" x2="294" y2="140" stroke="#14171C" strokeWidth="3" />
          <rect x="192" y="126" width="20" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#14367D" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            SCENE 07 PORTAL · HONEY TEAK HERO
          </text>
        </svg>
      );

    case 'door-beige':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#F5FAFF" />
          <rect x="184" y="26" width="112" height="200" fill="#CFC6BC" stroke="#DED8D0" strokeWidth="4" />
          <line x1="188" y1="158" x2="292" y2="158" stroke="#172B3A" strokeWidth="2.5" />
          <line x1="268" y1="30" x2="268" y2="222" stroke="#172B3A" strokeWidth="2.5" />
          <rect x="196" y="124" width="18" height="4" fill="#172B3A" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            WARM BEIGE SATIN · CROSS GROOVE
          </text>
        </svg>
      );

    case 'door-obsidian':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#FFFFFF" />
          <rect x="184" y="28" width="112" height="198" fill="#22262C" stroke="#363D46" strokeWidth="4" />
          <rect x="225" y="48" width="30" height="156" fill="rgba(135,206,235,0.45)" stroke="#14171C" strokeWidth="3" />
          <rect x="196" y="124" width="18" height="4" fill="#87CEEB" />
          <text x="52" y="250" fill="#476277" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            OBSIDIAN CHARCOAL · VISION SLOT
          </text>
        </svg>
      );
  }
}

/**
 * 4-part architectural grid card inspired by AIShotStudio's modular hairline grid:
 * 1) Bordered Title Box
 * 2) Bordered 16:9 Primary Visual Frame with slow zoom hover
 * 3) Overlapping 70%-width Secondary Spec Frame
 * 4) Floating '+' Action Tile opening the full specification modal
 */
function ArchitecturalGridCard({
  item,
  onInspect,
  onInspect3D,
}: {
  item: HomepageHardwareItem;
  onInspect: (item: HomepageHardwareItem) => void;
  onInspect3D: (progress: number) => void;
}) {
  const accentBg =
    item.accentTone === 'gold'
      ? 'bg-[#14367D] text-[#FFFFFF] border-b-2 border-[#87CEEB] hover:bg-[#0F2A63]'
      : 'bg-[#14367D] text-[#FFFFFF] border-b-2 border-[#87CEEB] hover:bg-[#87CEEB] hover:text-[#14367D]';

  return (
    <article className="group flex flex-col border-b border-r border-[#D5E8F5]/65 bg-[#EAF6FF]/35 p-5 backdrop-blur-[1px] transition-colors duration-300 hover:bg-[#EAF6FF]/50 sm:p-7">
      {/* 1. Standalone Bordered Title Box */}
      <div className="mb-3 flex items-center justify-between border border-[#D5E8F5] bg-[#FFFFFF]/88 px-4 py-2.5 backdrop-blur-sm">
        <div>
          <span className="block font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
            {item.code}
          </span>
          <ScaleYHeading
            tag="h3"
            className="mt-0.5 font-display text-lg font-medium tracking-[0.04em] text-[#172B3A] sm:text-xl"
          >
            {item.name}
          </ScaleYHeading>
        </div>
        <span className="hidden font-mono text-[9px] tracking-[0.2em] text-[#476277] sm:inline">
          {item.categoryLabel.split(' ')[0].toUpperCase()}
        </span>
      </div>

      {/* 2. Standalone Bordered 16:9 Primary Visual Frame */}
      <div className="border border-[#D5E8F5] bg-[#FFFFFF]/88 p-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => onInspect(item)}
          className="relative block aspect-video w-full overflow-hidden text-left focus:outline-none"
          aria-label={`Inspect ${item.name} specification`}
        >
          <div className="h-full w-full transition-transform duration-1000 ease-out group-hover:scale-105">
            <HardwareElevationArt item={item} />
          </div>
          <span className="pointer-events-none absolute right-2.5 top-2.5 border border-[#D5E8F5] bg-[#FFFFFF]/90 px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.2em] text-[#14367D] backdrop-blur-sm">
            CAD // PBR
          </span>
        </button>
      </div>

      {/* 3 & 4. Overlapping 70% Secondary Spec Frame + Floating '+' Action Tile */}
      <div className="mt-3 flex flex-col gap-3 md:mt-0 md:flex-row md:items-end md:justify-between">
        <div className="relative z-10 border border-[#D5E8F5] bg-[#FFFFFF] p-3.5 shadow-[0_14px_30px_-12px_rgba(20,54,125,0.16)] md:-mt-11 md:ml-2 md:w-[74%]">
          <div className="flex items-center justify-between gap-2 border-b border-[#D5E8F5] pb-2">
            <span className="truncate font-mono text-[10px] font-medium tracking-[0.16em] text-[#172B3A]">
              {item.alloy}
            </span>
            <button
              type="button"
              onClick={() => onInspect3D(item.sceneJumpProgress)}
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] font-semibold tracking-[0.18em] text-[#14367D] transition-colors hover:text-[#87CEEB]"
            >
              <span>3D</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="block font-mono text-[8px] tracking-[0.22em] text-[#476277]">FINISH</span>
              <span className="line-clamp-1 font-normal text-[#172B3A]">{item.finish}</span>
            </div>
            <div>
              <span className="block font-mono text-[8px] tracking-[0.22em] text-[#476277]">RATING</span>
              <span className="line-clamp-1 font-semibold text-[#14367D]">{item.rating}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onInspect(item)}
          aria-label={`Open ${item.name} details`}
          className={`relative z-20 flex h-11 w-full items-center justify-center gap-2 font-mono text-[11px] font-semibold tracking-[0.2em] transition-all duration-300 md:-mt-8 md:h-14 md:w-[18%] ${accentBg}`}
        >
          <Plus className="h-5 w-5" />
          <span className="md:hidden">VIEW SPECIFICATION</span>
        </button>
      </div>
    </article>
  );
}

export function TaitonHomepage({ onReturnToShowroom }: TaitonHomepageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<HomepageCategory>('all');
  const [activeSheetId, setActiveSheetId] = useState<string>(CATEGORY_SHEETS[0].id);
  const [videoGallerySession, setVideoGallerySession] = useState<VideoGallerySession | null>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const galleryIntroRef = useRef<HTMLElement>(null);
  const categoryCardsRef = useRef<HTMLDivElement>(null);
  const sheetCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const searchVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [playingSearchVideoId, setPlayingSearchVideoId] = useState<string | null>(null);
  const [activeModalItem, setActiveModalItem] = useState<HomepageHardwareItem | null>(null);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [heroHeadingRevealed, setHeroHeadingRevealed] = useState(false);
  const [showHeaderSearch, setShowHeaderSearch] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      const scrollY = window.scrollY;
      setHeaderScrolled(scrollY > 40);

      const heroEl = heroSectionRef.current;
      const galleryEl = galleryIntroRef.current;
      const viewportH = window.innerHeight;

      if (scrollY >= 80 && heroEl) {
        const heroRect = heroEl.getBoundingClientRect();
        if (heroRect.bottom <= viewportH * 0.88) {
          setHeroHeadingRevealed(true);
        }
      }

      if (galleryEl) {
        const galleryRect = galleryEl.getBoundingClientRect();
        setShowHeaderSearch(scrollY > 40 && galleryRect.top <= 104);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setActiveModalItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filterMatches = (item: HomepageHardwareItem) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return (
        activeCategory === 'all' ||
        (activeCategory === 'shower-enclosures'
          ? item.id === 'sys-02'
          : item.filterCategory === activeCategory)
      );
    }

    const matchingSheetCategory = CATEGORY_SHEETS.some(
      (sheet) =>
        sheet.title.toLowerCase().includes(q) &&
        (sheet.filterCategory === 'shower-enclosures'
          ? item.id === 'sys-02'
          : item.filterCategory === sheet.filterCategory)
    );

    return (
      matchingSheetCategory ||
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.alloy.toLowerCase().includes(q) ||
      item.finish.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    );
  };

  const filteredSystems = useMemo(
    () => CORE_HARDWARE_SYSTEMS.filter(filterMatches),
    [activeCategory, searchQuery]
  );

  const filteredDoors = useMemo(
    () => SIGNATURE_DOORS_CATALOG.filter(filterMatches),
    [activeCategory, searchQuery]
  );

  const trimmedSearchQuery = searchQuery.trim();

  const matchingVideos = useMemo(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);

    return UPLOADED_CATEGORY_VIDEOS.filter((video) => {
      const sheetTitles = CATEGORY_SHEETS.filter(
        (sheet) => sheet.filterCategory === video.category
      ).map((sheet) => sheet.title);

      const searchableText = [
        video.title,
        video.description,
        video.filename,
        video.id,
        video.category,
        VIDEO_CATEGORY_GROUP_LABELS[video.category],
        ...sheetTitles,
      ]
        .join(' ')
        .toLowerCase();

      return terms.every((term) => searchableText.includes(term));
    });
  }, [trimmedSearchQuery]);

  useEffect(() => {
    if (!trimmedSearchQuery) {
      Object.values(searchVideoRefs.current).forEach((el) => {
        if (el && !el.paused) el.pause();
      });
      setPlayingSearchVideoId(null);
      return;
    }

    if (
      playingSearchVideoId &&
      !matchingVideos.some((video) => video.id === playingSearchVideoId)
    ) {
      const activeEl = searchVideoRefs.current[playingSearchVideoId];
      if (activeEl && !activeEl.paused) activeEl.pause();
      setPlayingSearchVideoId(null);
    }
  }, [trimmedSearchQuery, matchingVideos, playingSearchVideoId]);

  const handleToggleSearchVideoPlay = (id: string) => {
    setPlayingSearchVideoId((prev) => {
      const next = prev === id ? null : id;
      Object.entries(searchVideoRefs.current).forEach(([vidKey, el]) => {
        if (!el) return;
        if (vidKey === next) {
          el.muted = false;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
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

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenCategoryVideos = (sheet: CategorySheetMeta) => {
    const cardEl = sheetCardRefs.current[sheet.id];
    const rect = cardEl
      ? cardEl.getBoundingClientRect()
      : { left: 0, top: 0, width: window.innerWidth, height: 320 };
    setVideoGallerySession({
      category: sheet.filterCategory,
      categoryTitle: sheet.title,
      categoryLabel: sheet.indexCode,
      coverImage: sheet.image,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      savedScrollY: window.scrollY,
      nonce: Date.now(),
    });
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#172B3A] selection:bg-[#87CEEB]/40 selection:text-[#14367D]">
      {/* =====================================================================
          3-ZONE UTILITY HEADER (Transparent over Hero, Solid White on Scroll)
         ===================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-30 transition-all duration-300 ${
          headerScrolled
            ? 'border-b border-[#D5E8F5] bg-[#FFFFFF]/95 shadow-[0_12px_32px_-12px_rgba(20,54,125,0.14)] backdrop-blur-md'
            : 'border-b border-white/25 bg-gradient-to-b from-[#172B3A]/55 via-[#172B3A]/25 to-transparent backdrop-blur-[2px]'
        }`}
      >
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-7 md:flex-nowrap">
          {/* Left Zone: Oversized Menu Trigger + Brand Mark */}
          <div className="order-1 flex shrink-0 items-center gap-3.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`flex h-11 w-11 items-center justify-center border transition-colors ${
                headerScrolled
                  ? 'border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] hover:border-[#87CEEB] hover:bg-[#FFFFFF]'
                  : 'border-white/30 bg-[#172B3A]/40 text-[#FFFFFF] backdrop-blur-sm hover:border-[#87CEEB] hover:text-[#87CEEB]'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="TAITON Architectural Hardware Home"
              className="flex items-center text-left focus:outline-none"
            >
              <img
                src={taitonLogoImg}
                alt="TAITON Architectural Hardware"
                className="h-8 w-auto object-contain sm:h-10"
              />
            </button>
          </div>

          {/* Center Zone: BorderBeam Search Bar (visible only from Gallery section onward) */}
          {showHeaderSearch && (
            <div className="order-3 flex w-full justify-center md:order-2 md:min-w-0 md:flex-1 md:px-3">
              <div className="w-full sm:w-80 md:max-w-[320px] lg:w-96 lg:max-w-none">
                <BorderBeam
                  size="md"
                  colorVariant="colorful"
                  strength={1}
                  brightness={2.15}
                  saturation={1.65}
                  glowSize={1.35}
                  theme="dark"
                  borderRadius={24}
                  css={'[data-beam="{id}"]::after, [data-beam="{id}"] [data-beam-bloom] { padding: 2px; }'}
                  style={
                    {
                      '--beam-stroke-opacity': 3.5,
                      '--beam-inner-opacity': 1.5,
                      '--beam-bloom-opacity': 2.5,
                    } as CSSProperties
                  }
                  className="w-full"
                >
                  <div className="flex h-12 w-full items-center gap-3 rounded-full border border-white/10 bg-[#15161A] px-4 shadow-[0_10px_28px_-10px_rgba(12,18,30,0.45)]">
                    <Search className="h-4 w-4 shrink-0 text-[#8F96A3]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search products, categories, or codes..."
                      aria-label="Search products, categories, or codes"
                      className="w-full bg-transparent text-sm text-white placeholder-[#7C828E] focus:outline-none"
                    />
                  </div>
                </BorderBeam>
              </div>
            </div>
          )}

          {/* Right Zone: Two High-Contrast 3D Bevel CTAs */}
          <div className="order-2 flex shrink-0 items-center gap-2.5 md:order-3">
            <button
              type="button"
              onClick={() => onReturnToShowroom(0)}
              className="taiton-btn-3d taiton-btn-3d-blue rounded-b-[14px] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] sm:px-5 sm:text-[11px]"
            >
              3D Showroom
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('spec-desk')}
              className="taiton-btn-3d taiton-btn-3d-gold rounded-b-[14px] px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] sm:px-5 sm:text-[11px]"
            >
              Spec Desk
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          OFF-CANVAS FULL-SCREEN NAVIGATION DRAWER (Light Architectural Palette)
         ===================================================================== */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="TAITON Navigation Drawer"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#FFFFFF]/98 p-6 text-[#172B3A] backdrop-blur-xl sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-4xl items-center justify-between border-b border-[#D5E8F5] pb-5">
            <span className="font-mono text-xs font-medium tracking-[0.3em] text-[#14367D]">
              TAITON // NAVIGATION INDEX
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-10 w-10 items-center justify-center border border-[#D5E8F5] bg-[#EAF6FF] text-[#14367D] transition-colors hover:border-[#87CEEB] hover:bg-[#14367D] hover:text-[#FFFFFF]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mx-auto my-auto w-full max-w-4xl space-y-6">
            <div className="flex items-center gap-3 border border-[#D5E8F5] bg-[#EAF6FF] px-4 py-3">
              <Search className="h-4 w-4 text-[#14367D]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search architectural systems, alloys, or door finishes..."
                className="w-full bg-transparent text-sm text-[#172B3A] placeholder-[#476277] focus:outline-none"
              />
            </div>

            <nav aria-label="Homepage sections" className="divide-y divide-[#D5E8F5] border-y border-[#D5E8F5]">
              {[
                { label: 'Core Hardware Systems', action: () => scrollToSection('core-systems') },
                { label: 'Signature Door Collection', action: () => scrollToSection('door-collection') },
                { label: 'Doors & Pivot Systems', action: () => { setActiveCategory('doors-pivots'); scrollToSection('core-systems'); } },
                { label: 'Anodized Profiles & Wet-Zone Glass', action: () => { setActiveCategory('profiles-glass'); scrollToSection('core-systems'); } },
                { label: 'Acoustic Partition Systems', action: () => { setActiveCategory('partitions'); scrollToSection('core-systems'); } },
                { label: 'Specification & CAD Desk', action: () => scrollToSection('spec-desk') },
                { label: 'Return to 3D Interactive Showroom', action: () => { setMenuOpen(false); onReturnToShowroom(0); } },
              ].map((navItem) => (
                <button
                  key={navItem.label}
                  type="button"
                  onClick={navItem.action}
                  className="flex w-full items-center justify-between py-3.5 text-left font-display text-lg font-normal tracking-[0.06em] text-[#172B3A] transition-colors hover:text-[#14367D] sm:text-2xl"
                >
                  <span>{navItem.label}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#14367D]" />
                </button>
              ))}
            </nav>
          </div>

          <div className="mx-auto flex w-full max-w-4xl items-center justify-between font-mono text-[10px] tracking-[0.24em] text-[#476277]">
            <span>ZÜRICH · MILAN · SINGAPORE</span>
            <span className="text-[#14367D]">SPEC@TAITON-HARDWARE.COM</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          CINEMATIC ARCHITECTURAL HERO BANNER
         ===================================================================== */}
      <section
        ref={heroSectionRef}
        aria-label="TAITON Architectural Showcase Hero"
        className="relative z-10 flex min-h-[540px] w-full items-end overflow-hidden border-b border-[#D5E8F5] bg-[#14367D] lg:min-h-0 lg:aspect-video"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.035 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 will-change-transform"
        >
          <video
            className="h-full w-full object-contain object-center"
            src={`${import.meta.env.BASE_URL}videos/hero-banner.mp4`}
            poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23172B3A'/%3E%3Cstop offset='55%25' stop-color='%2314367D'/%3E%3Cstop offset='100%25' stop-color='%230E224F'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='9' fill='url(%23g)'/%3E%3C/svg%3E"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
          />
        </motion.div>

        {/* Subtle top gradient for transparent header legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36"
          style={{
            background:
              'linear-gradient(to bottom, rgba(23,43,58,0.48) 0%, rgba(23,43,58,0.18) 55%, rgba(23,43,58,0) 100%)',
          }}
        />

        {/* Localized lower-left readability vignette (preserves sunset & white facade) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 18% 88%, rgba(20,54,125,0.62) 0%, rgba(23,43,58,0.28) 55%, rgba(23,43,58,0) 100%)',
          }}
        />

        {/* Subtle bottom edge contrast gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(23,43,58,0.52) 0%, rgba(23,43,58,0.16) 24%, rgba(23,43,58,0) 48%)',
          }}
        />

        {/* Lower-left Editorial Hero Content */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1800px] items-end px-5 pb-10 pt-28 sm:px-8 sm:pb-14 sm:pt-32 lg:pb-16">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="mb-2.5 font-mono text-[10px] font-medium tracking-[0.32em] text-[#87CEEB] sm:text-[11px]">
              TAITON // ARCHITECTURAL HARDWARE
            </div>
            <ScaleYHeading
              tag="h1"
              enabled={heroHeadingRevealed}
              className="font-display text-2xl font-medium uppercase leading-[1.08] tracking-[0.08em] text-[#FFFFFF] drop-shadow-[0_2px_18px_rgba(20,54,125,0.6)] sm:text-4xl lg:text-5xl"
            >
              ENGINEERED FOR MODERN ARCHITECTURE
            </ScaleYHeading>
            <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-[#EAF6FF] drop-shadow-[0_1px_12px_rgba(23,43,58,0.75)] sm:mt-4 sm:text-base">
              Precision architectural hardware. Designed for exceptional spaces.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
              <button
                type="button"
                onClick={() => scrollToSection('gallery-intro')}
                className="taiton-btn-3d taiton-btn-3d-gold rounded-b-[12px] px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] sm:px-6 sm:py-3 sm:text-[11px]"
              >
                EXPLORE COLLECTION
              </button>
              <button
                type="button"
                onClick={() => onReturnToShowroom(0)}
                className="inline-flex items-center gap-2 rounded-b-[12px] border border-[#D5E8F5] bg-[#FFFFFF]/90 px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#14367D] backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#EAF6FF] sm:px-6 sm:py-3 sm:text-[11px]"
              >
                <span>ENTER 3D SHOWROOM</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#14367D]" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Fixed 3D Wave Background Layer (Enters with forward camera push-in on scroll past hero) */}
      <InteractiveWaveSection heroRef={heroSectionRef} />

      {/* =====================================================================
          GALLERY INTRO & FILTER BAR (Layered over fixed 3D wave background)
         ===================================================================== */}
      <main className="relative z-10 mx-auto max-w-[1800px] border-x border-[#D5E8F5]/45 bg-transparent">
        <section ref={galleryIntroRef} id="gallery-intro" className="scroll-mt-24 border-b border-[#D5E8F5]/60 bg-[#FFFFFF]/58 px-5 py-8 backdrop-blur-[2px] sm:px-8 sm:py-11">
          <div className="max-w-3xl">
            <div className="font-mono text-[10px] font-medium tracking-[0.3em] text-[#14367D]">
              ARCHITECTURAL HARDWARE GALLERY // EDITION 2026
            </div>
            <ScaleYHeading
              tag="h2"
              className="mt-2 font-display text-3xl font-normal tracking-[0.06em] text-[#14367D] sm:text-5xl"
            >
              Precision Systems for Contemporary Architecture
            </ScaleYHeading>
          </div>

          {trimmedSearchQuery.length > 0 && (
            <div className="mt-8" aria-live="polite">
              <div className="mb-4 flex items-center justify-between border-b border-[#D5E8F5] pb-2.5 font-mono text-[11px] tracking-[0.2em] text-[#476277]">
                <span>
                  VIDEO SEARCH RESULTS // {matchingVideos.length}{' '}
                  {matchingVideos.length === 1 ? 'MATCH' : 'MATCHES'}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#14367D] transition-colors hover:underline"
                >
                  CLEAR SEARCH
                </button>
              </div>

              {matchingVideos.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {matchingVideos.map((video) => {
                    const isPlaying = playingSearchVideoId === video.id;
                    const categoryDisplayLabel = VIDEO_CATEGORY_GROUP_LABELS[video.category];
                    return (
                      <article
                        key={video.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#303034] bg-[#141416] text-[#F5F5F5] shadow-[0_16px_38px_-16px_rgba(11,11,13,0.45)] transition-colors hover:border-[#C9A66B]/60"
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-[#0B0B0D]">
                          <video
                            ref={(el) => {
                              searchVideoRefs.current[video.id] = el;
                            }}
                            src={video.videoSrc}
                            preload="metadata"
                            muted={!isPlaying}
                            playsInline
                            controls={isPlaying}
                            disablePictureInPicture
                            onLoadedData={(e) => {
                              const el = e.currentTarget;
                              if (!isPlaying && el.duration > 0) {
                                el.currentTime = Math.min(
                                  video.previewTime,
                                  Math.max(0.05, el.duration - 0.15)
                                );
                              }
                            }}
                            onEnded={() => {
                              setPlayingSearchVideoId((curr) =>
                                curr === video.id ? null : curr
                              );
                            }}
                            className="h-full w-full object-cover object-center"
                          />
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#C9A66B]">
                                {categoryDisplayLabel}
                              </span>
                              <span className="truncate font-mono text-[10px] text-[#A3A3A8]">
                                {video.filename}
                              </span>
                            </div>
                            <ScaleYHeading
                              key={`search-${video.id}`}
                              tag="h3"
                              className="mt-1.5 font-display text-base font-medium leading-snug text-[#F5F5F5]"
                            >
                              {video.title}
                            </ScaleYHeading>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A3A3A8]">
                              {video.description}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleSearchVideoPlay(video.id)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#303034] bg-[#1B1B1E] px-3.5 py-1.5 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#C9A66B] hover:text-[#C9A66B]"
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
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#303034] bg-[#141416] px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[#F5F5F5]">No videos found</p>
                </div>
              )}
            </div>
          )}

          {/* Scrolltide-Inspired Expandable Photographic Category Cards (11 Main PDF Categories) */}
          <div
            ref={categoryCardsRef}
            role="tablist"
            aria-label="Product Category Sheets"
            className={
              trimmedSearchQuery.length > 0
                ? 'hidden'
                : 'mt-8 flex flex-col gap-3.5 scroll-mt-28'
            }
          >
            {CATEGORY_SHEET_ROWS.map((rowSheets, rowIdx) => (
              <div
                key={rowIdx}
                className="flex flex-col gap-3 lg:h-[300px] lg:flex-row lg:items-stretch lg:gap-3.5 xl:h-[320px]"
              >
                {rowSheets.map((sheet) => {
                  const isActive = activeSheetId === sheet.id;
                  const selectCard = () => {
                    setActiveSheetId(sheet.id);
                    setActiveCategory(sheet.filterCategory);
                  };

                  return (
                    <div
                      key={sheet.id}
                      ref={(el) => {
                        sheetCardRefs.current[sheet.id] = el;
                      }}
                      role="tab"
                      tabIndex={0}
                      aria-selected={isActive}
                      aria-label={sheet.title}
                      onClick={selectCard}
                      onDoubleClick={() => {
                        if (isActive) handleOpenCategoryVideos(sheet);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectCard();
                        }
                      }}
                      style={{ '--sheet-grow': isActive ? 2.45 : sheet.restGrow } as CSSProperties}
                      className={`group relative flex w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl text-left transition-[height,flex-grow,transform,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14367D] lg:w-auto lg:min-w-0 lg:basis-0 lg:[flex-grow:var(--sheet-grow)] ${
                        isActive
                          ? 'h-[232px] shadow-[0_24px_54px_-18px_rgba(16,28,48,0.48)] ring-1 ring-white/25 lg:h-full'
                          : 'h-[156px] shadow-[0_14px_34px_-18px_rgba(23,43,58,0.28)] ring-1 ring-black/10 hover:-translate-y-0.5 hover:shadow-[0_20px_44px_-18px_rgba(20,54,125,0.38)] lg:h-full'
                      }`}
                    >
                      {/* Full-Bleed Architectural Hardware Photography */}
                      <img
                        src={sheet.image}
                        alt={sheet.title}
                        loading="eager"
                        decoding="async"
                        className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isActive
                            ? 'scale-100 [filter:brightness(0.88)_contrast(1.06)_saturate(0.88)_sepia(0.06)] group-hover:scale-[1.03]'
                            : 'scale-[1.06] [filter:brightness(0.78)_contrast(1.06)_saturate(0.8)_sepia(0.1)] group-hover:scale-[1.11] group-hover:[filter:brightness(0.86)_contrast(1.06)_saturate(0.86)_sepia(0.08)]'
                        }`}
                      />

                      {/* Subtle Muted Top & Bottom Gradient Vignettes for Clean Typography */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/80 transition-opacity duration-500"
                      />
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
                          isActive ? 'bg-black/10 opacity-100' : 'bg-[#120F0C]/20 opacity-100 group-hover:opacity-60'
                        }`}
                      />

                      {/* Top Row: Category Number & Circular Plus/Close Control */}
                      <div className="relative z-10 flex w-full items-center justify-between gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
                        <span className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
                          {sheet.indexCode}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isActive
                              ? 'border-white/55 bg-black/35 text-white'
                              : 'border-white/35 bg-black/25 text-white/90 group-hover:border-white/70 group-hover:bg-black/45'
                          }`}
                        >
                          {isActive ? (
                            <X className="h-3.5 w-3.5 transition-transform duration-500" />
                          ) : (
                            <Plus className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-90" />
                          )}
                        </span>
                      </div>

                      {/* Bottom-Left Category Name (for non-excluded categories) */}
                      <div className="relative z-10 flex w-full items-end justify-between gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
                        {!HIDDEN_CATEGORY_TITLES.has(sheet.title) && (
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-display font-semibold tracking-tight text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                isActive
                                  ? 'text-xl leading-[1.1] lg:text-2xl xl:text-[26px]'
                                  : 'text-base leading-[1.16] lg:text-[17px] xl:text-[19px]'
                              }`}
                            >
                              {sheet.title}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* ===================================================================
            INLINE CATEGORY-WISE BENTO VIDEO GALLERY (Over Continuous 3D Wave)
           =================================================================== */}
        <CategoryVideoGallerySection
          activeCategory={activeCategory}
          activeSheetId={activeSheetId}
          categorySheets={CATEGORY_SHEETS}
          onSelectCategory={setActiveCategory}
        />

        {/* ===================================================================
            INTERACTIVE 3D QUARTO-INSPIRED CATEGORY BOOK EXPERIENCE
           =================================================================== */}
        <TaitonCategoryBook
          session={null}
          onRequestReturnToCategories={() => {
            categoryCardsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
          onDismiss={() => {}}
        />

        {/* Full-Screen Parapet-Inspired Category Video Gallery */}
        <TaitonCategoryVideoGallery
          session={videoGallerySession}
          onCloseComplete={() => setVideoGallerySession(null)}
        />

        {/* ===================================================================
            SECTION I — CORE ARCHITECTURAL SYSTEMS (3-Column Hairline Grid)
           =================================================================== */}
        <section id="core-systems" className="scroll-mt-24 bg-transparent">
          <div className="flex items-center justify-between border-b border-[#D5E8F5]/65 bg-[#EAF6FF]/75 px-5 py-3.5 backdrop-blur-sm sm:px-8">
            <div className="flex items-center gap-2.5 font-mono text-[11px] font-semibold tracking-[0.24em] text-[#14367D]">
              <Layers className="h-3.5 w-3.5 text-[#14367D]" />
              <span>01 // CORE ARCHITECTURAL HARDWARE SYSTEMS</span>
            </div>
            <span className="font-mono text-[10px] font-medium tracking-[0.2em] text-[#476277]">
              {filteredSystems.length} SYSTEMS
            </span>
          </div>

          {filteredSystems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {filteredSystems.map((item) => (
                <ArchitecturalGridCard
                  key={item.id}
                  item={item}
                  onInspect={setActiveModalItem}
                  onInspect3D={(progress) => onReturnToShowroom(progress)}
                />
              ))}
            </div>
          ) : (
            <div className="border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/75 px-6 py-12 text-center font-mono text-xs tracking-[0.2em] text-[#476277] backdrop-blur-sm">
              NO CORE SYSTEMS MATCH "{searchQuery}"
            </div>
          )}
        </section>

        {/* ===================================================================
            SECTION II — SIGNATURE DOOR COLLECTION (From Scene 07 Gallery)
           =================================================================== */}
        <section id="door-collection" className="scroll-mt-24 bg-transparent">
          <div className="flex items-center justify-between border-b border-[#D5E8F5]/65 bg-[#EAF6FF]/75 px-5 py-3.5 backdrop-blur-sm sm:px-8">
            <div className="flex items-center gap-2.5 font-mono text-[11px] font-semibold tracking-[0.24em] text-[#14367D]">
              <Compass className="h-3.5 w-3.5 text-[#14367D]" />
              <span>02 // SIGNATURE ARCHITECTURAL DOOR COLLECTION</span>
            </div>
            <span className="font-mono text-[10px] font-medium tracking-[0.2em] text-[#476277]">
              {filteredDoors.length} EDITIONS
            </span>
          </div>

          {filteredDoors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {filteredDoors.map((item) => (
                <ArchitecturalGridCard
                  key={item.id}
                  item={item}
                  onInspect={setActiveModalItem}
                  onInspect3D={(progress) => onReturnToShowroom(progress)}
                />
              ))}
            </div>
          ) : (
            <div className="border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/75 px-6 py-12 text-center font-mono text-xs tracking-[0.2em] text-[#476277] backdrop-blur-sm">
              NO DOOR MODELS MATCH "{searchQuery}"
            </div>
          )}
        </section>

        {/* ===================================================================
            SECTION III — ENGINEERING BENCHMARKS & SPECIFICATION DESK
           =================================================================== */}
        <section id="spec-desk" className="grid scroll-mt-24 grid-cols-1 border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/58 backdrop-blur-[2px] lg:grid-cols-12">
          <div className="border-b border-[#D5E8F5] p-6 sm:p-10 lg:col-span-7 lg:border-b-0 lg:border-r">
            <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#14367D]">
              03 // ARCHITECTURAL ENGINEERING STANDARDS
            </span>
            <ScaleYHeading
              tag="h2"
              className="mt-2 font-display text-2xl font-normal tracking-[0.05em] text-[#14367D] sm:text-3xl"
            >
              Engineered for Spatial Continuity & Generational Endurance
            </ScaleYHeading>
            <p className="mt-3 max-w-2xl text-sm font-normal leading-relaxed text-[#476277]">
              Every TAITON profile, concealed hinge barrel, and marine-grade stainless pivot carriage
              undergoes lifecycle fatigue testing and CNC dimensional inspection before leaving our
              finishing line.
            </p>

            <div className="mt-7 grid grid-cols-2 border border-[#D5E8F5] bg-[#EAF6FF] sm:grid-cols-4">
              {[
                { val: '±0.05', unit: 'MM CNC TOLERANCE' },
                { val: '316L', unit: 'MARINE STAINLESS' },
                { val: '100K', unit: 'CYCLE CERTIFIED' },
                { val: 'STC 44', unit: 'ACOUSTIC RATING' },
              ].map((stat, idx) => (
                <div
                  key={stat.unit}
                  className={`p-4 ${idx < 3 ? 'border-b border-[#D5E8F5] sm:border-b-0 sm:border-r' : ''}`}
                >
                  <div className="font-display text-2xl font-semibold text-[#14367D]">{stat.val}</div>
                  <div className="mt-1 font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                    {stat.unit}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#EAF6FF]/65 p-6 backdrop-blur-sm sm:p-10 lg:col-span-5">
            <div className="font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
              DIRECT SPECIFICATION REQUEST
            </div>
            <ScaleYHeading
              tag="h3"
              className="mt-1.5 font-display text-xl font-medium text-[#172B3A]"
            >
              Request CAD / BIM Files & Finish Samples
            </ScaleYHeading>

            {inquirySubmitted ? (
              <div className="mt-5 flex items-start gap-3 border border-[#D5E8F5] bg-[#FFFFFF] p-5 text-xs text-[#172B3A]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#14367D]" />
                <div>
                  <div className="font-semibold text-[#14367D]">Specification Inquiry Logged</div>
                  <p className="mt-1 text-[#476277]">
                    Our architectural specification desk will share DWG/STEP files and anodized finish samples shortly.
                  </p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setInquirySubmitted(true);
                }}
                className="mt-4 space-y-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Architecture Studio / Firm Name"
                  className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  placeholder="Specification Email"
                  className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Systems of interest (e.g. SYS-01 Sliding Folding, DR-03 Honey Teak, T-45 Profiles)"
                  className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                <button
                  type="submit"
                  className="taiton-btn-3d taiton-btn-3d-gold w-full rounded-b-[10px] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em]"
                >
                  Submit Specification Inquiry
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* =====================================================================
          3-COLUMN ARCHITECTURAL FOOTER
         ===================================================================== */}
      <footer className="relative z-10 overflow-hidden border-t border-[#D5E8F5]/60 bg-[#EAF6FF]/50 backdrop-blur-[1px]">
        {/* Decorative sky-blue atmospheric gradient + architectural grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 22%, rgba(135,206,235,0.22), transparent 45%), radial-gradient(circle at 82% 72%, rgba(20,54,125,0.06), transparent 48%), linear-gradient(rgba(213,232,245,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(213,232,245,0.35) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 100% 100%, 64px 64px, 64px 64px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#EAF6FF]/35 via-[#EAF6FF]/45 to-[#FFFFFF]/70"
        />

        <div className="relative z-10 mx-auto grid max-w-[1800px] grid-cols-1 gap-6 px-5 py-14 sm:px-8 lg:grid-cols-3 lg:py-20">
          {/* Column 1: Sticky Brand, Studios & Social Icons */}
          <div className="flex flex-col justify-between gap-4 lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center gap-3">
              <svg width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <polygon
                  points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                  stroke="#14367D"
                  strokeWidth="2.0"
                />
                <path d="M14 17H34M24 17V34" stroke="#172B3A" strokeWidth="2.1" />
              </svg>
              <div>
                <span className="block font-display text-lg font-semibold tracking-[0.28em] text-[#14367D]">
                  TAITON
                </span>
                <span className="font-mono text-[10px] tracking-[0.22em] text-[#476277]">
                  ARCHITECTURAL HARDWARE
                </span>
              </div>
            </div>

            <div className="space-y-1 font-sans text-sm font-normal text-[#476277]">
              <div>Zürich · Milan · Singapore</div>
              <div className="font-medium text-[#172B3A]">spec@taiton-hardware.com</div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {['BIM', 'CAD', '3D', 'PDF'].map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => scrollToSection('spec-desk')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF] font-mono text-[9px] font-semibold tracking-[0.08em] text-[#14367D] transition-colors hover:border-[#14367D] hover:bg-[#14367D] hover:text-[#FFFFFF]"
                >
                  {badge}
                </button>
              ))}
            </div>
          </div>

          {/* Column 2: Highlight Card 1 */}
          <button
            type="button"
            onClick={() => scrollToSection('spec-desk')}
            className="group rounded-[9px] border border-[#D5E8F5] bg-[#FFFFFF]/90 p-7 text-left shadow-[0_12px_28px_-14px_rgba(20,54,125,0.12)] transition-all duration-300 hover:border-[#87CEEB] hover:bg-[#FFFFFF]"
          >
            <ScaleYHeading
              tag="h4"
              className="font-display text-2xl font-normal tracking-[0.04em] text-[#14367D]"
            >
              Architects & Specifiers
            </ScaleYHeading>
            <p className="mt-3 text-sm font-normal leading-relaxed text-[#476277]">
              Access multi-chamber profile tolerances, PVD brushed finish kits, acoustic isolation
              ratings, and direct engineering consultation for residential and commercial towers.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#14367D]">
              OPEN SPECIFICATION DESK
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>

          {/* Column 3: Highlight Card 2 */}
          <button
            type="button"
            onClick={() => onReturnToShowroom(0)}
            className="group rounded-[9px] border border-[#D5E8F5] bg-[#FFFFFF]/90 p-7 text-left shadow-[0_12px_28px_-14px_rgba(20,54,125,0.12)] transition-all duration-300 hover:border-[#87CEEB] hover:bg-[#FFFFFF]"
          >
            <ScaleYHeading
              tag="h4"
              className="font-display text-2xl font-normal tracking-[0.04em] text-[#14367D]"
            >
              3D Spatial Showroom
            </ScaleYHeading>
            <p className="mt-3 text-sm font-normal leading-relaxed text-[#476277]">
              Return to the 7-scene WebGL architectural walkthrough to inspect anodized extrusions,
              frameless hydro-glass pivots, and the five-door portal sequence in real-time 3D.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#14367D]">
              ENTER 3D SHOWROOM
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>

        <div className="relative z-10 border-t border-[#D5E8F5]/65 bg-[#FFFFFF]/75 px-4 py-4 text-center font-mono text-[11px] tracking-[0.14em] text-[#476277] backdrop-blur-sm">
          © 2026 TAITON Architectural Hardware · Precision Extrusions · Marine 316L Hardware · BIM & CAD Specification
        </div>
      </footer>

      {/* =====================================================================
          SYSTEM SPECIFICATION MODAL (Opened by '+' tile or visual frame)
         ===================================================================== */}
      {activeModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeModalItem.name} Specification`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/45 p-4 backdrop-blur-md"
          onClick={() => setActiveModalItem(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#D5E8F5] bg-[#FFFFFF] p-6 text-[#172B3A] shadow-[0_24px_60px_-14px_rgba(20,54,125,0.28)] sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#D5E8F5] pb-4">
              <div>
                <span className="font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
                  {activeModalItem.code} // {activeModalItem.categoryLabel.toUpperCase()}
                </span>
                <ScaleYHeading
                  key={activeModalItem.id}
                  tag="h3"
                  className="mt-1 font-display text-2xl font-medium text-[#14367D]"
                >
                  {activeModalItem.name}
                </ScaleYHeading>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalItem(null)}
                aria-label="Close specification modal"
                className="border border-[#D5E8F5] bg-[#EAF6FF] p-1.5 text-[#14367D] transition-colors hover:border-[#87CEEB] hover:bg-[#14367D] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 border border-[#D5E8F5] bg-[#EAF6FF] p-2">
              <div className="aspect-video w-full overflow-hidden">
                <HardwareElevationArt item={activeModalItem} />
              </div>
            </div>

            <p className="mt-5 text-sm font-normal leading-relaxed text-[#476277]">
              {activeModalItem.summary}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 border border-[#D5E8F5] bg-[#EAF6FF] p-4 text-xs sm:grid-cols-2">
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">ALLOY / SUBSTRATE</div>
                <div className="mt-1 font-medium text-[#172B3A]">{activeModalItem.alloy}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">FINISH</div>
                <div className="mt-1 font-medium text-[#172B3A]">{activeModalItem.finish}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">GLAZING / CORE</div>
                <div className="mt-1 font-medium text-[#172B3A]">{activeModalItem.glazingOrCore}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">PERFORMANCE RATING</div>
                <div className="mt-1 font-semibold text-[#14367D]">{activeModalItem.rating}</div>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-xs text-[#172B3A]">
              {activeModalItem.highlights.map((hl) => (
                <li key={hl} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#14367D]" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  const progress = activeModalItem.sceneJumpProgress;
                  setActiveModalItem(null);
                  onReturnToShowroom(progress);
                }}
                className="taiton-btn-3d taiton-btn-3d-blue flex-1 rounded-b-[10px] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em]"
              >
                Inspect in 3D Showroom
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModalItem(null);
                  scrollToSection('spec-desk');
                }}
                className="taiton-btn-3d taiton-btn-3d-gold flex-1 rounded-b-[10px] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em]"
              >
                Request CAD & BIM Pack
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
