/**
 * Centralized TAITON Mobile Apple-Inspired Minimalist Design System Tokens.
 * Visual distribution: 60% Pure White (#FFFFFF), 30% Studio Mist (#F5F5F7) / Paper Frost (#FAFAFC),
 * 10% Graphite (#1D1D1F), Hairline Silver (#D6D6D6), and Apple Blue (#0066CC / #0071E3).
 */
export const APPLE_COLORS = {
  pureWhite: '#FFFFFF',
  studioMist: '#F5F5F7',
  paperFrost: '#FAFAFC',
  graphite: '#1D1D1F',
  slate: '#707070',
  steelGrey: '#86868B',
  hairlineSilver: '#D6D6D6',
  controlGrey: '#E6E6E8',
  appleBlue: '#0066CC',
  pricingBlue: '#0071E3',
  deepBlack: '#000000',
} as const;

export const SEMANTIC_TOKENS = {
  bgPrimary: APPLE_COLORS.pureWhite,
  bgSecondary: APPLE_COLORS.studioMist,
  bgProductStage: APPLE_COLORS.paperFrost,
  textPrimary: APPLE_COLORS.graphite,
  textSecondary: APPLE_COLORS.slate,
  textMuted: APPLE_COLORS.steelGrey,
  borderHairline: APPLE_COLORS.hairlineSilver,
  controlSurface: APPLE_COLORS.controlGrey,
  actionPrimary: APPLE_COLORS.appleBlue,
  actionPricing: APPLE_COLORS.pricingBlue,
  highContrast: APPLE_COLORS.deepBlack,
} as const;

export const TYPOGRAPHY_SCALE = {
  fontDisplay: '"Roboto", system-ui, sans-serif',
  fontText: '"Roboto", system-ui, sans-serif',
  fontMono: '"Roboto", system-ui, sans-serif',
  hero: 'clamp(2.5rem, 9vw, 3rem)',
  screenHeading: '1.75rem',
  sectionHeading: '1.5rem',
  productTitle: '1.25rem',
  body: '0.9375rem',
  metadata: '0.75rem',
} as const;

export const SPACING_AND_RADII = {
  baseUnitPx: 4,
  cardRadiusPx: 24,
  cardLgRadiusPx: 28,
  navRadiusPx: 18,
  controlRadiusPx: 12,
  pillRadiusPx: 9999,
} as const;
