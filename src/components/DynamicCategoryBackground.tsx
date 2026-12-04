import { motion, useReducedMotion } from 'framer-motion';

interface CategoryBackgroundTheme {
  id: string;
  baseGradient: string;
  ambientGlow: string;
  secondaryRim: string;
}

/**
 * Distinct studio lighting and material gradients matching every existing
 * TAITON category without modifying category order, videos, or 3D Showroom.
 */
const CATEGORY_BACKGROUND_THEMES: CategoryBackgroundTheme[] = [
  {
    id: 'all',
    baseGradient:
      'radial-gradient(ellipse 88% 72% at 50% 34%, #F2F9FF 0%, #CEE8FA 46%, #9BC4E2 82%, #729ECA 100%)',
    ambientGlow:
      'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.72) 0%, rgba(135,206,235,0.42) 44%, rgba(20,54,125,0.08) 80%)',
    secondaryRim:
      'linear-gradient(125deg, rgba(135,206,235,0.3) 0%, rgba(255,255,255,0) 52%, rgba(20,54,125,0.22) 100%)',
  },
  {
    id: 'glass-door-fittings',
    // Structural low-iron glass, precision machined steel & crisp azure-silver frost
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 32%, #EEF6FC 0%, #C6DEF0 45%, #89B2D4 80%, #5B83AB 100%)',
    ambientGlow:
      'radial-gradient(circle at 48% 40%, rgba(255,255,255,0.78) 0%, rgba(162,211,242,0.46) 46%, rgba(42,84,132,0.14) 82%)',
    secondaryRim:
      'linear-gradient(135deg, rgba(215,238,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(20,54,125,0.28) 100%)',
  },
  {
    id: 'shower-cubicle-fittings',
    // Icy hydro-glass blue, aqua Mist & silver chrome reflections
    baseGradient:
      'radial-gradient(ellipse 88% 76% at 52% 30%, #F1FCFF 0%, #C7EFF8 42%, #7FCFE6 78%, #4793B5 100%)',
    ambientGlow:
      'radial-gradient(circle at 52% 38%, rgba(255,255,255,0.8) 0%, rgba(116,216,240,0.48) 46%, rgba(34,108,142,0.16) 82%)',
    secondaryRim:
      'linear-gradient(130deg, rgba(226,250,255,0.52) 0%, rgba(255,255,255,0) 48%, rgba(36,102,138,0.28) 100%)',
  },
  {
    id: 'door-control-hardware',
    // Hydraulic satin steel paired with subtle precision brass oil-seal warmth
    baseGradient:
      'radial-gradient(ellipse 84% 72% at 48% 35%, #F4F1EC 0%, #D9D6D0 44%, #A5ACB4 78%, #6D7782 100%)',
    ambientGlow:
      'radial-gradient(circle at 46% 42%, rgba(255,248,238,0.75) 0%, rgba(186,192,200,0.44) 48%, rgba(74,84,96,0.16) 84%)',
    secondaryRim:
      'linear-gradient(140deg, rgba(242,226,204,0.4) 0%, rgba(255,255,255,0) 52%, rgba(62,76,92,0.3) 100%)',
  },
  {
    id: 'hinges',
    // Precision CNC stainless 316L & brushed titanium silver sheen
    baseGradient:
      'radial-gradient(ellipse 85% 74% at 50% 34%, #F4F7FA 0%, #D6E0EB 44%, #9FB0C4 80%, #637890 100%)',
    ambientGlow:
      'radial-gradient(circle at 54% 38%, rgba(255,255,255,0.82) 0%, rgba(168,186,206,0.46) 46%, rgba(56,76,98,0.16) 84%)',
    secondaryRim:
      'linear-gradient(125deg, rgba(236,244,252,0.52) 0%, rgba(255,255,255,0) 50%, rgba(44,64,88,0.3) 100%)',
  },
  {
    id: 'automatic-sensor-doors',
    // Kinetic sensor cyan beam, crisp optical clarity & electric cobalt accent
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 32%, #EBFAFF 0%, #B3E8FA 44%, #61B8E4 80%, #2C6BA8 100%)',
    ambientGlow:
      'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.78) 0%, rgba(92,196,240,0.52) 45%, rgba(20,64,128,0.18) 84%)',
    secondaryRim:
      'linear-gradient(135deg, rgba(164,235,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(20,54,125,0.34) 100%)',
  },
  {
    id: 'acoustic-movable-partition',
    // Warm timber-pewter, bronze shadow & acoustic sanctuary studio tone
    baseGradient:
      'radial-gradient(ellipse 84% 72% at 48% 36%, #F4EFE9 0%, #DDD0C2 46%, #B49F8C 80%, #7C6858 100%)',
    ambientGlow:
      'radial-gradient(circle at 46% 42%, rgba(255,249,242,0.74) 0%, rgba(212,188,162,0.46) 48%, rgba(88,68,54,0.18) 84%)',
    secondaryRim:
      'linear-gradient(138deg, rgba(246,230,210,0.44) 0%, rgba(255,255,255,0) 52%, rgba(86,66,52,0.32) 100%)',
  },
  {
    id: 'rfid-card-locks-digital-locks',
    // Architectural sapphire, cool titanium slate & biometric cerulean rim
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 34%, #EDF2FF 0%, #C6D5F7 44%, #829EDB 80%, #445E9E 100%)',
    ambientGlow:
      'radial-gradient(circle at 52% 40%, rgba(255,255,255,0.76) 0%, rgba(132,164,235,0.46) 46%, rgba(34,54,112,0.18) 84%)',
    secondaryRim:
      'linear-gradient(132deg, rgba(210,226,255,0.46) 0%, rgba(255,255,255,0) 50%, rgba(26,46,104,0.34) 100%)',
  },
  {
    id: 'tavic',
    // Brushed champagne gold, warm architectural alloy & extruded light sheen
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 34%, #FAF4EA 0%, #EAE0CE 44%, #CCB693 80%, #967D58 100%)',
    ambientGlow:
      'radial-gradient(circle at 48% 40%, rgba(255,252,245,0.78) 0%, rgba(224,200,158,0.48) 46%, rgba(114,88,52,0.18) 84%)',
    secondaryRim:
      'linear-gradient(136deg, rgba(250,238,216,0.48) 0%, rgba(255,255,255,0) 50%, rgba(108,82,48,0.32) 100%)',
  },
  {
    id: 'office-partition',
    // Sophisticated executive steel-blue, slate glass & clean daylight grid balance
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 34%, #EFF4FA 0%, #CBD8E6 44%, #8CA4BE 80%, #4F6885 100%)',
    ambientGlow:
      'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.76) 0%, rgba(146,174,204,0.46) 46%, rgba(42,64,92,0.18) 84%)',
    secondaryRim:
      'linear-gradient(130deg, rgba(220,234,248,0.45) 0%, rgba(255,255,255,0) 50%, rgba(36,56,82,0.34) 100%)',
  },
  {
    id: 'railing',
    // Crystalline low-iron balustrade glass, pale emerald-aqua & open-sky reflections
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 32%, #EEFBF8 0%, #C5ECE6 44%, #7CC7BE 80%, #3E8B89 100%)',
    ambientGlow:
      'radial-gradient(circle at 52% 40%, rgba(255,255,255,0.78) 0%, rgba(132,214,204,0.46) 46%, rgba(32,96,94,0.18) 84%)',
    secondaryRim:
      'linear-gradient(132deg, rgba(220,252,246,0.5) 0%, rgba(255,255,255,0) 50%, rgba(30,90,90,0.3) 100%)',
  },
  {
    id: '5d-embossed-glass-printing',
    // Sculptural prismatic pearl-violet refraction & embossed dimensional sheen
    baseGradient:
      'radial-gradient(ellipse 86% 74% at 50% 34%, #F5F1FC 0%, #DBD2F2 44%, #A896D6 80%, #635396 100%)',
    ambientGlow:
      'radial-gradient(circle at 48% 38%, rgba(255,255,255,0.78) 0%, rgba(176,158,224,0.46) 46%, rgba(62,50,108,0.18) 84%)',
    secondaryRim:
      'linear-gradient(136deg, rgba(238,230,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(56,46,102,0.32) 100%)',
  },
];

interface DynamicCategoryBackgroundProps {
  activeSheetId: string | null;
}

export function DynamicCategoryBackground({ activeSheetId }: DynamicCategoryBackgroundProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeThemeId =
    activeSheetId && CATEGORY_BACKGROUND_THEMES.some((t) => t.id === activeSheetId)
      ? activeSheetId
      : 'all';

  return (
    <div
      aria-hidden="true"
      data-testid="dynamic-category-background"
      data-active-theme={activeThemeId}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#DDEAF6]"
    >
      {/* Pre-mounted GPU opacity crossfade layers so rapid category switching never flickers or flashes black */}
      {CATEGORY_BACKGROUND_THEMES.map((theme) => {
        const isActive = theme.id === activeThemeId;
        return (
          <div
            key={theme.id}
            data-theme-id={theme.id}
            style={{ background: theme.baseGradient }}
            className={`absolute inset-0 will-change-[opacity] transition-opacity duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              style={{ background: theme.secondaryRim }}
              className="absolute inset-0"
            />
            <motion.div
              style={{ background: theme.ambientGlow }}
              animate={
                shouldReduceMotion || !isActive
                  ? { opacity: isActive ? 1 : 0, scale: 1, x: '0%', y: '0%' }
                  : {
                      opacity: 1,
                      scale: [1, 1.08, 1],
                      x: ['-2%', '2.5%', '-2%'],
                      y: ['-1.5%', '2%', '-1.5%'],
                    }
              }
              transition={
                shouldReduceMotion || !isActive
                  ? { duration: 0.4 }
                  : { duration: 15, repeat: Infinity, ease: 'easeInOut' }
              }
              className="absolute -inset-[10%]"
            />
          </div>
        );
      })}

      {/* Subtle Architectural Hairline Grid Texture */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.28) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* Soft Studio Vignette Framing Edges */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 88% at 50% 45%, rgba(255,255,255,0) 54%, rgba(23,43,58,0.16) 100%)',
        }}
      />
    </div>
  );
}
