import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import heroArchitectureImg from '../assets/hero-architecture.webp';
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Layers,
  Menu,
  Plus,
  Search,
  Sparkles,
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

const CATEGORY_TABS: Array<{ id: HomepageCategory; label: string }> = [
  { id: 'all', label: 'ALL SYSTEMS' },
  { id: 'doors-pivots', label: 'DOORS & PIVOTS' },
  { id: 'profiles-glass', label: 'PROFILES & GLASS' },
  { id: 'partitions', label: 'PARTITIONS' },
];

/**
 * Technical architectural elevation & cutaway preview rendered inside each 16:9 card frame.
 */
function HardwareElevationArt({ item }: { item: HomepageHardwareItem }) {
  const accent = item.accentTone === 'gold' ? '#C6A46A' : '#347EAE';

  switch (item.visualType) {
    case 'sliding-folding':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`bg-${item.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14181E" />
              <stop offset="100%" stopColor="#07080A" />
            </linearGradient>
          </defs>
          <rect width="480" height="270" fill={`url(#bg-${item.id})`} />
          <line x1="48" y1="42" x2="432" y2="42" stroke="#AEB8C2" strokeWidth="3" strokeOpacity="0.65" />
          <line x1="48" y1="226" x2="432" y2="226" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.16" />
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
                fill="rgba(174,184,194,0.08)"
                stroke="#AEB8C2"
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <rect
                x={leaf.x + 8}
                y="56"
                width={leaf.w - 16}
                height="158"
                fill="rgba(52,126,174,0.12)"
                stroke="#FFFFFF"
                strokeWidth="0.7"
                strokeOpacity="0.22"
              />
              <circle cx={leaf.x + leaf.w / 2} cy="42" r="4.5" fill={accent} />
            </g>
          ))}
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            TOP-HUNG BI-FOLD · 160 KG / LEAF
          </text>
        </svg>
      );

    case 'shower-enclosure':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <ellipse cx="240" cy="222" rx="145" ry="18" fill="none" stroke="#FFFFFF" strokeOpacity="0.14" />
          {/* Frameless glass enclosure panels */}
          <rect x="135" y="42" width="120" height="178" fill="rgba(203,224,235,0.08)" stroke="#AEB8C2" strokeOpacity="0.55" />
          <rect x="255" y="42" width="90" height="178" fill="rgba(52,126,174,0.12)" stroke="#347EAE" strokeOpacity="0.7" />
          {/* Marine 316L pivot hinges */}
          <rect x="250" y="72" width="12" height="20" fill="#C6A46A" />
          <rect x="250" y="172" width="12" height="20" fill="#C6A46A" />
          {/* Vertical pull handle */}
          <line x1="286" y1="102" x2="286" y2="164" stroke="#F4F1EB" strokeWidth="3" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            10 MM LOW-IRON · 316L PIVOT
          </text>
        </svg>
      );

    case 'office-partition':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#080A0D" />
          <rect x="64" y="38" width="352" height="186" fill="none" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2" />
          <rect x="76" y="48" width="102" height="166" fill="rgba(174,184,194,0.06)" stroke="#AEB8C2" strokeOpacity="0.3" />
          <rect x="184" y="48" width="112" height="166" fill="rgba(198,164,106,0.08)" stroke={accent} strokeOpacity="0.85" />
          <rect x="302" y="48" width="102" height="166" fill="rgba(174,184,194,0.06)" stroke="#AEB8C2" strokeOpacity="0.3" />
          <line x1="64" y1="92" x2="416" y2="92" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.5" />
          <line x1="204" y1="120" x2="204" y2="168" stroke="#F4F1EB" strokeWidth="2.5" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            28 MM SIGHTLINE · STC 44 ACOUSTIC
          </text>
        </svg>
      );

    case 'pt-door':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <rect x="150" y="30" width="180" height="196" fill="none" stroke="#AEB8C2" strokeOpacity="0.45" strokeWidth="2" />
          <rect x="164" y="36" width="152" height="186" fill="rgba(198,164,106,0.08)" stroke="#FFFFFF" strokeOpacity="0.2" />
          {/* Integrated 2700K LED vertical channel */}
          <line x1="176" y1="42" x2="176" y2="216" stroke="#FFE1A8" strokeWidth="3" />
          <line x1="176" y1="42" x2="176" y2="216" stroke="#C6A46A" strokeWidth="9" strokeOpacity="0.22" />
          {/* Pivot top & bottom axis */}
          <line x1="298" y1="22" x2="298" y2="232" stroke="#347EAE" strokeDasharray="4 4" strokeOpacity="0.7" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            3,200 MM SPAN · CONCEALED PIVOT
          </text>
        </svg>
      );

    case 'wardrobe-profile':
    case 't45-extrusion':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#080A0D" />
          {/* Multi-chamber anodized extrusion cross-section */}
          <g transform="translate(150, 48)">
            <rect x="0" y="0" width="180" height="152" fill="none" stroke={accent} strokeWidth="2" />
            <rect x="14" y="14" width="66" height="52" fill="rgba(255,255,255,0.04)" stroke="#AEB8C2" strokeOpacity="0.5" />
            <rect x="100" y="14" width="66" height="52" fill="rgba(255,255,255,0.04)" stroke="#AEB8C2" strokeOpacity="0.5" />
            <rect x="14" y="84" width="152" height="52" fill="rgba(52,126,174,0.12)" stroke="#347EAE" strokeOpacity="0.6" />
            <rect x="74" y="66" width="32" height="18" fill="#C6A46A" fillOpacity="0.65" />
          </g>
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            EN AW-6060 T66 · ±0.05 MM TOLERANCE
          </text>
        </svg>
      );

    case 'door-ash':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <rect x="184" y="28" width="112" height="198" fill="#8C8074" stroke="#B5A89C" strokeWidth="4" />
          <rect x="218" y="46" width="44" height="44" fill="#CBE0EB" fillOpacity="0.4" stroke="#F3F5F7" strokeWidth="3" />
          {[132, 144, 156, 168, 180, 192].map((y) => (
            <line key={y} x1="216" y1={y} x2="264" y2={y} stroke="#F3F5F7" strokeWidth="3" />
          ))}
          <rect x="196" y="122" width="18" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            ASH-TAUPE TIMBER · VISION & LOUVER
          </text>
        </svg>
      );

    case 'door-white':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <rect x="184" y="26" width="112" height="200" fill="#E8ECEF" stroke="#F4F1EB" strokeWidth="4" />
          <line x1="212" y1="36" x2="212" y2="122" stroke="#15191E" strokeWidth="3" />
          <line x1="212" y1="142" x2="212" y2="216" stroke="#15191E" strokeWidth="3" />
          <rect x="196" y="124" width="18" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            SATIN PURE WHITE · LINEAR INLAY
          </text>
        </svg>
      );

    case 'door-teak':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <ellipse cx="240" cy="128" rx="115" ry="96" fill="rgba(213,122,40,0.16)" />
          <rect x="180" y="24" width="120" height="204" fill="#C97124" stroke="#A65514" strokeWidth="5" />
          <line x1="218" y1="120" x2="294" y2="120" stroke="#14171C" strokeWidth="3" />
          <line x1="218" y1="130" x2="294" y2="130" stroke="#14171C" strokeWidth="3" />
          <line x1="218" y1="140" x2="294" y2="140" stroke="#14171C" strokeWidth="3" />
          <rect x="192" y="126" width="20" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#C6A46A" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            SCENE 07 PORTAL · HONEY TEAK HERO
          </text>
        </svg>
      );

    case 'door-beige':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#090B0E" />
          <rect x="184" y="26" width="112" height="200" fill="#CFC6BC" stroke="#DED8D0" strokeWidth="4" />
          <line x1="188" y1="158" x2="292" y2="158" stroke="#15191E" strokeWidth="2.5" />
          <line x1="268" y1="30" x2="268" y2="222" stroke="#15191E" strokeWidth="2.5" />
          <rect x="196" y="124" width="18" height="4" fill="#14171C" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
            WARM BEIGE SATIN · CROSS GROOVE
          </text>
        </svg>
      );

    case 'door-obsidian':
      return (
        <svg viewBox="0 0 480 270" className="h-full w-full" aria-hidden="true">
          <rect width="480" height="270" fill="#080A0D" />
          <rect x="184" y="28" width="112" height="198" fill="#22262C" stroke="#363D46" strokeWidth="4" />
          <rect x="225" y="48" width="30" height="156" fill="rgba(203,224,235,0.22)" stroke="#14171C" strokeWidth="3" />
          <rect x="196" y="124" width="18" height="4" fill="#C6A46A" />
          <text x="52" y="250" fill="#AEB6BF" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="3">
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
      ? 'bg-[#C6A46A] text-[#030303] hover:bg-[#D8BA84]'
      : 'bg-[#347EAE] text-[#FFFFFF] hover:bg-[#4390C4]';

  return (
    <article className="group flex flex-col border-b border-r border-white/[0.09] bg-[#030303] p-5 sm:p-7">
      {/* 1. Standalone Bordered Title Box */}
      <div className="mb-3 flex items-center justify-between border border-white/[0.09] bg-[#060709] px-4 py-2.5">
        <div>
          <span className="block font-mono text-[10px] tracking-[0.26em] text-[#C6A46A]">
            {item.code}
          </span>
          <h3 className="mt-0.5 font-display text-lg font-medium tracking-[0.04em] text-[#F4F1EB] sm:text-xl">
            {item.name}
          </h3>
        </div>
        <span className="hidden font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF] sm:inline">
          {item.categoryLabel.split(' ')[0].toUpperCase()}
        </span>
      </div>

      {/* 2. Standalone Bordered 16:9 Primary Visual Frame */}
      <div className="border border-white/[0.09] bg-[#050608] p-2">
        <button
          type="button"
          onClick={() => onInspect(item)}
          className="relative block aspect-video w-full overflow-hidden text-left focus:outline-none"
          aria-label={`Inspect ${item.name} specification`}
        >
          <div className="h-full w-full transition-transform duration-1000 ease-out group-hover:scale-105">
            <HardwareElevationArt item={item} />
          </div>
          <span className="pointer-events-none absolute right-2.5 top-2.5 border border-white/15 bg-[#030303]/85 px-2 py-0.5 font-mono text-[9px] tracking-[0.2em] text-[#F4F1EB] backdrop-blur-sm">
            CAD // PBR
          </span>
        </button>
      </div>

      {/* 3 & 4. Overlapping 70% Secondary Spec Frame + Floating '+' Action Tile */}
      <div className="mt-3 flex flex-col gap-3 md:mt-0 md:flex-row md:items-end md:justify-between">
        <div className="relative z-10 border border-white/[0.11] bg-[#0A0C0F] p-3.5 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.85)] md:-mt-11 md:ml-2 md:w-[74%]">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
            <span className="truncate font-mono text-[10px] font-medium tracking-[0.16em] text-[#F4F1EB]">
              {item.alloy}
            </span>
            <button
              type="button"
              onClick={() => onInspect3D(item.sceneJumpProgress)}
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] tracking-[0.18em] text-[#C6A46A] transition-colors hover:text-[#F4F1EB]"
            >
              <span>3D</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="block font-mono text-[8px] tracking-[0.22em] text-[#AEB6BF]">FINISH</span>
              <span className="line-clamp-1 font-light text-[#E2E2E2]">{item.finish}</span>
            </div>
            <div>
              <span className="block font-mono text-[8px] tracking-[0.22em] text-[#AEB6BF]">RATING</span>
              <span className="line-clamp-1 font-medium text-[#C6A46A]">{item.rating}</span>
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
  const [searchQuery, setSearchQuery] = useState('');
  const [activeModalItem, setActiveModalItem] = useState<HomepageHardwareItem | null>(null);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      setHeaderScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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
    const catMatch = activeCategory === 'all' || item.filterCategory === activeCategory;
    if (!catMatch) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.alloy.toLowerCase().includes(q) ||
      item.finish.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q)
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

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#030303] text-[#F4F1EB] selection:bg-[#C6A46A]/30 selection:text-[#FFFFFF]">
      {/* =====================================================================
          3-ZONE UTILITY HEADER (Transparent over Hero, Solid Backdrop on Scroll)
         ===================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-30 transition-all duration-300 ${
          headerScrolled
            ? 'border-b border-white/[0.09] bg-[#030303]/92 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.75)] backdrop-blur-md'
            : 'border-b border-white/[0.08] bg-gradient-to-b from-[#030303]/68 via-[#030303]/34 to-transparent backdrop-blur-[2px]'
        }`}
      >
        <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-3 px-4 py-2.5 sm:px-7">
          {/* Left Zone: Oversized Menu Trigger + Brand Mark */}
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`flex h-11 w-11 items-center justify-center border border-white/[0.14] text-[#F4F1EB] transition-colors hover:border-[#C6A46A] hover:text-[#C6A46A] ${
                headerScrolled ? 'bg-[#08090B]' : 'bg-[#08090B]/55 backdrop-blur-sm'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-3 text-left focus:outline-none"
            >
              <svg width="28" height="28" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <polygon
                  points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                  stroke="#C6A46A"
                  strokeWidth="1.9"
                />
                <path d="M14 17H34M24 17V34" stroke="#F4F1EB" strokeWidth="2.1" />
              </svg>
              <div>
                <span className="block font-display text-sm font-semibold tracking-[0.34em] text-[#FFFFFF]">
                  TAITON
                </span>
                <span className="hidden font-mono text-[9px] tracking-[0.24em] text-[#D2D6DC] sm:block">
                  ARCHITECTURAL HARDWARE
                </span>
              </div>
            </button>
          </div>

          {/* Center Zone: Specification Bulletin Strip (desktop inline) */}
          <div className="hidden flex-1 justify-center px-4 lg:flex">
            <div
              className={`flex items-center gap-3 border border-white/[0.12] px-5 py-2 font-mono text-[10px] tracking-[0.22em] text-[#E2E2E2] transition-colors ${
                headerScrolled ? 'bg-[#090B0E]' : 'bg-[#090B0E]/60 backdrop-blur-md'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#C6A46A]" />
              <span>SERIES T-45 / T-80</span>
              <span className="text-white/25">·</span>
              <span className="text-[#CBD2DA]">±0.05 MM CNC TOLERANCE</span>
              <span className="text-white/25">·</span>
              <span className="text-[#C6A46A]">316L MARINE STEEL</span>
            </div>
          </div>

          {/* Right Zone: Two High-Contrast 3D Bevel CTAs */}
          <div className="flex items-center gap-2.5">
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

        {/* Mobile / Tablet Responsive Bulletin Strip */}
        <div
          className={`flex items-center justify-center gap-2 border-t border-white/[0.09] px-4 py-1.5 font-mono text-[9px] tracking-[0.2em] text-[#CBD2DA] lg:hidden ${
            headerScrolled ? 'bg-[#08090C]' : 'bg-[#08090C]/55 backdrop-blur-md'
          }`}
        >
          <span className="text-[#C6A46A]">SERIES T-45 / T-80</span>
          <span className="text-white/25">·</span>
          <span>±0.05 MM CNC TOLERANCE</span>
        </div>
      </header>

      {/* =====================================================================
          OFF-CANVAS FULL-SCREEN NAVIGATION DRAWER (High-contrast dark mode)
         ===================================================================== */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="TAITON Navigation Drawer"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#030303]/98 p-6 backdrop-blur-xl sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-4xl items-center justify-between border-b border-white/[0.12] pb-5">
            <span className="font-mono text-xs tracking-[0.3em] text-[#C6A46A]">
              TAITON // NAVIGATION INDEX
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-10 w-10 items-center justify-center border border-white/[0.15] text-[#F4F1EB] transition-colors hover:border-[#C6A46A] hover:text-[#C6A46A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mx-auto my-auto w-full max-w-4xl space-y-6">
            <div className="flex items-center gap-3 border border-white/[0.14] bg-[#0A0C0F] px-4 py-3">
              <Search className="h-4 w-4 text-[#C6A46A]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search architectural systems, alloys, or door finishes..."
                className="w-full bg-transparent text-sm text-[#F4F1EB] placeholder-[#A8ABB4] focus:outline-none"
              />
            </div>

            <nav aria-label="Homepage sections" className="divide-y divide-white/[0.1] border-y border-white/[0.1]">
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
                  className="flex w-full items-center justify-between py-3.5 text-left font-display text-lg font-light tracking-[0.06em] text-[#F4F1EB] transition-colors hover:text-[#C6A46A] sm:text-2xl"
                >
                  <span>{navItem.label}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#A8ABB4]" />
                </button>
              ))}
            </nav>
          </div>

          <div className="mx-auto flex w-full max-w-4xl items-center justify-between font-mono text-[10px] tracking-[0.24em] text-[#A8ABB4]">
            <span>ZÜRICH · MILAN · SINGAPORE</span>
            <span>SPEC@TAITON-HARDWARE.COM</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          CINEMATIC ARCHITECTURAL HERO BANNER
         ===================================================================== */}
      <section
        aria-label="TAITON Architectural Showcase Hero"
        className="relative h-[78vh] max-h-[960px] min-h-[540px] w-full overflow-hidden border-b border-white/[0.09] bg-[#030303] sm:h-[84vh] lg:h-[88vh] lg:min-h-[660px]"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.035 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 will-change-transform"
          style={{
            backgroundImage: `url(${heroArchitectureImg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
          }}
        />

        {/* Subtle top gradient for transparent header legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36"
          style={{
            background:
              'linear-gradient(to bottom, rgba(3,3,3,0.58) 0%, rgba(3,3,3,0.22) 55%, rgba(3,3,3,0) 100%)',
          }}
        />

        {/* Localized lower-left readability vignette (preserves sunset & white facade) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 18% 88%, rgba(3,3,3,0.62) 0%, rgba(3,3,3,0.24) 55%, rgba(3,3,3,0) 100%)',
          }}
        />

        {/* Smooth bottom transition into the dark architectural gallery */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, #030303 0%, rgba(3,3,3,0.68) 12%, rgba(3,3,3,0.2) 32%, rgba(3,3,3,0) 54%)',
          }}
        />

        {/* Lower-left Editorial Hero Content */}
        <div className="relative z-10 mx-auto flex h-full max-w-[1800px] items-end px-5 pb-10 pt-28 sm:px-8 sm:pb-14 sm:pt-32 lg:pb-16">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="mb-2.5 font-mono text-[10px] tracking-[0.32em] text-[#C6A46A] sm:text-[11px]">
              TAITON // ARCHITECTURAL HARDWARE
            </div>
            <h1 className="font-display text-2xl font-medium uppercase leading-[1.08] tracking-[0.08em] text-[#FFFFFF] drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)] sm:text-4xl lg:text-5xl">
              ENGINEERED FOR MODERN ARCHITECTURE
            </h1>
            <p className="mt-3 max-w-xl text-sm font-light leading-relaxed text-[#F4F1EB]/90 drop-shadow-[0_1px_12px_rgba(0,0,0,0.75)] sm:mt-4 sm:text-base">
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
                className="inline-flex items-center gap-2 rounded-b-[12px] border border-white/30 bg-[#030303]/60 px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F4F1EB] backdrop-blur-md transition-all duration-200 hover:border-[#347EAE] hover:bg-[#347EAE]/25 hover:text-[#FFFFFF] sm:px-6 sm:py-3 sm:text-[11px]"
              >
                <span>ENTER 3D SHOWROOM</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#6CB3E2]" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          GALLERY INTRO & FILTER BAR (Direct entry into hardware grid)
         ===================================================================== */}
      <main className="mx-auto max-w-[1800px] border-x border-white/[0.09]">
        <section id="gallery-intro" className="scroll-mt-24 border-b border-white/[0.09] px-5 py-8 sm:px-8 sm:py-11">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="font-mono text-[10px] tracking-[0.3em] text-[#C6A46A]">
                ARCHITECTURAL HARDWARE GALLERY // EDITION 2026
              </div>
              <h2 className="mt-2 font-display text-3xl font-light tracking-[0.06em] text-[#FFFFFF] sm:text-5xl">
                Precision Systems for Contemporary Architecture
              </h2>
              <p className="mt-3 text-sm font-light leading-relaxed text-[#A8ABB4] sm:text-base">
                Anodized aluminium extrusions, frameless marine-steel pivot enclosures, acoustic partitions,
                and architectural door assemblies engineered to ±0.05 mm tolerance.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:items-end">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_TABS.map((tab) => {
                  const active = activeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveCategory(tab.id)}
                      className={`border px-3 py-1.5 font-mono text-[10px] tracking-[0.2em] transition-colors ${
                        active
                          ? 'border-[#C6A46A] bg-[#C6A46A] text-[#030303] font-semibold'
                          : 'border-white/[0.11] bg-[#08090B] text-[#AEB6BF] hover:border-white/30 hover:text-[#FFFFFF]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex w-full items-center gap-2 border border-white/[0.11] bg-[#08090B] px-3 py-1.5 sm:w-72">
                <Search className="h-3.5 w-3.5 text-[#A8ABB4]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by code, alloy, or finish..."
                  className="w-full bg-transparent font-mono text-[11px] text-[#F4F1EB] placeholder-[#A8ABB4]/70 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION I — CORE ARCHITECTURAL SYSTEMS (3-Column Hairline Grid)
           =================================================================== */}
        <section id="core-systems" className="scroll-mt-24">
          <div className="flex items-center justify-between border-b border-white/[0.09] bg-[#060709] px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.24em] text-[#F4F1EB]">
              <Layers className="h-3.5 w-3.5 text-[#C6A46A]" />
              <span>01 // CORE ARCHITECTURAL HARDWARE SYSTEMS</span>
            </div>
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#A8ABB4]">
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
            <div className="border-b border-white/[0.09] px-6 py-12 text-center font-mono text-xs tracking-[0.2em] text-[#A8ABB4]">
              NO CORE SYSTEMS MATCH "{searchQuery}"
            </div>
          )}
        </section>

        {/* ===================================================================
            SECTION II — SIGNATURE DOOR COLLECTION (From Scene 07 Gallery)
           =================================================================== */}
        <section id="door-collection" className="scroll-mt-24">
          <div className="flex items-center justify-between border-b border-white/[0.09] bg-[#060709] px-5 py-3.5 sm:px-8">
            <div className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.24em] text-[#F4F1EB]">
              <Compass className="h-3.5 w-3.5 text-[#347EAE]" />
              <span>02 // SIGNATURE ARCHITECTURAL DOOR COLLECTION</span>
            </div>
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#A8ABB4]">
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
            <div className="border-b border-white/[0.09] px-6 py-12 text-center font-mono text-xs tracking-[0.2em] text-[#A8ABB4]">
              NO DOOR MODELS MATCH "{searchQuery}"
            </div>
          )}
        </section>

        {/* ===================================================================
            SECTION III — ENGINEERING BENCHMARKS & SPECIFICATION DESK
           =================================================================== */}
        <section id="spec-desk" className="grid scroll-mt-24 grid-cols-1 border-b border-white/[0.09] lg:grid-cols-12">
          <div className="border-b border-white/[0.09] p-6 sm:p-10 lg:col-span-7 lg:border-b-0 lg:border-r">
            <span className="font-mono text-[10px] tracking-[0.28em] text-[#C6A46A]">
              03 // ARCHITECTURAL ENGINEERING STANDARDS
            </span>
            <h2 className="mt-2 font-display text-2xl font-light tracking-[0.05em] text-[#FFFFFF] sm:text-3xl">
              Engineered for Spatial Continuity & Generational Endurance
            </h2>
            <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-[#A8ABB4]">
              Every TAITON profile, concealed hinge barrel, and marine-grade stainless pivot carriage
              undergoes lifecycle fatigue testing and CNC dimensional inspection before leaving our
              finishing line.
            </p>

            <div className="mt-7 grid grid-cols-2 border border-white/[0.09] sm:grid-cols-4">
              {[
                { val: '±0.05', unit: 'MM CNC TOLERANCE' },
                { val: '316L', unit: 'MARINE STAINLESS' },
                { val: '100K', unit: 'CYCLE CERTIFIED' },
                { val: 'STC 44', unit: 'ACOUSTIC RATING' },
              ].map((stat, idx) => (
                <div
                  key={stat.unit}
                  className={`p-4 ${idx < 3 ? 'border-b border-white/[0.09] sm:border-b-0 sm:border-r' : ''}`}
                >
                  <div className="font-display text-2xl font-medium text-[#C6A46A]">{stat.val}</div>
                  <div className="mt-1 font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF]">
                    {stat.unit}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-10 lg:col-span-5">
            <div className="font-mono text-[10px] tracking-[0.26em] text-[#347EAE]">
              DIRECT SPECIFICATION REQUEST
            </div>
            <h3 className="mt-1.5 font-display text-xl font-medium text-[#F4F1EB]">
              Request CAD / BIM Files & Finish Samples
            </h3>

            {inquirySubmitted ? (
              <div className="mt-5 flex items-start gap-3 border border-[#C6A46A]/50 bg-[#0A0C0F] p-5 text-xs text-[#F4F1EB]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C6A46A]" />
                <div>
                  <div className="font-medium">Specification Inquiry Logged</div>
                  <p className="mt-1 text-[#AEB6BF]">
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
                  className="w-full border border-white/[0.12] bg-[#090B0E] px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#A8ABB4]/70 focus:border-[#C6A46A] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  placeholder="Specification Email"
                  className="w-full border border-white/[0.12] bg-[#090B0E] px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#A8ABB4]/70 focus:border-[#C6A46A] focus:outline-none"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Systems of interest (e.g. SYS-01 Sliding Folding, DR-03 Honey Teak, T-45 Profiles)"
                  className="w-full border border-white/[0.12] bg-[#090B0E] px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#A8ABB4]/70 focus:border-[#C6A46A] focus:outline-none"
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
          3-COLUMN SCRIMMED FOOTER (Adapted from AIShotStudio's footer pattern)
         ===================================================================== */}
      <footer className="relative overflow-hidden border-t border-white/[0.09] bg-[#030303]">
        {/* Atmospheric architectural gradient + grid backdrop under 88% dark scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(198,164,106,0.16), transparent 45%), radial-gradient(circle at 80% 70%, rgba(52,126,174,0.18), transparent 48%), linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 100% 100%, 64px 64px, 64px 64px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030303]/85 via-[#030303]/88 to-[#030303]"
        />

        <div className="relative z-10 mx-auto grid max-w-[1800px] grid-cols-1 gap-6 px-5 py-14 sm:px-8 lg:grid-cols-3 lg:py-20">
          {/* Column 1: Sticky Brand, Studios & Social Icons */}
          <div className="flex flex-col justify-between gap-4 lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center gap-3">
              <svg width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <polygon
                  points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                  stroke="#C6A46A"
                  strokeWidth="1.9"
                />
                <path d="M14 17H34M24 17V34" stroke="#F4F1EB" strokeWidth="2.1" />
              </svg>
              <div>
                <span className="block font-display text-lg font-semibold tracking-[0.28em] text-[#FFFFFF]">
                  TAITON
                </span>
                <span className="font-mono text-[10px] tracking-[0.22em] text-[#A8ABB4]">
                  ARCHITECTURAL HARDWARE
                </span>
              </div>
            </div>

            <div className="space-y-1 font-sans text-sm font-light text-[#A8ABB4]">
              <div>Zürich · Milan · Singapore</div>
              <div className="text-[#F4F1EB]">spec@taiton-hardware.com</div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {['BIM', 'CAD', '3D', 'PDF'].map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => scrollToSection('spec-desk')}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 font-mono text-[9px] font-medium tracking-[0.08em] text-[#A8ABB4] transition-colors hover:bg-white/35 hover:text-[#FFFFFF]"
                >
                  {badge}
                </button>
              ))}
            </div>
          </div>

          {/* Column 2: Translucent Highlight Card 1 */}
          <button
            type="button"
            onClick={() => scrollToSection('spec-desk')}
            className="group rounded-[9px] border border-white/[0.1] bg-[#030303]/60 p-7 text-left transition-all duration-300 hover:border-[#C6A46A]/60 hover:bg-[#C6A46A]/20"
          >
            <h4 className="font-display text-2xl font-light tracking-[0.04em] text-[#FFFFFF]">
              Architects & Specifiers
            </h4>
            <p className="mt-3 text-sm font-extralight leading-relaxed text-[#E2E2E2]">
              Access multi-chamber profile tolerances, PVD brushed finish kits, acoustic isolation
              ratings, and direct engineering consultation for residential and commercial towers.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] text-[#C6A46A]">
              OPEN SPECIFICATION DESK
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>

          {/* Column 3: Translucent Highlight Card 2 */}
          <button
            type="button"
            onClick={() => onReturnToShowroom(0)}
            className="group rounded-[9px] border border-white/[0.1] bg-[#030303]/60 p-7 text-left transition-all duration-300 hover:border-[#347EAE]/70 hover:bg-[#347EAE]/25"
          >
            <h4 className="font-display text-2xl font-light tracking-[0.04em] text-[#FFFFFF]">
              3D Spatial Showroom
            </h4>
            <p className="mt-3 text-sm font-extralight leading-relaxed text-[#E2E2E2]">
              Return to the 7-scene WebGL architectural walkthrough to inspect anodized extrusions,
              frameless hydro-glass pivots, and the five-door portal sequence in real-time 3D.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] text-[#6CB3E2]">
              ENTER 3D SHOWROOM
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </button>
        </div>

        <div className="relative z-10 border-t border-white/[0.08] bg-[#030303] px-4 py-4 text-center font-mono text-[11px] tracking-[0.14em] text-[#A8ABB4]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setActiveModalItem(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/[0.14] bg-[#080A0D] p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-white/[0.1] pb-4">
              <div>
                <span className="font-mono text-[10px] tracking-[0.26em] text-[#C6A46A]">
                  {activeModalItem.code} // {activeModalItem.categoryLabel.toUpperCase()}
                </span>
                <h3 className="mt-1 font-display text-2xl font-medium text-[#FFFFFF]">
                  {activeModalItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalItem(null)}
                aria-label="Close specification modal"
                className="border border-white/[0.12] p-1.5 text-[#A8ABB4] hover:border-[#C6A46A] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 border border-white/[0.09] bg-[#050608] p-2">
              <div className="aspect-video w-full overflow-hidden">
                <HardwareElevationArt item={activeModalItem} />
              </div>
            </div>

            <p className="mt-5 text-sm font-light leading-relaxed text-[#AEB6BF]">
              {activeModalItem.summary}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 border border-white/[0.09] bg-[#050608] p-4 text-xs sm:grid-cols-2">
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#A8ABB4]">ALLOY / SUBSTRATE</div>
                <div className="mt-1 font-medium text-[#F4F1EB]">{activeModalItem.alloy}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#A8ABB4]">FINISH</div>
                <div className="mt-1 font-medium text-[#F4F1EB]">{activeModalItem.finish}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#A8ABB4]">GLAZING / CORE</div>
                <div className="mt-1 font-medium text-[#F4F1EB]">{activeModalItem.glazingOrCore}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.2em] text-[#A8ABB4]">PERFORMANCE RATING</div>
                <div className="mt-1 font-semibold text-[#C6A46A]">{activeModalItem.rating}</div>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-xs text-[#E2E2E2]">
              {activeModalItem.highlights.map((hl) => (
                <li key={hl} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C6A46A]" />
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
