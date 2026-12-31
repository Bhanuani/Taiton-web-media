import img1_0 from '../../../../assets/tpro-telescopic/tav-1-0-sys.png';
import img1_1 from '../../../../assets/tpro-telescopic/tav-1-1-sys.png';
import img2_0 from '../../../../assets/tpro-telescopic/tav-2-0-sys.png';
import img2_1 from '../../../../assets/tpro-telescopic/tav-2-1-sys.png';
import img3_0 from '../../../../assets/tpro-telescopic/tav-3-0-sys.png';
import img3_1 from '../../../../assets/tpro-telescopic/tav-3-1-sys.png';
import img4_0 from '../../../../assets/tpro-telescopic/tav-4-0-hd-sys.png';
import img4_1 from '../../../../assets/tpro-telescopic/tav-4-1-hd-sys.png';
import imgHandleH35 from '../../../../assets/tpro-telescopic/tav-h-35.png';
import imgHandleHL35 from '../../../../assets/tpro-telescopic/tav-hl-35.png';
import imgHandleSTH from '../../../../assets/tpro-telescopic/tav-sth.png';
import type {
  TelescopicConfigId,
  TelescopicConfigSpec,
  TelescopicDimensionValidation,
  TelescopicDutyGrade,
  TelescopicFinishCode,
  TelescopicFinishSwatch,
  TelescopicGlassSpec,
  TelescopicGlassTypeId,
  TelescopicHandleSku,
  TelescopicHandleSpec,
  TelescopicProfileExtrusionSpec,
} from './tavicTelescopicTypes';

/**
 * Global catalogue engineering limits extracted strictly from:
 * TAVIC CATALOGUE #EDITION-06 OCT-26 (PDF p.5 / Cat p.2: TELESCOPIC SLIDING SYSTEMS)
 */
export const TAVIC_TELESCOPIC_LIMITS = {
  minPanelWidthMm: 600,
  maxPanelWidthMm: 950,
  /** Explicit mandatory 1+0 single sliding door engineering ceiling */
  maxSinglePanel1Plus0WidthMm: 1000,
  maxPanelHeightMm: 3000,
  minGlassThicknessMm: 5,
  maxGlassThicknessMm: 10,
  normalMaxWeightKg: 60,
  hdMaxWeightKg: 80,
  catalogueSource: 'TAVIC CATALOGUE #EDITION-06 OCT-26 (PDF p.5 / Cat p.2)',
  perConfigLimitNote:
    'PDF pp.5–15 specifies 600–950 mm per panel across 1+0..4+1; no separate per-configuration single-panel width exception is published in PDF. TAVIC 1+0 strictly enforces max 1000 mm single-panel cap.',
} as const;

export const TAVIC_EXTRUSIONS: readonly TelescopicProfileExtrusionSpec[] = [
  { code: 'TAV-TT', name: 'Sliding Top Track', widthMm: 35, depthMm: 35, sourcePage: 8 },
  { code: 'TAV-TT-COVER', name: 'Sliding Top Cover', widthMm: 19, depthMm: 70, sourcePage: 8 },
  { code: 'TAV-HD-TT', name: 'Heavy Duty Top Track', widthMm: 38, depthMm: 46, sourcePage: 8 },
  { code: 'TAV-HD-TT-COVER', name: 'Heavy Duty Top Track Cover', widthMm: 19, depthMm: 70, sourcePage: 8 },
  { code: 'TAV-VDP-35', name: 'Vertical Door Profile', widthMm: 35, depthMm: 16, glassSlotMm: 10, sourcePage: 8 },
  {
    code: 'TAV-VDP-35-HK',
    name: 'Vertical Hook Interlock Profile',
    widthMm: 42,
    depthMm: 16,
    hookLipMm: 4.85,
    glassSlotMm: 10,
    sourcePage: 8,
  },
  { code: 'TAV-HDP-35', name: 'Top & Bottom Horizontal Door Profile', widthMm: 35, depthMm: 30, glassSlotMm: 10, sourcePage: 8 },
  { code: 'TAV-MP-35', name: 'Middle Horizontal Profile', widthMm: 32, depthMm: 18, sourcePage: 8 },
];

export const TAVIC_FINISH_SWATCHES: readonly TelescopicFinishSwatch[] = [
  { code: 'BM', name: 'Black Matte', primaryHex: '#1B1C20', metalness: 0.44, roughness: 0.46, sourcePage: 5 },
  { code: 'BG', name: 'Brushed Gold', primaryHex: '#C59A46', metalness: 0.78, roughness: 0.28, sourcePage: 5 },
  { code: 'RG', name: 'Rose Gold', primaryHex: '#C2826B', metalness: 0.76, roughness: 0.28, sourcePage: 5 },
  { code: 'GRY', name: 'Grey', primaryHex: '#6F757D', metalness: 0.72, roughness: 0.34, sourcePage: 5 },
  { code: 'CHM', name: 'Champagne', primaryHex: '#8E7D60', metalness: 0.68, roughness: 0.32, sourcePage: 5 },
];

export const TAVIC_HANDLES: readonly TelescopicHandleSpec[] = [
  {
    sku: 'TAV-HL-35',
    name: 'Sliding Latch Handle',
    visualType: 'latch-recessed',
    supportedFinishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    priceListFinishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    thumbnail: imgHandleHL35,
    specificationNote: 'PDF p.9 · Profile-mounted latch pull handle · Dims NOT SPECIFIED in PDF',
    sourcePage: 9,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: ['Exact handle cut-out length & projection in mm NOT SPECIFIED in PDF p.9'],
  },
  {
    sku: 'TAV-H-35',
    name: 'Sliding Flush Pocket Handle',
    visualType: 'flush-pocket',
    supportedFinishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    priceListFinishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    thumbnail: imgHandleH35,
    specificationNote: 'PDF p.9 · Slim flush slot pull · Dims & separate price row NOT SPECIFIED',
    sourcePage: 9,
    sourceConfidence: 'partial-not-specified',
    missingSpecifications: [
      'Exact handle height/width in mm NOT SPECIFIED in PDF p.9',
      'Separate finish price breakdown not listed in price table p.23 (p.9 banner shows BM/BG/RG/GRY/CHM)',
    ],
  },
  {
    sku: 'TAV-STH',
    name: 'Sliding Stick Handle',
    visualType: 'stick-bar',
    supportedFinishes: ['BM', 'BG'],
    priceListFinishes: ['BM', 'BG'],
    thumbnail: imgHandleSTH,
    specificationNote: 'PDF p.9 · Vertical stick bar handle · Price list confirms BM, BG · Dims NOT SPECIFIED',
    sourcePage: 9,
    sourceConfidence: 'partial-not-specified',
    missingSpecifications: [
      'Exact handle length/diameter in mm NOT SPECIFIED in PDF p.9',
      'Price list p.23 confirms BM and BG only (RG/GRY/CHM NOT SPECIFIED for TAV-STH)',
    ],
  },
];

export const TAVIC_GLASS_OPTIONS: readonly TelescopicGlassSpec[] = [
  {
    id: 'aqua-tint',
    name: 'Toughened Tinted Glass (5–10mm)',
    thicknessNote: '5mm to 10mm (PDF p.5)',
    tintHex: '#7CCBD4',
    opacity: 0.25,
    sourcePage: 5,
  },
  {
    id: 'clear',
    name: 'Toughened Clear Glass (5–10mm)',
    thicknessNote: '5mm to 10mm (PDF p.5)',
    tintHex: '#D8EDF7',
    opacity: 0.09,
    sourcePage: 5,
  },
  {
    id: 'fluted',
    name: 'Fluted Architectural Glass (5–10mm)',
    thicknessNote: '5mm to 10mm (Visual reference p.1)',
    tintHex: '#DCEBF4',
    opacity: 0.56,
    isFluted: true,
    sourcePage: 1,
  },
  {
    id: 'smoked',
    name: 'Smoked Grey Glass (5–10mm)',
    thicknessNote: '5mm to 10mm (Visual reference p.6)',
    tintHex: '#252B33',
    opacity: 0.44,
    sourcePage: 6,
  },
];

const SHARED_MISSING_INTERLOCK_NOTES: readonly string[] = [
  'Exact site wall-pocket reveal overlap deduction per configuration NOT SPECIFIED in PDF pp.5–9 (using TAV-VDP-35 35mm / TAV-VDP-35-HK 4.85mm hook profile proportions).',
];

export const TAVIC_TELESCOPIC_CONFIGS: readonly TelescopicConfigSpec[] = [
  {
    id: '1+0',
    catalogueCode: 'TAV - 1+0 - SYS',
    label: '1+0 (1 Sliding + Wall)',
    slidingPanelCount: 1,
    fixedPanelCount: 0,
    trackCount: 1,
    requiresWallPocketExtension: true,
    supportedDuties: ['normal-60kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-1-AL KIT' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img1_0,
    mechanismSummary: 'Single sliding shutter on extended overhead track clearing onto wall.',
    sourcePage: 5,
    priceTablePage: 7,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '1+1',
    catalogueCode: 'TAV - 1+1 - SYS',
    label: '1+1 (1 Sliding + 1 Fixed)',
    slidingPanelCount: 1,
    fixedPanelCount: 1,
    trackCount: 2,
    requiresWallPocketExtension: false,
    supportedDuties: ['normal-60kg', 'hd-80kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-1-AL KIT', hd: 'TAV-1-AL KIT', fixedHardware: 'TAV-AL-FH' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img1_1,
    mechanismSummary: '1 sliding panel on front lane + 1 stationary fixed panel (X) on rear lane.',
    sourcePage: 5,
    priceTablePage: 8,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '2+0',
    catalogueCode: 'TAV - 2+0 - SYS',
    label: '2+0 (2 Sliding + Wall)',
    slidingPanelCount: 2,
    fixedPanelCount: 0,
    trackCount: 2,
    requiresWallPocketExtension: true,
    supportedDuties: ['normal-60kg', 'hd-80kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-2-AL KIT', hd: 'TAV-2HD-AL KIT' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img2_0,
    mechanismSummary: '2 synchronized telescopic panels on 2 stepped tracks stacking onto adjacent wall.',
    sourcePage: 5,
    priceTablePage: 9,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '2+1',
    catalogueCode: 'TAV - 2+1 - SYS',
    label: '2+1 (2 Sliding + 1 Fixed)',
    slidingPanelCount: 2,
    fixedPanelCount: 1,
    trackCount: 3,
    requiresWallPocketExtension: false,
    supportedDuties: ['normal-60kg', 'hd-80kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-2-AL KIT', hd: 'TAV-2HD-AL KIT', fixedHardware: 'TAV-AL-FH' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img2_1,
    mechanismSummary: '2 linked telescopic shutters stacking flush over 1 stationary fixed panel (3 lanes).',
    sourcePage: 5,
    priceTablePage: 10,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '3+0',
    catalogueCode: 'TAV - 3+0 - SYS',
    label: '3+0 (3 Sliding + Wall)',
    slidingPanelCount: 3,
    fixedPanelCount: 0,
    trackCount: 3,
    requiresWallPocketExtension: true,
    supportedDuties: ['normal-60kg', 'hd-80kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-3-AL KIT', hd: 'TAV-3HD-AL KIT' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img3_0,
    mechanismSummary: '3 linked telescopic panels (3×/2×/1× travel) stacking onto wall pocket.',
    sourcePage: 5,
    priceTablePage: 11,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '3+1',
    catalogueCode: 'TAV - 3+1 - SYS',
    label: '3+1 (3 Sliding + 1 Fixed)',
    slidingPanelCount: 3,
    fixedPanelCount: 1,
    trackCount: 4,
    requiresWallPocketExtension: false,
    supportedDuties: ['normal-60kg', 'hd-80kg'],
    defaultDuty: 'normal-60kg',
    kitCodes: { normal: 'TAV-3-AL KIT', hd: 'TAV-3HD-AL KIT', fixedHardware: 'TAV-AL-FH' },
    trackProfileCode: 'TAV-TT',
    coverProfileCode: 'TAV-TT-COVER',
    thumbnail: img3_1,
    mechanismSummary: '3 synchronized sliding panels + 1 fixed panel on 4 stepped parallel lanes.',
    sourcePage: 5,
    priceTablePage: 12,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '4+0',
    catalogueCode: 'TAV - 4+0 - HD - SYS',
    label: '4+0 HD (4 Sliding + Wall)',
    slidingPanelCount: 4,
    fixedPanelCount: 0,
    trackCount: 4,
    requiresWallPocketExtension: true,
    supportedDuties: ['hd-80kg'],
    defaultDuty: 'hd-80kg',
    kitCodes: { hd: 'TAV-4HD-AL KIT' },
    trackProfileCode: 'TAV-HD-TT',
    coverProfileCode: 'TAV-HD-TT-COVER',
    thumbnail: img4_0,
    mechanismSummary: '4 Heavy Duty (80 kg) telescopic panels on 4 parallel tracks stacking onto wall.',
    sourcePage: 5,
    priceTablePage: 13,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
  {
    id: '4+1',
    catalogueCode: 'TAV - 4+1 - HD - SYS',
    label: '4+1 HD (4 Sliding + 1 Fixed)',
    slidingPanelCount: 4,
    fixedPanelCount: 1,
    trackCount: 5,
    requiresWallPocketExtension: false,
    supportedDuties: ['hd-80kg'],
    defaultDuty: 'hd-80kg',
    kitCodes: { hd: 'TAV-4HD-AL KIT', fixedHardware: 'TAV-AL-FH' },
    trackProfileCode: 'TAV-HD-TT',
    coverProfileCode: 'TAV-HD-TT-COVER',
    thumbnail: img4_1,
    mechanismSummary: '4 Heavy Duty (80 kg) telescopic panels + 1 fixed panel shown in PDF p.5 Elevation/Section.',
    sourcePage: 5,
    priceTablePage: 14,
    sourceConfidence: 'verified-pdf',
    missingSpecifications: SHARED_MISSING_INTERLOCK_NOTES,
  },
];

export function getTelescopicConfigSpec(configId: TelescopicConfigId): TelescopicConfigSpec {
  return (
    TAVIC_TELESCOPIC_CONFIGS.find((c) => c.id === configId) ?? TAVIC_TELESCOPIC_CONFIGS[3]
  );
}

export function getTelescopicSupportedFinishes(
  configId: TelescopicConfigId,
  duty: TelescopicDutyGrade
): readonly TelescopicFinishSwatch[] {
  // Price tables p.7–14 confirm BM/BG/RG for Normal 60kg, and BM/BG/RG/GRY/CHM for Heavy Duty 80kg
  // (PDF p.5 system header also displays BM, BG, RG, GRY, CHM swatches)
  if (configId === '1+0' && duty === 'normal-60kg') {
    return TAVIC_FINISH_SWATCHES.filter((f) => ['BM', 'BG', 'RG'].includes(f.code));
  }
  if (duty === 'normal-60kg') {
    return TAVIC_FINISH_SWATCHES.filter((f) => ['BM', 'BG', 'RG'].includes(f.code));
  }
  return TAVIC_FINISH_SWATCHES;
}

export function getTelescopicFinishSwatch(code: TelescopicFinishCode): TelescopicFinishSwatch {
  return TAVIC_FINISH_SWATCHES.find((f) => f.code === code) ?? TAVIC_FINISH_SWATCHES[0];
}

export function getTelescopicHandleSpec(sku: TelescopicHandleSku): TelescopicHandleSpec {
  return TAVIC_HANDLES.find((h) => h.sku === sku) ?? TAVIC_HANDLES[0];
}

export function getTelescopicGlassSpec(id: TelescopicGlassTypeId): TelescopicGlassSpec {
  return TAVIC_GLASS_OPTIONS.find((g) => g.id === id) ?? TAVIC_GLASS_OPTIONS[0];
}

export function validateTelescopicDimensions(
  configId: TelescopicConfigId,
  totalWidthMm: number,
  heightMm: number
): TelescopicDimensionValidation {
  const cfg = getTelescopicConfigSpec(configId);
  const panelCount = cfg.slidingPanelCount + cfg.fixedPanelCount;
  const estPanelW = Math.round(totalWidthMm / Math.max(1, panelCount));
  const warnings: string[] = [];
  let blocksConfirmation = false;
  let blockingReason: string | undefined;

  if (configId === '1+0' && estPanelW > TAVIC_TELESCOPIC_LIMITS.maxSinglePanel1Plus0WidthMm) {
    blocksConfirmation = true;
    blockingReason = `TAVIC 1+0 maximum individual panel width is ${TAVIC_TELESCOPIC_LIMITS.maxSinglePanel1Plus0WidthMm} mm (current opening width ${Math.round(totalWidthMm)} mm produces a ${estPanelW} mm panel). Reduce opening width to ≤ 1000 mm or switch to 1+1 / 2+0 / 2+1.`;
    warnings.push(blockingReason);
  } else if (configId === '1+0' && estPanelW > TAVIC_TELESCOPIC_LIMITS.maxPanelWidthMm) {
    warnings.push(
      `TAVIC 1+0 single panel width ${estPanelW} mm is within the ${TAVIC_TELESCOPIC_LIMITS.maxSinglePanel1Plus0WidthMm} mm max limit (PDF p.5 standard table lists 600–950 mm per panel).`
    );
  } else if (estPanelW > TAVIC_TELESCOPIC_LIMITS.maxPanelWidthMm) {
    warnings.push(
      `Estimated panel width ${estPanelW}mm exceeds TAVIC maximum ${TAVIC_TELESCOPIC_LIMITS.maxPanelWidthMm}mm per panel (PDF p.5).`
    );
  }

  if (estPanelW < TAVIC_TELESCOPIC_LIMITS.minPanelWidthMm) {
    warnings.push(
      `Estimated panel width ${estPanelW}mm is below TAVIC minimum ${TAVIC_TELESCOPIC_LIMITS.minPanelWidthMm}mm per panel (PDF p.5).`
    );
  }
  if (heightMm > TAVIC_TELESCOPIC_LIMITS.maxPanelHeightMm) {
    warnings.push(
      `Opening height ${heightMm}mm exceeds TAVIC maximum panel height ${TAVIC_TELESCOPIC_LIMITS.maxPanelHeightMm}mm (PDF p.5).`
    );
  }

  return {
    panelCount,
    slidingPanelCount: cfg.slidingPanelCount,
    fixedPanelCount: cfg.fixedPanelCount,
    estimatedPanelWidthMm: estPanelW,
    panelHeightMm: heightMm,
    isWithinCatalogPanelLimits: warnings.length === 0 && !blocksConfirmation,
    blocksConfirmation,
    blockingReason,
    perConfigLimitNote: TAVIC_TELESCOPIC_LIMITS.perConfigLimitNote,
    warnings,
  };
}
