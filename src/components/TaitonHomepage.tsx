import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import taitonLogoImg from '../assets/taiton-logo.png';
import taitonLogo3d from '../assets/taiton-logo-3d.png';
import { TaitonCategoryBook } from './TaitonCategoryBook';
import { DynamicCategoryBackground } from './DynamicCategoryBackground';
import { ScaleYHeading } from './ScaleYHeading';
import { CategoryShowcaseCarousel } from './CategoryShowcaseCarousel';
import { CategoryVideoGallerySection } from './CategoryVideoGallerySection';
import {
  TaitonCategoryVideoGallery,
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
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Menu,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';
import { useCategoryVideoStore } from '../data/videoStore';

interface TaitonHomepageProps {
  onReturnToShowroom: (targetProgress?: number) => void;
}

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
}

const CATEGORY_SHEETS: CategorySheetMeta[] = [
  {
    id: 'glass-door-fittings',
    filterCategory: 'doors-pivots',
    indexCode: '01',
    title: 'Glass Door Fittings',
    image: catAllSystemsImg,
  },
  {
    id: 'shower-cubicle-fittings',
    filterCategory: 'shower-enclosures',
    indexCode: '02',
    title: 'Shower Cubicle Fittings',
    image: catShowerEnclosuresImg,
  },
  {
    id: 'door-control-hardware',
    filterCategory: 'doors-pivots',
    indexCode: '03',
    title: 'Door Control Hardware',
    image: catDoorsPivotsImg,
  },
  {
    id: 'hinges',
    filterCategory: 'doors-pivots',
    indexCode: '04',
    title: 'Hinges',
    image: catShowerEnclosuresImg,
  },
  {
    id: 'automatic-sensor-doors',
    filterCategory: 'doors-pivots',
    indexCode: '05',
    title: 'Automatic Sensor Doors',
    image: catAllSystemsImg,
  },
  {
    id: 'acoustic-movable-partition',
    filterCategory: 'partitions',
    indexCode: '06',
    title: 'Acoustic Movable Partition',
    image: catPartitionsImg,
  },
  {
    id: 'rfid-card-locks-digital-locks',
    filterCategory: 'doors-pivots',
    indexCode: '07',
    title: 'RFID Card Locks & Digital Locks',
    image: catDoorsPivotsImg,
  },
  {
    id: 'tavic',
    filterCategory: 'profiles-glass',
    indexCode: '08',
    title: 'TAVIC',
    image: catAllSystemsImg,
  },
  {
    id: 'office-partition',
    filterCategory: 'partitions',
    indexCode: '09',
    title: 'Office Partition',
    image: catPartitionsImg,
  },
  {
    id: 'railing',
    filterCategory: 'profiles-glass',
    indexCode: '10',
    title: 'Railing',
    image: catProfilesGlassImg,
  },
  {
    id: '5d-embossed-glass-printing',
    filterCategory: 'profiles-glass',
    indexCode: '11',
    title: '5D Embossed Glass Printing',
    image: catProfilesGlassImg,
  },
];

export function TaitonHomepage({ onReturnToShowroom }: TaitonHomepageProps) {
  const { videos: allCategoryVideos } = useCategoryVideoStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<HomepageCategory>('all');
  const [activeSheetId, setActiveSheetId] = useState<string>(CATEGORY_SHEETS[0].id);
  const [videoGallerySession, setVideoGallerySession] = useState<VideoGallerySession | null>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const heroSlide1VideoRef = useRef<HTMLVideoElement | null>(null);
  const heroSlide2VideoRef = useRef<HTMLVideoElement | null>(null);
  const heroSlideRefs = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const heroAnimationsRef = useRef<[Animation | null, Animation | null]>([null, null]);
  const heroAnimSeqRef = useRef<number>(0);
  const heroSlideRef = useRef<0 | 1>(0);
  const heroTouchStartRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [heroSlide, setHeroSlide] = useState<0 | 1>(0);
  const [slide2Activated, setSlide2Activated] = useState(false);
  const galleryIntroRef = useRef<HTMLElement>(null);
  const categoryCardsRef = useRef<HTMLDivElement>(null);
  const sheetCardRefs = useRef<Record<string, HTMLElement | null>>({});
  const searchVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [playingSearchVideoId, setPlayingSearchVideoId] = useState<string | null>(null);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [showHeaderSearch, setShowHeaderSearch] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      const scrollY = window.scrollY;
      setHeaderScrolled(scrollY > 40);

      const galleryEl = galleryIntroRef.current;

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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const slide1Video = heroSlide1VideoRef.current;
    const slide2Video = heroSlide2VideoRef.current;

    if (heroSlide === 1) {
      setSlide2Activated(true);
      if (slide1Video && !slide1Video.paused) {
        slide1Video.pause();
      }
      if (slide2Video) {
        slide2Video.muted = true;
        slide2Video.currentTime = 0;
        const playPromise = slide2Video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    } else {
      if (slide2Video) {
        slide2Video.pause();
        slide2Video.currentTime = 0;
      }
      if (slide1Video) {
        slide1Video.muted = true;
        const playPromise = slide1Video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    }
  }, [heroSlide]);

  useEffect(() => {
    const s0 = heroSlideRefs.current[0];
    const s1 = heroSlideRefs.current[1];
    if (s0) {
      s0.style.transform = 'translateX(0%)';
      s0.style.zIndex = '2';
    }
    if (s1) {
      s1.style.transform = 'translateX(100%)';
      s1.style.zIndex = '1';
    }
    return () => {
      heroAnimationsRef.current.forEach((anim) => {
        if (anim) {
          anim.onfinish = null;
          anim.cancel();
        }
      });
    };
  }, []);

  const goToHeroSlide = (targetSlide: 0 | 1, dir: 1 | -1) => {
    const current = heroSlideRef.current;
    if (targetSlide === current) return;

    const outgoingEl = heroSlideRefs.current[current];
    const incomingEl = heroSlideRefs.current[targetSlide];
    const seq = ++heroAnimSeqRef.current;

    heroAnimationsRef.current.forEach((anim) => {
      if (!anim) return;
      anim.onfinish = null;
      anim.cancel();
    });
    heroAnimationsRef.current = [null, null];

    heroSlideRef.current = targetSlide;
    setHeroSlide(targetSlide);

    if (!outgoingEl || !incomingEl) return;

    const endOutgoing = `translateX(${-dir * 100}%)`;
    const startIncoming = `translateX(${dir * 100}%)`;

    if (shouldReduceMotion || typeof incomingEl.animate !== 'function') {
      outgoingEl.style.transform = endOutgoing;
      outgoingEl.style.zIndex = '1';
      incomingEl.style.transform = 'translateX(0%)';
      incomingEl.style.zIndex = '2';
      return;
    }

    outgoingEl.style.transform = 'translateX(0%)';
    outgoingEl.style.zIndex = '1';
    incomingEl.style.transform = startIncoming;
    incomingEl.style.zIndex = '2';

    const timing: KeyframeAnimationOptions = {
      duration: 700,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    };

    const outAnim = outgoingEl.animate(
      [{ transform: 'translateX(0%)' }, { transform: endOutgoing }],
      timing
    );
    const inAnim = incomingEl.animate(
      [{ transform: startIncoming }, { transform: 'translateX(0%)' }],
      timing
    );

    heroAnimationsRef.current = [outAnim, inAnim];
    inAnim.onfinish = () => {
      if (heroAnimSeqRef.current !== seq) return;
      outgoingEl.style.transform = endOutgoing;
      incomingEl.style.transform = 'translateX(0%)';
      outgoingEl.style.zIndex = '1';
      incomingEl.style.zIndex = '2';
      outAnim.cancel();
      inAnim.cancel();
      heroAnimationsRef.current = [null, null];
    };
  };

  const handleHeroTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      heroTouchStartRef.current = null;
      return;
    }
    if ((e.target as HTMLElement).closest('button, a')) {
      heroTouchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    heroTouchStartRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  };

  const handleHeroTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = heroTouchStartRef.current;
    if (!start || e.touches.length !== 1) return;

    const touch = Array.from(e.touches).find((t) => t.identifier === start.id);
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    // Cancel swipe tracking if the user is scrolling vertically
    if (Math.abs(dy) > Math.abs(dx) * 1.15 && Math.abs(dy) >= 12) {
      heroTouchStartRef.current = null;
    }
  };

  const handleHeroTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = heroTouchStartRef.current;
    heroTouchStartRef.current = null;
    if (!start) return;

    const touch = Array.from(e.changedTouches).find((t) => t.identifier === start.id);
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      const nextSlide: 0 | 1 = heroSlideRef.current === 0 ? 1 : 0;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      goToHeroSlide(nextSlide, dir);
    }
  };

  const trimmedSearchQuery = searchQuery.trim();

  const matchingVideos = useMemo(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);

    return allCategoryVideos.filter((video) => {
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
  }, [trimmedSearchQuery, allCategoryVideos]);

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
          className="fixed inset-0 z-[92] flex flex-col justify-between gap-5 overflow-y-auto overscroll-contain bg-[#FFFFFF]/[0.98] p-6 text-[#172B3A] backdrop-blur-xl sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between border-b border-[#D5E8F5] pb-5">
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

          <div className="mx-auto my-auto w-full max-w-4xl shrink-0 space-y-6">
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
              <button
                type="button"
                data-testid="web-drawer-tpro-btn"
                onClick={() => {
                  setMenuOpen(false);
                  (window as unknown as { __taitonPendingTproOpen?: boolean }).__taitonPendingTproOpen = true;
                  window.dispatchEvent(new CustomEvent('taiton:open-tpro-studio'));
                }}
                className="flex w-full items-center justify-between py-3.5 text-left font-display text-lg font-normal tracking-[0.06em] text-[#172B3A] transition-colors hover:text-[#14367D] sm:text-2xl"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#EAF6FF] p-0.5 shadow-xs">
                    <img
                      src={taitonLogo3d}
                      alt=""
                      aria-hidden="true"
                      className="h-full w-full aspect-square object-contain"
                    />
                  </span>
                  <span className="truncate">T-Pro AI Room Studio (3D &amp; AR)</span>
                  <span className="shrink-0 rounded-full bg-[#0071E3] px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.12em] text-white">
                    3D AI
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#14367D]" />
              </button>
              {[
                { label: 'Category Video Galleries', action: () => scrollToSection('category-video-gallery') },
                { label: 'Doors & Pivot Systems', action: () => { setActiveCategory('doors-pivots'); scrollToSection('category-video-gallery'); } },
                { label: 'Anodized Profiles & Wet-Zone Glass', action: () => { setActiveCategory('profiles-glass'); scrollToSection('category-video-gallery'); } },
                { label: 'Acoustic Partition Systems', action: () => { setActiveCategory('partitions'); scrollToSection('category-video-gallery'); } },
                { label: 'Specification & CAD Desk', action: () => scrollToSection('spec-desk') },
                { label: 'Contact Us', action: () => scrollToSection('contact-us') },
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
        onTouchStart={handleHeroTouchStart}
        onTouchMove={handleHeroTouchMove}
        onTouchEnd={handleHeroTouchEnd}
        onTouchCancel={() => {
          heroTouchStartRef.current = null;
        }}
        className="relative z-10 min-h-[540px] w-full touch-pan-y overflow-hidden border-b border-[#D5E8F5] bg-[#14367D] lg:min-h-0 lg:aspect-video"
      >
        <div className="relative h-full min-h-[540px] w-full lg:min-h-0 lg:aspect-video">
          {/* Slide 1: Existing Hero Banner (Preserved Exactly) */}
          <div
            ref={(el) => {
              heroSlideRefs.current[0] = el;
            }}
            className="absolute inset-0 flex h-full w-full items-end overflow-hidden bg-[#14367D] will-change-transform"
          >
            <motion.div
              aria-hidden="true"
              initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.035 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 will-change-transform"
            >
              <video
                ref={heroSlide1VideoRef}
                className="h-full w-full object-cover object-center lg:object-contain"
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
          </div>

          {/* Slide 2: Uploaded Doors Product Showcase Video */}
          <div
            ref={(el) => {
              heroSlideRefs.current[1] = el;
            }}
            className="absolute inset-0 flex h-full w-full items-center justify-center overflow-hidden bg-[#000000] will-change-transform"
          >
            <video
              ref={heroSlide2VideoRef}
              className="h-full w-full object-cover object-center"
              src={
                slide2Activated || heroSlide === 1
                  ? `${import.meta.env.BASE_URL}videos/Doors_forming_product_advertisement_0dd8362e_1080p_gwr_video_mvp.mp4`
                  : undefined
              }
              muted
              loop
              playsInline
              preload={slide2Activated || heroSlide === 1 ? 'auto' : 'none'}
              onCanPlay={(e) => {
                if (heroSlideRef.current === 1 && e.currentTarget.paused) {
                  e.currentTarget.muted = true;
                  const p = e.currentTarget.play();
                  if (p && typeof p.catch === 'function') p.catch(() => {});
                }
              }}
              disablePictureInPicture
            />
          </div>
        </div>

        {/* Hero Slider Navigation Arrows */}
        <button
          type="button"
          onClick={() => goToHeroSlide(heroSlideRef.current === 0 ? 1 : 0, -1)}
          aria-label="Previous hero slide"
          className="absolute left-3 top-[38%] z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-[#172B3A]/45 text-white backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#14367D]/75 hover:text-[#87CEEB] sm:left-5 sm:top-1/2 sm:h-11 sm:w-11"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => goToHeroSlide(heroSlideRef.current === 1 ? 0 : 1, 1)}
          aria-label="Next hero slide"
          className="absolute right-3 top-[38%] z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-[#172B3A]/45 text-white backdrop-blur-md transition-all duration-200 hover:border-[#87CEEB] hover:bg-[#14367D]/75 hover:text-[#87CEEB] sm:right-5 sm:top-1/2 sm:h-11 sm:w-11"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Minimal Hero Slide Indicators */}
        <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2 sm:bottom-8 sm:right-8">
          {[0, 1].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                const target = idx as 0 | 1;
                if (target !== heroSlideRef.current) {
                  goToHeroSlide(target, target > heroSlideRef.current ? 1 : -1);
                }
              }}
              aria-label={`Show hero slide ${idx + 1}`}
              aria-current={heroSlide === idx ? 'true' : undefined}
              className={`h-2 rounded-full transition-all duration-300 ${
                heroSlide === idx
                  ? 'w-7 bg-[#87CEEB] shadow-[0_0_12px_rgba(135,206,235,0.65)]'
                  : 'w-2 bg-white/45 hover:bg-white/75'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Dynamic Category-Based Architectural Studio Background (Crossfades behind categories & video gallery) */}
      <DynamicCategoryBackground activeSheetId={activeSheetId} />

      {/* =====================================================================
          GALLERY INTRO & FILTER BAR (Layered over dynamic category background)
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

          {/* Dynamic Category Studio Showcase (Matches Uploaded Reference Video Layout & Transitions) */}
          <div
            ref={categoryCardsRef}
            className={trimmedSearchQuery.length > 0 ? 'hidden' : 'scroll-mt-28'}
          >
            <CategoryShowcaseCarousel
              items={CATEGORY_SHEETS}
              activeSheetId={activeSheetId}
              onSelectCategory={(item) => {
                setActiveSheetId(item.id);
                setActiveCategory(item.filterCategory);
              }}
              onExploreCategoryVideos={(item) => {
                setActiveSheetId(item.id);
                setActiveCategory(item.filterCategory);
                scrollToSection('category-video-gallery');
              }}
              onDoubleClickCategory={(item) => handleOpenCategoryVideos(item)}
              registerCardRef={(id, el) => {
                sheetCardRefs.current[id] = el;
              }}
            />
          </div>
        </section>

        {/* ===================================================================
            INLINE CATEGORY-WISE BENTO VIDEO GALLERY (Restored Original Design)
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

        {/* ===================================================================
            SECTION IV — CONTACT US (Using Existing TAITON Project Details)
           =================================================================== */}
        <section
          id="contact-us"
          aria-label="Contact Us"
          className="grid scroll-mt-24 grid-cols-1 border-b border-[#D5E8F5]/65 bg-[#FFFFFF]/58 backdrop-blur-[2px] lg:grid-cols-12"
        >
          <div className="border-b border-[#D5E8F5] p-6 sm:p-10 lg:col-span-5 lg:border-b-0 lg:border-r">
            <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#14367D]">
              04 // CONTACT US
            </span>
            <ScaleYHeading
              tag="h2"
              className="mt-2 font-display text-2xl font-normal tracking-[0.05em] text-[#14367D] sm:text-3xl"
            >
              Connect with TAITON Architectural Hardware
            </ScaleYHeading>
            <p className="mt-3 max-w-xl text-sm font-normal leading-relaxed text-[#476277]">
              Reach our architectural specification and engineering desk for technical documentation,
              finish samples, and project consultation.
            </p>

            <div className="mt-6 space-y-3 border border-[#D5E8F5] bg-[#EAF6FF]/75 p-5">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#14367D]" />
                <div>
                  <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                    SPECIFICATION DESK EMAIL
                  </div>
                  <a
                    href="mailto:spec@taiton-hardware.com"
                    className="mt-0.5 block text-sm font-semibold text-[#14367D] transition-colors hover:underline"
                  >
                    spec@taiton-hardware.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#D5E8F5] pt-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#14367D]" />
                <div>
                  <div className="font-mono text-[9px] tracking-[0.2em] text-[#476277]">
                    ARCHITECTURAL STUDIOS
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-[#172B3A]">
                    Zürich · Milan · Singapore
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href="mailto:spec@taiton-hardware.com"
                className="taiton-btn-3d taiton-btn-3d-blue inline-flex items-center gap-2 rounded-b-[10px] px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Email Specification Desk</span>
              </a>
              <button
                type="button"
                onClick={() => onReturnToShowroom(0)}
                className="inline-flex items-center gap-2 rounded-b-[10px] border border-[#D5E8F5] bg-[#FFFFFF]/90 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#14367D] transition-colors hover:border-[#87CEEB] hover:bg-[#EAF6FF]"
              >
                <span>Open 3D Showroom</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-[#EAF6FF]/65 p-6 backdrop-blur-sm sm:p-10 lg:col-span-7">
            <div className="font-mono text-[10px] font-medium tracking-[0.26em] text-[#14367D]">
              PROJECT & ARCHITECTURAL INQUIRY
            </div>
            <ScaleYHeading
              tag="h3"
              className="mt-1.5 font-display text-xl font-medium text-[#172B3A]"
            >
              Send a Direct Message to Our Team
            </ScaleYHeading>

            {contactSubmitted ? (
              <div className="mt-5 flex items-start gap-3 border border-[#D5E8F5] bg-[#FFFFFF] p-5 text-xs text-[#172B3A]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#14367D]" />
                <div>
                  <div className="font-semibold text-[#14367D]">Contact Inquiry Received</div>
                  <p className="mt-1 text-[#476277]">
                    Thank you for contacting TAITON Architectural Hardware. You can also write
                    directly to{' '}
                    <a href="mailto:spec@taiton-hardware.com" className="font-medium text-[#14367D] underline">
                      spec@taiton-hardware.com
                    </a>
                    .
                  </p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSubmitted(true);
                }}
                className="mt-4 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Your Name / Studio"
                    className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Your Email Address"
                    className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Project / Hardware Category"
                  className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="How can our Zürich, Milan, or Singapore specification team assist?"
                  className="w-full border border-[#D5E8F5] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#172B3A] placeholder-[#476277]/75 focus:border-[#14367D] focus:outline-none"
                />
                <button
                  type="submit"
                  className="taiton-btn-3d taiton-btn-3d-blue w-full rounded-b-[10px] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em]"
                >
                  Send Contact Message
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
    </div>
  );
}
