import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { TProNormalizedBox, TProRoomImageAsset } from '../tproTypes';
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
   * Only used when an exterior/outside-swinging hinged door opens (-Z into doorway passage):
   * punches an opening in Z=0 backed by a recessed copy of the real photo (never a blank white slab)
   * so outward-swinging leaves remain cleanly visible behind the front wall plane.
   */
  outsideSwingPassage?: {
    bounds: TProNormalizedBox;
    depthBackZ: number;
    cameraZ: number;
  } | null;
}

/**
 * Preserves the uploaded room photograph unmodified at full texture fidelity on the Z=0 plane,
 * with honest edge-averaged matte depth wings outside the verified photo frame.
 * Zero cutout holes for closed/inside doors and zero blurry pixel smearing or fake grid floors.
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
  const [palette, setPalette] = useState<RoomEdgePalette>({
    leftHex: '#DAD6CE',
    rightHex: '#DAD6CE',
    floorHex: '#A7ACB2',
    ceilHex: '#ECEAE6',
    wallHex: '#DCD8D0',
  });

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
      setPalette(sampleRoomEdgePalette(img));
    };
    img.src = imageAsset.dataUrl;
    return () => {
      active = false;
    };
  }, [gl, imageAsset.dataUrl]);

  const cutoutAlphaTex = useMemo(() => {
    if (!outsideSwingPassage) return null;
    const b = outsideSwingPassage.bounds;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#000000';
      ctx.fillRect(
        Math.round(b.x * 512),
        Math.round(b.y * 512),
        Math.round(b.width * 512),
        Math.round(b.height * 512)
      );
    }
    const alpha = new THREE.CanvasTexture(canvas);
    alpha.minFilter = THREE.LinearFilter;
    alpha.magFilter = THREE.LinearFilter;
    alpha.generateMipmaps = false;
    alpha.needsUpdate = true;
    return alpha;
  }, [outsideSwingPassage]);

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

  const wingDepth = Math.max(roomW, roomH) * 0.72;
  const backZ = outsideSwingPassage
    ? -Math.max(0.28, outsideSwingPassage.depthBackZ)
    : -0.9;
  const backScale = outsideSwingPassage
    ? (outsideSwingPassage.cameraZ - backZ) / outsideSwingPassage.cameraZ
    : 1;

  return (
    <group name="tpro-photographed-room-stage">
      {/* Real recessed room photograph backdrop when outward door swings behind Z=0 (never blank white) */}
      {outsideSwingPassage && (
        <mesh
          position={[0, 0, backZ]}
          scale={[backScale, backScale, 1]}
          name="room-photo-recessed-opening-backdrop"
        >
          <planeGeometry args={[roomW, roomH]} />
          <meshBasicMaterial
            map={photoTex}
            color="#DADDE2"
            toneMapped={false}
            side={THREE.FrontSide}
          />
        </mesh>
      )}

      {/* VERIFIED ORIGINAL PHOTOGRAPH PLANE (Z=0) — intact pixels, zero white cutout behind inside/closed doors */}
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

      {/* Subtle hairline reference border distinguishing the verified 2D photo plane when orbiting off-axis */}
      <lineSegments position={[0, 0, 0.002]} geometry={borderGeo}>
        <lineBasicMaterial color="#94A3B8" transparent opacity={0.45} />
      </lineSegments>

      {/* Honest Inferred Matte Depth Envelope (extends forward strictly from photo outer frame edges) */}
      <mesh
        position={[-roomW / 2, 0, wingDepth / 2]}
        rotation={[0, Math.PI / 2, 0]}
        name="inferred-left-wall-wing"
      >
        <planeGeometry args={[wingDepth, roomH]} />
        <meshBasicMaterial
          color={palette.leftHex}
          transparent
          opacity={0.78}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[roomW / 2, 0, wingDepth / 2]}
        rotation={[0, -Math.PI / 2, 0]}
        name="inferred-right-wall-wing"
      >
        <planeGeometry args={[wingDepth, roomH]} />
        <meshBasicMaterial
          color={palette.rightHex}
          transparent
          opacity={0.78}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[0, -roomH / 2, wingDepth / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        name="inferred-floor-datum"
      >
        <planeGeometry args={[roomW, wingDepth]} />
        <meshBasicMaterial
          color={palette.floorHex}
          transparent
          opacity={0.82}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[0, roomH / 2, wingDepth / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        name="inferred-ceiling-datum"
      >
        <planeGeometry args={[roomW, wingDepth]} />
        <meshBasicMaterial
          color={palette.ceilHex}
          transparent
          opacity={0.75}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>
    </group>
  );
};
