import * as THREE from 'three';

interface ProceduralTextureBundle {
  brushedRoughness: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  goldExtrusionRoughness: THREE.CanvasTexture;
  goldExtrusionBump: THREE.CanvasTexture;
  anodizedRoughness: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorAo: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  dispose: () => void;
}

export interface ValmoraMetalTextureBundle {
  brushedRoughness: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  dispose: () => void;
}

let cachedBundle: ProceduralTextureBundle | null = null;
let cachedMetalBundle: ValmoraMetalTextureBundle | null = null;

/** Lightweight subset used by the Valmora 3D brand sculpture (avoids Showroom-only maps). */
export function getValmoraMetalTextures(): ValmoraMetalTextureBundle {
  if (cachedMetalBundle) return cachedMetalBundle;
  const { roughness: brushedRoughness, bump: brushedBump } = createBrushedMetalMaps();
  cachedMetalBundle = {
    brushedRoughness,
    brushedBump,
    dispose: () => {
      brushedRoughness.dispose();
      brushedBump.dispose();
      cachedMetalBundle = null;
    },
  };
  return cachedMetalBundle;
}

function createBrushedMetalMaps(size = 512): {
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random directional micro-scratches for realistic brushed steel
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3600; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 30 + rand() * 190;
    const val = Math.floor(50 + rand() * 80);
    const alpha = 0.08 + rand() * 0.22;

    rCtx.strokeStyle = `rgba(${val},${val},${val},${alpha})`;
    rCtx.lineWidth = 0.5 + rand() * 1.1;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y + (rand() - 0.5) * 1.5);
    rCtx.stroke();

    const bVal = Math.floor(105 + rand() * 55);
    bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},${alpha * 0.9})`;
    bCtx.lineWidth = 0.6;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + len, y);
    bCtx.stroke();
  }

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { roughness, bump };
}

function createAnodizedRoughness(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < img.data.length; i += 4) {
    const grain = Math.floor(68 + rand() * 34);
    img.data[i] = grain;
    img.data[i + 1] = grain;
    img.data[i + 2] = grain;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createArchitecturalFloorMaps(size = 512): {
  roughness: THREE.CanvasTexture;
  ao: THREE.CanvasTexture;
} {
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  rCtx.fillStyle = '#3c3c3c';
  rCtx.fillRect(0, 0, size, size);

  aCtx.fillStyle = '#efefef';
  aCtx.fillRect(0, 0, size, size);

  // Architectural monolithic slab joints
  const step = size / 4;
  rCtx.strokeStyle = 'rgba(130,130,130,0.45)';
  rCtx.lineWidth = 2;
  aCtx.strokeStyle = 'rgba(40,40,40,0.65)';
  aCtx.lineWidth = 3;

  for (let i = 0; i <= 4; i++) {
    const pos = i * step;
    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();

    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.stroke();

    aCtx.beginPath();
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();
  }

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(16, 28);

  const ao = new THREE.CanvasTexture(aCanvas);
  ao.wrapS = THREE.RepeatWrapping;
  ao.wrapT = THREE.RepeatWrapping;
  ao.repeat.set(16, 28);

  return { roughness, ao };
}

function createArchitecturalWoodMaps(size = 512): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  cCtx.fillStyle = '#8b6a4b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 7719;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const width = 1 + rand() * 3.5;
    const tone = Math.floor(105 + rand() * 58);
    const r = Math.min(255, Math.floor(tone * 1.16));
    const g = Math.floor(tone * 0.88);
    const b = Math.floor(tone * 0.64);
    cCtx.fillStyle = `rgba(${r},${g},${b},${0.18 + rand() * 0.25})`;
    cCtx.fillRect(x, 0, width, size);

    const bTone = Math.floor(100 + rand() * 56);
    bCtx.fillStyle = `rgba(${bTone},${bTone},${bTone},0.24)`;
    bCtx.fillRect(x, 0, width * 0.8, size);
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2, 2);

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { color, bump };
}

function createHonedStoneMap(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  let seed = 5150;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < img.data.length; i += 4) {
    const n = rand() * 18;
    img.data[i] = Math.floor(204 + n);
    img.data[i + 1] = Math.floor(194 + n);
    img.data[i + 2] = Math.floor(178 + n);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createLongitudinalGoldMaps(size = 512): {
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  rCtx.fillStyle = '#4c4c4c';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine longitudinal extrusion machining lines along V (extruded length axis)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 40 + rand() * 240;
    const val = Math.floor(46 + rand() * 76);
    const alpha = 0.07 + rand() * 0.18;

    rCtx.strokeStyle = `rgba(${val},${val},${val},${alpha})`;
    rCtx.lineWidth = 0.4 + rand() * 0.9;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + (rand() - 0.5) * 0.8, y + len);
    rCtx.stroke();

    const bVal = Math.floor(108 + rand() * 44);
    bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},${alpha * 0.8})`;
    bCtx.lineWidth = 0.55;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x, y + len);
    bCtx.stroke();
  }

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 3);

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 3);

  return { roughness, bump };
}

export function getProceduralTextures(): ProceduralTextureBundle {
  if (cachedBundle) return cachedBundle;

  const metal = getValmoraMetalTextures();
  const { brushedRoughness, brushedBump } = metal;
  const { roughness: goldExtrusionRoughness, bump: goldExtrusionBump } = createLongitudinalGoldMaps();
  const anodizedRoughness = createAnodizedRoughness();
  const { roughness: floorRoughness, ao: floorAo } = createArchitecturalFloorMaps();
  const { color: woodColor, bump: woodBump } = createArchitecturalWoodMaps();
  const stoneColor = createHonedStoneMap();

  cachedBundle = {
    brushedRoughness,
    brushedBump,
    goldExtrusionRoughness,
    goldExtrusionBump,
    anodizedRoughness,
    floorRoughness,
    floorAo,
    woodColor,
    woodBump,
    stoneColor,
    dispose: () => {
      metal.dispose();
      goldExtrusionRoughness.dispose();
      goldExtrusionBump.dispose();
      anodizedRoughness.dispose();
      floorRoughness.dispose();
      floorAo.dispose();
      woodColor.dispose();
      woodBump.dispose();
      stoneColor.dispose();
      cachedBundle = null;
    },
  };

  return cachedBundle;
}
