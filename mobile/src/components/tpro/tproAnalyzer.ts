import { getTProCatalogPromptDigest, resolveTProCatalogProduct } from './tproCatalogAdapter';
import type {
  TProChatMessage,
  TProEquipmentKind,
  TProFinishCode,
  TProGeminiModel,
  TProPlacementItem,
  TProPlacementVerdict,
  TProRoomAnalysis,
  TProRoomMetrics,
  TProRoomType,
} from './tproTypes';
import { TPRO_ROOM_TYPE_LABELS } from './tproTypes';

const GEMINI_KEY_STORAGE = 'taiton_tpro_gemini_api_key';
const GEMINI_MODEL_STORAGE = 'taiton_tpro_gemini_model';

export function getSavedGeminiApiKey(): string {
  try {
    const stored = window.localStorage.getItem(GEMINI_KEY_STORAGE)?.trim();
    if (stored) return stored;
  } catch {
    // ignore storage access errors
  }
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  return envKey || '';
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // ignore storage access errors
  }
}

export function clearGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore
  }
}

export function getSavedGeminiModel(): TProGeminiModel {
  try {
    const val = window.localStorage.getItem(GEMINI_MODEL_STORAGE);
    if (val === 'gemini-2.5-pro' || val === 'gemini-2.5-flash') return val;
  } catch {
    // ignore
  }
  return 'gemini-2.5-flash';
}

export function saveGeminiModel(model: TProGeminiModel): void {
  try {
    window.localStorage.setItem(GEMINI_MODEL_STORAGE, model);
  } catch {
    // ignore
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function extractImageMetrics(imageUrl: string): Promise<TProRoomMetrics> {
  try {
    const img = await loadImageElement(imageUrl);
    const canvas = document.createElement('canvas');
    const size = 96;
    canvas.width = size;
    canvas.height = Math.max(48, Math.round((size * (img.naturalHeight || 3)) / (img.naturalWidth || 4)));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d ctx');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let wallR = 0;
    let wallG = 0;
    let wallB = 0;
    let wallCount = 0;
    let floorR = 0;
    let floorG = 0;
    let floorB = 0;
    let floorCount = 0;
    let coolCount = 0;
    let edgeAccum = 0;
    const total = width * height;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        rSum += r;
        gSum += g;
        bSum += b;
        if (b > r + 10) coolCount += 1;
        if (y < height * 0.58) {
          wallR += r;
          wallG += g;
          wallB += b;
          wallCount += 1;
        } else {
          floorR += r;
          floorG += g;
          floorB += b;
          floorCount += 1;
        }
        if (x < width - 1) {
          const j = i + 4;
          const lum1 = (r + g + b) / 3;
          const lum2 = (data[j] + data[j + 1] + data[j + 2]) / 3;
          if (Math.abs(lum1 - lum2) > 22) edgeAccum += 1;
        }
      }
    }

    const rAvg = rSum / total;
    const gAvg = gSum / total;
    const bAvg = bSum / total;
    const brightness = (0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg) / 255;
    const warmth = (rAvg - bAvg) / 255;
    const coolToneRatio = coolCount / total;
    const edgeDensity = edgeAccum / total;

    return {
      brightness,
      warmth,
      coolToneRatio,
      edgeDensity,
      dominantHex: rgbToHex(rAvg, gAvg, bAvg),
      wallHex: rgbToHex(
        (wallR / Math.max(1, wallCount)) * 0.8 + 46,
        (wallG / Math.max(1, wallCount)) * 0.8 + 46,
        (wallB / Math.max(1, wallCount)) * 0.8 + 48,
      ),
      floorHex: rgbToHex(
        (floorR / Math.max(1, floorCount)) * 0.85,
        (floorG / Math.max(1, floorCount)) * 0.85,
        (floorB / Math.max(1, floorCount)) * 0.85,
      ),
      accentHex: warmth > 0.08 ? '#D9A744' : coolToneRatio > 0.35 ? '#0071E3' : '#0066CC',
      aspectRatio: (img.naturalWidth || 4) / (img.naturalHeight || 3),
    };
  } catch {
    return {
      brightness: 0.72,
      warmth: 0.02,
      coolToneRatio: 0.25,
      edgeDensity: 0.18,
      dominantHex: '#dce2e8',
      wallHex: '#edf0f4',
      floorHex: '#b8bec7',
      accentHex: '#0066CC',
      aspectRatio: 1.5,
    };
  }
}

async function compressImageToBase64Jpeg(
  imageUrl: string,
  maxDim = 1024,
): Promise<{ base64: string; mimeType: string }> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 800;
  const h = img.naturalHeight || 520;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to read image canvas');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const comma = dataUrl.indexOf(',');
  return {
    base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mimeType: 'image/jpeg',
  };
}

function inferRoomTypeFromMetrics(metrics: TProRoomMetrics, fileNameHint = ''): TProRoomType {
  const hint = fileNameHint.toLowerCase();
  if (/bath|shower|wash|toilet|wet|wc/.test(hint)) return 'bathroom';
  if (/office|cabin|work|desk|corp/.test(hint)) return 'office';
  if (/conf|meet|board|studio/.test(hint)) return 'conference';
  if (/puja|pooja|temple|mandir|feature|foyer|decor/.test(hint)) return 'puja-feature';
  if (/bed|wardrobe|closet|almirah|dress/.test(hint)) return 'bedroom-wardrobe';
  if (/lobby|entry|entrance|door|living|hall|main/.test(hint)) return 'living-lobby';

  if (metrics.coolToneRatio > 0.34 && metrics.brightness > 0.56) return 'bathroom';
  if (metrics.warmth > 0.12 && metrics.brightness > 0.48) return 'puja-feature';
  if (metrics.edgeDensity > 0.24) return 'office';
  return 'living-lobby';
}

function enrichItems(
  items: Omit<TProPlacementItem, 'catalogMeta'>[],
  finish: TProFinishCode,
): TProPlacementItem[] {
  return items.map((item) => ({
    ...item,
    catalogMeta: resolveTProCatalogProduct(item.productCode, finish),
  }));
}

function buildLocalRoomBlueprint(
  roomType: TProRoomType,
  metrics: TProRoomMetrics,
): TProRoomAnalysis {
  const preferredFinish: TProFinishCode =
    metrics.warmth > 0.1
      ? 'GP'
      : metrics.brightness < 0.46
        ? 'BM'
        : metrics.coolToneRatio > 0.32
          ? 'SSS'
          : 'BM';

  const specs: Record<
    TProRoomType,
    {
      roomTitle: string;
      dimensionsEstimate: string;
      summary: string;
      estimatedBudgetRange: string;
      lightingMood: TProRoomAnalysis['lightingMood'];
      keyObservations: string[];
      enhancementChecklist: string[];
      items: Omit<TProPlacementItem, 'catalogMeta'>[];
    }
  > = {
    bathroom: {
      roomTitle: 'Wet-Zone Shower Bathroom',
      dimensionsEstimate: '2.8 m × 2.4 m × 2.7 m (est.)',
      summary:
        'Ideal layout for a frameless tempered glass shower enclosure separating the wet bathing zone from the vanity area with magnetic water sealing and wall-to-glass hinges.',
      estimatedBudgetRange: '₹18,500 – ₹42,000 (hardware kit)',
      lightingMood: 'cool',
      keyObservations: [
        'Detected moisture-sensitive wet zone adjacent to dry vanity/mirror wall',
        'Corner / recessed bay supports 10 mm toughened clear or low-iron glass',
        'Recommended SS 316 / Satin Stainless or PVD finish for humidity resistance',
      ],
      enhancementChecklist: [
        'Upgrade to 180° / 90° magnetic PVC seals (TPS-M1) to prevent water splashing onto the vanity floor',
        'Add a dual-purpose Towel Bar + Handle (TGH-TB-1) instead of a plain knob for ergonomic grip',
        'Use a subtle 12 mm floor threshold slope away from the glass door swing',
        'Match hinges, reinforcing rod, and floor drain in the same finish (SSS or Black Matt)',
      ],
      items: [
        {
          id: 'bath-shower',
          verdict: 'should',
          kind: 'shower-enclosure',
          productCode: 'TSH-1',
          label: 'Frameless Shower Enclosure & TSH-1 Wall-to-Glass Hinges',
          zone: 'Wet Shower Bay (Left)',
          position: { x: -1.15, y: 0, z: -0.65 },
          rotationY: 0,
          clearanceSpec: '900 mm door swing · 10 mm toughened glass',
          reason: 'Primary wall-to-glass hinge assembly holds heavy 45 kg frameless glass safely with self-closing 25° return.',
          tip: 'Anchor hinges strictly into solid concrete/brick studs behind tile, never hollow plasterboard.',
          estimatedQty: '2–3 pcs',
        },
        {
          id: 'bath-handle',
          verdict: 'should',
          kind: 'pull-handle',
          productCode: 'TGH-TB-1',
          label: 'Towel Bar with Handle (19 mm)',
          zone: 'Shower Door Leaf',
          position: { x: -0.35, y: 1.08, z: 0.25 },
          rotationY: 0,
          clearanceSpec: 'Mount at 1,000–1,050 mm AFFL',
          reason: 'Combines an exterior towel rail and interior door pull on the swinging shower panel.',
          estimatedQty: '1 set',
        },
        {
          id: 'bath-seal',
          verdict: 'should',
          kind: 'magnetic-seal',
          productCode: 'TPS-M1',
          label: '180° Magnetic Water Seal',
          zone: 'Door Closing Edge',
          position: { x: 0.05, y: 1.05, z: 0.22 },
          rotationY: 0,
          clearanceSpec: '6–10 mm glass edge fit',
          reason: 'Creates a soft magnetic snap-shut barrier that keeps shower spray strictly inside the wet zone.',
          estimatedQty: '2.1 mtr',
        },
        {
          id: 'bath-avoid-spring',
          verdict: 'avoid',
          kind: 'floor-spring',
          productCode: 'TMH-11',
          label: 'AVOID: Floor Spring in Wet Drain Zone',
          zone: 'Inside Shower Floor',
          position: { x: -1.1, y: 0.02, z: 0.55 },
          clearanceSpec: 'Do NOT core-cut near water slope',
          reason: 'Concealed floor springs trap standing soapy water and corrode quickly inside shower bays. Use TSH-1 wall hinges instead.',
          tip: 'Keep floor springs only in dry entrance lobbies and office partitions.',
        },
        {
          id: 'bath-avoid-swing',
          verdict: 'avoid',
          kind: 'concealed-hinge',
          productCode: 'TAGH-1',
          label: 'AVOID: Inward Swing Toward Drain / Bather',
          zone: 'Vanity Clearance Corridor',
          position: { x: 0.95, y: 0.9, z: 0.35 },
          clearanceSpec: 'Keep 700 mm clear dry walkway',
          reason: 'Inward-only shower doors block rescue access; ensure outward or bi-directional swing clears the vanity counter.',
        },
        {
          id: 'bath-enhance-slide',
          verdict: 'enhance',
          kind: 'sensor-sliding-door',
          productCode: 'TSL-11-KIT',
          label: 'UPGRADE: Space-Saving Shower Slider',
          zone: 'Compact Opening Alternative',
          position: { x: -0.95, y: 2.02, z: 0.25 },
          clearanceSpec: 'Zero door-swing radius needed',
          reason: 'If the bathroom width is tight near the WC/vanity, swap the swing door for a TSL-11 overhead sliding system.',
          estimatedQty: '1 kit + track',
        },
      ],
    },
    office: {
      roomTitle: 'Executive Glass Office Cabin',
      dimensionsEstimate: '4.6 m × 3.8 m × 3.0 m (est.)',
      summary:
        'Full-height slim aluminium glass partitioning maximizes natural daylight while preserving STC acoustic privacy between the cabin and open workspace.',
      estimatedBudgetRange: '₹32,000 – ₹85,000 (partition + door set)',
      lightingMood: 'neutral',
      keyObservations: [
        'Strong rectilinear wall lines suited for continuous slim aluminium profiles',
        'High daylight gain benefits from 10–12 mm clear laminated acoustic glazing',
        'Entry opening supports sleek patch/hinge glass door with privacy lock',
      ],
      enhancementChecklist: [
        'Specify double-glazed or laminated acoustic glass with drop-bottom seals for confidential calls',
        'Match Black Matt (BM) slim frames with matching TAGHL-11-SET lever lockset',
        'Add Smart RFID access (TAM-RF-LEANA-R/L) for director cabins or server rooms',
        'Include an acoustic movable folding partition if merging two meeting rooms later',
      ],
      items: [
        {
          id: 'off-part',
          verdict: 'should',
          kind: 'office-partition',
          productCode: 'TAP-25-01',
          label: 'Slim Acoustic Office Glass Partition',
          zone: 'Full-Height Front Glazing Line',
          position: { x: 0, y: 0, z: -0.8 },
          clearanceSpec: '25 mm ultra-slim anodized mullion',
          reason: 'Anchors perimeter floor & ceiling glazing cleanly while keeping maximum visual openness across the office.',
          estimatedQty: '12–16 mtr',
        },
        {
          id: 'off-hinge',
          verdict: 'should',
          kind: 'patch-door',
          productCode: 'TAGH-1',
          label: '90° Glass Cabin Door & TAGH-1 Hinge',
          zone: 'Cabin Entry Portal',
          position: { x: 0.25, y: 0, z: -0.78 },
          clearanceSpec: '900 × 2,400 mm door · 45 kg rating',
          reason: 'Provides smooth controlled entry without bulky door frames disrupting the minimal glass façade.',
          estimatedQty: '2 pcs',
        },
        {
          id: 'off-handle',
          verdict: 'should',
          kind: 'smart-lock',
          productCode: 'TAGHL-11-SET',
          label: 'Integral Cabin Lock & Handle Set',
          zone: 'Door Lock Stile',
          position: { x: 0.8, y: 1.05, z: -0.72 },
          clearanceSpec: '1,000 mm ergonomic height',
          reason: 'Combines clean D-type grip and keyed privacy locking without piercing extra cutouts into the glass.',
          estimatedQty: '1 set',
        },
        {
          id: 'off-avoid-drywall',
          verdict: 'avoid',
          kind: 'concealed-hinge',
          productCode: 'TA-3DCH-60',
          label: 'AVOID: Heavy Hinges on Unbraced Gypsum',
          zone: 'Side Partition Edge',
          position: { x: -1.8, y: 1.25, z: -0.78 },
          clearanceSpec: 'Requires 2 mm MS/Al internal reinforcement',
          reason: 'Mounting heavy glass doors directly to unreinforced gypsum partition studs causes sag and door misalignment within months.',
        },
        {
          id: 'off-avoid-clear',
          verdict: 'avoid',
          kind: 'floor-spring',
          productCode: 'TMH-11',
          label: 'AVOID: Floor Spring Over Floor Conduit',
          zone: 'Entry Threshold Cable Tray',
          position: { x: 0.25, y: 0.02, z: -0.1 },
          clearanceSpec: 'Check 65 mm slab depth before cutting',
          reason: 'Raised office floors often conceal power/LAN conduits directly beneath the doorway — scan slab before recessing a floor spring.',
        },
        {
          id: 'off-enhance-acoustic',
          verdict: 'enhance',
          kind: 'acoustic-wall',
          productCode: 'Acoustic Partition – Centre Stack',
          label: 'ENHANCE: Expandable Acoustic Partition',
          zone: 'Right Side Dividing Wall',
          position: { x: 1.75, y: 0, z: -0.2 },
          rotationY: Math.PI / 2,
          clearanceSpec: 'STC sound isolation · overhead stack',
          reason: 'Convert adjacent cabin into a dual boardroom on demand using centre-stack acoustic movable panels.',
        },
      ],
    },
    'living-lobby': {
      roomTitle: 'Grand Glass Entrance & Lobby',
      dimensionsEstimate: '5.0 m × 4.2 m × 3.2 m (est.)',
      summary:
        'High-traffic statement entrance best suited for frameless double glass doors with concealed floor springs, precision patch fittings, and architectural pull handles — or full automatic sensor sliding.',
      estimatedBudgetRange: '₹28,000 – ₹95,000 (manual patch or auto sensor)',
      lightingMood: 'luxury',
      keyObservations: [
        'Wide symmetrical opening supports double-leaf entrance doors with overhead transom',
        'High ceiling height allows dramatic 2,400–2,700 mm glass leaves with TPF-1/2/3 patches',
        'Smooth stone/marble floor gives clean datum for recessed floor spring alignment',
      ],
      enhancementChecklist: [
        'Upgrade entrance to Automatic Sensor Sliding (TAM-PS-01) for touchless hospitality/commercial flow',
        'Install tall architectural H-Type handles (TGH-55) in Gold or Black Matt for instant flagship presence',
        'Pair Corner Patch Lock (TPL-1) with floor-flush dust socket for night-time security',
        'Add subtle LED strip illumination under the header transom rail',
      ],
      items: [
        {
          id: 'lob-patch',
          verdict: 'should',
          kind: 'patch-door',
          productCode: 'TPF-1',
          label: 'Frameless Double Door & TPF-1 Patch System',
          zone: 'Main Portal Center',
          position: { x: 0, y: 0, z: -1.1 },
          clearanceSpec: '12 mm toughened glass · 120 kg/leaf',
          reason: 'Top/bottom patch fittings with TPF-1 over-panel pivot transfer load cleanly while keeping an ultra-frameless facade.',
          estimatedQty: '1 full set',
        },
        {
          id: 'lob-handle',
          verdict: 'should',
          kind: 'pull-handle',
          productCode: 'TGH-55',
          label: 'Architectural H-Type Pull Handles',
          zone: 'Entrance Door Leaves',
          position: { x: 0.42, y: 1.15, z: -0.95 },
          clearanceSpec: 'Back-to-back mount · 1,000 mm AFFL',
          reason: 'Tall vertical H-Type stainless pull handles anchor the entrance visually and stand up to heavy daily traffic.',
          estimatedQty: '2 pairs',
        },
        {
          id: 'lob-spring',
          verdict: 'should',
          kind: 'floor-spring',
          productCode: 'TMH-11',
          label: 'Concealed Heavy-Duty Floor Spring',
          zone: 'Floor Pivot Axis',
          position: { x: -0.9, y: 0.02, z: -1.05 },
          clearanceSpec: '60 mm recess pocket · 90° hold-open',
          reason: 'Gives soft, quiet hydraulic closing action with dual-speed control for heavy lobby doors.',
          estimatedQty: '2 units',
        },
        {
          id: 'lob-avoid-light',
          verdict: 'avoid',
          kind: 'concealed-hinge',
          productCode: 'TSH-1',
          label: 'AVOID: Shower Hinges on Main Entry',
          zone: 'Left Jamb Side',
          position: { x: -1.55, y: 1.1, z: -0.95 },
          clearanceSpec: 'Insufficient load/wind rating',
          reason: 'Shower hinges (TSH series) are engineered for light wet-zone panels, not exterior wind-loaded entrance glass.',
        },
        {
          id: 'lob-enhance-sensor',
          verdict: 'enhance',
          kind: 'sensor-sliding-door',
          productCode: 'TAM-PS-01',
          label: 'UPGRADE: Automatic Radar Sensor Slider',
          zone: 'Overhead Entrance Header',
          position: { x: 0, y: 0, z: -0.3 },
          clearanceSpec: 'Touchless microwave motion zone',
          reason: 'Automate your lobby entrance for hands-free entry, better AC retention, and luxury showroom arrival.',
        },
      ],
    },
    'bedroom-wardrobe': {
      roomTitle: 'Bedroom & Glass Wardrobe Suite',
      dimensionsEstimate: '4.2 m × 3.6 m × 2.8 m (est.)',
      summary:
        'Space-saving sliding-folding glass systems and concealed 3D hinges give calm, clutter-free walls with soft-close luxury motion.',
      estimatedBudgetRange: '₹22,000 – ₹58,000 (hardware set)',
      lightingMood: 'warm',
      keyObservations: [
        'Moderate circulation width favors sliding-folding or pocket doors over wide swing leaves',
        'Warm interior tones pair effortlessly with Rose Gold (RGP) or Black Matt (BM) profiles',
        'Concealed hinges preserve flush, handle-less bedroom joinery lines',
      ],
      enhancementChecklist: [
        'Switch to tinted fluted or frosted glass with Tavic TSL-FL-02 sliding-folding hardware',
        'Add soft-close concealed 3D hinges (TA-3DCH-60) on flush bedroom entry doors',
        'Consider smart RFID/keypad lock (TAM-RF-URBANA-R/L) for master suite privacy',
      ],
      items: [
        {
          id: 'bed-fold',
          verdict: 'should',
          kind: 'sliding-folding',
          productCode: 'TSL-FL-02',
          label: 'Tavic Sliding-Folding Wardrobe / Divider',
          zone: 'Wardrobe / Walk-In Span',
          position: { x: -0.25, y: 0, z: -1.1 },
          clearanceSpec: 'Top-hung zero-trip track',
          reason: 'Folds neatly to the side to reveal 90%+ of the wardrobe interior with smooth roller glide.',
          estimatedQty: '1 system',
        },
        {
          id: 'bed-hinge',
          verdict: 'should',
          kind: 'concealed-hinge',
          productCode: 'TA-3DCH-60',
          label: '3D Concealed Heavy-Duty Door Hinges',
          zone: 'Flush Entry Door Frame',
          position: { x: 1.55, y: 1.15, z: -0.9 },
          clearanceSpec: '60 kg rating · 3-axis micro adjustment',
          reason: 'Completely hidden when closed for crisp architectural shadow-gap doors.',
          estimatedQty: '3 pcs',
        },
        {
          id: 'bed-avoid-floor',
          verdict: 'avoid',
          kind: 'floor-spring',
          productCode: 'TMH-11',
          label: 'AVOID: Raised Floor Track in Walkway',
          zone: 'Center Floor Threshold',
          position: { x: -0.25, y: 0.02, z: 0.2 },
          clearanceSpec: 'Keep threshold flush for bare feet',
          reason: 'Avoid bulky protruding bottom tracks inside bedrooms — use top-hung Tavic tracks to prevent tripping.',
        },
        {
          id: 'bed-enhance-lock',
          verdict: 'enhance',
          kind: 'smart-lock',
          productCode: 'TAM-RF-URBANA-R/L',
          label: 'UPGRADE: Smart Digital Suite Lock',
          zone: 'Suite Entry Door',
          position: { x: 1.35, y: 1.05, z: -0.25 },
          clearanceSpec: 'Keyless RFID + PIN access',
          reason: 'Adds modern hotel-suite convenience and silent latch closing to your private room.',
        },
      ],
    },
    'puja-feature': {
      roomTitle: '5D Puja Room & Feature Wall',
      dimensionsEstimate: '3.2 m × 2.8 m × 2.9 m (est.)',
      summary:
        'Elevate the sacred or focal feature wall with custom backlit 5D embossed decorative glass framed by slender sliding-folding panels in brushed or polished gold PVD.',
      estimatedBudgetRange: '₹26,000 – ₹72,000 (custom glass + hardware)',
      lightingMood: 'warm',
      keyObservations: [
        'Strong central focal axis ideal for custom 5D embossed backlit feature glass',
        'Warm ambient tones harmonize strongly with Polished Gold (GP) or Rose Gold (RGP) finishes',
        'Folding glass doors keep the sanctuary open during gatherings and dust-free when closed',
      ],
      enhancementChecklist: [
        'Add warm 2700K concealed edge LED backlight behind the 5D embossed glass layer',
        'Use Polished Gold (GP) slim aluminium frames and D-type handles for cohesive elegance',
        'Choose top-hung sliding-folding doors (TSL-FL-02) to eliminate a raised floor threshold',
      ],
      items: [
        {
          id: 'puja-5d',
          verdict: 'should',
          kind: 'embossed-panel',
          productCode: '5D Emboss – Puja Room Custom Design',
          label: '5D Embossed Backlit Feature Glass Panel',
          zone: 'Center Focal Wall',
          position: { x: 0, y: 0, z: -1.45 },
          clearanceSpec: 'Concealed 40 mm LED diffuser cavity',
          reason: 'Delivers depth, radiance, and custom iconography sealed cleanly behind easy-clean toughened glass.',
          estimatedQty: '1 custom panel',
        },
        {
          id: 'puja-fold',
          verdict: 'should',
          kind: 'sliding-folding',
          productCode: 'TSL-FL-02',
          label: 'Frameless Folding Sanctuary Enclosure',
          zone: 'Front Opening Span',
          position: { x: 0, y: 0, z: -0.35 },
          clearanceSpec: 'Zero bottom trip-track',
          reason: 'Opens wide effortlessly for ceremonies while folding compactly against the side returns.',
          estimatedQty: '1 kit',
        },
        {
          id: 'puja-avoid-seal',
          verdict: 'avoid',
          kind: 'magnetic-seal',
          productCode: 'TPS-M1',
          label: 'AVOID: Unventilated Full Sealed Flame Box',
          zone: 'Upper Glass Edge',
          position: { x: -1.15, y: 1.7, z: -0.45 },
          clearanceSpec: 'Provide 15–20 mm heat/ventilation gap',
          reason: 'If lighting diyas or incense inside, avoid airtight rubber sealing at the top edge so heat and smoke disperse safely.',
        },
        {
          id: 'puja-enhance-handle',
          verdict: 'enhance',
          kind: 'pull-handle',
          productCode: 'TGH-11',
          label: 'UPGRADE: Gold PVD Slim Pull Handle',
          zone: 'Door Meeting Stile',
          position: { x: 0.72, y: 1.1, z: -0.2 },
          clearanceSpec: 'Matching GP finish recommended',
          reason: 'Adds a refined jewellery-like touchpoint that complements warm 5D glass backlighting.',
        },
      ],
    },
    conference: {
      roomTitle: 'Conference Room & Reconfigurable Studio',
      dimensionsEstimate: '6.2 m × 4.5 m × 3.0 m (est.)',
      summary:
        'A wide flexible floor plan that thrives on acoustic movable partitions, full-height double-glazed office fronts, and automated sensor/RFID access control.',
      estimatedBudgetRange: '₹55,000 – ₹1,80,000+ (acoustic & partition kit)',
      lightingMood: 'neutral',
      keyObservations: [
        'Long span benefits from overhead-suspended acoustic movable stacking panels',
        'Dual-side glare control improves screen visibility during presentations',
        'Clean circulation allows wide automatic or pivot glass entrance',
      ],
      enhancementChecklist: [
        'Add overhead structural I-beam bracing prior to installing acoustic movable partitions',
        'Combine 5D feature branding glass with slim TAP-25-01 mullions on reception side',
        'Include RFID smart locking (TAM-RF-LEANA-R/L) to manage meeting room booking access',
      ],
      items: [
        {
          id: 'conf-acoustic',
          verdict: 'should',
          kind: 'acoustic-wall',
          productCode: 'Acoustic Partition – Centre Stack',
          label: 'STC Acoustic Movable Folding Partition',
          zone: 'Primary Dividing Span',
          position: { x: -0.5, y: 0, z: -0.85 },
          clearanceSpec: 'Overhead steel carrier beam required',
          reason: 'Divides one large hall into two quiet conference rooms in under 60 seconds.',
          estimatedQty: 'Custom span',
        },
        {
          id: 'conf-part',
          verdict: 'should',
          kind: 'office-partition',
          productCode: 'TAP-25-01',
          label: 'Slim Acoustic Corridor Glass Front',
          zone: 'Hallway Wall',
          position: { x: 1.5, y: 0, z: -0.85 },
          clearanceSpec: '12 mm laminated acoustic glass',
          reason: 'Maintains modern executive transparency along the corridor while controlling ambient speech bleed.',
        },
        {
          id: 'conf-avoid-track',
          verdict: 'avoid',
          kind: 'floor-spring',
          productCode: 'TMH-11',
          label: 'AVOID: Hanging Acoustic Track From False Ceiling',
          zone: 'Overhead Ceiling Grid',
          position: { x: -0.5, y: 2.65, z: -0.85 },
          clearanceSpec: 'Must anchor to true RCC slab/steel',
          reason: 'Movable acoustic panels weigh hundreds of kg — NEVER suspend the track from gypsum false ceiling framing.',
        },
        {
          id: 'conf-enhance-sensor',
          verdict: 'enhance',
          kind: 'sensor-sliding-door',
          productCode: 'TAM-PS-01',
          label: 'UPGRADE: Hands-Free Auto Entry Door',
          zone: 'Main Room Entry',
          position: { x: 1.25, y: 0, z: 0.45 },
          clearanceSpec: 'Quiet brushless DC operator',
          reason: 'Ideal for boardrooms and executive floors where guests enter carrying laptops and documents.',
        },
      ],
    },
  };

  const chosen = specs[roomType];
  return {
    id: `tpro-${Date.now()}`,
    source: 'local-smart',
    roomType,
    roomTitle: chosen.roomTitle,
    confidence: 0.89,
    dimensionsEstimate: chosen.dimensionsEstimate,
    summary: chosen.summary,
    recommendedFinish: preferredFinish,
    lightingMood: chosen.lightingMood,
    estimatedBudgetRange: chosen.estimatedBudgetRange,
    keyObservations: chosen.keyObservations,
    wallColorHex: metrics.wallHex,
    floorColorHex: metrics.floorHex,
    accentColorHex: metrics.accentHex,
    items: enrichItems(chosen.items, preferredFinish),
    enhancementChecklist: chosen.enhancementChecklist,
    metrics,
    analyzedAt: Date.now(),
  };
}

function safeJsonParse(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

const VALID_KINDS = new Set<TProEquipmentKind>([
  'shower-enclosure',
  'patch-door',
  'sensor-sliding-door',
  'office-partition',
  'sliding-folding',
  'pull-handle',
  'smart-lock',
  'floor-spring',
  'concealed-hinge',
  'embossed-panel',
  'magnetic-seal',
  'acoustic-wall',
]);

const VALID_ROOM_TYPES = new Set<TProRoomType>([
  'bathroom',
  'office',
  'living-lobby',
  'bedroom-wardrobe',
  'puja-feature',
  'conference',
]);

const VALID_VERDICTS = new Set<TProPlacementVerdict>(['should', 'avoid', 'enhance']);
const VALID_FINISHES = new Set<TProFinishCode>(['SSS', 'BM', 'GP', 'RGP']);

export async function analyzeRoomImage(params: {
  imageUrl: string;
  fileNameHint?: string;
  roomTypeOverride?: TProRoomType | 'auto';
  onStageChange?: (stageIndex: number) => void;
}): Promise<TProRoomAnalysis> {
  const { imageUrl, fileNameHint = '', roomTypeOverride = 'auto', onStageChange } = params;

  onStageChange?.(0);
  const metrics = await extractImageMetrics(imageUrl);
  const inferredRoomType =
    roomTypeOverride && roomTypeOverride !== 'auto'
      ? roomTypeOverride
      : inferRoomTypeFromMetrics(metrics, fileNameHint);

  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();

  if (apiKey) {
    try {
      onStageChange?.(1);
      const { base64, mimeType } = await compressImageToBase64Jpeg(imageUrl);

      const prompt = `You are T-Pro, TAITON Architectural Hardware's expert 3D interior & glass-fitting engineer.
Analyze this uploaded room photograph carefully and design the ideal hardware fitting layout BEFORE installation.

TAITON OFFICIAL PRODUCT CATALOGUE (use these EXACT product codes):
${getTProCatalogPromptDigest()}

${roomTypeOverride !== 'auto' ? `User hints this room is: ${TPRO_ROOM_TYPE_LABELS[roomTypeOverride]}.` : ''}

Return STRICT valid JSON only (no markdown fences) matching this exact schema:
{
  "roomType": "bathroom" | "office" | "living-lobby" | "bedroom-wardrobe" | "puja-feature" | "conference",
  "roomTitle": "Short descriptive title of the room",
  "confidence": 0.92,
  "dimensionsEstimate": "e.g. 3.4 m × 2.8 m × 2.8 m (est.)",
  "summary": "2 concise sentences explaining what you see in the photo and the best TAITON hardware strategy.",
  "recommendedFinish": "SSS" | "BM" | "GP" | "RGP",
  "lightingMood": "warm" | "cool" | "neutral" | "luxury",
  "estimatedBudgetRange": "e.g. ₹22,000 – ₹54,000 (hardware kit)",
  "keyObservations": ["3 to 4 crisp architectural observations specific to THIS image"],
  "enhancementChecklist": ["3 to 4 actionable enhancement upgrades for THIS room"],
  "items": [
    {
      "id": "unique-id",
      "verdict": "should" | "avoid" | "enhance",
      "kind": "shower-enclosure" | "patch-door" | "sensor-sliding-door" | "office-partition" | "sliding-folding" | "pull-handle" | "smart-lock" | "floor-spring" | "concealed-hinge" | "embossed-panel" | "magnetic-seal" | "acoustic-wall",
      "productCode": "Exact TAITON product code",
      "label": "Clear readable label",
      "zone": "Exact area of the room",
      "position": { "x": number (-2.0 to 2.0), "y": number (0 to 2.4), "z": number (-1.6 to 1.2) },
      "rotationY": 0,
      "clearanceSpec": "Clearance / mounting spec",
      "reason": "Why this item should / should NOT be placed here or why it enhances the room",
      "tip": "Practical installer tip",
      "estimatedQty": "e.g. 2 pcs"
    }
  ]
}

IMPORTANT:
- Include 3 items with verdict "should", 1 to 2 critical mistakes with verdict "avoid", and 1 to 2 upgrades with verdict "enhance".
- Space out 3D coordinates (x in -1.9..1.9, z in -1.4..0.8, y=0 for floor-standing assemblies like doors/partitions/shower-enclosure) so items never overlap.
- Be specific to what is actually visible in the uploaded photo!`;

      onStageChange?.(2);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.ok) {
        onStageChange?.(3);
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const parsed = safeJsonParse(rawText);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          const roomType = VALID_ROOM_TYPES.has(parsed.roomType as TProRoomType)
            ? (parsed.roomType as TProRoomType)
            : inferredRoomType;
          const finish = VALID_FINISHES.has(parsed.recommendedFinish as TProFinishCode)
            ? (parsed.recommendedFinish as TProFinishCode)
            : 'SSS';

          const cleanItems: Omit<TProPlacementItem, 'catalogMeta'>[] = (
            parsed.items as Array<Record<string, unknown>>
          )
            .slice(0, 8)
            .map((it, idx) => {
              const pos = (it.position as Record<string, unknown> | undefined) ?? {};
              const verdict = VALID_VERDICTS.has(it.verdict as TProPlacementVerdict)
                ? (it.verdict as TProPlacementVerdict)
                : 'should';
              const kind = VALID_KINDS.has(it.kind as TProEquipmentKind)
                ? (it.kind as TProEquipmentKind)
                : 'patch-door';
              const x = Math.max(-2.1, Math.min(2.1, Number(pos.x) || (idx - 1) * 0.9));
              const y = Math.max(0, Math.min(2.4, Number(pos.y) || 0));
              const z = Math.max(-1.6, Math.min(1.1, Number(pos.z) || -0.6));
              return {
                id: String(it.id || `gem-${idx}`),
                verdict,
                kind,
                productCode: String(it.productCode || 'TPF-1'),
                label: String(it.label || 'TAITON Fitting'),
                zone: String(it.zone || 'Room Zone'),
                position: { x, y, z },
                rotationY: Number(it.rotationY) || 0,
                clearanceSpec: String(it.clearanceSpec || 'Standard architectural clearance'),
                reason: String(it.reason || 'Recommended based on room geometry.'),
                tip: it.tip ? String(it.tip) : undefined,
                estimatedQty: it.estimatedQty ? String(it.estimatedQty) : undefined,
              };
            });

          onStageChange?.(4);
          return {
            id: `tpro-gem-${Date.now()}`,
            source: 'gemini-vision',
            modelUsed: model,
            roomType,
            roomTitle: String(parsed.roomTitle || TPRO_ROOM_TYPE_LABELS[roomType]),
            confidence: Math.max(0.5, Math.min(0.99, Number(parsed.confidence) || 0.92)),
            dimensionsEstimate: String(parsed.dimensionsEstimate || '3.8 m × 3.2 m × 2.9 m (est.)'),
            summary: String(parsed.summary || 'Gemini Vision architectural fitting layout generated.'),
            recommendedFinish: finish,
            lightingMood:
              parsed.lightingMood === 'warm' ||
              parsed.lightingMood === 'cool' ||
              parsed.lightingMood === 'neutral' ||
              parsed.lightingMood === 'luxury'
                ? parsed.lightingMood
                : 'neutral',
            estimatedBudgetRange: String(parsed.estimatedBudgetRange || 'Price on request'),
            keyObservations: Array.isArray(parsed.keyObservations)
              ? parsed.keyObservations.map(String).slice(0, 5)
              : [],
            wallColorHex: metrics.wallHex,
            floorColorHex: metrics.floorHex,
            accentColorHex: metrics.accentHex,
            items: enrichItems(cleanItems, finish),
            enhancementChecklist: Array.isArray(parsed.enhancementChecklist)
              ? parsed.enhancementChecklist.map(String).slice(0, 5)
              : [],
            metrics,
            analyzedAt: Date.now(),
          };
        }
      }
    } catch {
      // Gracefully fall back to local smart analyzer if network/CORS/key issue occurs
    }
  }

  // Smooth visual pacing for scanning animation stages
  for (const stage of [1, 2, 3, 4]) {
    onStageChange?.(stage);
    await new Promise((r) => window.setTimeout(r, 340));
  }

  return buildLocalRoomBlueprint(inferredRoomType, metrics);
}

export async function askTProAssistant(params: {
  question: string;
  analysis: TProRoomAnalysis;
  history: TProChatMessage[];
  activeFinish: TProFinishCode;
}): Promise<{ text: string; source: 'gemini' | 'local'; referencedCodes: string[] }> {
  const { question, analysis, history, activeFinish } = params;
  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();

  if (apiKey) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const context = `You are T-Pro, TAITON Architectural Hardware's friendly, concise 3D fitting specialist.
Current analyzed room: ${analysis.roomTitle} (${analysis.dimensionsEstimate}).
Selected finish: ${activeFinish}.
Recommended items: ${analysis.items.filter((i) => i.verdict === 'should').map((i) => `${i.productCode} (${i.zone})`).join(', ')}.
Warnings (avoid): ${analysis.items.filter((i) => i.verdict === 'avoid').map((i) => `${i.label}: ${i.reason}`).join(' | ')}.
Enhancements: ${analysis.enhancementChecklist.join(' | ')}.
Catalogue reference:
${getTProCatalogPromptDigest()}
Reply clearly in 2–4 short sentences with practical placement advice and exact TAITON product codes.`;

      const contents = [
        { role: 'user', parts: [{ text: context }] },
        { role: 'model', parts: [{ text: 'Understood. Ready to advise on this room.' }] },
        ...history.slice(-6).map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }],
        })),
        { role: 'user', parts: [{ text: question }] },
      ];

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          const codes = analysis.items
            .map((i) => i.productCode)
            .filter((code) => text.toUpperCase().includes(code.toUpperCase()));
          return { text, source: 'gemini', referencedCodes: codes };
        }
      }
    } catch {
      // fall back locally
    }
  }

  // Grounded local expert fallback
  const q = question.toLowerCase();
  const shouldItems = analysis.items.filter((i) => i.verdict === 'should');
  const avoidItems = analysis.items.filter((i) => i.verdict === 'avoid');
  const enhanceItems = analysis.items.filter((i) => i.verdict === 'enhance');

  if (/avoid|not|wrong|mistake|danger|warning|shouldn/.test(q)) {
    const first = avoidItems[0];
    return {
      source: 'local',
      referencedCodes: avoidItems.map((i) => i.productCode),
      text: first
        ? `For ${analysis.roomTitle}, avoid placing ${first.label} in the ${first.zone}. ${first.reason}${avoidItems[1] ? ` Also watch out for: ${avoidItems[1].label}.` : ''} Tap any red beacon in the 3D scene to inspect the exact clearance zone.`
        : `Ensure all heavy glass hinges are anchored into reinforced RCC/aluminium framing rather than hollow drywall.`,
    };
  }

  if (/finish|color|colour|black|gold|rose|steel|sss|bm|gp|rgp/.test(q)) {
    const finishDesc =
      activeFinish === 'BM'
        ? 'Black Matt (BM) gives sharp architectural contrast against light glass and neutral walls'
        : activeFinish === 'GP'
          ? 'Gold Polished (GP) adds warm flagship luxury and pairs well with 5D glass or teak tones'
          : activeFinish === 'RGP'
            ? 'Rose Gold (RGP) softens warm marble and bronze interior palettes'
            : 'Satin Stainless Steel (SSS) is the most timeless and corrosion-resistant choice for everyday wear';
    return {
      source: 'local',
      referencedCodes: shouldItems.slice(0, 2).map((i) => i.productCode),
      text: `You are previewing ${activeFinish}: ${finishDesc}. Try switching the finish dots directly above the 3D room to compare all 4 coatings across every fitting in real time!`,
    };
  }

  if (/enhance|upgrade|improve|better|luxury|smart|extra/.test(q)) {
    const enh = enhanceItems[0];
    return {
      source: 'local',
      referencedCodes: enh ? [enh.productCode] : [],
      text: `${enh ? `Top upgrade: ${enh.label} (${enh.productCode}) — ${enh.reason} ` : ''}Other quick wins: ${analysis.enhancementChecklist.slice(0, 2).join('; ')}.`,
    };
  }

  if (/price|cost|budget|quote|rate|rs|₹/.test(q)) {
    const priced = shouldItems
      .filter((i) => i.catalogMeta?.priceLabel && i.catalogMeta.priceLabel !== 'Price on request')
      .map((i) => `${i.productCode}: ${i.catalogMeta?.priceLabel}`);
    return {
      source: 'local',
      referencedCodes: shouldItems.map((i) => i.productCode),
      text: `Estimated hardware kit range for ${analysis.roomTitle} is ${analysis.estimatedBudgetRange}.${priced.length ? ` Official catalogue reference: ${priced.join(', ')}.` : ''} Final quote depends on glass thickness, opening height, and finish coating.`,
    };
  }

  if (/where|height|mount|place|clearance|dimension|install|size/.test(q)) {
    const summaryLines = shouldItems
      .slice(0, 3)
      .map((i) => `${i.productCode} in ${i.zone} (${i.clearanceSpec})`)
      .join('; ');
    return {
      source: 'local',
      referencedCodes: shouldItems.slice(0, 3).map((i) => i.productCode),
      text: `Recommended layout for ${analysis.roomTitle} (${analysis.dimensionsEstimate}): ${summaryLines}. Use the "X-Ray" and "Explode" controls on the 3D room to inspect exact mounting points before fitting.`,
    };
  }

  return {
    source: 'local',
    referencedCodes: shouldItems.slice(0, 2).map((i) => i.productCode),
    text: `In your ${analysis.roomTitle}, start with ${shouldItems.map((i) => i.productCode).join(', ')} in ${activeFinish} finish. Ask me about "where to mount", "what to avoid", "budget", "finish matching", or "upgrades" — or add a Gemini Pro API key in settings for live multimodal vision chat!`,
  };
}
