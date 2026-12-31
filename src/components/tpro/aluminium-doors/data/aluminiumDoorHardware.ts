import trL551BlackImg from '../../../../assets/tpro-handles/TR-L5-51-Black.png';
import trL551GreyImg from '../../../../assets/tpro-handles/TR-L5-51-Grey.png';
import trL576BlackImg from '../../../../assets/tpro-handles/TR-L5-76-Black.png';
import trL576GreyImg from '../../../../assets/tpro-handles/TR-L5-76-Grey.png';
import trM08BlackMattImg from '../../../../assets/tpro-handles/TR-M08-ST-Black Matt.png';
import trM08GoldImg from '../../../../assets/tpro-handles/TR-M08-ST-Gold.png';
import trM08WoodImg from '../../../../assets/tpro-handles/TR-M08-ST-wood Finish.png';
import trM09BlackImg from '../../../../assets/tpro-handles/TR-M09-ST-Black.png';
import trM09GoldImg from '../../../../assets/tpro-handles/TR-M09-ST-Gold.png';
import trM09GreyImg from '../../../../assets/tpro-handles/TR-M09-ST-Grey.png';
import type {
  TrillionsHandleFinishVariant,
  TrillionsHardwareOption,
} from './aluminiumDoorTypes';

/**
 * Hardware finish swatches matching NEW DOOR CATALOGUE TRILLIONS.pdf Page 19
 * and the supplied Aluminium Door Hardware PNG reference assets.
 */
export const HARDWARE_FINISH_HEX: Record<string, string> = {
  Black: '#1D1E22',
  'Black Matt': '#18191D',
  Grey: '#7B8088',
  Gold: '#CCA14C',
  'Wood Finish': '#7D4B28',
  BM: '#1E1F23',
  BLACK: '#1C1D20',
  GRY: '#7B8088',
  SILVER: '#CBD0D6',
  SSS: '#D6DBE0',
  GM: '#C8A352',
  BG: '#C99E4E',
  RG: '#C58B73',
  CHM: '#8B795E',
  'ANTIQUE BRASS': '#8F6B3E',
};

export const TRILLIONS_HANDLES: readonly TrillionsHardwareOption[] = [
  {
    sku: 'TR-L5-51',
    category: 'handle',
    name: 'TR-L5-51 Lever Handle',
    specificationSummary: 'Flat Pill Lever on Rosette · PDF p.19 · CAD dims NOT SPECIFIED',
    finishCodes: ['Black', 'Grey'],
    primaryHex: '#1D1E22',
    handleShape: 'angular-lever',
    handleVisualModel: 'flat-pill-rosette',
    variants: [
      {
        finishName: 'Black',
        finishCode: 'Black',
        hex: '#1D1E22',
        metalness: 0.56,
        roughness: 0.34,
        imageSrc: trL551BlackImg,
      },
      {
        finishName: 'Grey',
        finishCode: 'Grey',
        hex: '#7F848C',
        metalness: 0.84,
        roughness: 0.25,
        imageSrc: trL551GreyImg,
      },
    ],
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TR-L5-76',
    category: 'handle',
    name: 'TR-L5-76 Tubular Lever Handle',
    specificationSummary: 'Tapered Tubular Lever on Rosette · PDF p.19 · CAD dims NOT SPECIFIED',
    finishCodes: ['Black', 'Grey'],
    primaryHex: '#1A1C20',
    handleShape: 'cylindrical-lever',
    handleVisualModel: 'tapered-tubular-rosette',
    variants: [
      {
        finishName: 'Black',
        finishCode: 'Black',
        hex: '#1A1C20',
        metalness: 0.48,
        roughness: 0.38,
        imageSrc: trL576BlackImg,
      },
      {
        finishName: 'Grey',
        finishCode: 'Grey',
        hex: '#777C84',
        metalness: 0.82,
        roughness: 0.26,
        imageSrc: trL576GreyImg,
      },
    ],
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TR-M08-ST',
    category: 'handle',
    name: 'TR-M08-ST Handle',
    specificationSummary: 'Two-Tone Collar Barrel Grip · PDF p.19 · CAD dims NOT SPECIFIED',
    finishCodes: ['Black Matt', 'Gold', 'Wood Finish'],
    primaryHex: '#18191D',
    supportsDoorMatchingFinish: false,
    handleShape: 'cylindrical-lever',
    handleVisualModel: 'flared-collar-barrel',
    variants: [
      {
        finishName: 'Black Matt',
        finishCode: 'Black Matt',
        hex: '#18191D',
        collarHex: '#18191D',
        metalness: 0.38,
        roughness: 0.46,
        imageSrc: trM08BlackMattImg,
      },
      {
        finishName: 'Gold',
        finishCode: 'Gold',
        hex: '#CFA44E',
        collarHex: '#18191D',
        metalness: 0.85,
        roughness: 0.24,
        imageSrc: trM08GoldImg,
      },
      {
        finishName: 'Wood Finish',
        finishCode: 'Wood Finish',
        hex: '#7D4B28',
        collarHex: '#18191D',
        isWoodFinish: true,
        metalness: 0.12,
        roughness: 0.44,
        imageSrc: trM08WoodImg,
      },
    ],
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TR-M09-ST',
    category: 'handle',
    name: 'TR-M09-ST Handle With Magnetic Lock',
    specificationSummary: 'Rosetteless Handle + Magnetic Lock · PDF p.19 · CAD dims NOT SPECIFIED',
    finishCodes: ['Black', 'Gold', 'Grey'],
    primaryHex: '#1D1F23',
    handleShape: 'angular-lever',
    handleVisualModel: 'rosetteless-block',
    variants: [
      {
        finishName: 'Black',
        finishCode: 'Black',
        hex: '#1D1F23',
        metalness: 0.52,
        roughness: 0.35,
        imageSrc: trM09BlackImg,
      },
      {
        finishName: 'Gold',
        finishCode: 'Gold',
        hex: '#CCA14C',
        metalness: 0.86,
        roughness: 0.24,
        imageSrc: trM09GoldImg,
      },
      {
        finishName: 'Grey',
        finishCode: 'Grey',
        hex: '#737880',
        metalness: 0.84,
        roughness: 0.26,
        imageSrc: trM09GreyImg,
      },
    ],
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
];

export const TRILLIONS_HINGES: readonly TrillionsHardwareOption[] = [
  {
    sku: 'TA-3DCH',
    category: 'hinge',
    name: '3D Adjustable Concealed Hinge',
    finishCodes: ['SILVER', 'BLACK', 'ANTIQUE BRASS'],
    primaryHex: '#1C1D20',
    hingeVisualStyle: 'concealed-3d',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TA-BFH-SC-5',
    aliasSkus: ['TAV-BFH-SC-5'],
    category: 'hinge',
    name: 'Butterfly Soft-Close Hinge (PDF p.8/9/12 prints TAV-BFH-SC-5)',
    finishCodes: ['SILVER', 'BM', 'BG', 'RG', 'GRY', 'CHM'],
    primaryHex: '#7B8088',
    hingeVisualStyle: 'butterfly',
    sourcePage: 19,
    sourceConfidence: 'conflict-noted',
    missingSpecifications: ['Confirm whether TAV-BFH-SC-5 (pp.8,9,12) and TA-BFH-SC-5 (p.19) are identical SKUs'],
  },
  {
    sku: 'TAV-AL-BFH',
    category: 'hinge',
    name: 'Flag Hinges',
    finishCodes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    primaryHex: '#C99E4E',
    hingeVisualStyle: 'flag',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TAV-AL-CDH',
    category: 'hinge',
    name: '2D Concealed Hinges',
    finishCodes: ['BM', 'BG', 'RG', 'GRY', 'CHM'],
    primaryHex: '#C58B73',
    hingeVisualStyle: 'concealed-2d',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
];

export const TRILLIONS_CLOSERS_AND_ACCESSORIES: readonly TrillionsHardwareOption[] = [
  {
    sku: 'TA-CFB-300',
    category: 'flush-bolt',
    name: 'Concealed Flush Bolt',
    finishCodes: ['SSS', 'BM'],
    primaryHex: '#D6DBE0',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TA-DST-1',
    category: 'stopper',
    name: 'Floor Dome Door Stopper',
    finishCodes: ['SSS', 'BM'],
    primaryHex: '#D6DBE0',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TR-808',
    category: 'stopper',
    name: 'Magnetic Pillar Door Stopper',
    finishCodes: ['SSS', 'BM'],
    primaryHex: '#D6DBE0',
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TSK-45',
    category: 'closer',
    name: 'TSK-45 Door Closer (Max Weight 45 kg)',
    finishCodes: ['SILVER'],
    primaryHex: '#CBD0D6',
    maxDoorWeightKg: 45,
    sourcePage: 19,
    sourceConfidence: 'verified-table',
  },
  {
    sku: 'TSK-60',
    category: 'closer',
    name: 'TSK-60 Door Closer (Cited on pp.8–12 tables)',
    finishCodes: ['NOT SPECIFIED'],
    primaryHex: '#CBD0D6',
    maxDoorWeightKg: null,
    sourcePage: 8,
    sourceConfidence: 'conflict-noted',
    missingSpecifications: ['Absent from p.19 accessory grid; weight rating, finish codes & diagram NOT SPECIFIED in PDF'],
  },
];

export function resolveHingeCompatibleOptions(hingeCodes: readonly string[]): TrillionsHardwareOption[] {
  return TRILLIONS_HINGES.filter((h) => {
    if (hingeCodes.includes(h.sku)) return true;
    return h.aliasSkus?.some((a) => hingeCodes.includes(a)) ?? false;
  });
}

export function resolveHandleVariant(
  sku: string,
  finishCode: string
): TrillionsHandleFinishVariant {
  const handleSpec = TRILLIONS_HANDLES.find((h) => h.sku === sku) ?? TRILLIONS_HANDLES[1];
  const normalized = finishCode.toLowerCase();
  const matched =
    handleSpec.variants?.find(
      (v) =>
        v.finishCode.toLowerCase() === normalized ||
        v.finishName.toLowerCase() === normalized ||
        (normalized === 'bm' && v.finishCode.toLowerCase().includes('black')) ||
        (normalized === 'gry' && v.finishCode.toLowerCase() === 'grey') ||
        (normalized === 'gm' && v.finishCode.toLowerCase() === 'gold') ||
        (normalized === 'chm' && v.finishCode.toLowerCase().includes('wood'))
    ) ?? handleSpec.variants?.[0];

  if (matched) return matched;
  return {
    finishName: finishCode || 'Black',
    finishCode: finishCode || 'Black',
    hex: getHardwareFinishHex(finishCode),
    metalness: 0.72,
    roughness: 0.28,
    imageSrc: trL576BlackImg,
  };
}

export function getHardwareFinishHex(finishCode: string, fallbackDoorHex?: string): string {
  if (finishCode === 'DOOR_MATCH' && fallbackDoorHex) return fallbackDoorHex;
  return HARDWARE_FINISH_HEX[finishCode] ?? '#1E1F23';
}
