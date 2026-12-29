/**
 * Image Storage Adapter Interface & Local Asset Resolver.
 * Keeps UI components completely decoupled from asset hosting so local bundled
 * placeholders can later be swapped to signed GCP / Cloud Storage URLs without UI changes.
 */
export interface ImageStorageValidationResult {
  valid: boolean;
  reason?: string;
}

export interface PreparedImageUploadDescriptor {
  objectKey: string;
  contentType: string;
  maxBytes: number;
}

export interface ImageStorageAdapter {
  readonly providerName: string;
  resolveImageUrl(reference: string | undefined | null, fallbackUrl?: string): string;
  validateAssetFile?(file: { name: string; type: string; size: number }): ImageStorageValidationResult;
  prepareUploadDescriptor?(categorySlug: string, fileName: string, contentType: string): PreparedImageUploadDescriptor;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);
const MAX_FUTURE_UPLOAD_BYTES = 15 * 1024 * 1024;

/**
 * Generates crisp, bright architectural placeholder SVG artwork locally with zero
 * network dependency so missing/temporary category visuals always look clean and bright.
 */
export function buildArchitecturalPlaceholderSvg(params: {
  title: string;
  subtitle?: string;
  code?: string;
  tintHex?: string;
}): string {
  const esc = (raw: string) =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const safeTitle = esc(params.title.slice(0, 34));
  const safeSub = esc((params.subtitle || 'TAITON VISUAL PLACEHOLDER').slice(0, 42));
  const safeCode = esc((params.code || 'TAITON').slice(0, 12));
  const accent = params.tintHex && /^#[0-9a-fA-F]{6}$/.test(params.tintHex) ? params.tintHex : '#E87B35';

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 800'>
  <defs>
    <linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0%' stop-color='#26170F'/>
      <stop offset='46%' stop-color='#151211'/>
      <stop offset='100%' stop-color='#09090B'/>
    </linearGradient>
    <radialGradient id='glow' cx='50%' cy='34%' r='56%'>
      <stop offset='0%' stop-color='${accent}' stop-opacity='0.34'/>
      <stop offset='54%' stop-color='#C85A1E' stop-opacity='0.14'/>
      <stop offset='100%' stop-color='#09090B' stop-opacity='0'/>
    </radialGradient>
    <linearGradient id='glassPanel' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0%' stop-color='#FFFFFF' stop-opacity='0.11'/>
      <stop offset='50%' stop-color='#2A1A10' stop-opacity='0.28'/>
      <stop offset='100%' stop-color='#E87B35' stop-opacity='0.14'/>
    </linearGradient>
  </defs>
  <rect width='600' height='800' fill='url(#bg)'/>
  <rect width='600' height='800' fill='url(#glow)'/>
  <g stroke='#FFFFFF' stroke-opacity='0.06' stroke-width='1'>
    <line x1='0' y1='200' x2='600' y2='200'/>
    <line x1='0' y1='400' x2='600' y2='400'/>
    <line x1='0' y1='600' x2='600' y2='600'/>
    <line x1='150' y1='0' x2='150' y2='800'/>
    <line x1='300' y1='0' x2='300' y2='800'/>
    <line x1='450' y1='0' x2='450' y2='800'/>
  </g>
  <rect x='110' y='135' width='380' height='450' rx='28' fill='url(#glassPanel)' stroke='#FFFFFF' stroke-opacity='0.22' stroke-width='2'/>
  <rect x='150' y='175' width='300' height='370' rx='18' fill='none' stroke='#F29F3D' stroke-opacity='0.28' stroke-width='1.5'/>
  <line x1='240' y1='175' x2='240' y2='545' stroke='#FFFFFF' stroke-opacity='0.14' stroke-width='1.5'/>
  <rect x='392' y='310' width='12' height='110' rx='6' fill='#E87B35' fill-opacity='0.82'/>
  <text x='300' y='655' text-anchor='middle' font-family='Roboto,system-ui,sans-serif' font-size='27' font-weight='700' fill='#F5F2EE'>${safeTitle}</text>
  <text x='300' y='695' text-anchor='middle' font-family='monospace' font-size='14' letter-spacing='3' fill='#C69D7E'>${safeCode} · ${safeSub}</text>
</svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const SAFE_FALLBACK_PLACEHOLDER = buildArchitecturalPlaceholderSvg({
  title: 'TAITON Category',
  subtitle: 'SAMPLE PLACEHOLDER',
  code: 'TAITON',
  tintHex: '#E87B35',
});

/**
 * Generates temporary brushed-metal architectural texture swatch SVGs for finish
 * gallery thumbnails (replaces flat colour circles with rich surface imagery).
 */
export function buildFinishSwatchSvg(params: {
  finishName: string;
  code: string;
  baseDark: string;
  highlightLight: string;
  edgeWarm: string;
}): string {
  const esc = (raw: string) =>
    raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 240'>
  <defs>
    <linearGradient id='grain' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0%' stop-color='${params.baseDark}'/>
      <stop offset='44%' stop-color='${params.highlightLight}'/>
      <stop offset='78%' stop-color='${params.edgeWarm}'/>
      <stop offset='100%' stop-color='${params.baseDark}'/>
    </linearGradient>
    <linearGradient id='sheen' x1='0' y1='1' x2='1' y2='0'>
      <stop offset='0%' stop-color='#FFFFFF' stop-opacity='0.02'/>
      <stop offset='50%' stop-color='#FFFFFF' stop-opacity='0.24'/>
      <stop offset='100%' stop-color='#FFFFFF' stop-opacity='0.04'/>
    </linearGradient>
  </defs>
  <rect width='320' height='240' fill='url(#grain)'/>
  <rect width='320' height='240' fill='url(#sheen)'/>
  <g stroke='#FFFFFF' stroke-opacity='0.09' stroke-width='1'>
    <line x1='0' y1='40' x2='320' y2='40'/>
    <line x1='0' y1='80' x2='320' y2='80'/>
    <line x1='0' y1='120' x2='320' y2='120'/>
    <line x1='0' y1='160' x2='320' y2='160'/>
  </g>
  <rect x='14' y='14' width='292' height='212' rx='18' fill='none' stroke='#FFFFFF' stroke-opacity='0.28' stroke-width='1.5'/>
  <rect x='228' y='34' width='18' height='118' rx='9' fill='url(#sheen)' stroke='#FFFFFF' stroke-opacity='0.45'/>
  <text x='26' y='198' font-family='Roboto,system-ui,sans-serif' font-size='18' font-weight='700' fill='#FFFFFF'>${esc(params.finishName)}</text>
  <text x='26' y='216' font-family='monospace' font-size='11' letter-spacing='2' fill='#FFFFFF' fill-opacity='0.72'>${esc(params.code)}</text>
</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates a 12-frame architectural turntable image sequence (0°–330°) used as
 * an honest temporary image-based 360° viewer before GLB/GLTF 3D models are uploaded.
 */
export function buildTurntable360Frames(params: {
  title: string;
  accentHex?: string;
}): string[] {
  const esc = (raw: string) =>
    raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeTitle = esc(params.title.slice(0, 28));
  const accent = params.accentHex && /^#[0-9a-fA-F]{6}$/.test(params.accentHex) ? params.accentHex : '#E87B35';

  return Array.from({ length: 12 }, (_, idx) => {
    const angle = idx * 30;
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const panelWidth = Math.max(24, Math.round(Math.abs(cos) * 230));
    const depthShift = Math.round(sin * 46);
    const handleX = 300 + Math.round(cos * (panelWidth * 0.36));
    const leftX = 300 - Math.round(panelWidth / 2) + Math.round(depthShift * 0.25);

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600'>
  <defs>
    <radialGradient id='bg360' cx='50%' cy='42%' r='62%'>
      <stop offset='0%' stop-color='#2A180E'/>
      <stop offset='56%' stop-color='#151211'/>
      <stop offset='100%' stop-color='#09090B'/>
    </radialGradient>
    <linearGradient id='pane360' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0%' stop-color='#FFFFFF' stop-opacity='0.18'/>
      <stop offset='52%' stop-color='#2D1D14' stop-opacity='0.44'/>
      <stop offset='100%' stop-color='${accent}' stop-opacity='0.2'/>
    </linearGradient>
  </defs>
  <rect width='600' height='600' fill='url(#bg360)'/>
  <ellipse cx='300' cy='462' rx='185' ry='36' fill='none' stroke='${accent}' stroke-opacity='0.34' stroke-width='1.5'/>
  <ellipse cx='300' cy='462' rx='130' ry='22' fill='${accent}' fill-opacity='0.08' stroke='#FFFFFF' stroke-opacity='0.14'/>
  <rect x='${leftX}' y='118' width='${panelWidth}' height='332' rx='18' fill='url(#pane360)' stroke='#FFFFFF' stroke-opacity='0.34' stroke-width='2'/>
  <rect x='${handleX - 6}' y='230' width='12' height='118' rx='6' fill='${accent}' fill-opacity='0.9'/>
  <text x='300' y='524' text-anchor='middle' font-family='Roboto,system-ui,sans-serif' font-size='19' font-weight='600' fill='#F5F2EE'>${safeTitle}</text>
  <text x='300' y='550' text-anchor='middle' font-family='monospace' font-size='13' letter-spacing='2.5' fill='#D5B293'>ROTATION ${String(angle).padStart(3, '0')}° · PLACEHOLDER SEQUENCE</text>
</svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  });
}

export class LocalBundledImageStorageAdapter implements ImageStorageAdapter {
  public readonly providerName = 'local-bundled';

  public resolveImageUrl(reference: string | undefined | null, fallbackUrl?: string): string {
    const clean = typeof reference === 'string' ? reference.trim() : '';
    if (!clean) {
      return fallbackUrl || SAFE_FALLBACK_PLACEHOLDER;
    }
    if (
      clean.startsWith('data:') ||
      clean.startsWith('blob:') ||
      clean.startsWith('http://') ||
      clean.startsWith('https://') ||
      clean.startsWith('/') ||
      clean.startsWith('./')
    ) {
      return clean;
    }
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
    return `${base}${clean.replace(/^\/+/, '')}`;
  }

  public validateAssetFile(file: {
    name: string;
    type: string;
    size: number;
  }): ImageStorageValidationResult {
    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      return { valid: false, reason: 'Unsupported image format. Use PNG, JPG, WebP, or AVIF.' };
    }
    if (file.size <= 0 || file.size > MAX_FUTURE_UPLOAD_BYTES) {
      return { valid: false, reason: 'Image size must be between 1 byte and 15 MB.' };
    }
    return { valid: true };
  }

  public prepareUploadDescriptor(
    categorySlug: string,
    fileName: string,
    contentType: string
  ): PreparedImageUploadDescriptor {
    const cleanSlug = categorySlug.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
    const cleanFile = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    return {
      objectKey: `categories/${cleanSlug}/${Date.now()}-${cleanFile}`,
      contentType,
      maxBytes: MAX_FUTURE_UPLOAD_BYTES,
    };
  }
}

export const imageStorageAdapter: ImageStorageAdapter = new LocalBundledImageStorageAdapter();
