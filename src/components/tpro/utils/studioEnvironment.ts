import * as THREE from 'three';

/**
 * Generates an indoor architectural reflection cubemap via PMREMGenerator.
 * Gives brushed aluminium profiles and toughened glass authentic studio specular highlights
 * without external HDR downloads.
 */
export function buildArchitecturalStudioEnvMap(
  renderer: THREE.WebGLRenderer,
  lightingTone: 'warm' | 'cool' | 'neutral' = 'neutral'
): THREE.Texture | null {
  try {
    const width = 256;
    const height = 128;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Soft interior gradient (ceiling -> walls -> floor bounce)
    const skyTop =
      lightingTone === 'warm' ? '#F3ECE2' : lightingTone === 'cool' ? '#E4EEF6' : '#ECEFF3';
    const midWall =
      lightingTone === 'warm' ? '#DDD4C8' : lightingTone === 'cool' ? '#D1DCE5' : '#D9DDE3';
    const floorBounce = '#8E949E';

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, skyTop);
    bgGrad.addColorStop(0.45, midWall);
    bgGrad.addColorStop(0.54, '#707782');
    bgGrad.addColorStop(1, floorBounce);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Bright window key highlight rectangles for crisp specular glass & metallic edge reflections
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(28, 18, 48, 34);
    ctx.fillRect(168, 22, 42, 28);

    // Overhead soffit linear LED strip reflection
    ctx.fillStyle = lightingTone === 'warm' ? 'rgba(255, 245, 224, 0.85)' : 'rgba(245, 251, 255, 0.88)';
    ctx.fillRect(88, 6, 78, 9);

    // Dark vertical jamb shadow contrast strips so metal chamfer bevels pop cleanly
    ctx.fillStyle = 'rgba(30, 35, 42, 0.65)';
    ctx.fillRect(114, 24, 14, 72);
    ctx.fillRect(228, 24, 16, 72);

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.colorSpace = THREE.SRGBColorSpace;
    equirect.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(equirect);
    equirect.dispose();
    pmrem.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

/**
 * Generates an anisotropic brushed-metal micro-grain texture for aluminium extrusions.
 */
export function buildBrushedMetalTexture(vertical = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D8DCE2';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 2) {
      const shade = 196 + ((i * 29) % 44);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      if (vertical) {
        ctx.fillRect(i, 0, 1, 128);
      } else {
        ctx.fillRect(0, i, 128, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(vertical ? 2 : 1, vertical ? 1 : 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle diagonal window-reflection sheen texture for architectural glass panes
 * (kept mostly transparent so underlying room pixels always remain clearly visible).
 */
export function buildGlassReflectionSheenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Subtle soft diagonal specular streak across upper-left to lower-right
    const diag = ctx.createLinearGradient(0, 0, 256, 256);
    diag.addColorStop(0.0, 'rgba(255, 255, 255, 0.08)');
    diag.addColorStop(0.32, 'rgba(255, 255, 255, 0.01)');
    diag.addColorStop(0.42, 'rgba(255, 255, 255, 0.16)');
    diag.addColorStop(0.50, 'rgba(255, 255, 255, 0.02)');
    diag.addColorStop(0.68, 'rgba(255, 255, 255, 0.09)');
    diag.addColorStop(1.0, 'rgba(255, 255, 255, 0.03)');
    ctx.fillStyle = diag;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle Fresnel inner perimeter highlight (10px inset)
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
