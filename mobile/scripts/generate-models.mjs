import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const OUTPUT_DIR = path.resolve(process.cwd(), 'public', 'models');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

await MeshoptEncoder.ready;

/**
 * Converts a Three.js Scene/Group hierarchy into a Meshopt-compressed GLB
 * using @gltf-transform/core directly (no browser DOM polyfills required).
 */
async function exportThreeGroupToCompressedGlb(rootGroup, outFilePath) {
  rootGroup.updateMatrixWorld(true);
  const doc = new Document();
  doc.createExtension(EXTMeshoptCompression).setRequired(true);

  const buffer = doc.createBuffer('main');
  const scene = doc.createScene('Scene');
  const materialCache = new Map();

  const getOrCreateMaterial = (matName) => {
    if (materialCache.has(matName)) return materialCache.get(matName);
    const mat = doc.createMaterial(matName);
    if (matName.includes('Glass')) {
      mat.setAlphaMode('BLEND');
      mat.setRoughnessFactor(0.06);
      mat.setMetallicFactor(0.05);
      mat.setBaseColorFactor([0.82, 0.9, 0.96, 0.32]);
    } else if (matName.includes('BrushedSteel')) {
      mat.setMetallicFactor(0.94);
      mat.setRoughnessFactor(0.24);
      mat.setBaseColorFactor([0.74, 0.77, 0.81, 1.0]);
    } else if (matName.includes('Titanium')) {
      mat.setMetallicFactor(0.92);
      mat.setRoughnessFactor(0.22);
      mat.setBaseColorFactor([0.78, 0.66, 0.49, 1.0]);
    } else if (matName.includes('BlackChrome')) {
      mat.setMetallicFactor(0.96);
      mat.setRoughnessFactor(0.14);
      mat.setBaseColorFactor([0.08, 0.09, 0.12, 1.0]);
    } else {
      mat.setMetallicFactor(0.86);
      mat.setRoughnessFactor(0.34);
      mat.setBaseColorFactor([0.1, 0.12, 0.15, 1.0]);
    }
    materialCache.set(matName, mat);
    return mat;
  };

  const convertObject = (obj, parentNode) => {
    const node = doc.createNode(obj.name || 'Node');
    node.setTranslation([obj.position.x, obj.position.y, obj.position.z]);
    node.setRotation([obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w]);
    node.setScale([obj.scale.x, obj.scale.y, obj.scale.z]);

    if (obj.isMesh && obj.geometry) {
      let geo = obj.geometry;
      if (!geo.attributes.normal) {
        geo.computeVertexNormals();
      }

      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const uvAttr = geo.attributes.uv;

      const prim = doc.createPrimitive();
      prim.setAttribute(
        'POSITION',
        doc.createAccessor().setType('VEC3').setArray(new Float32Array(posAttr.array)).setBuffer(buffer)
      );

      if (normAttr) {
        prim.setAttribute(
          'NORMAL',
          doc.createAccessor().setType('VEC3').setArray(new Float32Array(normAttr.array)).setBuffer(buffer)
        );
      }

      if (uvAttr) {
        prim.setAttribute(
          'TEXCOORD_0',
          doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvAttr.array)).setBuffer(buffer)
        );
      }

      if (geo.index) {
        const idxArr =
          posAttr.count > 65535
            ? new Uint32Array(geo.index.array)
            : new Uint16Array(geo.index.array);
        prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(idxArr).setBuffer(buffer));
      }

      const matKey = (obj.userData && obj.userData.materialKey) || 'AnodizedAluminium';
      prim.setMaterial(getOrCreateMaterial(matKey));

      const mesh = doc.createMesh(obj.name || 'Mesh').addPrimitive(prim);
      node.setMesh(mesh);
    }

    if (parentNode) {
      parentNode.addChild(node);
    } else {
      scene.addChild(node);
    }

    for (const child of obj.children) {
      convertObject(child, node);
    }
  };

  for (const child of rootGroup.children) {
    convertObject(child, null);
  }

  await doc.transform(
    dedup(),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(outFilePath, glbBytes);
  const kb = (glbBytes.byteLength / 1024).toFixed(1);
  console.log(`Generated ${path.basename(outFilePath)} (${kb} KB)`);
}

function makeMesh(name, geometry, materialKey, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry);
  mesh.name = name;
  mesh.userData.materialKey = materialKey;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  return mesh;
}

/**
 * 1. Precision T-45 / T-80 Multi-Chamber Aluminium Profile + Corner Cleat Cutaway
 */
function buildProfileModel() {
  const root = new THREE.Group();
  root.name = 'ProfileAssembly';

  // Extruded architectural multi-rib aluminium profile cross-section
  const outer = new THREE.Shape();
  outer.moveTo(-0.24, -0.36);
  outer.lineTo(0.24, -0.36);
  outer.lineTo(0.24, -0.14);
  outer.lineTo(0.15, -0.14);
  outer.lineTo(0.15, 0.14);
  outer.lineTo(0.24, 0.14);
  outer.lineTo(0.24, 0.36);
  outer.lineTo(-0.24, 0.36);
  outer.lineTo(-0.24, 0.12);
  outer.lineTo(-0.14, 0.12);
  outer.lineTo(-0.14, -0.12);
  outer.lineTo(-0.24, -0.12);
  outer.closePath();

  // Internal hollow chambers for realistic extruded profile detail
  const chamberTop = new THREE.Path();
  chamberTop.moveTo(-0.16, 0.19);
  chamberTop.lineTo(0.16, 0.19);
  chamberTop.lineTo(0.16, 0.29);
  chamberTop.lineTo(-0.16, 0.29);
  chamberTop.closePath();
  outer.holes.push(chamberTop);

  const chamberBot = new THREE.Path();
  chamberBot.moveTo(-0.16, -0.29);
  chamberBot.lineTo(0.16, -0.29);
  chamberBot.lineTo(0.16, -0.19);
  chamberBot.lineTo(-0.16, -0.19);
  chamberBot.closePath();
  outer.holes.push(chamberBot);

  const primaryExtrude = new THREE.ExtrudeGeometry(outer, {
    depth: 2.3,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    steps: 1,
  });
  primaryExtrude.center();

  const barMain = makeMesh('profile_primary_bar', primaryExtrude, 'AnodizedAluminium', [0, 0, 0], [0, Math.PI / 5, 0]);
  root.add(barMain);

  // Polyamide thermal break core bar inside glazing pocket
  const thermalGeo = new THREE.BoxGeometry(0.16, 0.22, 2.38);
  root.add(makeMesh('thermal_break_core', thermalGeo, 'ThermalBreak', [0, 0, 0], [0, Math.PI / 5, 0]));

  // Recessed EPDM acoustic seal strips
  const gasketGeo = new THREE.BoxGeometry(0.035, 0.09, 2.42);
  root.add(makeMesh('gasket_upper', gasketGeo, 'AcousticGasket', [0.11, 0.13, 0], [0, Math.PI / 5, 0]));
  root.add(makeMesh('gasket_lower', gasketGeo, 'AcousticGasket', [0.11, -0.13, 0], [0, Math.PI / 5, 0]));

  // Secondary perpendicular mitered extrusion piece for L-joint inspection
  const secondaryExtrude = new THREE.ExtrudeGeometry(outer, {
    depth: 1.15,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
  secondaryExtrude.center();
  root.add(
    makeMesh('profile_miter_arm', secondaryExtrude, 'BlackChrome', [0.78, -0.58, -0.42], [Math.PI / 2, 0, Math.PI / 5])
  );

  // Machined 316SS L-bracket corner cleat + hex pins
  const cleatGeo = new THREE.BoxGeometry(0.13, 0.44, 0.44);
  root.add(makeMesh('corner_cleat_steel', cleatGeo, 'BrushedSteel', [0.42, -0.06, -0.2], [0, Math.PI / 5, 0]));

  const pinGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.34, 16);
  root.add(makeMesh('cleat_pin_1', pinGeo, 'TitaniumAccent', [0.42, 0.18, -0.2], [Math.PI / 2, 0, Math.PI / 5]));
  root.add(makeMesh('cleat_pin_2', pinGeo, 'TitaniumAccent', [0.42, -0.18, -0.2], [Math.PI / 2, 0, Math.PI / 5]));

  // Cutaway tempered glass blade seated inside profile pocket
  const glassGeo = new THREE.BoxGeometry(0.045, 0.95, 1.85);
  root.add(makeMesh('profile_glass_blade', glassGeo, 'ClearGlass', [-0.28, 0.42, 0.12], [0, Math.PI / 5, 0]));

  return root;
}

/**
 * 2. Frameless 10mm Architectural Shower Enclosure with Pivot Hinges & Knurled Pull
 */
function buildShowerEnclosureModel() {
  const root = new THREE.Group();
  root.name = 'ShowerEnclosure';

  // Fixed return panel (left)
  root.add(makeMesh('glass_fixed_panel', new THREE.BoxGeometry(1.18, 2.55, 0.035), 'ClearGlass', [-0.62, 1.29, -0.45]));

  // Side glazing wall panel
  root.add(
    makeMesh('glass_side_return', new THREE.BoxGeometry(0.035, 2.55, 1.35), 'ClearGlass', [-1.22, 1.29, 0.22])
  );

  // Hinged pivot door group (animated in R3F)
  const doorPivot = new THREE.Group();
  doorPivot.name = 'PivotDoorGroup';
  doorPivot.position.set(0.0, 0, -0.45);
  doorPivot.add(makeMesh('glass_pivot_door', new THREE.BoxGeometry(0.96, 2.52, 0.035), 'ClearGlass', [0.5, 1.29, 0]));

  // Tubular knurled architectural bar pull
  const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 24);
  doorPivot.add(makeMesh('door_pull_vertical', barGeo, 'BrushedSteel', [0.84, 1.18, 0.075]));
  doorPivot.add(makeMesh('door_pull_inner', barGeo, 'BlackChrome', [0.84, 1.18, -0.075]));

  const standoffGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.16, 16);
  doorPivot.add(
    makeMesh('pull_standoff_top', standoffGeo, 'BrushedSteel', [0.84, 1.46, 0], [Math.PI / 2, 0, 0])
  );
  doorPivot.add(
    makeMesh('pull_standoff_bot', standoffGeo, 'BrushedSteel', [0.84, 0.9, 0], [Math.PI / 2, 0, 0])
  );

  // Precision machined top & bottom pivot hinges
  const hingeBody = new THREE.BoxGeometry(0.14, 0.095, 0.085);
  doorPivot.add(makeMesh('hinge_top', hingeBody, 'BlackChrome', [0.09, 2.42, 0]));
  doorPivot.add(makeMesh('hinge_bottom', hingeBody, 'BlackChrome', [0.09, 0.16, 0]));

  // Titanium micro-chamfer accent collars on hinges
  const collarGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.11, 18);
  doorPivot.add(makeMesh('hinge_pin_top', collarGeo, 'TitaniumAccent', [0.05, 2.44, 0]));
  doorPivot.add(makeMesh('hinge_pin_bot', collarGeo, 'TitaniumAccent', [0.05, 0.14, 0]));

  root.add(doorPivot);

  // Slimline perimeter black anodized U-channels and hydro threshold bar
  root.add(makeMesh('u_channel_bottom', new THREE.BoxGeometry(2.26, 0.045, 0.07), 'AnodizedAluminium', [-0.1, 0.022, -0.45]));
  root.add(makeMesh('u_channel_side', new THREE.BoxGeometry(0.06, 2.6, 0.07), 'AnodizedAluminium', [-1.22, 1.3, -0.45]));
  root.add(makeMesh('u_channel_floor_return', new THREE.BoxGeometry(0.07, 0.045, 1.4), 'AnodizedAluminium', [-1.22, 0.022, 0.22]));
  root.add(makeMesh('header_stabilizer_bar', new THREE.BoxGeometry(2.28, 0.055, 0.065), 'BlackChrome', [-0.1, 2.59, -0.45]));

  // Corner glass-to-glass 90 degree clamp hardware
  const clampGeo = new THREE.BoxGeometry(0.085, 0.11, 0.085);
  root.add(makeMesh('corner_clamp_top', clampGeo, 'BrushedSteel', [-1.22, 2.38, -0.45]));
  root.add(makeMesh('corner_clamp_bot', clampGeo, 'BrushedSteel', [-1.22, 0.24, -0.45]));

  // Architectural stone plinth base
  root.add(makeMesh('enclosure_plinth', new THREE.BoxGeometry(2.7, 0.1, 1.9), 'ThermalBreak', [-0.15, -0.05, 0.15]));

  return root;
}

/**
 * 3. Sliding Folding Top-Hung System
 */
function buildSlidingFoldingModel() {
  const root = new THREE.Group();
  root.name = 'SlidingFoldingSystem';

  // Top structural box track
  root.add(makeMesh('top_box_track', new THREE.BoxGeometry(2.4, 0.11, 0.12), 'BlackChrome', [0, 2.28, 0]));
  root.add(makeMesh('track_inner_rail', new THREE.BoxGeometry(2.36, 0.03, 0.05), 'BrushedSteel', [0, 2.22, 0]));

  // Twin bi-fold leaves angled softly in mid-articulation
  const leafAngles = [-0.28, 0.28];
  const leafOffsets = [-0.54, 0.54];
  leafAngles.forEach((angle, idx) => {
    const leaf = new THREE.Group();
    leaf.name = `BiFoldLeaf_${idx}`;
    leaf.position.set(leafOffsets[idx], 1.12, idx === 0 ? 0.08 : -0.08);
    leaf.rotation.y = angle;

    leaf.add(makeMesh(`leaf_stile_l_${idx}`, new THREE.BoxGeometry(0.055, 2.16, 0.055), 'AnodizedAluminium', [-0.46, 0, 0]));
    leaf.add(makeMesh(`leaf_stile_r_${idx}`, new THREE.BoxGeometry(0.055, 2.16, 0.055), 'AnodizedAluminium', [0.46, 0, 0]));
    leaf.add(makeMesh(`leaf_rail_t_${idx}`, new THREE.BoxGeometry(0.96, 0.06, 0.055), 'AnodizedAluminium', [0, 1.05, 0]));
    leaf.add(makeMesh(`leaf_rail_b_${idx}`, new THREE.BoxGeometry(0.96, 0.06, 0.055), 'AnodizedAluminium', [0, -1.05, 0]));
    leaf.add(makeMesh(`leaf_glass_${idx}`, new THREE.BoxGeometry(0.86, 2.04, 0.024), 'ClearGlass', [0, 0, 0]));

    // Top carriage roller housing
    leaf.add(makeMesh(`carriage_${idx}`, new THREE.BoxGeometry(0.14, 0.065, 0.075), 'BrushedSteel', [0, 1.13, 0]));
    root.add(leaf);
  });

  // Center knuckle pivot hinge
  root.add(makeMesh('center_knuckle_hinge', new THREE.CylinderGeometry(0.025, 0.025, 0.16, 16), 'TitaniumAccent', [0, 1.25, 0]));

  return root;
}

/**
 * 4. Slimline Acoustic Office Partition Module
 */
function buildOfficePartitionModel() {
  const root = new THREE.Group();
  root.name = 'OfficePartitionSystem';

  // Perimeter slim 28mm framing
  root.add(makeMesh('partition_head', new THREE.BoxGeometry(2.1, 0.07, 0.1), 'AnodizedAluminium', [0, 2.25, 0]));
  root.add(makeMesh('partition_sill', new THREE.BoxGeometry(2.1, 0.06, 0.1), 'AnodizedAluminium', [0, 0.03, 0]));
  root.add(makeMesh('partition_post_l', new THREE.BoxGeometry(0.055, 2.24, 0.1), 'BlackChrome', [-1.02, 1.14, 0]));
  root.add(makeMesh('partition_post_c', new THREE.BoxGeometry(0.04, 2.24, 0.105), 'BrushedSteel', [0.0, 1.14, 0]));
  root.add(makeMesh('partition_post_r', new THREE.BoxGeometry(0.055, 2.24, 0.1), 'BlackChrome', [1.02, 1.14, 0]));

  // Double-glazed acoustic glass panes
  root.add(makeMesh('acoustic_glass_front', new THREE.BoxGeometry(1.98, 2.16, 0.018), 'ClearGlass', [0, 1.14, 0.026]));
  root.add(makeMesh('acoustic_glass_rear', new THREE.BoxGeometry(1.98, 2.16, 0.018), 'ClearGlass', [0, 1.14, -0.026]));

  // Titanium acoustic seal reveal
  root.add(makeMesh('acoustic_reveal_trim', new THREE.BoxGeometry(2.04, 0.016, 0.108), 'TitaniumAccent', [0, 2.2, 0]));

  return root;
}

/**
 * 5. Floor-to-Ceiling Smoked Glass Wardrobe System
 */
function buildWardrobeModel() {
  const root = new THREE.Group();
  root.name = 'WardrobeSystem';

  // Carcass backdrop & warm titanium shelf accents
  root.add(makeMesh('wardrobe_back', new THREE.BoxGeometry(1.65, 2.35, 0.04), 'ThermalBreak', [0, 1.18, -0.35]));
  root.add(makeMesh('wardrobe_side_l', new THREE.BoxGeometry(0.04, 2.35, 0.72), 'AnodizedAluminium', [-0.81, 1.18, 0]));
  root.add(makeMesh('wardrobe_side_r', new THREE.BoxGeometry(0.04, 2.35, 0.72), 'AnodizedAluminium', [0.81, 1.18, 0]));

  [0.55, 1.15, 1.75].forEach((y, i) => {
    root.add(makeMesh(`shelf_${i}`, new THREE.BoxGeometry(1.56, 0.028, 0.62), 'AnodizedAluminium', [0, y, -0.04]));
    root.add(makeMesh(`shelf_trim_${i}`, new THREE.BoxGeometry(1.56, 0.012, 0.02), 'TitaniumAccent', [0, y - 0.012, 0.27]));
  });

  // Twin smoked glass framed doors
  [-0.4, 0.4].forEach((x, idx) => {
    const door = new THREE.Group();
    door.position.set(x, 1.18, 0.34);
    door.add(makeMesh(`w_stile_l_${idx}`, new THREE.BoxGeometry(0.036, 2.3, 0.042), 'BlackChrome', [-0.37, 0, 0]));
    door.add(makeMesh(`w_stile_r_${idx}`, new THREE.BoxGeometry(0.036, 2.3, 0.042), 'BlackChrome', [0.37, 0, 0]));
    door.add(makeMesh(`w_glass_${idx}`, new THREE.BoxGeometry(0.71, 2.24, 0.018), 'SmokedGlass', [0, 0, 0]));
    door.add(makeMesh(`w_pull_${idx}`, new THREE.BoxGeometry(0.018, 0.52, 0.048), 'TitaniumAccent', [idx === 0 ? 0.34 : -0.34, 0, 0.018]));
    root.add(door);
  });

  return root;
}

/**
 * 6. Geometric Architectural TAITON Emblem
 */
function buildTaitonEmblemModel() {
  const root = new THREE.Group();
  root.name = 'TaitonEmblem';

  // Outer architectural bevel ring / chamfered octagon frame
  const ringShape = new THREE.Shape();
  const rOut = 1.45;
  const rIn = 1.18;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * rOut;
    const y = Math.sin(a) * rOut;
    if (i === 0) ringShape.moveTo(x, y);
    else ringShape.lineTo(x, y);
  }
  ringShape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * rIn;
    const y = Math.sin(a) * rIn;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  ringShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  frameGeo.center();
  root.add(makeMesh('emblem_octagon_frame', frameGeo, 'BlackChrome'));

  // Architectural T-monogram structural core
  root.add(makeMesh('emblem_t_crossbar', new THREE.BoxGeometry(1.52, 0.2, 0.28), 'BrushedSteel', [0, 0.46, 0]));
  root.add(makeMesh('emblem_t_pillar', new THREE.BoxGeometry(0.24, 1.38, 0.28), 'BlackChrome', [0, -0.14, 0]));
  root.add(makeMesh('emblem_titanium_key', new THREE.BoxGeometry(0.06, 1.15, 0.32), 'TitaniumAccent', [0, -0.12, 0]));
  root.add(makeMesh('emblem_glass_core', new THREE.BoxGeometry(1.75, 1.75, 0.04), 'ClearGlass', [0, 0, -0.09]));

  return root;
}

await exportThreeGroupToCompressedGlb(buildProfileModel(), path.join(OUTPUT_DIR, 'profile-t45.glb'));
await exportThreeGroupToCompressedGlb(buildShowerEnclosureModel(), path.join(OUTPUT_DIR, 'shower-enclosure.glb'));
await exportThreeGroupToCompressedGlb(buildSlidingFoldingModel(), path.join(OUTPUT_DIR, 'sliding-folding.glb'));
await exportThreeGroupToCompressedGlb(buildOfficePartitionModel(), path.join(OUTPUT_DIR, 'office-partition.glb'));
await exportThreeGroupToCompressedGlb(buildWardrobeModel(), path.join(OUTPUT_DIR, 'wardrobe-system.glb'));
await exportThreeGroupToCompressedGlb(buildTaitonEmblemModel(), path.join(OUTPUT_DIR, 'taiton-emblem.glb'));
