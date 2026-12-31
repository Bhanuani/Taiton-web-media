import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { TProNormalizedBox, TProPoint, TProRoomImageAsset } from '../tproTypes';
import { buildArchitecturalStudioEnvMap } from './studioEnvironment';

export interface RoomEdgePalette {
  leftHex: string;
  rightHex: string;
  floorHex: string;
  ceilHex: string;
  wallHex: string;
}

/**
 * Computes honest edge-averaged palette tones from the photo borders without smearing pixels
 * or generating fake tiles, so off-axis Room 3D orbiting feels spatially grounded.
 */
export function sampleRoomEdgePalette(img: HTMLImageElement): RoomEdgePalette {
  try {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        leftHex: '#D8D4CC',
        rightHex: '#D8D4CC',
        floorHex: '#A6AAB0',
        ceilHex: '#ECEAE6',
        wallHex: '#DCD8D0',
      };
    }
    ctx.drawImage(img, 0, 0, 48, 48);
    const avg = (x0: number, x1: number, y0: number, y1: number) => {
      const data = ctx.getImageData(
        x0,
        y0,
        Math.max(1, x1 - x0),
        Math.max(1, y1 - y0)
      ).data;
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n += 1;
      }
      const toHex = (v: number) =>
        Math.max(0, Math.min(255, Math.round(v / Math.max(1, n))))
          .toString(16)
          .padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    };
    return {
      leftHex: avg(0, 4, 8, 40),
      rightHex: avg(44, 48, 8, 40),
      floorHex: avg(6, 42, 42, 48),
      ceilHex: avg(6, 42, 0, 5),
      wallHex: avg(10, 38, 6, 16),
    };
  } catch {
    return {
      leftHex: '#D8D4CC',
      rightHex: '#D8D4CC',
      floorHex: '#A6AAB0',
      ceilHex: '#ECEAE6',
      wallHex: '#DCD8D0',
    };
  }
}

/**
 * Syncs procedural indoor PMREM studio lighting into Three.js for brushed metallic reflections & crisp glass.
 */
export const StudioEnvSynchronizer: React.FC<{
  lightingTone: 'warm' | 'cool' | 'neutral';
}> = ({ lightingTone }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    gl.setClearColor(0x000000, 0);
    scene.background = null;
    const envTex = buildArchitecturalStudioEnvMap(gl, lightingTone);
    if (envTex) {
      scene.environment = envTex;
    }
    return () => {
      scene.environment = null;
      envTex?.dispose();
    };
  }, [gl, lightingTone, scene]);

  return null;
};

export interface PhotographedRoomStageProps {
  imageAsset: TProRoomImageAsset;
  roomW: number;
  roomH: number;
  visible: boolean;
  /**
   * Used when a product sits recessed inside the wall (Middle/Outside) or an outward-swinging
   * hinged door swings behind Z=0: cleanly opens ONLY the user-marked doorway aperture backed
   * by a recessed darkened photo backdrop (zero white box geometry, zero artificial floor/wall slabs).
   */
  outsideSwingPassage?: {
    bounds: TProNormalizedBox;
    corners?: {
      tl: TProPoint;
      tr: TProPoint;
      br: TProPoint;
      bl: TProPoint;
    };
    depthBackZ: number;
    cameraZ: number;
  } | null;
}

/**
 * Preserves the uploaded room photograph unmodified at full texture fidelity on the Z=0 plane.
 * Never generates fake white 3D walls, flat grey floors, or extruded boxes around the photo.
 */
export const PhotographedRoomStage: React.FC<PhotographedRoomStageProps> = ({
  imageAsset,
  roomW,
  roomH,
  visible,
  outsideSwingPassage = null,
}) => {
  const { gl } = useThree();
  const [photoTex, setPhotoTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy?.() ?? 1);
      tex.needsUpdate = true;
      setPhotoTex((prev) => {
        prev?.dispose();
        return tex;
      });
    };
    img.src = imageAsset.dataUrl;
    return () => {
      active = false;
    };
  }, [gl, imageAsset.dataUrl]);

  const cutoutKey = outsideSwingPassage
    ? [
        outsideSwingPassage.bounds.x.toFixed(4),
        outsideSwingPassage.bounds.y.toFixed(4),
        outsideSwingPassage.bounds.width.toFixed(4),
        outsideSwingPassage.bounds.height.toFixed(4),
        outsideSwingPassage.corners
          ? `${outsideSwingPassage.corners.tl.x.toFixed(4)},${outsideSwingPassage.corners.tl.y.toFixed(4)},${outsideSwingPassage.corners.tr.x.toFixed(4)},${outsideSwingPassage.corners.tr.y.toFixed(4)},${outsideSwingPassage.corners.br.x.toFixed(4)},${outsideSwingPassage.corners.br.y.toFixed(4)},${outsideSwingPassage.corners.bl.x.toFixed(4)},${outsideSwingPassage.corners.bl.y.toFixed(4)}`
          : 'rect',
      ].join('|')
    : '';

  const cutoutAlphaTex = useMemo(() => {
    if (!outsideSwingPassage) return null;
    const b = outsideSwingPassage.bounds;
    const c = outsideSwingPassage.corners;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#000000';
      if (c) {
        ctx.beginPath();
        ctx.moveTo(c.tl.x * 512, c.tl.y * 512);
        ctx.lineTo(c.tr.x * 512, c.tr.y * 512);
        ctx.lineTo(c.br.x * 512, c.br.y * 512);
        ctx.lineTo(c.bl.x * 512, c.bl.y * 512);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(
          Math.round(b.x * 512),
          Math.round(b.y * 512),
          Math.round(b.width * 512),
          Math.round(b.height * 512)
        );
      }
    }
    const alpha = new THREE.CanvasTexture(canvas);
    alpha.minFilter = THREE.LinearFilter;
    alpha.magFilter = THREE.LinearFilter;
    alpha.generateMipmaps = false;
    alpha.needsUpdate = true;
    return alpha;
    // Keyed strictly on rounded geometry coordinates to prevent GPU texture churn during camera orbit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutoutKey]);

  const borderGeo = useMemo(() => {
    const plane = new THREE.PlaneGeometry(roomW, roomH);
    const edges = new THREE.EdgesGeometry(plane);
    plane.dispose();
    return edges;
  }, [roomH, roomW]);

  useEffect(() => {
    return () => {
      photoTex?.dispose();
    };
  }, [photoTex]);

  useEffect(() => {
    return () => {
      cutoutAlphaTex?.dispose();
    };
  }, [cutoutAlphaTex]);

  useEffect(() => {
    return () => {
      borderGeo.dispose();
    };
  }, [borderGeo]);

  if (!visible || !photoTex) return null;

  const backZ = outsideSwingPassage
    ? -Math.max(0.28, outsideSwingPassage.depthBackZ)
    : -0.9;
  const backScale = outsideSwingPassage
    ? (outsideSwingPassage.cameraZ - backZ) / outsideSwingPassage.cameraZ
    : 1;

  return (
    <group name="tpro-photographed-room-stage">
      {/* Recessed room photograph backdrop when product sits inside wall reveal or door swings outward */}
      {outsideSwingPassage && (
        <mesh
          position={[0, 0, backZ]}
          scale={[backScale, backScale, 1]}
          name="room-photo-recessed-opening-backdrop"
        >
          <planeGeometry args={[roomW, roomH]} />
          <meshBasicMaterial
            map={photoTex}
            color="#C9CDD4"
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* VERIFIED ORIGINAL PHOTOGRAPH PLANE (Z=0) — intact pixels, zero white boxes or artificial slabs */}
      <mesh position={[0, 0, 0]} name="room-photo-front-wall">
        <planeGeometry args={[roomW, roomH]} />
        <meshBasicMaterial
          map={photoTex}
          alphaMap={cutoutAlphaTex ?? null}
          transparent={Boolean(cutoutAlphaTex)}
          alphaTest={cutoutAlphaTex ? 0.5 : 0}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Subtle hairline reference border distinguishing the verified photo frame during Room 3D orbit */}
      <lineSegments position={[0, 0, 0.002]} geometry={borderGeo}>
        <lineBasicMaterial color="#94A3B8" transparent opacity={0.42} />
      </lineSegments>
    </group>
  );
};
