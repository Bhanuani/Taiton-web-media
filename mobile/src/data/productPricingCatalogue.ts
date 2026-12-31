import type { ProductFinishRecord } from '../domain/catalogModels';

export type CataloguePriceUnit = 'set' | 'pc' | 'mtr' | 'pair';

export interface CataloguePricePoint {
  price: number;
  unit?: CataloguePriceUnit;
}

export interface CatalogueFinishDefinition {
  code: string;
  name: string;
}

export interface CataloguePricingEntry {
  code: string;
  sourcePdf: 'master' | 'office' | 'tavic' | 'railing';
  sourcePage: number;
  material?: string;
  /** Exact finish codes printed for this product/family in the PDF */
  finishes: readonly string[];
  /** Variant / size labels when multiple dimensions/configs exist (empty or ['Standard'] for single-variant) */
  variants: readonly string[];
  /** Map of variantLabel -> finishCode (or '*' if single finish / printed without finish column) -> price */
  prices: Record<string, Record<string, CataloguePricePoint>>;
}

export const OFFICIAL_FINISH_META: Record<string, { name: string; dotHex: string }> = {
  'SSS-316': { name: 'Satin Stainless Steel (SS 316)', dotHex: '#D9DCE0' },
  SSS: { name: 'Satin Stainless Steel', dotHex: '#D9DCE0' },
  PSS: { name: 'Polished Stainless Steel', dotHex: '#EAECEF' },
  'P/S': { name: 'Polished + Satin Stainless Steel', dotHex: '#DFE3E8' },
  CP: { name: 'Chrome Polished', dotHex: '#EEF1F6' },
  BM: { name: 'Black Matt', dotHex: '#252427' },
  BLACK: { name: 'Black Matt Anodized', dotHex: '#1D1D1F' },
  SILVER: { name: 'Silver', dotHex: '#D4D7DD' },
  Mill: { name: 'Mill Finish', dotHex: '#C6CBD2' },
  GP: { name: 'Gold Polished', dotHex: '#D9A744' },
  BG: { name: 'Brush Gold', dotHex: '#CCA04C' },
  GM: { name: 'Gold Matt', dotHex: '#C49945' },
  RG: { name: 'Rose Gold', dotHex: '#CE8C76' },
  RGP: { name: 'Rose Gold Polished', dotHex: '#C67B62' },
  CHM: { name: 'Champagne', dotHex: '#B6A07E' },
  CGP: { name: 'Champagne Gold Polished', dotHex: '#C2AB84' },
  GRY: { name: 'Grey', dotHex: '#6F737A' },
  GREY: { name: 'Grey', dotHex: '#6F737A' },
  WHITE: { name: 'White', dotHex: '#F2F3F5' },
  PVC: { name: 'PVC', dotHex: '#DDE5ED' },
  WOOD: { name: 'Wood', dotHex: '#8E5B3A' },
  AB: { name: 'Antique Brass', dotHex: '#9D7A44' },
  COFFEE: { name: 'Coffee Golden', dotHex: '#6E503B' },
  METAL: { name: 'Metal Body (SSS)', dotHex: '#C9CDD3' },
  STD: { name: 'Standard Catalogue Finish', dotHex: '#86868B' },
};

const p = (price: number, unit?: CataloguePriceUnit): CataloguePricePoint =>
  unit ? { price, unit } : { price };

const single = (
  _finishes: readonly string[],
  map: Record<string, CataloguePricePoint>,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: map,
});

const patchSssBmGpRgp = (
  sss: number,
  bm: number,
  gp: number,
  rgp?: number,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: {
    SSS: p(sss),
    BM: p(bm),
    GP: p(gp),
    ...(rgp !== undefined ? { RGP: p(rgp) } : {}),
  },
});

const ss5Finish = (
  sss: number,
  pss: number,
  bm: number,
  gp: number,
  rgp: number,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: {
    SSS: p(sss),
    PSS: p(pss),
    BM: p(bm),
    GP: p(gp),
    RGP: p(rgp),
  },
});

const alum4Finish = (
  cp: number,
  bm: number,
  gp: number,
  rgp: number,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: {
    CP: p(cp),
    BM: p(bm),
    GP: p(gp),
    RGP: p(rgp),
  },
});

const silverBm = (
  silver: number,
  bm: number,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: {
    SILVER: p(silver),
    BM: p(bm),
  },
});

const sssBm = (
  sss: number,
  bm: number,
): Record<string, Record<string, CataloguePricePoint>> => ({
  Standard: {
    SSS: p(sss),
    BM: p(bm),
  },
});

const rawEntries: CataloguePricingEntry[] = [
  // =========================================================================
  // MASTER PRICE LIST p.7–8 — PATCH FITTINGS & LOCKS (MATERIAL: SS 304)
  // =========================================================================
  { code: 'TPF-1', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2700, 2900, 3200, 3500) },
  { code: 'TPF-2', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(1600, 1800, 2000, 2200) },
  { code: 'TPF-3', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(1600, 1800, 2000, 2200) },
  { code: 'TPF-4', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2300, 2500, 2700, 2900) },
  { code: 'TPF-610', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2100, 2300, 2500, 2700) },
  { code: 'TPF-610 R/L', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(4400, 4800, 4900, 5100) },
  { code: 'TPF-610-ST', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2800, 3200, 3300, 3400) },
  { code: 'TPF-620', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(3500, 4100, 4200, 4400) },
  { code: 'TPF-630 F', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(4400, 4800, 4900, 5100) },
  { code: 'TPF-640', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(950, 1050, 1300, 1500) },
  { code: 'TPF-650', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(1300, 1600, 1700, 1800) },
  { code: 'TPF-660', sourcePdf: 'master', sourcePage: 7, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(1400, 1800, 2000) },

  { code: 'TPF-41 R/L', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(6100, 6400, 6700) },
  { code: 'TPF-51', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(9800, 10200, 10500) },
  { code: 'TFS-ACC-GDP', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(320, 400, 500, 530) },
  { code: 'TPL-1', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2700, 3000, 3300, 3800) },
  {
    code: 'TPL-2A & TPL-2B',
    sourcePdf: 'master',
    sourcePage: 8,
    material: 'SS 304',
    finishes: ['SSS', 'BM', 'GP', 'RGP'],
    variants: ['TPL-2A (Patch Lock)', 'TPL-2B (Strike Box)'],
    prices: {
      'TPL-2A (Patch Lock)': { SSS: p(3800), BM: p(4000), GP: p(4200), RGP: p(4700) },
      'TPL-2B (Strike Box)': { SSS: p(1900), BM: p(2000), GP: p(2200), RGP: p(2500) },
    },
  },
  { code: 'TPL-SDL-3A/3B', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(3200, 3600) },
  { code: 'TPL-SDL-3A', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(3000, 3300) },
  { code: 'TPL-4A-N-S', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(2300, 2800, 3200, 3700) },
  { code: 'TPL-4A/4B-N', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(3100, 3700, 4400, 4800) },
  { code: 'TPL-TL', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(2100, 2200, 2400, 2700) },
  { code: 'TPL-TL-SB', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(2800, 3000, 3200, 3400) },
  { code: 'TPL-3A', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(3000, 3300) },
  { code: 'TPL-3A/3B', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(3200, 3600) },
  { code: 'TSSPL-SDL-G', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(14500, 17200) },
  { code: 'TSSPL-SDL', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(10800, 12900) },
  { code: 'TPF-GC-3', sourcePdf: 'master', sourcePage: 8, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1100) }) },

  // =========================================================================
  // MASTER p.9–11 — DOOR HANDLES (MATERIAL: SS 304)
  // =========================================================================
  {
    code: 'TGH-11',
    sourcePdf: 'master',
    sourcePage: 9,
    material: 'SS 304',
    finishes: ['SSS', 'PSS', 'P/S', 'BM', 'GP', 'RGP'],
    variants: [
      '19mm × 152 × 171mm',
      '19mm × 250 × 269mm',
      '25mm × 300 × 325mm',
      '25mm × 425 × 450mm',
      '32mm × 568 × 600mm',
    ],
    prices: {
      '19mm × 152 × 171mm': { PSS: p(1400), BM: p(1500), GP: p(1800), RGP: p(1900) },
      '19mm × 250 × 269mm': { SSS: p(1600), BM: p(1900) },
      '25mm × 300 × 325mm': { SSS: p(1900), 'P/S': p(2000), BM: p(2100), GP: p(2300), RGP: p(2400) },
      '25mm × 425 × 450mm': { SSS: p(2100), 'P/S': p(2200), BM: p(2400), GP: p(2700), RGP: p(2800) },
      '32mm × 568 × 600mm': { SSS: p(3000), 'P/S': p(3200) },
    },
  },
  {
    code: 'TGH-55',
    sourcePdf: 'master',
    sourcePage: 10,
    material: 'SS 304',
    finishes: ['SSS', 'P/S', 'BM', 'GP', 'RGP'],
    variants: [
      '25mm × 250 × 300mm',
      '25mm × 302 × 450mm',
      '25mm × 350 × 450mm',
      '32mm × 302 × 450mm',
      '25mm × 450 × 600mm',
      '32mm × 450 × 600mm-A',
      '32mm × 480 × 600mm-B',
      '32mm × 600 × 900mm-A',
      '32mm × 700 × 900mm-B',
      '32mm × 1100 × 1300mm',
    ],
    prices: {
      '25mm × 250 × 300mm': { SSS: p(1900), 'P/S': p(2000), BM: p(2400), GP: p(3000), RGP: p(3200) },
      '25mm × 302 × 450mm': { SSS: p(2100), 'P/S': p(2300), BM: p(3000), GP: p(3800), RGP: p(4000) },
      '25mm × 350 × 450mm': { SSS: p(2100), 'P/S': p(2200) },
      '32mm × 302 × 450mm': { SSS: p(2300), 'P/S': p(2400), BM: p(3200), GP: p(3900), RGP: p(4200) },
      '25mm × 450 × 600mm': { SSS: p(2400), BM: p(2900) },
      '32mm × 450 × 600mm-A': { SSS: p(2700), 'P/S': p(3000), BM: p(3500), GP: p(4300), RGP: p(4500) },
      '32mm × 480 × 600mm-B': { SSS: p(2700) },
      '32mm × 600 × 900mm-A': { SSS: p(3700) },
      '32mm × 700 × 900mm-B': { SSS: p(3700), BM: p(4500), GP: p(5400), RGP: p(5700) },
      '32mm × 1100 × 1300mm': { SSS: p(7500), BM: p(7800), GP: p(8200), RGP: p(8600) },
    },
  },
  {
    code: 'TGHL-55',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['SSS', 'BM', 'GP', 'RGP'],
    variants: ['35mm × 1125mm × 1500mm'],
    prices: {
      '35mm × 1125mm × 1500mm': { SSS: p(20000), BM: p(25900), GP: p(29700), RGP: p(32400) },
    },
  },
  {
    code: 'TGH-552-ED',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['SSS', 'BM', 'GP', 'RGP'],
    variants: ['450mm (298mm C-to-C)', '600mm (450mm C-to-C)'],
    prices: {
      '450mm (298mm C-to-C)': { SSS: p(4800), BM: p(5100), GP: p(5600), RGP: p(5800) },
      '600mm (450mm C-to-C)': { SSS: p(5600), BM: p(6000), GP: p(6400), RGP: p(6700) },
    },
  },
  {
    code: 'TGH-554-ED',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['SSS', 'BM', 'GP', 'RGP'],
    variants: ['400mm (380mm C-to-C)', '800mm (780mm C-to-C)'],
    prices: {
      '400mm (380mm C-to-C)': { SSS: p(3600), BM: p(4000), GP: p(4800), RGP: p(5000) },
      '800mm (780mm C-to-C)': { SSS: p(5900), BM: p(6200), GP: p(6800), RGP: p(7000) },
    },
  },
  {
    code: 'TGH-664',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['SSS'],
    variants: ['32mm × 300-800mm × 900mm'],
    prices: { '32mm × 300-800mm × 900mm': { SSS: p(6400) } },
  },
  {
    code: 'TGH-11-D',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['SSS'],
    variants: ['250mm / 275mm', '300mm / 325mm', '450mm / 475mm', '600mm / 625mm'],
    prices: {
      '250mm / 275mm': { SSS: p(3200) },
      '300mm / 325mm': { SSS: p(3500) },
      '450mm / 475mm': { SSS: p(3700) },
      '600mm / 625mm': { SSS: p(4100) },
    },
  },
  {
    code: 'TGH-11-D-BM',
    sourcePdf: 'master',
    sourcePage: 11,
    material: 'SS 304',
    finishes: ['BM'],
    variants: ['250mm / 275mm', '300mm / 325mm', '450mm / 475mm', '600mm / 625mm'],
    prices: {
      '250mm / 275mm': { BM: p(3700) },
      '300mm / 325mm': { BM: p(4000) },
      '450mm / 475mm': { BM: p(4300) },
      '600mm / 625mm': { BM: p(4600) },
    },
  },

  // =========================================================================
  // MASTER p.12–13 — WALL CONNECTING, RAILS & OFFICE HARDWARE
  // =========================================================================
  {
    code: 'TGL-WCP-22',
    sourcePdf: 'master',
    sourcePage: 12,
    material: 'Aluminium Anodized',
    finishes: ['SILVER', 'BLACK', 'SSS', 'GP', 'RGP'],
    variants: ['3 Mtr', '4 Mtr', '5 Mtr'],
    prices: {
      '3 Mtr': { SILVER: p(4100), SSS: p(4400), BLACK: p(5000), GP: p(6200), RGP: p(6600) },
      '4 Mtr': { SILVER: p(5500), BLACK: p(6700) },
      '5 Mtr': { SILVER: p(6900) },
    },
  },
  {
    code: 'TDR-1',
    sourcePdf: 'master',
    sourcePage: 12,
    material: 'SS 304',
    finishes: ['SSS'],
    variants: ['1 Mtr', '1.2 Mtr'],
    prices: {
      '1 Mtr': { SSS: p(6300) },
      '1.2 Mtr': { SSS: p(7100) },
    },
  },
  {
    code: 'TDR-2',
    sourcePdf: 'master',
    sourcePage: 12,
    material: 'SS 304',
    finishes: ['SSS'],
    variants: ['1 Mtr', '1.2 Mtr'],
    prices: {
      '1 Mtr': { SSS: p(7000) },
      '1.2 Mtr': { SSS: p(7800) },
    },
  },
  { code: 'TAGH-1', sourcePdf: 'master', sourcePage: 13, material: 'Aluminium', finishes: ['SILVER', 'BM'], variants: ['Standard'], prices: silverBm(2700, 2800) },
  { code: 'TAGL-11-SB', sourcePdf: 'master', sourcePage: 13, material: 'Aluminium', finishes: ['SILVER', 'BM'], variants: ['Standard'], prices: silverBm(5000, 5300) },
  { code: 'TAGL-11-SP', sourcePdf: 'master', sourcePage: 13, material: 'Aluminium', finishes: ['SILVER', 'BM'], variants: ['Standard'], prices: silverBm(430, 540) },
  {
    code: 'TAGHL-11-SET',
    sourcePdf: 'master',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['SILVER', 'BM'],
    variants: ['TAGHL-11-K2K', 'TAGHL-11-K2N'],
    prices: {
      'TAGHL-11-K2K': { SILVER: p(11700), BM: p(12300) },
      'TAGHL-11-K2N': { SILVER: p(11800), BM: p(12400) },
    },
  },
  {
    code: 'TAGHL-33-SET',
    sourcePdf: 'master',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['SILVER', 'BM'],
    variants: ['TAGHL-33-K2K', 'TAGHL-33-K2N'],
    prices: {
      'TAGHL-33-K2K': { SILVER: p(11700), BM: p(12300) },
      'TAGHL-33-K2N': { SILVER: p(11800), BM: p(12400) },
    },
  },

  // =========================================================================
  // MASTER p.15–22 — SHOWER HINGES, CONNECTORS, PROFILES, SLIDING SYSTEMS
  // =========================================================================
  { code: 'TSH-1', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(2400, 2400, 2800, 3700, 4000) },
  { code: 'TSH-OFS-1', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(2600, 2600, 3100, 3800, 4100) },
  { code: 'TSH-2', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(3600, 3600, 4300, 5900, 6100) },
  { code: 'TSH-2T', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(8400, 8400, 9800, 10200, 10600) },
  { code: 'TSH-3', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(3800, 3800, 4500, 6000, 6400) },
  { code: 'TSH-4', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(4200, 4200, 4800, 6400, 6700) },
  { code: 'TSH-5', sourcePdf: 'master', sourcePage: 15, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(2200, 2200, 2600, 3500, 3700) },
  { code: 'TASH-1', sourcePdf: 'master', sourcePage: 15, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(1400, 1500, 1900, 1900) },
  { code: 'TASH-2', sourcePdf: 'master', sourcePage: 15, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(2100, 2200, 2700, 2700) },
  { code: 'TASH-3', sourcePdf: 'master', sourcePage: 15, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(2200, 2300, 2800, 2800) },
  { code: 'TASH-4', sourcePdf: 'master', sourcePage: 15, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(2400, 2500, 3000, 3000) },

  { code: 'TGC-1', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(410, 410, 650, 700, 750) },
  { code: 'TGC-2', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(600, 600, 850, 900, 1000) },
  { code: 'TGC-3', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(600, 600, 850, 900, 1000) },
  { code: 'TGC-4', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(550, 550, 830, 880, 1000) },
  { code: 'TGC-5', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(600, 600, 850, 900, 1000) },
  { code: 'TGH-TB-1', sourcePdf: 'master', sourcePage: 16, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(2100, 2100, 2800, 3600, 4100) },
  {
    code: 'TGH-TB-ED',
    sourcePdf: 'master',
    sourcePage: 16,
    material: 'SS 304',
    finishes: ['SSS', 'PSS', 'BM', 'GM', 'RG', 'CHM'],
    variants: ['Standard'],
    prices: single(['SSS', 'PSS', 'BM', 'GM', 'RG', 'CHM'], {
      SSS: p(3200),
      PSS: p(3200),
      BM: p(3800),
      GM: p(4400),
      RG: p(4400),
      CHM: p(4400),
    }),
  },
  { code: 'TDK-1', sourcePdf: 'master', sourcePage: 16, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(700, 750, 800, 840) },
  { code: 'TDK-2', sourcePdf: 'master', sourcePage: 16, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(710, 750, 810, 850) },

  { code: 'TSKH-AL-1', sourcePdf: 'master', sourcePage: 17, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(390, 390, 550, 600) },
  { code: 'TSKH-AL-2', sourcePdf: 'master', sourcePage: 17, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(520, 520, 650, 720) },
  { code: 'TSKH-AL-3', sourcePdf: 'master', sourcePage: 17, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(600, 600, 750, 830) },
  { code: 'TSKH-1', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(650, 650, 850, 1100, 1150) },
  { code: 'TSKH-2', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(720, 720, 920, 1200, 1250) },
  { code: 'TSKH-2A', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(730, 730, 970, 1250, 1300) },
  { code: 'TSKH-3', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(1100, 1100, 1400, 1700, 1800) },
  { code: 'TSKH-4', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: ss5Finish(1000, 1000, 1300, 1600, 1700) },
  {
    code: 'TSKH-ACC-19',
    sourcePdf: 'master',
    sourcePage: 17,
    material: 'SS 304',
    finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'],
    variants: ['1.6 Mtr', '2 Mtr', '3 Mtr'],
    prices: {
      '1.6 Mtr': { SSS: p(1750), PSS: p(1900), BM: p(2100), GP: p(2700), RGP: p(2900) },
      '2 Mtr': { SSS: p(1800), PSS: p(1950), BM: p(2200), GP: p(2800), RGP: p(3000) },
      '3 Mtr': { SSS: p(2500), PSS: p(2900), BM: p(3600), GP: p(4400), RGP: p(4700) },
    },
  },
  { code: 'TSSKH-1-ED', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: single(['PSS', 'BM', 'GP', 'RGP'], { PSS: p(650), BM: p(750), GP: p(850), RGP: p(900) }) },
  { code: 'TSSKH-2-ED', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: single(['PSS', 'BM', 'GP', 'RGP'], { PSS: p(730), BM: p(850), GP: p(950), RGP: p(1000) }) },
  { code: 'TSSKH-3-ED', sourcePdf: 'master', sourcePage: 17, material: 'SS 304', finishes: ['PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: single(['PSS', 'BM', 'GP', 'RGP'], { PSS: p(1050), BM: p(1300), GP: p(1450), RGP: p(1550) }) },
  {
    code: 'TSL-11-TRACK',
    sourcePdf: 'master',
    sourcePage: 17,
    material: 'SS 304',
    finishes: ['SSS', 'PSS', 'BM', 'GP', 'RGP'],
    variants: ['1.6 Mtr', '2 Mtr', '3 Mtr'],
    prices: {
      '1.6 Mtr': { SSS: p(2300), PSS: p(2600), BM: p(3200), GP: p(4200), RGP: p(4400) },
      '2 Mtr': { SSS: p(2900), PSS: p(3000), BM: p(3500), GP: p(4300), RGP: p(4500) },
      '3 Mtr': { SSS: p(4600), PSS: p(4600), BM: p(5400), GP: p(6400), RGP: p(7000) },
    },
  },

  {
    code: 'TPS-1',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM', 'GP', 'RGP'],
    variants: ['Standard (8/10/12mm)', '8 Feet'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(300), BM: p(330), GP: p(540), RGP: p(540) },
      '8 Feet': { PVC: p(350), BM: p(390) },
    },
  },
  { code: 'TPS-2', sourcePdf: 'master', sourcePage: 18, finishes: ['PVC'], variants: ['8/10/12mm'], prices: { '8/10/12mm': { PVC: p(300) } } },
  {
    code: 'TPS-3',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM', 'GP'],
    variants: ['Standard (8/10/12mm)', '8 Feet'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(300), BM: p(330), GP: p(540) },
      '8 Feet': { PVC: p(350) },
    },
  },
  {
    code: 'TPS-4',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM', 'GP'],
    variants: ['Standard (8/10/12mm)', '8 Feet'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(300), BM: p(330), GP: p(540) },
      '8 Feet': { PVC: p(350) },
    },
  },
  {
    code: 'TPS-7',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM'],
    variants: ['Standard (8/10/12mm)', '8 Feet (10mm)'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(300), BM: p(330) },
      '8 Feet (10mm)': { BM: p(390) },
    },
  },
  {
    code: 'TPS-9',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM'],
    variants: ['Standard (8/10/12mm)', '8 Feet'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(300), BM: p(330) },
      '8 Feet': { PVC: p(350), BM: p(390) },
    },
  },
  {
    code: 'TPS-M1',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC', 'BM', 'GP', 'RGP'],
    variants: ['Standard (8/10/12mm)', '8 Feet (10mm)'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(1150), BM: p(1250), GP: p(1600), RGP: p(1600) },
      '8 Feet (10mm)': { PVC: p(1450), BM: p(1550) },
    },
  },
  { code: 'TPS-M2', sourcePdf: 'master', sourcePage: 18, finishes: ['PVC'], variants: ['8/10/12mm'], prices: { '8/10/12mm': { PVC: p(1150) } } },
  { code: 'TPS-M3', sourcePdf: 'master', sourcePage: 18, finishes: ['PVC'], variants: ['8/10/12mm'], prices: { '8/10/12mm': { PVC: p(1150) } } },
  {
    code: 'TPS-SL-BR-11',
    sourcePdf: 'master',
    sourcePage: 18,
    finishes: ['PVC'],
    variants: ['Standard (8/10/12mm)', '8 Feet (10/12mm)'],
    prices: {
      'Standard (8/10/12mm)': { PVC: p(890) },
      '8 Feet (10/12mm)': { PVC: p(970) },
    },
  },
  { code: 'TPS-SL-BR-22', sourcePdf: 'master', sourcePage: 18, finishes: ['PVC'], variants: ['9 Feet (12mm)'], prices: { '9 Feet (12mm)': { PVC: p(1100) } } },
  { code: 'TPS-IS', sourcePdf: 'master', sourcePage: 18, finishes: ['PVC'], variants: ['3 Mtr (10/12mm)'], prices: { '3 Mtr (10/12mm)': { PVC: p(1150) } } },
  { code: 'TAV-PS-1', sourcePdf: 'master', sourcePage: 18, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(400) }) },
  { code: 'TAV-PS-2', sourcePdf: 'master', sourcePage: 18, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(420) }) },

  {
    code: 'TESL-SS-KIT',
    sourcePdf: 'master',
    sourcePage: 19,
    material: 'Aluminium',
    finishes: ['PSS', 'BM', 'GP', 'RG'],
    variants: ['Standard'],
    prices: single(['PSS', 'BM', 'GP', 'RG'], { PSS: p(4200), BM: p(5200), GP: p(6300), RG: p(7200) }),
  },
  { code: 'TESL-SS-90-CNTR', sourcePdf: 'master', sourcePage: 19, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: alum4Finish(1250, 1350, 1450, 1550) },
  {
    code: 'TESL-SS-180-TRACK',
    sourcePdf: 'master',
    sourcePage: 19,
    material: 'Aluminium',
    finishes: ['CP', 'BM', 'GP', 'RGP'],
    variants: ['1.6 Mtr', '2 Mtr', '3 Mtr'],
    prices: {
      '1.6 Mtr': { CP: p(4700), BM: p(5600), GP: p(6300), RGP: p(6900) },
      '2 Mtr': { CP: p(5900), BM: p(6700), GP: p(7400), RGP: p(8000) },
      '3 Mtr': { CP: p(8900), BM: p(9800), GP: p(11000), RGP: p(11600) },
    },
  },
  { code: 'TGL-UPR', sourcePdf: 'master', sourcePage: 19, material: 'Aluminium', finishes: ['CP', 'BM', 'GP', 'RGP'], variants: ['13 × 20 × 2400mm'], prices: { '13 × 20 × 2400mm': { CP: p(3200), BM: p(3800), GP: p(4500), RGP: p(5200) } } },
  { code: 'TSL-HN-50', sourcePdf: 'master', sourcePage: 19, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(1650, 1900, 2100, 2250) },
  { code: 'TSL-WPB', sourcePdf: 'master', sourcePage: 19, finishes: ['STD'], variants: ['2 Mtr (50×60×2000mm)'], prices: { '2 Mtr (50×60×2000mm)': { STD: p(6000) } } },

  { code: 'TSL-11-KIT', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: single(['PSS', 'BM', 'GP', 'RGP'], { PSS: p(14000), BM: p(18000), GP: p(21500), RGP: p(22500) }) },
  { code: 'TSL-11-A1', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS'], variants: ['Standard'], prices: single(['PSS'], { PSS: p(5300, 'set') }) },
  { code: 'TSL-11-A2', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: single(['PSS', 'BM', 'GP', 'RGP'], { PSS: p(2000, 'set'), BM: p(2000, 'set'), GP: p(2200, 'set'), RGP: p(2200, 'set') }) },
  { code: 'TSL-11-A3', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS'], variants: ['Standard'], prices: single(['PSS'], { PSS: p(1300, 'pc') }) },
  { code: 'TSL-11-A4', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS'], variants: ['Standard'], prices: single(['PSS'], { PSS: p(1900, 'pc') }) },
  { code: 'TSL-11-A6', sourcePdf: 'master', sourcePage: 20, material: 'SS 304', finishes: ['PSS'], variants: ['Standard'], prices: single(['PSS'], { PSS: p(1750, 'pc') }) },

  { code: 'TSL-WD-100', sourcePdf: 'master', sourcePage: 21, material: 'Aluminium', finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1950) }) },
  {
    code: 'TSL-TRACK-E2',
    sourcePdf: 'master',
    sourcePage: 21,
    material: 'Aluminium',
    finishes: ['SILVER', 'BLACK'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(2300), BLACK: p(2750) },
      '3 Mtr': { SILVER: p(3400), BLACK: p(4100) },
      '4 Mtr': { SILVER: p(4600), BLACK: p(5500) },
    },
  },
  { code: 'TSL-WD-100-SC-KIT', sourcePdf: 'master', sourcePage: 21, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(5100) }) },
  {
    code: 'TSL-44-B1-SC TRACK',
    sourcePdf: 'master',
    sourcePage: 21,
    material: 'Aluminium Alloy',
    finishes: ['SILVER', 'BM'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '6 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(4000) },
      '3 Mtr': { SILVER: p(6000) },
      '4 Mtr': { SILVER: p(8000) },
      '6 Mtr': { SILVER: p(12000), BM: p(14300) },
    },
  },
  { code: 'TSL-GL-120', sourcePdf: 'master', sourcePage: 21, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(3200) }) },
  { code: 'TSL-44-A1-SC KIT-1', sourcePdf: 'master', sourcePage: 21, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(7700, 8600) },
  { code: 'TSL-44-A1-SC KIT-2', sourcePdf: 'master', sourcePage: 21, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(8600, 9500) },
  {
    code: 'TSL-44-B3-SC TRACK',
    sourcePdf: 'master',
    sourcePage: 21,
    material: 'Aluminium Alloy',
    finishes: ['SILVER', 'BLACK'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '6 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(6000) },
      '3 Mtr': { SILVER: p(9000) },
      '4 Mtr': { SILVER: p(12000) },
      '6 Mtr': { SILVER: p(18000), BLACK: p(21200) },
    },
  },
  {
    code: 'TSL-44-A1 KIT',
    sourcePdf: 'master',
    sourcePage: 22,
    material: 'SS 304',
    finishes: ['SSS', 'BM', 'GP', 'RGP', 'METAL'],
    variants: ['Standard'],
    prices: single(['SSS', 'BM', 'GP', 'RGP', 'METAL'], {
      SSS: p(4200),
      BM: p(4500),
      GP: p(4800),
      RGP: p(5100),
      METAL: p(5300),
    }),
  },
  { code: 'TSL-44-A2 KIT', sourcePdf: 'master', sourcePage: 22, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(6300, 7000, 7500, 8100) },
  { code: 'TSL-44-A5', sourcePdf: 'master', sourcePage: 22, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(700, 840, 1050, 1150) },
  { code: 'TSL-44-A9', sourcePdf: 'master', sourcePage: 22, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(310) }) },
  { code: 'TSL-44-A6', sourcePdf: 'master', sourcePage: 22, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(650) }) },
  { code: 'TSL-HN-10', sourcePdf: 'master', sourcePage: 22, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1950, 2300) },
  {
    code: 'TSL-44-B1 Track',
    sourcePdf: 'master',
    sourcePage: 22,
    material: 'Aluminium Anodized',
    finishes: ['SILVER', 'BLACK', 'GP', 'RGP'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(4400), BLACK: p(5300), GP: p(6550), RGP: p(7000) },
      '3 Mtr': { SILVER: p(6600), BLACK: p(7950), GP: p(9820), RGP: p(10500) },
      '4 Mtr': { SILVER: p(8800), BLACK: p(10600), GP: p(13100), RGP: p(14000) },
    },
  },
  {
    code: 'TSL-44-B2 Track',
    sourcePdf: 'master',
    sourcePage: 22,
    material: 'Aluminium Anodized',
    finishes: ['SILVER', 'BLACK', 'GP', 'RGP'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(5750), BLACK: p(6900), GP: p(8600), RGP: p(9200) },
      '3 Mtr': { SILVER: p(8620), BLACK: p(10350), GP: p(12900), RGP: p(13800) },
      '4 Mtr': { SILVER: p(11500), BLACK: p(13800), GP: p(17200), RGP: p(18400) },
    },
  },
  {
    code: 'TSL-44-B3 Track',
    sourcePdf: 'master',
    sourcePage: 22,
    material: 'Aluminium Anodized',
    finishes: ['SILVER', 'BLACK', 'GP', 'RGP'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '5 Mtr'],
    prices: {
      '2 Mtr': { SILVER: p(4800), BLACK: p(5700), GP: p(7200), RGP: p(7700) },
      '3 Mtr': { SILVER: p(7200), BLACK: p(8550), GP: p(10800), RGP: p(11550) },
      '4 Mtr': { SILVER: p(9600), BLACK: p(11400), GP: p(14400), RGP: p(15400) },
      '5 Mtr': { SILVER: p(12000), BLACK: p(14250), GP: p(18000), RGP: p(19250) },
    },
  },

  // =========================================================================
  // MASTER p.24–28 — SPIDER FITTINGS (SS 316) & PLATES / CANOPY (SS 304)
  // =========================================================================
  { code: 'TSP-A22', sourcePdf: 'master', sourcePage: 24, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(2600), PSS: p(2800) }) },
  { code: 'TSP-A44', sourcePdf: 'master', sourcePage: 24, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(2900), PSS: p(3300) }) },
  { code: 'TSP-A2', sourcePdf: 'master', sourcePage: 25, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(5100), PSS: p(5500) }) },
  { code: 'TSP-A4', sourcePdf: 'master', sourcePage: 25, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(5900), PSS: p(6000) }) },
  { code: 'TSP-B-201', sourcePdf: 'master', sourcePage: 25, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(2400) }) },
  { code: 'TSP-B-202', sourcePdf: 'master', sourcePage: 25, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(3500) }) },
  { code: 'TSP-B-202A', sourcePdf: 'master', sourcePage: 26, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(3800) }) },
  { code: 'TSP-B-203', sourcePdf: 'master', sourcePage: 26, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(4000) }) },
  { code: 'TSP-B-204', sourcePdf: 'master', sourcePage: 26, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(5400) }) },
  { code: 'TSP-B-221', sourcePdf: 'master', sourcePage: 26, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(3400) }) },
  { code: 'TSP-B-222', sourcePdf: 'master', sourcePage: 26, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(4400) }) },
  { code: 'TSP-B-222A', sourcePdf: 'master', sourcePage: 27, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(5100) }) },
  { code: 'TSP-B-223', sourcePdf: 'master', sourcePage: 27, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(6200) }) },
  { code: 'TSP-B-224', sourcePdf: 'master', sourcePage: 27, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(6700) }) },
  { code: 'TSP-SP-200', sourcePdf: 'master', sourcePage: 27, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['200mm'], prices: { '200mm': { SSS: p(8100) } } },
  { code: 'TSP-SP-300', sourcePdf: 'master', sourcePage: 27, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['300mm'], prices: { '300mm': { SSS: p(10200) } } },
  {
    code: 'TSP-SP-350',
    sourcePdf: 'master',
    sourcePage: 27,
    material: 'SS 304',
    finishes: ['SSS', 'PSS'],
    variants: ['350mm', '400mm', '450mm'],
    prices: { '350mm': { SSS: p(12400) }, '400mm': { SSS: p(14600) }, '450mm': { SSS: p(16700) } },
  },
  { code: 'TSP-FP-200', sourcePdf: 'master', sourcePage: 27, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['200mm'], prices: { '200mm': { SSS: p(9700) } } },
  { code: 'TSP-FP-300', sourcePdf: 'master', sourcePage: 27, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['300mm'], prices: { '300mm': { SSS: p(10800) } } },
  {
    code: 'TSP-FP-350',
    sourcePdf: 'master',
    sourcePage: 27,
    material: 'SS 304',
    finishes: ['SSS', 'PSS'],
    variants: ['350mm', '400mm', '450mm'],
    prices: { '350mm': { SSS: p(11800) }, '400mm': { SSS: p(14000) }, '450mm': { SSS: p(17200) } },
  },
  { code: 'TSP-FB-FL', sourcePdf: 'master', sourcePage: 28, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(1100), PSS: p(1500) }) },
  { code: 'TSP-AFB-36-FL', sourcePdf: 'master', sourcePage: 28, material: 'SS 316', finishes: ['SSS-316', 'PSS'], variants: ['Standard'], prices: single(['SSS-316', 'PSS'], { 'SSS-316': p(2000), PSS: p(2200) }) },
  { code: 'TSP-SH-01', sourcePdf: 'master', sourcePage: 28, material: 'SS 304 / MS Base', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1300) }) },
  { code: 'TCF-01', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(7300) }) },
  { code: 'TCF-02', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(7700) }) },
  { code: 'TCF-03', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(6700) }) },
  { code: 'TCF-316', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(12400) }) },
  {
    code: 'TCF-ROD-12mm/16mm',
    sourcePdf: 'master',
    sourcePage: 28,
    material: 'SS 304',
    finishes: ['SSS', 'PSS'],
    variants: ['12mm', '16mm'],
    prices: {
      '12mm': { SSS: p(2600, 'mtr') },
      '16mm': { SSS: p(2800, 'mtr') },
    },
  },
  { code: 'TCF-01-S', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(2800) }) },
  { code: 'TCF-02-S', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(2600) }) },
  { code: 'TCF-03-S', sourcePdf: 'master', sourcePage: 28, material: 'SS 304', finishes: ['SSS', 'PSS'], variants: ['Standard'], prices: single(['SSS', 'PSS'], { SSS: p(1800) }) },

  // =========================================================================
  // MASTER p.30, 33, 34 — SLIDING FOLDING & FRAMELESS TELESCOPIC
  // =========================================================================
  { code: 'TSFS-A16', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(5500) }) },
  { code: 'TSFS-A17', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(5400) }) },
  { code: 'TSFS-A13 L/R', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(10000) }) },
  { code: 'TSFS-A6', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(7600) }) },
  { code: 'TSFS-A10', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(9000) }) },
  { code: 'TSFS-A12', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(8600) }) },
  { code: 'TSFS-A11', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(5400) }) },
  { code: 'TSFS-A14', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(4400) }) },
  { code: 'TSFS-A18 L/R', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(5600) }) },
  { code: 'TSFS-A9', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(4600) }) },
  { code: 'TSFS-TT', sourcePdf: 'master', sourcePage: 33, material: 'Aluminium', finishes: ['SILVER'], variants: ['3 Mtr', '4 Mtr'], prices: { '3 Mtr': { SILVER: p(16650) }, '4 Mtr': { SILVER: p(22200) } } },
  { code: 'TSFS-BT', sourcePdf: 'master', sourcePage: 33, material: 'SS 304', finishes: ['SSS'], variants: ['3 Mtr', '4 Mtr'], prices: { '3 Mtr': { SSS: p(10450) }, '4 Mtr': { SSS: p(13930) } } },
  { code: 'TWSF-01', sourcePdf: 'master', sourcePage: 33, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(9000) }) },
  { code: 'TWSF-02', sourcePdf: 'master', sourcePage: 33, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(8100) }) },
  { code: 'TWSF-03', sourcePdf: 'master', sourcePage: 33, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(17300) }) },
  { code: 'TWSF-04', sourcePdf: 'master', sourcePage: 33, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(13500) }) },
  { code: 'TWSF-05', sourcePdf: 'master', sourcePage: 33, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(3200) }) },
  { code: 'TWSF-011', sourcePdf: 'master', sourcePage: 33, material: 'Aluminium', finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(4900, 'mtr') } } },
  { code: 'TWSF-043', sourcePdf: 'master', sourcePage: 33, material: 'Aluminium', finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(2700, 'mtr') } } },
  { code: 'TWSL-ACC-22', sourcePdf: 'master', sourcePage: 33, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(2600) }) },

  { code: 'TSL-FL-02', sourcePdf: 'master', sourcePage: 34, finishes: ['SILVER', 'BM'], variants: ['2 Door System'], prices: { '2 Door System': { SILVER: p(48500), BM: p(48500) } } },
  { code: 'TSL-FL-03', sourcePdf: 'master', sourcePage: 34, finishes: ['SILVER', 'BM'], variants: ['3 Door System'], prices: { '3 Door System': { SILVER: p(60000), BM: p(60000) } } },
  { code: 'TSL-FL-04', sourcePdf: 'master', sourcePage: 34, finishes: ['SILVER', 'BM'], variants: ['4 Door System'], prices: { '4 Door System': { SILVER: p(71000), BM: p(71000) } } },
  {
    code: 'TAV-HD-TT',
    sourcePdf: 'master',
    sourcePage: 34,
    material: 'Aluminium',
    finishes: ['SILVER', 'BM'],
    variants: ['5 Mtr', '6 Mtr'],
    prices: {
      '5 Mtr': { SILVER: p(11500), BM: p(12080) },
      '6 Mtr': { SILVER: p(13800), BM: p(14500) },
    },
  },
  {
    code: 'TAV-HD-TT-COVER-FL',
    sourcePdf: 'master',
    sourcePage: 34,
    material: 'Aluminium',
    finishes: ['SILVER', 'BM'],
    variants: ['5 Mtr', '6 Mtr'],
    prices: {
      '5 Mtr': { SILVER: p(6300), BM: p(6800) },
      '6 Mtr': { SILVER: p(7500), BM: p(8160) },
    },
  },

  // =========================================================================
  // MASTER p.37–50 — AUTOMATICS, SENSORS, RFID, DIGITAL BIOMETRIC LOCKS
  // =========================================================================
  { code: 'TAM-PS-01', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['4.2 Mtr', '6.0 Mtr'], prices: { '4.2 Mtr': { STD: p(172000, 'set') }, '6.0 Mtr': { STD: p(189000, 'set') } } },
  { code: 'TAM-PS-01 TRACK', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['4.2 Mtr', '6.0 Mtr'], prices: { '4.2 Mtr': { STD: p(41000) }, '6.0 Mtr': { STD: p(68000) } } },
  { code: 'TAM-PS-01-CNTR', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(43000) }) },
  { code: 'TAM-PS-01-MT', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(43000) }) },
  { code: 'TAM-PS-01-PS', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1800) }) },
  { code: 'TAM-TB', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(810, 'mtr') }) },
  { code: 'TAM-BC', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1300) }) },
  { code: 'TAM-PS-01-RC', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(4500) }) },
  { code: 'TAM-PS-01-TW', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(3800) }) },
  { code: 'TAM-PS-01-STPR', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1300) }) },
  { code: 'TAM-PS-01-HGR', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(3400, 'pc') }) },
  { code: 'TAM-SLB', sourcePdf: 'master', sourcePage: 37, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(9700) }) },

  { code: 'TAM-ES-01', sourcePdf: 'master', sourcePage: 38, finishes: ['STD'], variants: ['2.5 Mtr', '4.2 Mtr'], prices: { '2.5 Mtr': { STD: p(97000, 'set') }, '4.2 Mtr': { STD: p(129000, 'set') } } },
  { code: 'TAM-EXP-01', sourcePdf: 'master', sourcePage: 38, finishes: ['STD'], variants: ['2.4 Mtr', '4.2 Mtr'], prices: { '2.4 Mtr': { STD: p(75000, 'set') }, '4.2 Mtr': { STD: p(97000, 'set') } } },
  { code: 'TAM-ASD-01', sourcePdf: 'master', sourcePage: 39, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(91000) }) },
  { code: 'TAM-CASD-03', sourcePdf: 'master', sourcePage: 39, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(118000) }) },
  { code: 'TAM-MS-THS', sourcePdf: 'tavic', sourcePage: 33, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(20500) }) },
  { code: 'TAM-MS-ZS', sourcePdf: 'master', sourcePage: 41, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(15000) }) },
  { code: 'TAM-MS', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(8900) }) },
  { code: 'TAM-GAC', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['1 Mtr', '1.5 Mtr'], prices: { '1 Mtr': { STD: p(9900) }, '1.5 Mtr': { STD: p(14200) } } },
  { code: 'TAM-GFG', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1250) }) },
  { code: 'TAM-WFG', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1950) }) },
  { code: 'TAM-WPB', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(20000) }) },
  { code: 'TAM-PS-01-EL', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(6900) }) },
  { code: 'TAM-ES-01-EL', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(6900) }) },
  { code: 'TAM-SW-11', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1000) }) },
  { code: 'SW-11M', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1400) }) },
  { code: 'TAM-FP', sourcePdf: 'master', sourcePage: 42, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(16700, 'pc') }) },
  { code: 'TAM-FP-CARD', sourcePdf: 'master', sourcePage: 42, finishes: ['WHITE', 'BLACK'], variants: ['Standard'], prices: single(['WHITE', 'BLACK'], { WHITE: p(160), BLACK: p(160) }) },

  { code: 'TAM-RF-LEANA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(12400) }) },
  { code: 'TAM-RF-URBANA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['SSS', 'BM', 'GM'], variants: ['Standard'], prices: single(['SSS', 'BM', 'GM'], { SSS: p(12500), BM: p(14000), GM: p(14000) }) },
  { code: 'TAM-RF-ARENA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['SSS', 'PSS', 'GM'], variants: ['Standard'], prices: single(['SSS', 'PSS', 'GM'], { SSS: p(16100), PSS: p(16100), GM: p(16100) }) },
  { code: 'TAM-RF-MAGNA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(21100) }) },
  { code: 'TAM-RF-PLATINA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['COFFEE'], variants: ['Standard'], prices: single(['COFFEE'], { COFFEE: p(23500) }) },
  { code: 'TAM-RF-SLATINA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['SSS', 'CHM', 'BM'], variants: ['Standard'], prices: single(['SSS', 'CHM', 'BM'], { SSS: p(22000) }) },
  {
    code: 'TAM-RF-DIVINA-R/L',
    sourcePdf: 'master',
    sourcePage: 44,
    finishes: ['SSS'],
    variants: ['With Bluetooth', 'Without Bluetooth'],
    prices: { 'With Bluetooth': { SSS: p(30000) }, 'Without Bluetooth': { SSS: p(23000) } },
  },
  { code: 'TAM-RF-SLIM', sourcePdf: 'master', sourcePage: 44, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(17000) }) },
  { code: 'TAM-RF-VIVIANA-R/L', sourcePdf: 'master', sourcePage: 44, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(14000) }) },
  { code: 'TAM-RF-CARD', sourcePdf: 'master', sourcePage: 45, finishes: ['WHITE', 'BM'], variants: ['Standard'], prices: single(['WHITE', 'BM'], { WHITE: p(160), BM: p(160) }) },
  { code: 'TAM-RF-QC-CARD', sourcePdf: 'master', sourcePage: 45, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(2100) }) },
  { code: 'TAM-RF-CR', sourcePdf: 'master', sourcePage: 45, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(26000) }) },
  { code: 'TAM-RF-PDA', sourcePdf: 'master', sourcePage: 45, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(76000) }) },
  { code: 'TAM-RF-PS', sourcePdf: 'master', sourcePage: 45, finishes: ['WHITE', 'BLACK', 'GREY'], variants: ['Standard'], prices: single(['WHITE', 'BLACK', 'GREY'], { WHITE: p(3500), BLACK: p(3800), GREY: p(3800) }) },
  { code: 'TAM-RF-PS-PRO', sourcePdf: 'master', sourcePage: 45, finishes: ['BLACK'], variants: ['Standard'], prices: single(['BLACK'], { BLACK: p(6300) }) },
  { code: 'TAM-RF-SW', sourcePdf: 'master', sourcePage: 45, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(26000) }) },
  { code: 'TAM-RF-ECS', sourcePdf: 'master', sourcePage: 46, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(185000) }) },
  { code: 'TAM-RF-CDA', sourcePdf: 'master', sourcePage: 46, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(95000) }) },
  { code: 'TAM-RF-DND-OP', sourcePdf: 'master', sourcePage: 46, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(9000) }) },
  { code: 'TAM-RF-DND-IP', sourcePdf: 'master', sourcePage: 46, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(6000) }) },
  { code: 'TAM-RF-DND-DB', sourcePdf: 'master', sourcePage: 46, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(500) }) },
  { code: 'TAM-HS-HD', sourcePdf: 'master', sourcePage: 46, finishes: ['WHITE', 'BLACK'], variants: ['Standard'], prices: single(['WHITE', 'BLACK'], { WHITE: p(3700), BLACK: p(3700) }) },
  { code: 'TAM-RF-SAFE-LT', sourcePdf: 'master', sourcePage: 46, finishes: ['BLACK'], variants: ['42×37×20cm'], prices: { '42×37×20cm': { BLACK: p(14500) } } },
  { code: 'TAM-SAFE-LT', sourcePdf: 'master', sourcePage: 46, finishes: ['BLACK'], variants: ['42×37×20cm'], prices: { '42×37×20cm': { BLACK: p(11650) } } },
  { code: 'TAM-SAFE-SQ', sourcePdf: 'master', sourcePage: 46, finishes: ['BLACK'], variants: ['30×20×20cm'], prices: { '30×20×20cm': { BLACK: p(9500) } } },

  {
    code: 'TAM-DL-SLIMSEC',
    sourcePdf: 'master',
    sourcePage: 47,
    finishes: ['BLACK'],
    variants: ['With Remote (Swing/Sliding)', 'Without Remote (Swing/Sliding)'],
    prices: {
      'With Remote (Swing/Sliding)': { BLACK: p(37700) },
      'Without Remote (Swing/Sliding)': { BLACK: p(33700) },
    },
  },
  {
    code: 'TAM-DL-SLIMSEC(SWING) - R/L-BLACK',
    sourcePdf: 'master',
    sourcePage: 47,
    finishes: ['BLACK'],
    variants: ['With Remote', 'Without Remote'],
    prices: { 'With Remote': { BLACK: p(37700) }, 'Without Remote': { BLACK: p(33700) } },
  },
  {
    code: 'TAM-DL-SLIMSEC(SLIDING) - R/L-BLACK',
    sourcePdf: 'master',
    sourcePage: 47,
    finishes: ['BLACK'],
    variants: ['With Remote', 'Without Remote'],
    prices: { 'With Remote': { BLACK: p(37700) }, 'Without Remote': { BLACK: p(33700) } },
  },
  { code: 'TAM-DL-G2G', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27500) }) },
  { code: 'TAM-DL-G2W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27000) }) },
  { code: 'TAM-DL-W2W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27500) }) },
  { code: 'TAM-DL-W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27000) }) },
  { code: 'TAM-SDL-G2G', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27500) }) },
  { code: 'TAM-SDL-G2W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27000) }) },
  { code: 'TAM-SDL-W2W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27500) }) },
  { code: 'TAM-SDL-W', sourcePdf: 'master', sourcePage: 47, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(27000) }) },
  { code: 'TAM-DL-W2W-E', sourcePdf: 'master', sourcePage: 48, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(13200) }) },
  { code: 'TAM-DL-W-E', sourcePdf: 'master', sourcePage: 48, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(13000) }) },
  { code: 'TAM-DL-REMOTE', sourcePdf: 'master', sourcePage: 48, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(5000) }) },
  { code: 'TAM-DL-MICROSEC-R/L-BLACK', sourcePdf: 'master', sourcePage: 49, finishes: ['BLACK'], variants: ['Standard'], prices: single(['BLACK'], { BLACK: p(17000) }) },
  { code: 'TAM-DL-MINISEC-R/L-BLACK', sourcePdf: 'master', sourcePage: 49, finishes: ['BLACK'], variants: ['Standard'], prices: single(['BLACK'], { BLACK: p(25000) }) },
  { code: 'TAM-DL-ULTIMA', sourcePdf: 'master', sourcePage: 50, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(35000) }) },
  { code: 'TAM-DL-ELITE', sourcePdf: 'master', sourcePage: 50, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(13000) }) },

  // =========================================================================
  // MASTER p.54–65 — DOOR CONTROL, FLOOR SPRINGS, CLOSERS, HINGES, WARDROBE
  // =========================================================================
  { code: 'TMH-11', sourcePdf: 'master', sourcePage: 54, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1700, 2000) },
  { code: 'TMH-22', sourcePdf: 'master', sourcePage: 54, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1600, 2000) },
  { code: 'TMH-33', sourcePdf: 'master', sourcePage: 54, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1550, 1800) },
  { code: 'TMH-33N', sourcePdf: 'master', sourcePage: 54, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1550, 1800) },
  { code: 'TR-L5-76', sourcePdf: 'master', sourcePage: 54, finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(2800), GRY: p(3000) }) },
  { code: 'TR-L5-51', sourcePdf: 'master', sourcePage: 54, finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(2400), GRY: p(2500) }) },
  { code: 'TR-M09-ST', sourcePdf: 'master', sourcePage: 54, finishes: ['BM', 'GM', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'GM', 'GRY', 'CHM'], { BM: p(4800), GM: p(4800), GRY: p(4800), CHM: p(4800) }) },
  { code: 'TR-M08-ST', sourcePdf: 'master', sourcePage: 54, finishes: ['BM', 'GM', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'GM', 'GRY', 'CHM'], { BM: p(5500), GM: p(5500), GRY: p(5500), CHM: p(5500) }) },
  { code: 'TML-30 (30x85mm)', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1180, 1370) },
  { code: 'TML-35 (35x85mm)', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1250, 1420) },
  { code: 'TML-45 (45x85mm)', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1300, 1600) },
  { code: 'TML-DL-30mm', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM', 'BG'], variants: ['Standard'], prices: single(['SSS', 'BM', 'BG'], { SSS: p(1500), BM: p(1800), BG: p(2100) }) },
  { code: 'TML-DL-35mm', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM', 'BG'], variants: ['Standard'], prices: single(['SSS', 'BM', 'BG'], { SSS: p(1600), BM: p(1900), BG: p(2200) }) },
  { code: 'TML-DL-45mm', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1100, 1300) },
  { code: 'TML-DL-S-30', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1080, 1300) },
  { code: 'TML-L-43mm', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(620) }) },
  { code: 'TML-20 (20x85mm)', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1300, 1400) },
  { code: 'TML-HL-20mm', sourcePdf: 'master', sourcePage: 54, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1550, 1750) },
  {
    code: 'TMC-22-K2K-N',
    sourcePdf: 'master',
    sourcePage: 54,
    finishes: ['SSS', 'BM'],
    variants: ['60mm', '70mm', '80mm'],
    prices: {
      '60mm': { SSS: p(970), BM: p(1080) },
      '70mm': { SSS: p(1000), BM: p(1200) },
      '80mm': { SSS: p(1000) },
    },
  },
  {
    code: 'TMC-22-K2N-N',
    sourcePdf: 'master',
    sourcePage: 54,
    finishes: ['SSS', 'BM'],
    variants: ['54mm', '60mm', '70mm', '80mm'],
    prices: {
      '54mm': { SSS: p(1100), BM: p(1300) },
      '60mm': { SSS: p(1150), BM: p(1350) },
      '70mm': { SSS: p(1200), BM: p(1450) },
      '80mm': { SSS: p(1300) },
    },
  },
  {
    code: 'TMC-22-BT-N',
    sourcePdf: 'master',
    sourcePage: 54,
    finishes: ['SSS'],
    variants: ['60mm', '70mm', '80mm'],
    prices: { '60mm': { SSS: p(850) }, '70mm': { SSS: p(970) }, '80mm': { SSS: p(1080) } },
  },
  { code: 'TMC-22-HC-K-45', sourcePdf: 'master', sourcePage: 55, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(810) }) },
  { code: 'TMC-22-HC-N-45', sourcePdf: 'master', sourcePage: 55, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(860) }) },
  { code: 'TCKL-11', sourcePdf: 'master', sourcePage: 55, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1080) }) },
  { code: 'TCKL-22', sourcePdf: 'master', sourcePage: 55, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(970) }) },

  { code: 'TA-DWDS', sourcePdf: 'master', sourcePage: 56, material: 'Aluminium', finishes: ['SILVER'], variants: ['900mm', '1000mm'], prices: { '900mm': { SILVER: p(2900) }, '1000mm': { SILVER: p(3000) } } },
  { code: 'TIL-RA', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1250) }) },
  { code: 'TML-IL', sourcePdf: 'master', sourcePage: 56, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(900) }) },
  { code: 'TIL-RB', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1400) }) },
  { code: 'TA-BH 4BB 5x3x3', sourcePdf: 'master', sourcePage: 56, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(580, 'pc') }) },
  { code: 'TA-BH-4BB 4x3x3', sourcePdf: 'master', sourcePage: 56, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: single(['SSS', 'BM'], { SSS: p(500, 'pc'), BM: p(600, 'pc') }) },
  { code: 'TA-BHM-2BB 4x3x3', sourcePdf: 'master', sourcePage: 56, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(500, 'pc') }) },
  { code: 'TA-BH-NBB 5x2.5x2.5', sourcePdf: 'master', sourcePage: 56, material: 'SS 201', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(180, 'pc') }) },
  { code: 'TA-BH-NBB 4x2.5x2.5', sourcePdf: 'master', sourcePage: 56, material: 'SS 201', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(140, 'pc') }) },
  { code: 'TA-DE-1', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(750) }) },
  { code: 'TA-DC-1', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1000) }) },
  { code: 'TA-DG-1', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1150) }) },
  { code: 'TA-CFB-300', sourcePdf: 'master', sourcePage: 56, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(970, 1080) },
  { code: 'TA-DST-1', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(220, 260) },
  { code: 'TA-DB-1', sourcePdf: 'master', sourcePage: 56, finishes: ['WHITE'], variants: ['3"'], prices: { '3"': { WHITE: p(130) } } },
  { code: 'TA-DST-4M', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1300) }) },
  { code: 'TA-DST-2', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(300) }) },
  { code: 'TA-TB-4"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(250) }, 'SS 201': { SSS: p(150) } } },
  { code: 'TA-TB-6"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(390) }, 'SS 201': { SSS: p(230) } } },
  { code: 'TA-TB-8"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(530) }, 'SS 201': { SSS: p(320) } } },
  { code: 'TA-TB-10"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(660) }, 'SS 201': { SSS: p(400) } } },
  { code: 'TA-TB-12"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(800) }, 'SS 201': { SSS: p(460) } } },
  { code: 'TA-TB-18"', sourcePdf: 'master', sourcePage: 56, finishes: ['SSS'], variants: ['SS 304', 'SS 201'], prices: { 'SS 304': { SSS: p(1400) }, 'SS 201': { SSS: p(900) } } },

  { code: 'TFS-5400-TP/BP', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(4100) }) },
  { code: 'TFS-6000-GD', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(6400, 7300) },
  { code: 'TFS-6400', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(4500, 5400, 6400, 7500) },
  { code: 'TFS-RV-8400', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(16200) }) },
  { code: 'TFS-8400', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(8600, 9700, 11600, 12700) },
  { code: 'TFS-9400', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(9500, 10500, 12600, 13600) },
  { code: 'TFS-10300', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(16400, 18000) },
  { code: 'TFS-10400', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(40000) }) },
  { code: 'TFS-10600', sourcePdf: 'master', sourcePage: 57, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(80000) }) },
  { code: 'TFS-ACC-TP/BP', sourcePdf: 'master', sourcePage: 58, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(1200) }) },
  { code: 'TFS-ACC-MH-1', sourcePdf: 'master', sourcePage: 58, material: 'SS 304', finishes: ['SSS', 'BM'], variants: ['Standard'], prices: sssBm(1350, 1500) },
  { code: 'TCFH-W-100', sourcePdf: 'master', sourcePage: 58, material: 'SS 304', finishes: ['SSS'], variants: ['Standard'], prices: single(['SSS'], { SSS: p(11300) }) },
  { code: 'TCFH-100', sourcePdf: 'master', sourcePage: 58, material: 'SS 304', finishes: ['SSS', 'BM', 'GP', 'RGP'], variants: ['Standard'], prices: patchSssBmGpRgp(9700, 10800, 13000, 14000) },

  { code: 'TSK-45', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(1250) }) },
  { code: 'TSK-60', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['Standard'], prices: single(['SILVER', 'BLACK'], { SILVER: p(1650), BLACK: p(1850) }) },
  { code: 'TSK-80', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['Standard'], prices: single(['SILVER', 'BLACK'], { SILVER: p(2800), BLACK: p(3150) }) },
  { code: 'TSK-800', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BM'], variants: ['Standard'], prices: silverBm(4000, 5000) },
  { code: 'TSK-ACC-800-PLATE', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['Standard'], prices: single(['SILVER', 'BLACK'], { SILVER: p(1900), BLACK: p(2200) }) },
  { code: 'TSK-900', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BM'], variants: ['Standard'], prices: silverBm(7500, 8000) },
  { code: 'TSK-ACC-900-PLATE', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['Standard'], prices: single(['SILVER', 'BLACK'], { SILVER: p(2100), BLACK: p(2600) }) },
  { code: 'TSK-150', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(10000) }) },
  { code: 'TCD-3500', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(5200) }) },
  { code: 'TCD-3800', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(6300) }) },
  { code: 'TCD-4000', sourcePdf: 'master', sourcePage: 59, material: 'Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['Standard'], prices: single(['SILVER', 'BLACK'], { SILVER: p(14000), BLACK: p(15500) }) },

  {
    code: 'TA-HCH',
    sourcePdf: 'master',
    sourcePage: 60,
    material: 'Aluminium',
    finishes: ['SILVER', 'BLACK', 'GM', 'AB'],
    variants: ['<80kg (2100×800)', '<80kg (2300×900)', '<100kg (2400×1000)', '<120kg (3000×1000)'],
    prices: {
      '<80kg (2100×800)': { SILVER: p(32000), BLACK: p(32000), GM: p(32000), AB: p(38000) },
      '<80kg (2300×900)': { SILVER: p(37500), BLACK: p(37500), GM: p(37500), AB: p(45500) },
      '<100kg (2400×1000)': { SILVER: p(48000), BLACK: p(48000), GM: p(48000), AB: p(57000) },
      '<120kg (3000×1000)': { SILVER: p(53500), BLACK: p(53500), GM: p(53500), AB: p(64500) },
    },
  },
  { code: 'TA-3DCH', sourcePdf: 'master', sourcePage: 61, material: 'Zinc Alloy + Aluminium', finishes: ['SILVER', 'BLACK', 'AB'], variants: ['40kg (150×25)', '60kg (140×30)', '80kg (177×28)', '120kg (246×34)'], prices: { '40kg (150×25)': { SILVER: p(2000, 'pc'), BLACK: p(2200, 'pc') }, '60kg (140×30)': { SILVER: p(2200, 'pc'), BLACK: p(2400, 'pc'), AB: p(2900, 'pc') }, '80kg (177×28)': { SILVER: p(2600, 'pc'), BLACK: p(2800, 'pc'), AB: p(3300, 'pc') }, '120kg (246×34)': { SILVER: p(5500, 'pc'), BLACK: p(5800, 'pc') } } },
  { code: 'TA-3DCH-40', sourcePdf: 'master', sourcePage: 61, material: 'Zinc Alloy + Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['150 × 25mm'], prices: { '150 × 25mm': { SILVER: p(2000, 'pc'), BLACK: p(2200, 'pc') } } },
  { code: 'TA-3DCH-60', sourcePdf: 'master', sourcePage: 61, material: 'Zinc Alloy + Aluminium', finishes: ['SILVER', 'BLACK', 'AB'], variants: ['140 × 30mm'], prices: { '140 × 30mm': { SILVER: p(2200, 'pc'), BLACK: p(2400, 'pc'), AB: p(2900, 'pc') } } },
  { code: 'TA-3DCH-80', sourcePdf: 'master', sourcePage: 61, material: 'Zinc Alloy + Aluminium', finishes: ['SILVER', 'BLACK', 'AB'], variants: ['177 × 28mm'], prices: { '177 × 28mm': { SILVER: p(2600, 'pc'), BLACK: p(2800, 'pc'), AB: p(3300, 'pc') } } },
  { code: 'TA-3DCH-120', sourcePdf: 'master', sourcePage: 61, material: 'Zinc Alloy + Aluminium', finishes: ['SILVER', 'BLACK'], variants: ['246 × 34mm'], prices: { '246 × 34mm': { SILVER: p(5500, 'pc'), BLACK: p(5800, 'pc') } } },

  {
    code: 'TWS-KIT-HP1',
    sourcePdf: 'master',
    sourcePage: 62,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CGP'],
    variants: ['2 Door', '3 Door'],
    prices: {
      '2 Door': { BM: p(35000), BG: p(35000), RG: p(35000), GRY: p(35000), CGP: p(35000) },
      '3 Door': { BM: p(50000), BG: p(50000), RG: p(50000), GRY: p(50000), CGP: p(50000) },
    },
  },
  {
    code: 'TWS-KIT-HP2',
    sourcePdf: 'master',
    sourcePage: 62,
    finishes: ['BM', 'GRY', 'CGP'],
    variants: ['2 Door', '3 Door'],
    prices: {
      '2 Door': { BM: p(35000), GRY: p(35000), CGP: p(35000) },
      '3 Door': { BM: p(50000), GRY: p(50000), CGP: p(50000) },
    },
  },
  {
    code: 'TWS-KIT-HP3',
    sourcePdf: 'master',
    sourcePage: 62,
    finishes: ['BM', 'RG', 'CGP'],
    variants: ['2 Door', '3 Door'],
    prices: {
      '2 Door': { BM: p(35000), RG: p(35000), CGP: p(35000) },
      '3 Door': { BM: p(50000), RG: p(50000), CGP: p(50000) },
    },
  },
  {
    code: 'TWS-MP1',
    sourcePdf: 'tavic',
    sourcePage: 50,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CGP'],
    variants: ['2.75 Mtr', '3.96 Mtr'],
    prices: {
      '2.75 Mtr': { BM: p(1850), BG: p(1850), RG: p(1850), GRY: p(1850), CGP: p(1850) },
      '3.96 Mtr': { BM: p(2700), BG: p(2700), RG: p(2700), GRY: p(2700), CGP: p(2700) },
    },
  },
  {
    code: 'TWS-MP3',
    sourcePdf: 'tavic',
    sourcePage: 52,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CGP'],
    variants: ['2.75 Mtr', '3.96 Mtr'],
    prices: {
      '2.75 Mtr': { BM: p(1850), BG: p(1850), RG: p(1850), GRY: p(1850), CGP: p(1850) },
      '3.96 Mtr': { BM: p(2500), BG: p(2500), RG: p(2500), GRY: p(2500), CGP: p(2500) },
    },
  },
  {
    code: 'TWS-LK',
    sourcePdf: 'tavic',
    sourcePage: 50,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CGP'],
    variants: ['Standard'],
    prices: single(['BM', 'BG', 'RG', 'GRY', 'CGP'], {
      BM: p(1300),
      BG: p(1600),
      RG: p(1600),
      GRY: p(1600),
      CGP: p(1600),
    }),
  },
  {
    code: 'TWS-KIT-HP4',
    sourcePdf: 'master',
    sourcePage: 62,
    finishes: ['BM', 'GRY', 'CGP'],
    variants: ['2 Door', '3 Door'],
    prices: {
      '2 Door': { BM: p(35000), GRY: p(35000), CGP: p(35000) },
      '3 Door': { BM: p(50000), GRY: p(50000), CGP: p(50000) },
    },
  },

  { code: 'TVC-WHH-HP1', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(5100), BG: p(5300), RG: p(5300), GRY: p(5300) } } },
  { code: 'TVC-WHH-HP1-200MM', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(5100), BG: p(5300), RG: p(5300), GRY: p(5300) } } },
  { code: 'TVC-WHH-HP1-200MM-3', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(5100), BG: p(5300), RG: p(5300), GRY: p(5300) } } },
  { code: 'TVC-WHH-HP2', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(4900), BG: p(5100), RG: p(5100), GRY: p(5100) } } },
  { code: 'TVC-WHH-HP2-200MM', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(4900), BG: p(5100), RG: p(5100), GRY: p(5100) } } },
  { code: 'TVC-WHH-HP2-200MM-3', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(4900), BG: p(5100), RG: p(5100), GRY: p(5100) } } },
  { code: 'TVC-WHH-SP', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(2900), BG: p(3100), RG: p(3100), GRY: p(3100) } } },
  { code: 'TVC-WHH-HINGE', sourcePdf: 'master', sourcePage: 63, finishes: ['SSS', 'BM'], variants: ['0° / 8° / 16°'], prices: { '0° / 8° / 16°': { SSS: p(230, 'pc'), BM: p(270, 'pc') } } },
  { code: 'TVC-WHH-CCN', sourcePdf: 'master', sourcePage: 63, finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(210, 'pc') }) },
  { code: 'TVC-WHP-01', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['2.7 Mtr'], prices: { '2.7 Mtr': { BM: p(2600), BG: p(3100), RG: p(3100), GRY: p(3100) } } },
  { code: 'TVC-WHP-01-200MM', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['2.7 Mtr'], prices: { '2.7 Mtr': { BM: p(2600), BG: p(3100), RG: p(3100), GRY: p(3100) } } },
  { code: 'TVC-WHP-02', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['2.7 Mtr'], prices: { '2.7 Mtr': { BM: p(3400), BG: p(3900), RG: p(3900), GRY: p(3900) } } },
  { code: 'TVC-WHP-02-200MM', sourcePdf: 'master', sourcePage: 63, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['2.7 Mtr'], prices: { '2.7 Mtr': { BM: p(3400), BG: p(3900), RG: p(3900), GRY: p(3900) } } },

  { code: 'TAS-40-01', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(3550), BG: p(3800) } } },
  { code: 'TAS-40-02', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(2750), BG: p(3000) } } },
  { code: 'TAS-40-03', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(1150), BG: p(1250) } } },
  { code: 'TAS-40-05', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(7600), BG: p(7800) } } },
  { code: 'TAS-40-P1', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(8600), BG: p(9200) } } },
  { code: 'TAS-40-DR', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(3600), BG: p(3800) } } },
  { code: 'TAS-40-P2', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['2.8 Mtr'], prices: { '2.8 Mtr': { BM: p(1050), BG: p(1150) } } },
  { code: 'TAS-VDP-30', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['3.6 Mtr'], prices: { '3.6 Mtr': { BM: p(4500), BG: p(4700) } } },
  { code: 'TGH-TBK-1', sourcePdf: 'master', sourcePage: 64, material: 'SS 304', finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['440mm C-to-C'], prices: { '440mm C-to-C': { BM: p(3100), BG: p(4100), RG: p(4100), GRY: p(4100), CHM: p(4100) } } },
  { code: 'TGH-TBK-2', sourcePdf: 'master', sourcePage: 64, material: 'SS 304', finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['440mm C-to-C'], prices: { '440mm C-to-C': { BM: p(3100), BG: p(4100), RG: p(4100), GRY: p(4100), CHM: p(4100) } } },
  { code: 'TSH-2S', sourcePdf: 'master', sourcePage: 64, material: 'SS 304', finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['35 × 108mm'], prices: { '35 × 108mm': { BM: p(3200), BG: p(3600), RG: p(3600), GRY: p(3600), CHM: p(3600) } } },
  { code: 'TAV-30-L-CNTR', sourcePdf: 'master', sourcePage: 64, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(150) }) },
  { code: 'TAV-DH-1', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(1750), BG: p(1900) }) },
  { code: 'TAV-AL-CDH', sourcePdf: 'master', sourcePage: 64, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(1000), BG: p(1200), RG: p(1200), GRY: p(1200), CHM: p(1200) }) },
  { code: 'TAS-VDP-30-STRIP', sourcePdf: 'master', sourcePage: 64, finishes: ['STD'], variants: ['3.0 Mtr (5/6/8mm)'], prices: { '3.0 Mtr (5/6/8mm)': { STD: p(220) } } },
  { code: 'TAV-MS-T', sourcePdf: 'master', sourcePage: 64, finishes: ['STD'], variants: ['1 Mtr'], prices: { '1 Mtr': { STD: p(280) } } },
  { code: 'TAS-40-MS', sourcePdf: 'master', sourcePage: 64, finishes: ['STD'], variants: ['1 Mtr'], prices: { '1 Mtr': { STD: p(300) } } },

  { code: 'TAK-HINGE 0°', sourcePdf: 'master', sourcePage: 65, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: { Standard: { SSS: p(310, 'pc'), BM: p(320, 'pc') } } },
  { code: 'TAK-HINGE 8°', sourcePdf: 'master', sourcePage: 65, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: { Standard: { SSS: p(310, 'pc'), BM: p(320, 'pc') } } },
  { code: 'TAK-HINGE 16°', sourcePdf: 'master', sourcePage: 65, finishes: ['SSS', 'BM'], variants: ['Standard'], prices: { Standard: { SSS: p(310, 'pc'), BM: p(320, 'pc') } } },

  // =========================================================================
  // OFFICE PARTITION PRICE LIST p.4–28 (TAP-* / TAV-* / TCLR-*)
  // =========================================================================
  { code: 'TAP-25-01', sourcePdf: 'office', sourcePage: 4, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(4390), SILVER: p(4690), BLACK: p(4950) } } },
  { code: 'TAP-25-02', sourcePdf: 'office', sourcePage: 4, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(3115), SILVER: p(3320), BLACK: p(3500) } } },
  { code: 'TAP-25-03', sourcePdf: 'office', sourcePage: 4, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(1770), SILVER: p(1910), BLACK: p(2010) } } },

  {
    code: 'TAP-45-01',
    sourcePdf: 'office',
    sourcePage: 5,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['2.5 Mtr', '2.8 Mtr', '3 Mtr', '6 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(2285), SILVER: p(2410), BLACK: p(2540) },
      '2.8 Mtr': { Mill: p(2560), SILVER: p(2700), BLACK: p(2850) },
      '3 Mtr': { BG: p(3700) },
      '6 Mtr': { Mill: p(5485), SILVER: p(5785), BLACK: p(6100) },
    },
  },
  {
    code: 'TAP-45-02',
    sourcePdf: 'office',
    sourcePage: 5,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['6 Mtr', '3 Mtr'],
    prices: {
      '6 Mtr': { Mill: p(4485), SILVER: p(4770), BLACK: p(5030) },
      '3 Mtr': { BG: p(3000) },
    },
  },
  {
    code: 'TAP-45-03',
    sourcePdf: 'office',
    sourcePage: 5,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['6 Mtr', '3 Mtr'],
    prices: {
      '6 Mtr': { Mill: p(1680), SILVER: p(1810), BLACK: p(1900) },
      '3 Mtr': { BG: p(1300) },
    },
  },
  {
    code: 'TAP-45-04',
    sourcePdf: 'office',
    sourcePage: 5,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['2.5 Mtr', '2.8 Mtr', '3 Mtr', '3.6 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(770), SILVER: p(860), BLACK: p(900) },
      '2.8 Mtr': { Mill: p(865), SILVER: p(965), BLACK: p(1010) },
      '3 Mtr': { BG: p(1400) },
      '3.6 Mtr': { Mill: p(1110), SILVER: p(1240), BLACK: p(1300) },
    },
  },
  {
    code: 'TAP-45-05',
    sourcePdf: 'office',
    sourcePage: 6,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK'],
    variants: ['2.5 Mtr', '2.8 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(4930), SILVER: p(5380), BLACK: p(5670) },
      '2.8 Mtr': { Mill: p(5750), SILVER: p(6275), BLACK: p(6615) },
    },
  },
  {
    code: 'TAP-45-06',
    sourcePdf: 'office',
    sourcePage: 6,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['6 Mtr', '3 Mtr'],
    prices: {
      '6 Mtr': { Mill: p(6940), SILVER: p(7430), BLACK: p(7800) },
      '3 Mtr': { BG: p(4750) },
    },
  },
  {
    code: 'TAP-45-07',
    sourcePdf: 'office',
    sourcePage: 6,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['6 Mtr', '3 Mtr'],
    prices: {
      '6 Mtr': { Mill: p(5160), SILVER: p(5500), BLACK: p(5800) },
      '3 Mtr': { BG: p(3500) },
    },
  },
  {
    code: 'TAP-45-08',
    sourcePdf: 'office',
    sourcePage: 6,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['6 Mtr', '3 Mtr'],
    prices: {
      '6 Mtr': { Mill: p(1390), SILVER: p(1490), BLACK: p(1570) },
      '3 Mtr': { BG: p(950) },
    },
  },
  { code: 'TAP-45-09', sourcePdf: 'office', sourcePage: 6, material: 'Aluminium', finishes: ['BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { BLACK: p(9600) } } },

  { code: 'TAP-SG75-01', sourcePdf: 'office', sourcePage: 7, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(10810), SILVER: p(11500), BLACK: p(12190) } } },
  { code: 'TAP-SG75-01C', sourcePdf: 'office', sourcePage: 7, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(2700), SILVER: p(2930), BLACK: p(3080) } } },
  { code: 'TAP-SG75-02', sourcePdf: 'office', sourcePage: 7, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(7570), SILVER: p(8075), BLACK: p(8500) } } },
  { code: 'TAP-SG75-03', sourcePdf: 'office', sourcePage: 7, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(2160), SILVER: p(2350), BLACK: p(2470) } } },

  { code: 'TAP-SG100-01T', sourcePdf: 'office', sourcePage: 8, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(6925), SILVER: p(7430), BLACK: p(7800) } } },
  { code: 'TAP-SG100-01B', sourcePdf: 'office', sourcePage: 8, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(6670), SILVER: p(7100), BLACK: p(7480) } } },
  { code: 'TAP-SG100-02', sourcePdf: 'office', sourcePage: 8, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(9000), SILVER: p(9610), BLACK: p(10120) } } },
  { code: 'TAP-SG100-03', sourcePdf: 'office', sourcePage: 8, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(2540), SILVER: p(2730), BLACK: p(2880) } } },

  { code: 'TAP-DG100-01', sourcePdf: 'office', sourcePage: 10, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(11625), SILVER: p(12420), BLACK: p(13100) } } },
  { code: 'TAP-DG100-01C', sourcePdf: 'office', sourcePage: 10, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(1800), SILVER: p(1925), BLACK: p(2020) } } },
  { code: 'TAP-DG100-02', sourcePdf: 'office', sourcePage: 10, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(8890), SILVER: p(9500), BLACK: p(10000) } } },

  {
    code: 'TAP-SD60-01',
    sourcePdf: 'office',
    sourcePage: 12,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['2.5 Mtr', '5.6 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(4230), SILVER: p(4510), BLACK: p(4950) },
      '5.6 Mtr': { Mill: p(9475), SILVER: p(10100), BLACK: p(11080), BG: p(13300) },
    },
  },
  { code: 'TAP-SD60-02', sourcePdf: 'office', sourcePage: 12, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK', 'BG'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(7840), SILVER: p(8350), BLACK: p(8800), BG: p(10600) } } },
  { code: 'TAP-SD60-03', sourcePdf: 'office', sourcePage: 12, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK', 'BG'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(1640), SILVER: p(1720), BLACK: p(1810), BG: p(2150) } } },
  {
    code: 'TAP-SD60-DR',
    sourcePdf: 'office',
    sourcePage: 12,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK', 'BG'],
    variants: ['2.5 Mtr', '2.8 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(1400), SILVER: p(1470), BLACK: p(1535) },
      '2.8 Mtr': { Mill: p(1570), SILVER: p(1650), BLACK: p(1720), BG: p(2250) },
    },
  },
  {
    code: 'TAP-SD60-WDR',
    sourcePdf: 'office',
    sourcePage: 12,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK'],
    variants: ['2.5 Mtr', '2.8 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(1720), SILVER: p(1850), BLACK: p(1950) },
      '2.8 Mtr': { Mill: p(1925), SILVER: p(2070), BLACK: p(2185) },
    },
  },

  {
    code: 'TAP-SD75-01',
    sourcePdf: 'office',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK'],
    variants: ['2.5 Mtr', '5.6 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(5875), SILVER: p(6250), BLACK: p(6590) },
      '5.6 Mtr': { Mill: p(13160), SILVER: p(14000), BLACK: p(14760) },
    },
  },
  { code: 'TAP-SD75-02', sourcePdf: 'office', sourcePage: 13, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(10700), SILVER: p(11400), BLACK: p(12000) } } },
  { code: 'TAP-SD75-03', sourcePdf: 'office', sourcePage: 13, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(1650), SILVER: p(1760), BLACK: p(1850) } } },
  {
    code: 'TAP-SD75-DR',
    sourcePdf: 'office',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK'],
    variants: ['2.5 Mtr', '2.8 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(2225), SILVER: p(2385), BLACK: p(2500) },
      '2.8 Mtr': { Mill: p(2490), SILVER: p(2660), BLACK: p(2800) },
    },
  },
  {
    code: 'TAP-SD75-01-DG',
    sourcePdf: 'office',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['Mill', 'SILVER', 'BLACK'],
    variants: ['2.5 Mtr', '5.6 Mtr'],
    prices: {
      '2.5 Mtr': { Mill: p(8400), SILVER: p(8840), BLACK: p(9300) },
      '5.6 Mtr': { Mill: p(18815), SILVER: p(19800), BLACK: p(20800) },
    },
  },
  { code: 'TAP-SD75-02-DG', sourcePdf: 'office', sourcePage: 13, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(18815), SILVER: p(19800), BLACK: p(20800) } } },
  { code: 'TAP-SD75-02-DS', sourcePdf: 'office', sourcePage: 13, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(13990), SILVER: p(14740), BLACK: p(15480) } } },
  { code: 'TAP-SD75-03-DG', sourcePdf: 'office', sourcePage: 13, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['5.6 Mtr'], prices: { '5.6 Mtr': { Mill: p(1380), SILVER: p(1460), BLACK: p(1540) } } },

  { code: 'TAP-45-P1', sourcePdf: 'office', sourcePage: 14, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(3450), SILVER: p(3680), BLACK: p(3880) } } },
  { code: 'TAP-45-P2', sourcePdf: 'office', sourcePage: 14, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(385), SILVER: p(400), BLACK: p(430) } } },
  { code: 'TAP-45-P3', sourcePdf: 'office', sourcePage: 14, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(565), SILVER: p(600), BLACK: p(630) } } },
  { code: 'TAP-100-P1', sourcePdf: 'office', sourcePage: 14, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(18220), SILVER: p(19430), BLACK: p(20470) } } },
  { code: 'TAP-100-P2', sourcePdf: 'office', sourcePage: 14, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['6 Mtr'], prices: { '6 Mtr': { Mill: p(3920), SILVER: p(4210), BLACK: p(4430) } } },

  { code: 'TAP-SK-50MM', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1035), SILVER: p(1090), BLACK: p(1150) } } },
  { code: 'TAP-SK-75MM', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1410), SILVER: p(1415), BLACK: p(1485) } } },
  { code: 'TAP-SK-100MM', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1915), SILVER: p(2070), BLACK: p(2280) } } },
  { code: 'TAP-CG-12', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(370), SILVER: p(390), BLACK: p(430) } } },
  { code: 'TAP-CG-15', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(450), SILVER: p(470), BLACK: p(520) } } },
  { code: 'TAP-CG-19', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(565), SILVER: p(600), BLACK: p(660) } } },
  { code: 'TAP-CG-25', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(730), SILVER: p(790), BLACK: p(865) } } },
  { code: 'TAP-ZC', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1120), SILVER: p(1160), BLACK: p(1220) } } },
  { code: 'TAP-TC', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(710), SILVER: p(750), BLACK: p(780) } } },
  { code: 'TAP-SP-12', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(795), SILVER: p(845), BLACK: p(890) } } },
  { code: 'TAP-SP-17', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(900), SILVER: p(960), BLACK: p(1000) } } },
  { code: 'TAP-HS-5', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(240), SILVER: p(265), BLACK: p(280) } } },
  { code: 'TAP-HS-8', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(320), SILVER: p(340), BLACK: p(360) } } },
  { code: 'TAP-HS-10', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(400), SILVER: p(420), BLACK: p(440) } } },
  { code: 'TAP-IS-8', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(450), SILVER: p(485), BLACK: p(510) } } },
  { code: 'TAP-IS-10', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(550), SILVER: p(580), BLACK: p(610) } } },
  { code: 'TAP-IS-12', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(625), SILVER: p(670), BLACK: p(700) } } },
  { code: 'TAP-CS-8', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1025), SILVER: p(1100), BLACK: p(1150) } } },
  { code: 'TAP-CS-10', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1440), SILVER: p(1530), BLACK: p(1610) } } },
  { code: 'TAP-CS-12', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1740), SILVER: p(1870), BLACK: p(1970) } } },
  { code: 'TAP-TS-8', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(990), SILVER: p(1050), BLACK: p(1100) } } },
  { code: 'TAP-TS-10', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1335), SILVER: p(1420), BLACK: p(1500) } } },
  { code: 'TAP-TS-12', sourcePdf: 'office', sourcePage: 17, material: 'Aluminium', finishes: ['Mill', 'SILVER', 'BLACK'], variants: ['3 Mtr'], prices: { '3 Mtr': { Mill: p(1220), SILVER: p(1310), BLACK: p(1380) } } },

  { code: 'TAV-TAPE', sourcePdf: 'office', sourcePage: 18, finishes: ['STD'], variants: ['6mm', '8mm', '10mm', '12mm', '25mm'], prices: { '6mm': { STD: p(150) }, '8mm': { STD: p(190) }, '10mm': { STD: p(240) }, '12mm': { STD: p(280) }, '25mm': { STD: p(560) } } },
  { code: 'TAP-TAPE', sourcePdf: 'office', sourcePage: 18, finishes: ['STD'], variants: ['6mm', '8mm', '10mm', '12mm', '25mm'], prices: { '6mm': { STD: p(150) }, '8mm': { STD: p(190) }, '10mm': { STD: p(240) }, '12mm': { STD: p(280) }, '25mm': { STD: p(560) } } },
  { code: 'TA-BFH-4/5', sourcePdf: 'office', sourcePage: 19, finishes: ['SILVER', 'BM'], variants: ['4 Inch', '5 Inch'], prices: { '4 Inch': { SILVER: p(330, 'pc'), BM: p(380, 'pc') }, '5 Inch': { SILVER: p(400, 'pc'), BM: p(430, 'pc') } } },
  { code: 'TA-DGDS', sourcePdf: 'office', sourcePage: 21, finishes: ['SILVER', 'BM'], variants: ['900mm', '1000mm'], prices: { '900mm': { SILVER: p(5400), BM: p(5400) }, '1000mm': { SILVER: p(5600), BM: p(5600) } } },

  {
    code: 'TAV-TT',
    sourcePdf: 'office',
    sourcePage: 25,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '5 Mtr'],
    prices: {
      '2 Mtr': { BM: p(4265), BG: p(4730), RG: p(4730), GRY: p(4730), CHM: p(4730) },
      '3 Mtr': { BM: p(6400), BG: p(7100), RG: p(7100), GRY: p(7100), CHM: p(7100) },
      '4 Mtr': { BM: p(8530), BG: p(9460), RG: p(9460), GRY: p(9460), CHM: p(9460) },
      '5 Mtr': { BM: p(10660), BG: p(11830), RG: p(11830), GRY: p(11830), CHM: p(11830) },
    },
  },
  {
    code: 'TAV-TT-COVER',
    sourcePdf: 'office',
    sourcePage: 25,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '5 Mtr'],
    prices: {
      '2 Mtr': { BM: p(1865), BG: p(2130), RG: p(2130), GRY: p(2130), CHM: p(2130) },
      '3 Mtr': { BM: p(2800), BG: p(3200), RG: p(3200), GRY: p(3200), CHM: p(3200) },
      '4 Mtr': { BM: p(3730), BG: p(4260), RG: p(4260), GRY: p(4260), CHM: p(4260) },
      '5 Mtr': { BM: p(4660), BG: p(5330), RG: p(5330), GRY: p(5330), CHM: p(5330) },
    },
  },
  {
    code: 'TAV-VDP-35',
    sourcePdf: 'office',
    sourcePage: 25,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['3 Mtr', '3.5 Mtr'],
    prices: {
      '3 Mtr': { BM: p(3400), BG: p(3700), RG: p(3700), GRY: p(3700), CHM: p(3700) },
      '3.5 Mtr': { BM: p(3960), BG: p(4320), RG: p(4320), GRY: p(4320), CHM: p(4320) },
    },
  },
  { code: 'TAV-VDP-35-HK', sourcePdf: 'office', sourcePage: 25, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(3750), BG: p(4050), RG: p(4050), GRY: p(4050), CHM: p(4050) } } },
  {
    code: 'TAV-HDP-35',
    sourcePdf: 'office',
    sourcePage: 25,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['3 Mtr', '4 Mtr'],
    prices: {
      '3 Mtr': { BM: p(4600), BG: p(4860), RG: p(4860), GRY: p(4860), CHM: p(4860) },
      '4 Mtr': { BM: p(6130) },
    },
  },
  { code: 'TAV-MP-35', sourcePdf: 'office', sourcePage: 25, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(3600), BG: p(4100), RG: p(4100), GRY: p(4100), CHM: p(4100) } } },
  {
    code: 'TAV-MSP',
    sourcePdf: 'office',
    sourcePage: 25,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['3 Mtr', '5.8 Mtr'],
    prices: {
      '3 Mtr': { BM: p(1550) },
      '5.8 Mtr': { BG: p(3200), RG: p(3200), GRY: p(3200), CHM: p(3200) },
    },
  },
  {
    code: 'TAV-DDR-35',
    sourcePdf: 'office',
    sourcePage: 25,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['2.5 Mtr', '3 Mtr', '5.8 Mtr'],
    prices: {
      '2.5 Mtr': { BM: p(2580) },
      '3 Mtr': { BM: p(3100) },
      '5.8 Mtr': { BG: p(6200), RG: p(6200), GRY: p(6200), CHM: p(6200) },
    },
  },
  {
    code: 'TAV-CS-35',
    sourcePdf: 'office',
    sourcePage: 25,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['3 Mtr', '3.5 Mtr'],
    prices: {
      '3 Mtr': { BM: p(2570), BG: p(2900), RG: p(2900), GRY: p(2900), CHM: p(2900) },
      '3.5 Mtr': { BM: p(3000) },
    },
  },
  { code: 'TAV-VDP-M-35', sourcePdf: 'office', sourcePage: 25, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(3250), BG: p(3600), RG: p(3600), GRY: p(3600), CHM: p(3600) } } },
  { code: 'TAV-VDP-F-35', sourcePdf: 'office', sourcePage: 25, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(450), BG: p(520), RG: p(520), GRY: p(520), CHM: p(520) } } },
  {
    code: 'TAV-VDP-45',
    sourcePdf: 'office',
    sourcePage: 26,
    finishes: ['BM', 'BG'],
    variants: ['3 Mtr', '3.5 Mtr'],
    prices: {
      '3 Mtr': { BM: p(4280), BG: p(5000) },
      '3.5 Mtr': { BM: p(5000) },
    },
  },
  {
    code: 'TAV-HDP-45',
    sourcePdf: 'office',
    sourcePage: 26,
    finishes: ['BM', 'BG'],
    variants: ['3 Mtr', '4 Mtr'],
    prices: {
      '3 Mtr': { BM: p(5400), BG: p(5800) },
      '4 Mtr': { BM: p(7200) },
    },
  },
  { code: 'TAV-MP-45', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(4200), BG: p(4800) } } },
  { code: 'TAV-VDP-45-DR', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG'], variants: ['6 Mtr'], prices: { '6 Mtr': { BM: p(8000), BG: p(10000) } } },
  { code: 'TAV-SDL-35', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(6500, 'pc'), BG: p(7000, 'pc'), RG: p(7000, 'pc'), GRY: p(7000, 'pc'), CHM: p(7000, 'pc') }) },
  { code: 'TAV-DL-35', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(5200, 'pc'), BG: p(5900, 'pc'), RG: p(5900, 'pc'), GRY: p(5900, 'pc'), CHM: p(5900, 'pc') }) },
  { code: 'TAV-L-CNTR-35', sourcePdf: 'office', sourcePage: 26, finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(220, 'pc') }) },
  { code: 'TAV-TP-BP', sourcePdf: 'office', sourcePage: 26, finishes: ['SSS', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['SSS', 'BG', 'RG', 'GRY', 'CHM'], { SSS: p(3600, 'pc'), BG: p(3700, 'pc'), RG: p(3700, 'pc'), GRY: p(3700, 'pc'), CHM: p(3700, 'pc') }) },
  { code: 'TAV-H-35', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(1000, 'pc'), BG: p(1100, 'pc'), RG: p(1100, 'pc'), GRY: p(1100, 'pc'), CHM: p(1100, 'pc') }) },
  { code: 'TAV-LHW', sourcePdf: 'office', sourcePage: 26, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(2000, 'set') }) },
  { code: 'TAV-AL-BFH', sourcePdf: 'office', sourcePage: 26, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(580, 'set'), BG: p(600, 'set'), RG: p(600, 'set'), GRY: p(600, 'set'), CHM: p(600, 'set') }) },

  { code: 'TCLR-01', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(7500) }, '6 Mtr': { SILVER: p(9000) } } },
  { code: 'TCLR-02', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(5500) }, '6 Mtr': { SILVER: p(6600) } } },
  { code: 'TCLR-03', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(2750) }, '6 Mtr': { SILVER: p(3300) } } },
  { code: 'TCLR-04', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(15100) }, '6 Mtr': { SILVER: p(18120) } } },
  { code: 'TCLR-05', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(9350) }, '6 Mtr': { SILVER: p(11220) } } },
  { code: 'TCLR-06', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['6 Mtr'], prices: { '6 Mtr': { SILVER: p(4440) } } },
  { code: 'TCLR-07', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['3 Mtr'], prices: { '3 Mtr': { SILVER: p(9930) } } },
  { code: 'TCLR-08', sourcePdf: 'office', sourcePage: 27, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr', '6 Mtr'], prices: { '5 Mtr': { SILVER: p(4750) }, '6 Mtr': { SILVER: p(5700) } } },
  { code: 'TCLR-09', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['3 Mtr'], prices: { '3 Mtr': { SILVER: p(2340) } } },
  { code: 'TCLR-10', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['2.2 Mtr'], prices: { '2.2 Mtr': { SILVER: p(5236) } } },
  { code: 'TCLR-11', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['6 Mtr'], prices: { '6 Mtr': { SILVER: p(10800) } } },
  { code: 'TCLR-11 CAP', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['3.5 Mtr'], prices: { '3.5 Mtr': { SILVER: p(613) } } },
  { code: 'TCLR-12', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['6 Mtr'], prices: { '6 Mtr': { SILVER: p(3600) } } },
  { code: 'TCLR-13', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['2.2 Mtr'], prices: { '2.2 Mtr': { SILVER: p(704) } } },
  { code: 'TCLR-15', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['3 Mtr'], prices: { '3 Mtr': { SILVER: p(8970) } } },
  { code: 'TCLR-16', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['3 Mtr'], prices: { '3 Mtr': { SILVER: p(1680) } } },
  { code: 'TCLR-17', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['2.2 Mtr'], prices: { '2.2 Mtr': { SILVER: p(4620) } } },
  { code: 'TCLR-20', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr'], prices: { '5 Mtr': { SILVER: p(2450) } } },
  { code: 'TCLR-21', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['5 Mtr'], prices: { '5 Mtr': { SILVER: p(3200) } } },
  { code: 'TCLR-Hinge', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['1 Pc'], prices: { '1 Pc': { SILVER: p(13700) } } },
  { code: 'TCLR-CNTR', sourcePdf: 'office', sourcePage: 28, material: 'Aluminium', finishes: ['SILVER'], variants: ['1 Pc'], prices: { '1 Pc': { SILVER: p(650) } } },

  // =========================================================================
  // TAVIC PRICE LIST p.7–63 — TELESCOPIC, SYNCHRO, LINKAGE, WOODEN, SHOWER
  // =========================================================================
  {
    code: 'TAV - 1+0 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 7,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG'],
    variants: ['35×16 KIT (Normal 60kg)'],
    prices: { '35×16 KIT (Normal 60kg)': { BM: p(28200), BG: p(30000), RG: p(30000) } },
  },
  {
    code: 'TAV - 1+1 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 8,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(45750), BG: p(52200), RG: p(52200) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(47300), BG: p(53600), RG: p(53600), GRY: p(53600), CHM: p(53600) },
    },
  },
  {
    code: 'TAV - 2+0 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 9,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(58700), BG: p(65900), RG: p(65900) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(68500), BG: p(75400), RG: p(75400), GRY: p(75400), CHM: p(75400) },
    },
  },
  {
    code: 'TAV - 2+1 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 10,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(78100), BG: p(83500), RG: p(83500) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(88800), BG: p(93800), RG: p(93800), GRY: p(93800), CHM: p(93800) },
    },
  },
  {
    code: 'TAV - 3+0 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 11,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(90800), BG: p(97900), RG: p(97900) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(104700), BG: p(110600), RG: p(110600), GRY: p(110600), CHM: p(110600) },
    },
  },
  {
    code: 'TAV - 3+1 - SYS',
    sourcePdf: 'tavic',
    sourcePage: 12,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(113000), BG: p(122700), RG: p(122700) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(127500), BG: p(136400), RG: p(136400), GRY: p(136400), CHM: p(136400) },
    },
  },
  {
    code: 'TAV - 4+0 - HD - SYS',
    sourcePdf: 'tavic',
    sourcePage: 13,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(156200), BG: p(167200), RG: p(167200), GRY: p(167200), CHM: p(167200) } },
  },
  {
    code: 'TAV - 4+1 - HD - SYS',
    sourcePdf: 'tavic',
    sourcePage: 14,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(186800), BG: p(198200), RG: p(198200), GRY: p(198200), CHM: p(198200) } },
  },
  {
    code: 'TAV - 2+0 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 16,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35-AL KIT)', 'Heavy Duty 80kg (HD-35-AL KIT)'],
    prices: {
      'Normal 60kg (35-AL KIT)': { BM: p(54100), BG: p(60700), RG: p(60700) },
      'Heavy Duty 80kg (HD-35-AL KIT)': { BM: p(63700), BG: p(70150), RG: p(70150), GRY: p(70150), CHM: p(70150) },
    },
  },
  {
    code: 'TAV - 2+2 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 17,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Normal 60kg (35HK-AL KIT)', 'Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: {
      'Normal 60kg (35HK-AL KIT)': { BM: p(92300), BG: p(100200), RG: p(100200) },
      'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(103600), BG: p(111200), RG: p(111200), GRY: p(111200), CHM: p(111200) },
    },
  },
  {
    code: 'TAV - 4+0 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 18,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(135800), BG: p(144700), RG: p(144700), GRY: p(144700), CHM: p(144700) } },
  },
  {
    code: 'TAV - 4+2 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 19,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(176400), BG: p(186300), RG: p(186300), GRY: p(186300), CHM: p(186300) } },
  },
  {
    code: 'TAV - 6+0 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 20,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(208500), BG: p(220100), RG: p(220100), GRY: p(220100), CHM: p(220100) } },
  },
  {
    code: 'TAV - 6+2 - OPP - SYS',
    sourcePdf: 'tavic',
    sourcePage: 21,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['Heavy Duty 80kg (HD-35HK-AL KIT)'],
    prices: { 'Heavy Duty 80kg (HD-35HK-AL KIT)': { BM: p(254000), BG: p(271700), RG: p(271700), GRY: p(271700), CHM: p(271700) } },
  },

  {
    code: 'TAV-HD-TT-COVER',
    sourcePdf: 'tavic',
    sourcePage: 22,
    material: 'Aluminium',
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['2 Mtr', '3 Mtr', '4 Mtr', '5 Mtr', '6 Mtr'],
    prices: {
      '2 Mtr': { BM: p(2065), BG: p(2330), RG: p(2330), GRY: p(2330), CHM: p(2330) },
      '3 Mtr': { BM: p(3100), BG: p(3500), RG: p(3500), GRY: p(3500), CHM: p(3500) },
      '4 Mtr': { BM: p(4130), BG: p(4670), RG: p(4670), GRY: p(4670), CHM: p(4670) },
      '5 Mtr': { BM: p(5170), BG: p(5830), RG: p(5830), GRY: p(5830), CHM: p(5830) },
      '6 Mtr': { BM: p(6200), BG: p(7000), RG: p(7000), GRY: p(7000), CHM: p(7000) },
    },
  },
  { code: 'TAV-35-L-CNTR', sourcePdf: 'tavic', sourcePage: 22, finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(220, 'pc') }) },
  { code: 'TAV-AL-FH', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1500, 'set') }) },
  { code: 'TAV-SDL-35-S', sourcePdf: 'tavic', sourcePage: 22, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(4000, 'pc'), BG: p(4500, 'pc') }) },
  { code: 'TAV-PVC-STRIP5/6/8MM', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['3.0 Mtr (5/6/8mm)'], prices: { '3.0 Mtr (5/6/8mm)': { STD: p(220) } } },
  { code: 'TAV-ODR-35-STRIP-1', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(165, 'mtr') } } },
  { code: 'TAV-ODR-35-STRIP-2', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(165, 'mtr') } } },
  { code: 'TAV-CS-35-STRIP', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(75, 'mtr') } } },
  { code: 'TAV-HK-STRIP', sourcePdf: 'tavic', sourcePage: 22, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(110, 'mtr') } } },

  { code: 'TAV-1-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(7100, 'set') }) },
  { code: 'TAV-2-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(15500, 'set') }) },
  { code: 'TAV-2HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(23000, 'set') }) },
  { code: 'TAV-OPP-2-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(16700, 'set') }) },
  { code: 'TAV-OPP-2HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(24800, 'set') }) },
  { code: 'TAV-3-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(22200, 'set') }) },
  { code: 'TAV-3HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(31200, 'set') }) },
  { code: 'TAV-4HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(38100, 'set') }) },
  { code: 'TAV-OPP-4HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(46400, 'set') }) },
  { code: 'TAV-OPP-6HD-AL KIT', sourcePdf: 'tavic', sourcePage: 23, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(63100, 'set') }) },
  { code: 'TAV-HL-35', sourcePdf: 'tavic', sourcePage: 23, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY', 'CHM'], { BM: p(1700, 'pc'), BG: p(1800, 'pc'), RG: p(1800, 'pc'), GRY: p(1800, 'pc'), CHM: p(1800, 'pc') }) },
  { code: 'TAV-STH', sourcePdf: 'tavic', sourcePage: 23, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(520, 'pc'), BG: p(570, 'pc') }) },

  { code: 'TAV-3+1WD', sourcePdf: 'tavic', sourcePage: 30, finishes: ['BM', 'BG'], variants: ['TAV-3+1-WD KIT'], prices: { 'TAV-3+1-WD KIT': { BM: p(65700), BG: p(70500) } } },
  { code: 'TAV-2+1WD', sourcePdf: 'tavic', sourcePage: 30, finishes: ['BM', 'BG'], variants: ['TAV-2+1-WD KIT'], prices: { 'TAV-2+1-WD KIT': { BM: p(41800), BG: p(44700) } } },
  { code: 'TAV-OPP-2+2WD', sourcePdf: 'tavic', sourcePage: 30, finishes: ['BM', 'BG'], variants: ['TAV-OPP-2+2-WD KIT'], prices: { 'TAV-OPP-2+2-WD KIT': { BM: p(43100), BG: p(46000) } } },
  { code: 'TAV-1+1 WD', sourcePdf: 'tavic', sourcePage: 30, finishes: ['BM', 'BG'], variants: ['TAV-1+1-WD KIT'], prices: { 'TAV-1+1-WD KIT': { BM: p(24000), BG: p(25400) } } },
  { code: 'TAV-WD-FH', sourcePdf: 'tavic', sourcePage: 30, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1550, 'set') }) },
  { code: 'TAV-3-WD-KIT', sourcePdf: 'tavic', sourcePage: 30, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(22600) }) },
  { code: 'TAV-2-WD-KIT', sourcePdf: 'tavic', sourcePage: 30, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(15500) }) },
  { code: 'TAV-1-WD-KIT', sourcePdf: 'tavic', sourcePage: 30, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(10200) }) },
  { code: 'TAV-OPP-2-WD-KIT', sourcePdf: 'tavic', sourcePage: 30, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(15500) }) },
  { code: 'TAV-MG-FH', sourcePdf: 'tavic', sourcePage: 33, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1500, 'set') }) },
  { code: 'TAV-MG-RC', sourcePdf: 'tavic', sourcePage: 33, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(6800) }) },

  { code: 'TAV-VDP-35-CAP', sourcePdf: 'tavic', sourcePage: 35, finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(460), BG: p(570), RG: p(570), GRY: p(570), CHM: p(570) } } },
  {
    code: 'TAV-ODR-35',
    sourcePdf: 'tavic',
    sourcePage: 35,
    finishes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['2.5 Mtr', '2.8 Mtr', '3 Mtr', '3.6 Mtr'],
    prices: {
      '2.5 Mtr': { BM: p(4750), BG: p(5000), RG: p(5000), GRY: p(5000), CHM: p(5000) },
      '2.8 Mtr': { BG: p(5600), RG: p(5600), GRY: p(5600), CHM: p(5600) },
      '3 Mtr': { BM: p(5700), BG: p(6000), RG: p(6000), GRY: p(6000), CHM: p(6000) },
      '3.6 Mtr': { BM: p(6840) },
    },
  },
  { code: 'TAV-ODR-35-CNTR', sourcePdf: 'tavic', sourcePage: 35, finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(330, 'pc') }) },
  { code: 'TAV-ODR-35-MS', sourcePdf: 'tavic', sourcePage: 36, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(280, 'mtr') } } },
  { code: 'TAV-BT-35', sourcePdf: 'tavic', sourcePage: 35, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['Standard'], prices: single(['BM', 'BG', 'RG', 'GRY'], { BM: p(4900, 'pc'), BG: p(5400, 'pc'), RG: p(5400, 'pc'), GRY: p(5400, 'pc') }) },
  { code: 'TAV-SWH', sourcePdf: 'tavic', sourcePage: 35, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(1500, 'pc'), BG: p(1700, 'pc') }) },
  { code: 'TAV-MG', sourcePdf: 'tavic', sourcePage: 36, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(5400, 'set') }) },
  { code: 'TAV-RHP', sourcePdf: 'tavic', sourcePage: 35, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(1850, 'set') }) },
  { code: 'TAV-SH-1', sourcePdf: 'tavic', sourcePage: 35, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(2100), BG: p(2300) }) },
  {
    code: 'TA-BFH-SC-5',
    sourcePdf: 'tavic',
    sourcePage: 38,
    finishes: ['SILVER', 'BM', 'BG', 'RG', 'GRY', 'CHM'],
    variants: ['5×3×3'],
    prices: { '5×3×3': { SILVER: p(2800, 'pc'), BM: p(2800, 'pc'), BG: p(3200, 'pc'), RG: p(3200, 'pc'), GRY: p(3200, 'pc'), CHM: p(3200, 'pc') } },
  },
  { code: 'TAV-INV-AL', sourcePdf: 'tavic', sourcePage: 40, finishes: ['BM', 'BG'], variants: ['Standard'], prices: single(['BM', 'BG'], { BM: p(46000, 'set'), BG: p(51000, 'set') }) },
  { code: 'TAV-INV-WD', sourcePdf: 'tavic', sourcePage: 40, finishes: ['BM'], variants: ['Standard'], prices: single(['BM'], { BM: p(30200, 'set') }) },
  { code: 'TAV-PKT-AL', sourcePdf: 'tavic', sourcePage: 41, finishes: ['BM'], variants: ['2 Mtr Track'], prices: { '2 Mtr Track': { BM: p(55000, 'set') } } },
  { code: 'TAV-PKT-WD', sourcePdf: 'tavic', sourcePage: 41, finishes: ['BM'], variants: ['2 Mtr Track'], prices: { '2 Mtr Track': { BM: p(48000, 'set') } } },

  { code: 'TAV-SFS-V', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Per Mtr'], prices: { 'Per Mtr': { BM: p(2300, 'mtr'), BG: p(2750, 'mtr'), CHM: p(2750, 'mtr') } } },
  { code: 'TAV-SFS-H', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Per Mtr'], prices: { 'Per Mtr': { BM: p(4200, 'mtr'), BG: p(4900, 'mtr'), CHM: p(4900, 'mtr') } } },
  { code: 'TAV-SFS-TT', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Per Mtr'], prices: { 'Per Mtr': { BM: p(3650, 'mtr'), BG: p(4300, 'mtr'), CHM: p(4300, 'mtr') } } },
  { code: 'TAV-SFS-PIVOT', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'CHM'], { BM: p(8200, 'set'), BG: p(8200, 'set'), CHM: p(8200, 'set') }) },
  { code: 'TAV-SFS-HINGE', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'CHM'], { BM: p(2200, 'pc'), BG: p(2200, 'pc'), CHM: p(2200, 'pc') }) },
  { code: 'TAV-SFS-LD', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'CHM'], { BM: p(3000, 'pc'), BG: p(3000, 'pc'), CHM: p(3000, 'pc') }) },
  { code: 'TAV-SFS-WB', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['Standard'], prices: single(['STD'], { STD: p(3600, 'set') }) },
  { code: 'TAV-SFS-V strip 1', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(110, 'mtr') } } },
  { code: 'TAV-SFS-EC', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG', 'CHM'], variants: ['Standard'], prices: single(['BM', 'BG', 'CHM'], { BM: p(100, 'pc'), BG: p(100, 'pc'), CHM: p(100, 'pc') }) },
  { code: 'TAV-SFS-TT(strip)', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['Per Mtr'], prices: { 'Per Mtr': { STD: p(30, 'mtr') } } },
  { code: 'TAV-SFS-PVC strip', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['3 Mtr / Pc'], prices: { '3 Mtr / Pc': { STD: p(220, 'pc') } } },
  { code: 'TAV-SFS-V-strip2', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['2.5 Mtr / Pc'], prices: { '2.5 Mtr / Pc': { STD: p(220, 'pc') } } },
  { code: 'TAV-SFS-MAGNET', sourcePdf: 'tavic', sourcePage: 43, finishes: ['STD'], variants: ['Pair'], prices: { Pair: { STD: p(890, 'set') } } },
  { code: 'TAV-SFS-DB', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM', 'BG'], variants: ['Per Mtr'], prices: { 'Per Mtr': { BM: p(570, 'mtr'), BG: p(630, 'mtr') } } },
  { code: 'TAV-SFS-MP', sourcePdf: 'tavic', sourcePage: 43, finishes: ['BM'], variants: ['Per Mtr'], prices: { 'Per Mtr': { BM: p(1300, 'mtr') } } },

  { code: 'TAV-PT-2', sourcePdf: 'tavic', sourcePage: 47, material: 'Aluminium', finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(140000), GRY: p(140000) }) },
  { code: 'TAV-PT-3', sourcePdf: 'tavic', sourcePage: 48, material: 'Aluminium', finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(216000), GRY: p(216000) }) },

  { code: 'TVC-WAH-SP', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(5900), BG: p(6500), RG: p(6500), GRY: p(6500) } } },
  { code: 'TVC-WAH-TBP', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BM', 'BG'], variants: ['2 Mtr'], prices: { '2 Mtr': { BM: p(7700), BG: p(8300) } } },
  { code: 'TVC-WAH-HP1', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(7300), BG: p(8000), RG: p(8000), GRY: p(8000) } } },
  { code: 'TVC-WAH-HP1-200MM', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(7300), BG: p(8000), RG: p(8000), GRY: p(8000) } } },
  { code: 'TVC-WAH-HP1-200MM-3', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BM', 'BG', 'RG', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(7300), BG: p(8000), RG: p(8000), GRY: p(8000) } } },
  { code: 'TVC-WAH-CCN', sourcePdf: 'tavic', sourcePage: 57, finishes: ['BG'], variants: ['4 Pc Set'], prices: { '4 Pc Set': { BG: p(1100, 'set') } } },
  { code: 'TVC-WAH-AH', sourcePdf: 'tavic', sourcePage: 57, finishes: ['SILVER'], variants: ['Standard'], prices: single(['SILVER'], { SILVER: p(5900, 'set') }) },

  { code: 'TVC-SBG-01', sourcePdf: 'tavic', sourcePage: 61, material: 'Aluminium Alloy', finishes: ['BM', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(4150), GRY: p(4350) } } },
  { code: 'TVC-SBG-02', sourcePdf: 'tavic', sourcePage: 61, material: 'Aluminium Alloy', finishes: ['BM', 'GRY'], variants: ['3 Mtr'], prices: { '3 Mtr': { BM: p(2200), GRY: p(2300) } } },
  { code: 'TVC-SBG-01-H', sourcePdf: 'tavic', sourcePage: 61, finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(750, 'pc'), GRY: p(780, 'pc') }) },
  { code: 'TVC-SBG-CH', sourcePdf: 'tavic', sourcePage: 61, finishes: ['BM', 'GRY'], variants: ['Standard'], prices: single(['BM', 'GRY'], { BM: p(220, 'pc'), GRY: p(240, 'pc') }) },

  { code: 'TSC-GRSF', sourcePdf: 'tavic', sourcePage: 62, material: 'Aluminium', finishes: ['BLACK'], variants: ['1400+1400 × 2000mm'], prices: { '1400+1400 × 2000mm': { BLACK: p(58000) } } },
  { code: 'TSC-PB15-SH', sourcePdf: 'tavic', sourcePage: 63, material: 'Aluminium', finishes: ['BLACK'], variants: ['1600 × 2200mm'], prices: { '1600 × 2200mm': { BLACK: p(56000) } } },
  { code: 'TSC-PB15-LH', sourcePdf: 'tavic', sourcePage: 63, material: 'Aluminium', finishes: ['BLACK'], variants: ['1600 × 2200mm'], prices: { '1600 × 2200mm': { BLACK: p(56500) } } },
  { code: 'TSC-PN65-SH', sourcePdf: 'tavic', sourcePage: 63, material: 'Aluminium', finishes: ['BLACK'], variants: ['1400 × 2200mm'], prices: { '1400 × 2200mm': { BLACK: p(47000) } } },
  { code: 'TSC-PN65-LH', sourcePdf: 'tavic', sourcePage: 63, material: 'Aluminium', finishes: ['BLACK'], variants: ['1400 × 2200mm'], prices: { '1400 × 2200mm': { BLACK: p(47500) } } },
];

const NORMALIZED_LOOKUP = new Map<string, CataloguePricingEntry>();

function normalizePricingKey(code: string): string {
  return code
    .trim()
    .replace(/\uFFFD/g, '°')
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

for (const entry of rawEntries) {
  NORMALIZED_LOOKUP.set(normalizePricingKey(entry.code), entry);
}

export function getCataloguePricingEntry(
  productCode?: string | null,
): CataloguePricingEntry | null {
  if (!productCode) return null;
  return NORMALIZED_LOOKUP.get(normalizePricingKey(productCode)) ?? null;
}

export function getAllCataloguePricingEntries(): readonly CataloguePricingEntry[] {
  return rawEntries;
}

export function buildCatalogueFinishesForProduct(
  entry: CataloguePricingEntry,
  baseImage: string,
): ProductFinishRecord[] {
  return entry.finishes.map((code) => {
    const meta = OFFICIAL_FINISH_META[code];
    return {
      id: `cat-finish-${code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: meta?.name ?? code,
      code,
      thumbnail: '',
      image: baseImage,
    };
  });
}

export function formatIndianRupeePrice(point: CataloguePricePoint): string {
  const formattedNumber = new Intl.NumberFormat('en-IN').format(point.price);
  return point.unit ? `₹${formattedNumber} / ${point.unit}` : `₹${formattedNumber}`;
}

export function resolveCataloguePriceDisplay(
  entry: CataloguePricingEntry | null,
  variantLabel: string | null | undefined,
  finishCode: string | null | undefined,
): {
  matched: boolean;
  label: string;
  pricePoint: CataloguePricePoint | null;
} {
  if (!entry) {
    return { matched: false, label: 'Price on request', pricePoint: null };
  }
  const activeVariant =
    variantLabel && entry.prices[variantLabel]
      ? variantLabel
      : entry.variants[0] ?? 'Standard';
  const variantMap = entry.prices[activeVariant];
  if (!variantMap) {
    return { matched: false, label: 'Price on request', pricePoint: null };
  }
  const code = (finishCode ?? '').trim();
  const point = (code && variantMap[code]) || null;
  if (!point) {
    return { matched: false, label: 'Price on request', pricePoint: null };
  }
  return {
    matched: true,
    label: formatIndianRupeePrice(point),
    pricePoint: point,
  };
}
