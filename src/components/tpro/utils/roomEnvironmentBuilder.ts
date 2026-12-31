import * as THREE from 'three';

export interface RoomSurroundTextures {
  leftWall: THREE.CanvasTexture;
  rightWall: THREE.CanvasTexture;
  backWall: THREE.CanvasTexture;
  floor: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  dispose: () => void;
}

function rgbStr(r: number, g: number, b: number, mul = 1): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v * mul)));
  return `rgb(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)})`;
}

function makeCanvasTex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Reconstructs surrounding Left, Right, Rear, Floor, and Ceiling textures strictly
 * from edge strips and ambient color palette of the uploaded room photo so the
 * unseen room perimeter extends continuously into 360° without altering original photo pixels.
 */
export function buildProceduralRoomSurround(img: HTMLImageElement): RoomSurroundTextures {
  const sampleW = 128;
  const sampleH = 128;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleW;
  sampleCanvas.height = sampleH;
  const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const fallbackWall: [number, number, number] = [230, 224, 214];
  const fallbackFloor: [number, number, number] = [172, 174, 178];
  const fallbackCeil: [number, number, number] = [242, 240, 236];

  const sampleRegionAvg = (x0: number, x1: number, y0: number, y1: number): [number, number, number] => {
    if (!sCtx) return fallbackWall;
    const data = sCtx.getImageData(
      Math.max(0, x0),
      Math.max(0, y0),
      Math.max(1, x1 - x0),
      Math.max(1, y1 - y0)
    ).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const count = Math.max(1, data.length / 4);
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    return [r / count, g / count, b / count];
  };

  if (sCtx) {
    sCtx.drawImage(img, 0, 0, sampleW, sampleH);
  }

  const ceilAvg = sCtx ? sampleRegionAvg(8, 120, 0, 10) : fallbackCeil;
  const floorAvg = sCtx ? sampleRegionAvg(8, 120, 114, 128) : fallbackFloor;
  const leftAvg = sCtx ? sampleRegionAvg(0, 8, 16, 108) : fallbackWall;
  const rightAvg = sCtx ? sampleRegionAvg(120, 128, 16, 108) : fallbackWall;

  // Shared corner tones at the two back room intersections (Z = roomDepth) so adjacent planes match with zero step seam
  const leftBackCornerAvg: [number, number, number] = [
    leftAvg[0] * 0.55 + rightAvg[0] * 0.45,
    leftAvg[1] * 0.55 + rightAvg[1] * 0.45,
    leftAvg[2] * 0.55 + rightAvg[2] * 0.45,
  ];
  const rightBackCornerAvg: [number, number, number] = [
    rightAvg[0] * 0.55 + leftAvg[0] * 0.45,
    rightAvg[1] * 0.55 + leftAvg[1] * 0.45,
    rightAvg[2] * 0.55 + leftAvg[2] * 0.45,
  ];

  // Build seamless vertical wall texture copying real edge strip gradient smoothly out into Z depth
  const buildSideWall = (
    edgeSourceX0: number,
    frontAvg: [number, number, number],
    backCornerAvg: [number, number, number],
    seamOnRightSide: boolean
  ) => {
    const w = 512;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      // Horizontal gradient from front photo corner (frontAvg) to back corner (backCornerAvg)
      const hGrad = seamOnRightSide
        ? ctx.createLinearGradient(w, 0, 0, 0)
        : ctx.createLinearGradient(0, 0, w, 0);
      hGrad.addColorStop(0, rgbStr(frontAvg[0], frontAvg[1], frontAvg[2], 1.0));
      hGrad.addColorStop(1, rgbStr(backCornerAvg[0], backCornerAvg[1], backCornerAvg[2], 1.0));
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical illumination matching ceiling to floor drop-off
      const vGrad = ctx.createLinearGradient(0, 0, 0, h);
      vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
      vGrad.addColorStop(0.84, 'rgba(0, 0, 0, 0.04)');
      vGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);

      // Matching subtle corner ambient occlusion at the far Z = roomDepth corner edge
      const farCornerAO = seamOnRightSide
        ? ctx.createLinearGradient(0, 0, 44, 0)
        : ctx.createLinearGradient(w, 0, w - 44, 0);
      farCornerAO.addColorStop(0, 'rgba(18, 20, 24, 0.09)');
      farCornerAO.addColorStop(1, 'rgba(18, 20, 24, 0)');
      ctx.fillStyle = farCornerAO;
      ctx.fillRect(seamOnRightSide ? 0 : w - 44, 0, 44, h);

      // Subtle architectural skirting / floor-to-wall shadow band across full side wall
      const skirtGrad = ctx.createLinearGradient(0, 216, 0, h);
      skirtGrad.addColorStop(0, 'rgba(20, 22, 26, 0)');
      skirtGrad.addColorStop(0.35, 'rgba(20, 22, 26, 0.08)');
      skirtGrad.addColorStop(1, 'rgba(20, 22, 26, 0.16)');
      ctx.fillStyle = skirtGrad;
      ctx.fillRect(0, 216, w, 40);

      // Smooth quadratic column cross-fade from uploaded photo's outermost wall strip (zero rectangle seam)
      const sampleStripW = Math.max(2, Math.round(img.width * 0.015));
      const fadeSlices = 180;
      for (let i = 0; i < fadeSlices; i++) {
        const t = i / (fadeSlices - 1);
        const alpha = 0.94 * (1 - t) * (1 - t);
        if (alpha <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        const dstX = seamOnRightSide ? w - 1 - i : i;
        ctx.drawImage(img, edgeSourceX0, 0, sampleStripW, img.height, dstX, 0, 1, h);
        ctx.restore();
      }
    }
    return makeCanvasTex(c);
  };

  // Back wall facing the uploaded doorway — left edge matches rightBackCornerAvg, right edge matches leftBackCornerAvg (rotated π!)
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 512;
  backCanvas.height = 256;
  const bCtx = backCanvas.getContext('2d');
  if (bCtx) {
    // At rotation Y = PI, plane +X UV points toward -X world (left wall), plane -X UV points toward +X world (right wall)
    const hBg = bCtx.createLinearGradient(0, 0, 512, 0);
    hBg.addColorStop(0, rgbStr(rightBackCornerAvg[0], rightBackCornerAvg[1], rightBackCornerAvg[2], 1.0));
    hBg.addColorStop(1, rgbStr(leftBackCornerAvg[0], leftBackCornerAvg[1], leftBackCornerAvg[2], 1.0));
    bCtx.fillStyle = hBg;
    bCtx.fillRect(0, 0, 512, 256);

    const vBg = bCtx.createLinearGradient(0, 0, 0, 256);
    vBg.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
    vBg.addColorStop(0.84, 'rgba(0, 0, 0, 0.04)');
    vBg.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    bCtx.fillStyle = vBg;
    bCtx.fillRect(0, 0, 512, 256);

    // Identical corner ambient shading on both far corners matching buildSideWall
    const cornerL = bCtx.createLinearGradient(0, 0, 44, 0);
    cornerL.addColorStop(0, 'rgba(18, 20, 24, 0.09)');
    cornerL.addColorStop(1, 'rgba(18, 20, 24, 0)');
    bCtx.fillStyle = cornerL;
    bCtx.fillRect(0, 0, 44, 256);

    const cornerR = bCtx.createLinearGradient(512, 0, 468, 0);
    cornerR.addColorStop(0, 'rgba(18, 20, 24, 0.09)');
    cornerR.addColorStop(1, 'rgba(18, 20, 24, 0)');
    bCtx.fillStyle = cornerR;
    bCtx.fillRect(468, 0, 44, 256);

    // Matching architectural skirting band
    const bSkirt = bCtx.createLinearGradient(0, 216, 0, 256);
    bSkirt.addColorStop(0, 'rgba(20, 22, 26, 0)');
    bSkirt.addColorStop(0.35, 'rgba(20, 22, 26, 0.08)');
    bSkirt.addColorStop(1, 'rgba(20, 22, 26, 0.16)');
    bCtx.fillStyle = bSkirt;
    bCtx.fillRect(0, 216, 512, 40);
  }

  // Continuous Floor extending forward from bottom photo edge
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d');
  if (fCtx) {
    fCtx.fillStyle = rgbStr(floorAvg[0], floorAvg[1], floorAvg[2], 0.96);
    fCtx.fillRect(0, 0, 512, 512);
    // Subtle front edge blend from photo floor strip
    fCtx.save();
    fCtx.globalAlpha = 0.42;
    fCtx.drawImage(
      img,
      0,
      Math.max(0, img.height - Math.round(img.height * 0.08)),
      img.width,
      Math.max(4, Math.round(img.height * 0.08)),
      0,
      0,
      512,
      150
    );
    fCtx.restore();
    // Subtle architectural grid lines matching tile continuity
    fCtx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    fCtx.lineWidth = 1;
    for (let g = 48; g < 512; g += 48) {
      fCtx.beginPath();
      fCtx.moveTo(g, 0);
      fCtx.lineTo(g, 512);
      fCtx.moveTo(0, g);
      fCtx.lineTo(512, g);
      fCtx.stroke();
    }
  }

  // Ceiling matching top edge luminance
  const ceilCanvas = document.createElement('canvas');
  ceilCanvas.width = 256;
  ceilCanvas.height = 256;
  const cCtx = ceilCanvas.getContext('2d');
  if (cCtx) {
    const cg = cCtx.createRadialGradient(128, 128, 16, 128, 128, 180);
    cg.addColorStop(0, rgbStr(ceilAvg[0], ceilAvg[1], ceilAvg[2], 1.04));
    cg.addColorStop(1, rgbStr(ceilAvg[0], ceilAvg[1], ceilAvg[2], 0.94));
    cCtx.fillStyle = cg;
    cCtx.fillRect(0, 0, 256, 256);
  }

  const leftWall = buildSideWall(0, leftAvg, leftBackCornerAvg, true);
  const rightWall = buildSideWall(
    Math.max(0, img.width - Math.round(img.width * 0.035)),
    rightAvg,
    rightBackCornerAvg,
    false
  );
  const backWall = makeCanvasTex(backCanvas);
  const floor = makeCanvasTex(floorCanvas);
  const ceiling = makeCanvasTex(ceilCanvas);

  return {
    leftWall,
    rightWall,
    backWall,
    floor,
    ceiling,
    dispose: () => {
      leftWall.dispose();
      rightWall.dispose();
      backWall.dispose();
      floor.dispose();
      ceiling.dispose();
    },
  };
}
