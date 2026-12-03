import * as THREE from 'three';

interface ProceduralTextureBundle {
  brushedRoughness: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  anodizedRoughness: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorAo: THREE.CanvasTexture;
  dispose: () => void;
}

let cachedBundle: ProceduralTextureBundle | null = null;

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

export function getProceduralTextures(): ProceduralTextureBundle {
  if (cachedBundle) return cachedBundle;

  const { roughness: brushedRoughness, bump: brushedBump } = createBrushedMetalMaps();
  const anodizedRoughness = createAnodizedRoughness();
  const { roughness: floorRoughness, ao: floorAo } = createArchitecturalFloorMaps();

  cachedBundle = {
    brushedRoughness,
    brushedBump,
    anodizedRoughness,
    floorRoughness,
    floorAo,
    dispose: () => {
      brushedRoughness.dispose();
      brushedBump.dispose();
      anodizedRoughness.dispose();
      floorRoughness.dispose();
      floorAo.dispose();
      cachedBundle = null;
    },
  };

  return cachedBundle;
}
