import { IMPORTED_CATALOGUE_PRODUCTS } from '../../data/catalogueImports';
import { getCatalogueProductSummary } from '../../data/productCatalogueSummaries';
import {
  getCataloguePricingEntry,
  resolveCataloguePriceDisplay,
} from '../../data/productPricingCatalogue';
import type { TProCatalogProductMeta, TProFinishCode } from './tproTypes';

function normalizeKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]+/g, '');
}

const PRODUCT_BY_NORM = new Map<string, (typeof IMPORTED_CATALOGUE_PRODUCTS)[number]>();
const PRODUCT_BY_EXACT = new Map<string, (typeof IMPORTED_CATALOGUE_PRODUCTS)[number]>();

for (const product of IMPORTED_CATALOGUE_PRODUCTS) {
  PRODUCT_BY_EXACT.set(product.productCode.trim().toUpperCase(), product);
  const norm = normalizeKey(product.productCode);
  if (!PRODUCT_BY_NORM.has(norm)) {
    PRODUCT_BY_NORM.set(norm, product);
  }
}

export function resolveTProCatalogProduct(
  productCode: string,
  preferredFinish: TProFinishCode = 'SSS',
): TProCatalogProductMeta | null {
  if (!productCode) return null;
  const upper = productCode.trim().toUpperCase();
  const norm = normalizeKey(productCode);

  let record = PRODUCT_BY_EXACT.get(upper) ?? PRODUCT_BY_NORM.get(norm) ?? null;
  if (!record && norm.length >= 4) {
    for (const [key, candidate] of PRODUCT_BY_NORM.entries()) {
      if (key.includes(norm) || norm.includes(key)) {
        record = candidate;
        break;
      }
    }
  }

  const pricing = getCataloguePricingEntry(record?.productCode ?? productCode);
  const finishMatch =
    pricing?.finishes.find((f) => f === preferredFinish) ??
    pricing?.finishes[0] ??
    undefined;
  const priceDisplay = resolveCataloguePriceDisplay(pricing, undefined, finishMatch);
  const summary =
    getCatalogueProductSummary(record?.productCode ?? productCode) ??
    (record?.description ? record.description.slice(0, 110) : null);

  if (!record && !pricing) {
    return {
      productCode,
      title: productCode,
      categoryId: 'glass-door-fittings',
      thumbnail: null,
      summary,
      priceLabel: 'Price on request',
      availableFinishes: ['SSS', 'BM', 'GP', 'RGP'],
    };
  }

  return {
    productCode: record?.productCode ?? pricing?.code ?? productCode,
    title: record?.title ?? pricing?.code ?? productCode,
    categoryId: record?.categoryId ?? 'glass-door-fittings',
    thumbnail: record?.thumbnail ?? null,
    summary,
    priceLabel: priceDisplay.label,
    availableFinishes: pricing?.finishes ? [...pricing.finishes] : ['SSS', 'BM', 'GP', 'RGP'],
    sourcePage: record?.sourcePage ?? pricing?.sourcePage,
  };
}

export function getTProCatalogPromptDigest(): string {
  return [
    'Shower Cubicle Fittings: TSH-1 (Wall to Glass Hinge), TSH-2 (Glass to Glass 180° Hinge), TSH-4 (Glass to Glass 90° Hinge), TGH-TB-1 (Towel Bar with Handle 19mm), TPS-M1 (180° Magnetic Seal), TSL-11-KIT (Sliding Shower Door System Kit), TSL-11-TRACK (Overhead Track)',
    'Glass Door Patch Fittings & Locks: TPF-1 (Over Panel Side Panel Pivot Patch), TPF-2 (Top Patch), TPF-3 (Bottom Patch), TPF-610 (Over Panel Side Panel Connector), TPL-1 (Corner Patch Lock), TGH-11 (D Type Handle), TGH-55 (H Type Handle)',
    'Office Partition & Acoustic: TAGH-1 (Wall to Glass 90° Hinge 45kg), TAGHL-11-SET (Lock & Handle Set), TAP-25-01 (Slim Aluminium Partition Profile), Acoustic Partition – Centre Stack (STC movable folding partition)',
    'Tavic Sliding-Folding: TSL-FL-02 (Sliding-Folding Door Hardware), TAV-HD-TT (Heavy-Duty Top Track)',
    'Automatic Sensor Doors: TAM-PS-01 (Automatic Sliding Sensor Operator), TAM-PS-01 TRACK (Extruded Sensor Header Track)',
    'Smart Digital & RFID Locks: TAM-RF-LEANA-R/L (Smart RFID Card Lock), TAM-RF-URBANA-R/L (Digital Mortise RFID Lock)',
    'Door Control & Hinges: TMH-11 (Concealed Floor Spring), TR-L5-76 (Hydraulic Door Closer/Control), TA-3DCH-60 (3D Concealed Heavy-Duty Hinge), TFS-ACC-GDP (Top Pivot)',
    '5D Embossed Decorative Glass: 5D Emboss – Puja Room Custom Design, 5D Emboss – Wall Display Scenery',
  ].join('\n');
}
