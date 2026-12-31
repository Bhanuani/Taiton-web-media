import type { TrillionsFinishSwatch } from './aluminiumDoorTypes';

/**
 * Authoritative 24 Finish Swatches extracted verbatim from NEW DOOR CATALOGUE TRILLIONS.pdf Page 7.
 * Exact RGB colors and grain spread values sampled directly from the Page 7 showcase grid.
 * Note from PDF Page 7: "The colours shown are for reference only and may not exactly represent
 * the actual TRILLION product finishes." Descriptive prose finish names are NOT printed in PDF.
 */
export const TRILLIONS_FINISH_SWATCHES: readonly TrillionsFinishSwatch[] = [
  // Group A: "The Door And Frame Available in the Same Finish" (20 codes, Page 7)
  { code: 'TR-8879', frameRule: 'same-as-door', primaryHex: '#7f5636', grainDarkHex: '#533722', grainLightHex: '#ab774b', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8872', frameRule: 'same-as-door', primaryHex: '#846245', grainDarkHex: '#694c36', grainLightHex: '#9f7755', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8861', frameRule: 'same-as-door', primaryHex: '#94836d', grainDarkHex: '#6d5d4a', grainLightHex: '#a5937c', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8832', frameRule: 'same-as-door', primaryHex: '#6f5b45', grainDarkHex: '#433a31', grainLightHex: '#b49068', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8826', frameRule: 'same-as-door', primaryHex: '#95887a', grainDarkHex: '#817467', grainLightHex: '#a39687', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8825', frameRule: 'same-as-door', primaryHex: '#965d30', grainDarkHex: '#754727', grainLightHex: '#b1713b', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8818', frameRule: 'same-as-door', primaryHex: '#805c42', grainDarkHex: '#4f3827', grainLightHex: '#9d7052', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8813', frameRule: 'same-as-door', primaryHex: '#b7976e', grainDarkHex: '#977955', grainLightHex: '#c4a47b', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8811', frameRule: 'same-as-door', primaryHex: '#88725a', grainDarkHex: '#5c4935', grainLightHex: '#978066', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8804', frameRule: 'same-as-door', primaryHex: '#857564', grainDarkHex: '#645647', grainLightHex: '#928270', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-8801', frameRule: 'same-as-door', primaryHex: '#ac987d', grainDarkHex: '#86745d', grainLightHex: '#bca98d', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-6608', frameRule: 'same-as-door', primaryHex: '#a49585', grainDarkHex: '#877869', grainLightHex: '#ac9d8d', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-6603', frameRule: 'same-as-door', primaryHex: '#aa7f57', grainDarkHex: '#815e3b', grainLightHex: '#cb9c6e', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-3D6167', frameRule: 'same-as-door', primaryHex: '#a38c71', grainDarkHex: '#8e785f', grainLightHex: '#b59d81', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-SD6138', frameRule: 'same-as-door', primaryHex: '#74695c', grainDarkHex: '#5b5145', grainLightHex: '#85796b', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-3D6134', frameRule: 'same-as-door', primaryHex: '#8a7867', grainDarkHex: '#5c4d3f', grainLightHex: '#ac9b89', isSolidMatte: false, isWovenTextured: true, sourcePage: 7 },
  { code: 'TR-3D6130', frameRule: 'same-as-door', primaryHex: '#82684e', grainDarkHex: '#644f3b', grainLightHex: '#937758', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-3D6123', frameRule: 'same-as-door', primaryHex: '#8c562c', grainDarkHex: '#5e361e', grainLightHex: '#a06533', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-3D6113', frameRule: 'same-as-door', primaryHex: '#775f47', grainDarkHex: '#44392d', grainLightHex: '#9b7c5c', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-289-83-6T', frameRule: 'same-as-door', primaryHex: '#b7a897', grainDarkHex: '#a89887', grainLightHex: '#c7b9a6', isSolidMatte: false, sourcePage: 7 },

  // Group B: "Door Comes with a Black Frame" (4 codes, Page 7)
  { code: 'TR-056M', frameRule: 'black-frame-only', primaryHex: '#9b7755', grainDarkHex: '#826344', grainLightHex: '#b28b66', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR-007M', frameRule: 'black-frame-only', primaryHex: '#6f6453', grainDarkHex: '#615849', grainLightHex: '#7d705e', isSolidMatte: false, sourcePage: 7 },
  { code: 'TR012920S5', frameRule: 'black-frame-only', primaryHex: '#665d55', grainDarkHex: '#655c54', grainLightHex: '#675e56', isSolidMatte: true, sourcePage: 7 },
  { code: 'TR01292017', frameRule: 'black-frame-only', primaryHex: '#d8d0c5', grainDarkHex: '#d7cfc4', grainLightHex: '#d9d1c7', isSolidMatte: true, sourcePage: 7 },
];

export const BLACK_FRAME_HEX = '#1C1E22';

export const SAME_FRAME_FINISH_CODES = TRILLIONS_FINISH_SWATCHES
  .filter((s) => s.frameRule === 'same-as-door' && !s.isSolidMatte)
  .map((s) => s.code);

export const SOLID_FINISH_CODES: readonly string[] = ['TR01292017', 'TR012920S5', 'TR-289-83-6T'];

export const ALL_WOOD_PATTERN_CODES = TRILLIONS_FINISH_SWATCHES
  .filter((s) => !s.isSolidMatte)
  .map((s) => s.code);

export function getFinishSwatch(code: string): TrillionsFinishSwatch {
  return (
    TRILLIONS_FINISH_SWATCHES.find((s) => s.code === code) ??
    TRILLIONS_FINISH_SWATCHES[0]
  );
}
