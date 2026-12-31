import { IMPORTED_CATALOGUE_PRODUCTS } from '../../data/catalogueImports';
import { getCatalogueProductSummary } from '../../data/productCatalogueSummaries';
import {
  formatIndianRupeePrice,
  getCataloguePricingEntry,
  type CataloguePricingEntry,
} from '../../data/productPricingCatalogue';
import {
  DIMENSION_VALIDATION_MESSAGE,
  TELESCOPIC_MISSING_SPECS,
  type TelescopicConfigNotation,
  type TelescopicConfigurationRecord,
  type TelescopicFinishCode,
  type TelescopicHardwareGroup,
  type TelescopicHardwareOption,
  type TelescopicVariantRecord,
} from './telescopicTypes';

const VALID_FINISH_CODES = new Set<TelescopicFinishCode>(['BM', 'BG', 'RG', 'GRY', 'CHM']);

function normCode(value: string): string {
  return value.trim().toUpperCase();
}

const PRODUCT_MAP = new Map<string, (typeof IMPORTED_CATALOGUE_PRODUCTS)[number]>();
for (const prod of IMPORTED_CATALOGUE_PRODUCTS) {
  PRODUCT_MAP.set(normCode(prod.productCode), prod);
}

interface ConfigSeed {
  code: string;
  notation: TelescopicConfigNotation;
  slidingShutters: number;
  secondSlotCount: number;
  compatibleKitCodes: string[];
}

const TELESCOPIC_CONFIG_SEEDS: readonly ConfigSeed[] = [
  {
    code: 'TAV - 1+0 - SYS',
    notation: '1+0',
    slidingShutters: 1,
    secondSlotCount: 0,
    compatibleKitCodes: ['TAV-1-AL KIT'],
  },
  {
    code: 'TAV - 1+1 - SYS',
    notation: '1+1',
    slidingShutters: 1,
    secondSlotCount: 1,
    compatibleKitCodes: ['TAV-1-AL KIT'],
  },
  {
    code: 'TAV - 2+0 - SYS',
    notation: '2+0',
    slidingShutters: 2,
    secondSlotCount: 0,
    compatibleKitCodes: ['TAV-2-AL KIT', 'TAV-2HD-AL KIT'],
  },
  {
    code: 'TAV - 2+1 - SYS',
    notation: '2+1',
    slidingShutters: 2,
    secondSlotCount: 1,
    compatibleKitCodes: ['TAV-2-AL KIT', 'TAV-2HD-AL KIT'],
  },
  {
    code: 'TAV - 3+0 - SYS',
    notation: '3+0',
    slidingShutters: 3,
    secondSlotCount: 0,
    compatibleKitCodes: ['TAV-3-AL KIT', 'TAV-3HD-AL KIT'],
  },
  {
    code: 'TAV - 3+1 - SYS',
    notation: '3+1',
    slidingShutters: 3,
    secondSlotCount: 1,
    compatibleKitCodes: ['TAV-3-AL KIT', 'TAV-3HD-AL KIT'],
  },
  {
    code: 'TAV - 4+0 - HD - SYS',
    notation: '4+0 HD',
    slidingShutters: 4,
    secondSlotCount: 0,
    compatibleKitCodes: ['TAV-4HD-AL KIT'],
  },
  {
    code: 'TAV - 4+1 - HD - SYS',
    notation: '4+1 HD',
    slidingShutters: 4,
    secondSlotCount: 1,
    compatibleKitCodes: ['TAV-4HD-AL KIT'],
  },
];

const HARDWARE_SEEDS: ReadonlyArray<{ code: string; group: TelescopicHardwareGroup }> = [
  { code: 'TAV-HD-TT-COVER', group: 'track' },
  { code: 'TAV-TT', group: 'track' },
  { code: 'TAV-TT-COVER', group: 'track' },
  { code: 'TAV-HL-35', group: 'handle' },
  { code: 'TAV-STH', group: 'handle' },
  { code: 'TAV-SDL-35-S', group: 'lock' },
  { code: 'TAV-35-L-CNTR', group: 'connector' },
  { code: 'TAV-AL-FH', group: 'fixed_hardware' },
  { code: 'TAV-1-AL KIT', group: 'kit' },
  { code: 'TAV-2-AL KIT', group: 'kit' },
  { code: 'TAV-2HD-AL KIT', group: 'kit' },
  { code: 'TAV-3-AL KIT', group: 'kit' },
  { code: 'TAV-3HD-AL KIT', group: 'kit' },
  { code: 'TAV-4HD-AL KIT', group: 'kit' },
  { code: 'TAV-PVC-STRIP5/6/8MM', group: 'strip' },
  { code: 'TAV-ODR-35-STRIP-1', group: 'strip' },
  { code: 'TAV-ODR-35-STRIP-2', group: 'strip' },
  { code: 'TAV-CS-35-STRIP', group: 'strip' },
  { code: 'TAV-HK-STRIP', group: 'strip' },
];

function buildVariants(entry: CataloguePricingEntry | null): TelescopicVariantRecord[] {
  if (!entry) return [];
  return entry.variants.map((variantLabel) => {
    const priceMap = entry.prices[variantLabel] ?? {};
    const availableFinishes: TelescopicFinishCode[] = [];
    const pricesByFinish: Partial<Record<TelescopicFinishCode, string>> = {};

    for (const [finishKey, pricePoint] of Object.entries(priceMap)) {
      if (VALID_FINISH_CODES.has(finishKey as TelescopicFinishCode)) {
        const fc = finishKey as TelescopicFinishCode;
        availableFinishes.push(fc);
        pricesByFinish[fc] = formatIndianRupeePrice(pricePoint);
      }
    }

    const isHeavyDuty = /heavy\s*duty|\bhd\b/i.test(variantLabel);
    const loadMatch = variantLabel.match(/(\d+\s*kg)/i);

    return {
      label: variantLabel,
      duty: isHeavyDuty ? 'Heavy Duty' : 'Normal',
      loadRating: loadMatch ? loadMatch[1].replace(/\s+/g, '') : isHeavyDuty ? '80kg' : '60kg',
      availableFinishes,
      pricesByFinish,
    };
  });
}

let cachedConfigs: TelescopicConfigurationRecord[] | null = null;
let cachedHardware: TelescopicHardwareOption[] | null = null;

export function getTelescopicConfigurations(): TelescopicConfigurationRecord[] {
  if (cachedConfigs) return cachedConfigs;

  cachedConfigs = TELESCOPIC_CONFIG_SEEDS.map((seed) => {
    const pricing = getCataloguePricingEntry(seed.code);
    const prod = PRODUCT_MAP.get(normCode(seed.code)) ?? null;
    const summary = getCatalogueProductSummary(seed.code);

    return {
      code: seed.code,
      notation: seed.notation,
      name: summary ?? `${seed.notation} Telescopic Sliding System`,
      slidingShutters: seed.slidingShutters,
      secondSlotCount: seed.secondSlotCount,
      description: summary ?? prod?.description ?? 'TAVIC Telescopic Sliding System',
      sourceCatalogue: 'TAVIC CATALOGUE #EDITION-06.pdf',
      manifestSourcePage: prod?.sourcePage ?? null,
      pricingSourcePage: pricing?.sourcePage ?? null,
      thumbnail: prod?.thumbnail ?? prod?.mediaUrl ?? null,
      variants: buildVariants(pricing),
      compatibleKitCodes: seed.compatibleKitCodes,
      verificationStatus: pricing ? 'CATALOGUE_VERIFIED' : 'NOT_VERIFIED',
      missingTechnicalSpecs: TELESCOPIC_MISSING_SPECS,
      mechanicsVerified: false,
    };
  });

  return cachedConfigs;
}

export function getTelescopicHardwareOptions(): TelescopicHardwareOption[] {
  if (cachedHardware) return cachedHardware;

  cachedHardware = HARDWARE_SEEDS.map((seed) => {
    const pricing = getCataloguePricingEntry(seed.code);
    const prod = PRODUCT_MAP.get(normCode(seed.code)) ?? null;
    const summary = getCatalogueProductSummary(seed.code);

    let priceLabel = 'Price on request';
    if (pricing && pricing.variants.length > 0) {
      const firstMap = pricing.prices[pricing.variants[0]];
      const firstPoint = firstMap ? Object.values(firstMap)[0] : null;
      if (firstPoint) {
        priceLabel = formatIndianRupeePrice(firstPoint);
      }
    }

    const sourceCatalogue =
      seed.code === 'TAV-TT' || seed.code === 'TAV-TT-COVER'
        ? 'OFFICE PARTITION CATALOGUE #EDITION 4.pdf'
        : 'TAVIC CATALOGUE #EDITION-06.pdf';

    return {
      code: seed.code,
      name: summary ?? prod?.title ?? seed.code,
      group: seed.group,
      thumbnail: prod?.thumbnail ?? prod?.mediaUrl ?? null,
      finishes: pricing ? [...pricing.finishes] : [],
      variants: pricing ? [...pricing.variants] : [],
      priceLabel,
      sourceCatalogue,
      sourcePage: prod?.sourcePage ?? pricing?.sourcePage ?? null,
      verificationStatus: pricing || prod ? 'CATALOGUE_VERIFIED' : 'NOT_VERIFIED',
      needsManualReview: prod?.needsManualReview,
    };
  });

  return cachedHardware;
}

export function getValidFinishesForVariant(
  config: TelescopicConfigurationRecord,
  variantLabel: string,
): TelescopicFinishCode[] {
  const variant = config.variants.find((v) => v.label === variantLabel) ?? config.variants[0];
  return variant ? [...variant.availableFinishes] : [];
}

export function getVariantPriceForFinish(
  config: TelescopicConfigurationRecord,
  variantLabel: string,
  finish: TelescopicFinishCode,
): string {
  const variant = config.variants.find((v) => v.label === variantLabel) ?? config.variants[0];
  if (!variant) return 'Price on request';
  return variant.pricesByFinish[finish] ?? 'Price on request';
}

export function getCompatibleKitsForConfig(
  config: TelescopicConfigurationRecord,
  duty: 'Normal' | 'Heavy Duty',
): TelescopicHardwareOption[] {
  const all = getTelescopicHardwareOptions().filter((h) => h.group === 'kit');
  const allowed = all.filter((h) => config.compatibleKitCodes.includes(h.code));
  const dutyMatched = allowed.filter((h) =>
    duty === 'Heavy Duty' ? /HD/i.test(h.code) : !/HD/i.test(h.code),
  );
  return dutyMatched.length > 0 ? dutyMatched : allowed;
}

export interface ConfigurationValidationResult {
  status: 'unverified';
  message: string;
  userDimensionsLabel: string | null;
  confirmedByCatalogue: string[];
  unverifiedItems: readonly string[];
}

export function validateTelescopicConfigurationForOpening(
  config: TelescopicConfigurationRecord,
  variantLabel: string,
  finish: TelescopicFinishCode,
  widthMm?: number | null,
  heightMm?: number | null,
): ConfigurationValidationResult {
  const hasW = typeof widthMm === 'number' && Number.isFinite(widthMm) && widthMm > 0;
  const hasH = typeof heightMm === 'number' && Number.isFinite(heightMm) && heightMm > 0;

  return {
    status: 'unverified',
    message: DIMENSION_VALIDATION_MESSAGE,
    userDimensionsLabel: hasW && hasH ? `${Math.round(widthMm)} mm × ${Math.round(heightMm)} mm (user-entered)` : null,
    confirmedByCatalogue: [
      `Catalogue Code: ${config.code}`,
      `Variant: ${variantLabel}`,
      `Finish: ${finish}`,
      `Price: ${getVariantPriceForFinish(config, variantLabel, finish)}`,
    ],
    unverifiedItems: TELESCOPIC_MISSING_SPECS,
  };
}
