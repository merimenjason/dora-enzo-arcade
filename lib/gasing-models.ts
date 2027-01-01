// Sculpted Three.js 3D builders for modular Gasing tops, expressive 3D Dora & Enzo,
// and all 7 handcrafted miniature Singapore craft diorama arenas.

import * as THREE from 'three';
import { type BossPatternKind, ArenaSpec, CoreId, CrownId, TipId, coreById, tipById } from './gasing-data.js';
import { buildNeighbourhood } from './gasing-neighbourhood.js';
import { type GasingState, bowlHeightAt, isInRimGap } from './gasing-game.js';
import { createGuardMaterial, createBowlShaderMaterial, createSpinAuraMaterial } from './gasing-shaders.js';
import { createLane } from './gasing-cues.js';
import { Sculpture, TURN } from './gasing-sculpt.js';
import { buildInsignia } from './gasing-insignia.js';
import { buildRider } from './gasing-riders.js';
import { hazardStamp, createBowlTexture, createWoodTopTexture } from './gasing-textures.js';

export type RiderKind = 'dora' | 'enzo' | 'none';

export interface TopRig {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  spinGroup: THREE.Group;
  riderGroup: THREE.Group | null;
  actor: ReturnType<typeof buildRider> | null;
  insignia: ReturnType<typeof buildInsignia> | null;
  wounds: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  shell: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  ballast: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  recoil: number;
  lane: ReturnType<typeof createLane>;
  auraMesh: THREE.Mesh;
  auraMat: THREE.ShaderMaterial;
  telegraphRing: THREE.Mesh;
  signatureKey: string;
}

export interface ArenaRig {
  root: THREE.Group;
  bowlMat: THREE.ShaderMaterial;
  neighbourhood: ReturnType<typeof buildNeighbourhood>;
  coasterMeshes: THREE.Mesh[];
  kilnVentMeshes: THREE.Mesh[];
  kilnFlameMeshes: THREE.Mesh[];
  bumperMeshes: THREE.Mesh[];
}

export function buildGasingTopRig(
  crown: CrownId,
  core: CoreId,
  tip: TipId,
  primaryHex: number,
  trimHex: number,
  accentHex: number,
  scale: number,
  riderKind: RiderKind,
  isDecoy: boolean,
  pattern: BossPatternKind
): TopRig {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(tiltGroup);
  tiltGroup.add(spinGroup);

  const coreSpec = coreById(core);
  const tipSpec = tipById(tip);
  const woodTex = createWoodTopTexture(primaryHex, trimHex, crown);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: crown === 'porcelain' ? 0.22 : crown === 'astrolabe' || crown === 'dragon' ? 0.3 : 0.42,
    metalness: crown === 'astrolabe' || crown === 'dragon' ? 0.64 : crown === 'ironwood' ? 0.34 : 0.16,
    transparent: isDecoy,
    opacity: isDecoy ? 0.62 : 1.0,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: coreSpec.glowColor,
    emissive: new THREE.Color(coreSpec.glowColor),
    emissiveIntensity: 0.78,
    roughness: 0.22,
    metalness: 0.42,
  });

  const tipMat = new THREE.MeshStandardMaterial({
    color: tipSpec.tipColor,
    roughness: 0.22,
    metalness: tip === 'peg' ? 0.15 : 0.85,
  });

  // Every pivot meets the table at zero and nests inside the same ferrule.
  const pivots: Record<TipId, [number, number][]> = {
    peg: [
      [0, 0],
      [0.045, 0.008],
      [0.071, 0.052],
      [0.085, 0.156],
      [0.15, 0.205],
      [0.15, 0.28],
    ],
    spike: [
      [0, 0],
      [0.032, 0.017],
      [0.12, 0.184],
      [0.15, 0.218],
      [0.15, 0.28],
    ],
    coaster: [
      [0, 0],
      [0.19, 0],
      [0.242, 0.033],
      [0.25, 0.071],
      [0.233, 0.108],
      [0.14, 0.162],
      [0.14, 0.28],
    ],
    twinedge: [
      [0, 0],
      [0.058, 0.012],
      [0.219, 0.098],
      [0.152, 0.132],
      [0.224, 0.184],
      [0.15, 0.221],
      [0.15, 0.28],
    ],
    diamond: [
      [0, 0],
      [0.189, 0.147],
      [0.197, 0.181],
      [0.123, 0.269],
    ],
  };
  const facets = tip === 'diamond' ? 8 : tip === 'twinedge' ? 12 : 32;
  const pivot = new THREE.LatheGeometry(
    pivots[tip].map(([r, y]) => new THREE.Vector2(r, y)),
    facets
  );
  tipMat.flatShading = facets < 16;
  spinGroup.add(new THREE.Mesh(pivot, tipMat));

  // Shoulder, waist and foot stations. A smooth turned profile keeps the
  // underside readable in the Forge and the deck readable from overhead.
  const profiles: Record<CrownId, [number, number][]> = {
    teak: [
      [0.16, 0.24],
      [0.34, 0.35],
      [0.66, 0.49],
      [0.82, 0.615],
      [0.89, 0.71],
      [0.851, 0.846],
      [0.723, 0.948],
      [0.52, 1.017],
      [0.24, 1.06],
    ],
    ironwood: [
      [0.16, 0.24],
      [0.35, 0.334],
      [0.744, 0.465],
      [0.885, 0.56],
      [0.919, 0.71],
      [0.911, 0.889],
      [0.846, 0.946],
      [0.54, 1.023],
      [0.24, 1.06],
    ],
    porcelain: [
      [0.16, 0.24],
      [0.26, 0.358],
      [0.591, 0.455],
      [0.803, 0.592],
      [0.876, 0.71],
      [0.811, 0.835],
      [0.68, 0.962],
      [0.51, 1.023],
      [0.24, 1.06],
    ],
    astrolabe: [
      [0.16, 0.24],
      [0.451, 0.361],
      [0.765, 0.483],
      [0.9, 0.6],
      [0.94, 0.71],
      [0.883, 0.846],
      [0.8, 0.923],
      [0.542, 1.017],
      [0.24, 1.06],
    ],
    dragon: [
      [0.16, 0.24],
      [0.331, 0.321],
      [0.66, 0.446],
      [0.844, 0.559],
      [0.914, 0.71],
      [0.878, 0.843],
      [0.745, 0.958],
      [0.546, 1.021],
      [0.24, 1.06],
    ],
  };
  const pts = profiles[crown].map(([r, y]) => new THREE.Vector2(r, y));
  const profile = new THREE.SplineCurve(pts).getPoints(32);
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), bodyMat);
  lathe.castShadow = true;
  lathe.receiveShadow = true;
  spinGroup.add(lathe);

  // A narrow luminous inlay between metal lips, instead of an exposed tube.
  const radius = pts[4].x;
  const coreBand = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.008, radius + 0.008, 0.065, 64, 1, true),
    coreMat
  );
  coreBand.position.y = 0.71;
  spinGroup.add(coreBand);

  const bands = new Sculpture();
  const bronze = crown === 'ironwood' ? 0x383640 : 0x64311f;
  bands.turn(
    bronze,
    [0, 0, 0],
    [
      [0.1, 0.169],
      [0.176, 0.182],
      [0.189, 0.238],
      [0.257, 0.282],
      [0.25, 0.32],
    ],
    32
  );
  bands.ring(trimHex, [0, 0.205, 0], 0.179, 0.018);
  bands.ring(trimHex, [0, 0.292, 0], 0.258, 0.017);
  for (const i of [2, 3, 5, 6, 7]) {
    bands.ring(trimHex, [0, pts[i].y, 0], pts[i].x, i === 5 || i === 2 ? 0.021 : 0.013, undefined, 56);
  }
  for (const side of [-1, 1]) {
    bands.ring(bronze, [0, 0.71 + side * 0.059, 0], radius - 0.009, 0.03, undefined, 64);
    bands.ring(trimHex, [0, 0.71 + side * 0.044, 0], radius + 0.006, 0.016, undefined, 64);
  }
  // Recessed spindle socket shared by the saddle and the rival insignia.
  bands.turn(
    bronze,
    [0, 0, 0],
    [
      [0.52, 1.008],
      [0.512, 1.047],
      [0.43, 1.075],
      [0.383, 1.12],
      [0, 1.12],
    ],
    48
  );
  bands.ring(trimHex, [0, 1.047, 0], 0.493, 0.018, undefined, 48);
  const count = crown === 'astrolabe' ? 48 : crown === 'ironwood' ? 10 : 12;
  for (let i = 0; i < count; i++) {
    const a = (TURN * i) / count;
    const x = Math.cos(a),
      z = Math.sin(a);
    if (crown === 'teak') {
      // Flush pin set into a dark countersink.
      bands.oval(bronze, [x * 0.794, 0.901, z * 0.794], [0.053, 0.054, 0.055]);
      bands.oval(trimHex, [x * 0.804, 0.913, z * 0.804], [0.044, 0.046, 0.044]);
    } else if (crown === 'ironwood') {
      bands.add(
        new THREE.CylinderGeometry(0.081, 0.092, 0.08, 6).rotateZ(-Math.PI / 2),
        trimHex,
        [x * 0.923, 0.817, z * 0.923],
        [0, -a, 0]
      );
      bands.oval(bronze, [x * 0.931, 0.819, z * 0.931], [0.072, 0.067, 0.072]);
      bands.oval(trimHex, [x * 0.975, 0.819, z * 0.975], [0.046, 0.044, 0.044]);
    } else if (crown === 'porcelain') {
      const petal = new THREE.SphereGeometry(1, 16, 10).scale(0.124, 0.022, 0.061).rotateZ(-0.83);
      bands.add(petal, i % 2 ? trimHex : accentHex, [x * 0.755, 0.902, z * 0.755], [0, -a, 0]);
    } else if (crown === 'astrolabe') {
      const mark = new THREE.BoxGeometry(i % 4 ? 0.089 : 0.196, 0.022, i % 4 ? 0.014 : 0.033).rotateZ(-0.34);
      const r = i % 4 ? 0.742 : 0.69;
      bands.add(mark, i % 4 ? bronze : accentHex, [x * r, i % 4 ? 0.951 : 0.972, z * r], [0, -a, 0]);
      if (i % 12 === 0) bands.oval(accentHex, [x * 0.854, 0.883, z * 0.854], [0.063, 0.052, 0.063]);
    } else {
      // Overlapping, backswept gilt scales, with a hot enamel centre.
      for (const inset of [false, true]) {
        const scale = new THREE.SphereGeometry(1, 16, 10)
          .scale(inset ? 0.072 : 0.105, inset ? 0.025 : 0.047, inset ? 0.162 : 0.202)
          .rotateZ(-0.66)
          .rotateY(0.54);
        bands.add(scale, inset ? accentHex : trimHex, [x * 0.831, inset ? 0.928 : 0.895, z * 0.831], [0, -a, 0]);
      }
    }
  }
  bands.mount(spinGroup, 0.55, 0.29, true);

  // Wounds follow the contour of the actual crown and stay attached as it spins.
  const cuts = new Sculpture();
  for (let i = 0; i < 5; i++) {
    const a = (i * TURN) / 5;
    const seam: [number, number, number][] = pts.slice(1).map(({ x, y }, j) => {
      const b = a + Math.sin(17 * j + i) * 0.13;
      return [(x + 0.022) * Math.cos(b), y + 0.012, (x + 0.022) * Math.sin(b)];
    });
    cuts.cord(0x2b1420, seam, 0.022, 12);
    cuts.cord(
      0xffc28f,
      seam.map(([x, y, z]) => [x * 1.012, y + 0.01, z * 1.012]),
      0.009,
      12
    );
  }
  const scars = cuts.mount(spinGroup);
  scars.material.dispose();
  const wounds = new THREE.Mesh(
    scars.geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  );
  spinGroup.remove(scars);
  spinGroup.add(wounds);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.24, 24, 12), createGuardMaterial());
  shell.position.y = 0.89;
  tiltGroup.add(shell);

  let riderGroup: THREE.Group | null = null;
  const actor = riderKind === 'none' ? null : buildRider(riderKind === 'dora');
  const insignia = actor ? null : buildInsignia(tiltGroup, pattern, primaryHex, trimHex, accentHex);
  if (actor) {
    riderGroup = actor.root;
    riderGroup.position.y = 1.136;
    riderGroup.scale.setScalar(1.13);
    tiltGroup.add(riderGroup);
  } else if (isDecoy) {
    tiltGroup.traverse((mesh) => {
      if (mesh instanceof THREE.Mesh) {
        mesh.material.transparent = true;
        mesh.material.opacity = 0.45;
        mesh.material.depthWrite = false;
      }
    });
  }
  const ballast = new THREE.Group();
  root.add(ballast);
  const auraMat = createSpinAuraMaterial(riderKind === 'dora' ? coreSpec.glowColor : accentHex);
  const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.75), auraMat);
  auraMesh.rotation.x = -Math.PI / 2;
  auraMesh.position.y = 0.14;
  ballast.add(auraMesh);

  const teleMat = new THREE.MeshBasicMaterial({
    color: 0xff4433,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.58, 32), teleMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.13;
  ballast.add(telegraphRing);

  root.scale.setScalar(scale);

  return {
    root,
    tiltGroup,
    spinGroup,
    riderGroup,
    lane: createLane(),
    actor,
    insignia,
    wounds,
    shell,
    coreMat,
    ballast,
    recoil: 0,
    auraMesh,
    auraMat,
    telegraphRing,
    signatureKey: `${crown}-${core}-${tip}-${primaryHex}-${trimHex}-${riderKind}-${isDecoy}-${pattern}-${scale}-${accentHex}`,
  };
}

export function buildArenaDiorama(arena: ArenaSpec, state: GasingState): ArenaRig {
  const root = new THREE.Group();

  const coasterMeshes: THREE.Mesh[] = [];
  const kilnVentMeshes: THREE.Mesh[] = [];
  const kilnFlameMeshes: THREE.Mesh[] = [];
  const bumperMeshes: THREE.Mesh[] = [];

  const R = arena.bowlRadius;
  const modeIndex = ['coasters', 'whirlpool', 'monsoon', 'astrolabe', 'kiln', 'voiddeck', 'gong'].indexOf(
    arena.hazard
  );

  // 1. Exact concave 3D bowl surface with upward (+Y) face normals!
  const profile: THREE.Vector2[] = [];
  const steps = 36;
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const rad = t * (R + 0.18);
    const y = bowlHeightAt(arena, rad, 0);
    profile.push(new THREE.Vector2(rad, y));
  }
  const bowlGeo = new THREE.LatheGeometry(profile, 72);
  bowlGeo.computeVertexNormals();
  const bowlTex = createBowlTexture(arena.hazard);
  const bowlMat = createBowlShaderMaterial(bowlTex, arena.palette.rimLight, R, Math.max(0, modeIndex));
  const bowlMesh = new THREE.Mesh(bowlGeo, bowlMat);
  bowlMesh.receiveShadow = true;
  root.add(bowlMesh);

  // 2. Sculpted Bowl Underside Pedestal
  const outerMat = new THREE.MeshStandardMaterial({
    color: arena.hazard === 'whirlpool' ? 0x1e4d94 : arena.hazard === 'gong' ? 0x5c3e18 : 0x4a2916,
    roughness: 0.42,
    metalness: arena.hazard === 'gong' || arena.hazard === 'astrolabe' ? 0.68 : 0.2,
  });
  const underProfile: THREE.Vector2[] = [
    new THREE.Vector2(R + 0.55, bowlHeightAt(arena, R, 0) + 0.05),
    new THREE.Vector2(R + 0.72, bowlHeightAt(arena, R, 0) - 0.6),
    new THREE.Vector2(R * 0.84, -1.65),
    new THREE.Vector2(R * 0.58, -2.5),
    new THREE.Vector2(0.0, -2.6),
  ];
  const underMesh = new THREE.Mesh(new THREE.LatheGeometry(underProfile.reverse(), 72), outerMat);
  root.add(underMesh);

  // 3. Segmented Carved Rim Lip with PHYSICAL Ring-Out Gaps + Glowing Bollards
  const rimSegs = 64;
  const rimY = bowlHeightAt(arena, R, 0) + 0.22;
  const rails = new Sculpture();
  const lights = new Sculpture();
  for (let i = 0; i < rimSegs; i++) {
    const a = ((i + 0.5) * TURN) / rimSegs;
    const at = (dist: number, height: number): [number, number, number] => [
      Math.cos(a) * dist,
      rimY + height,
      Math.sin(a) * dist,
    ];
    const arc = ((R + 0.28) * TURN) / rimSegs;
    if (isInRimGap(arena, a)) {
      rails.box(0x6c1423, at(R + 0.26, -0.164), [0.621, 0.135, arc * 1.04], [0, -a, 0]);
      for (const sign of [-1, 1]) {
        const p = at(R + 0.23, -0.056);
        p[0] -= Math.sin(a) * 0.137 * sign;
        p[2] += Math.cos(a) * 0.137 * sign;
        lights.box(0xff3914, p, [0.467, 0.074, 0.135], [0, -a + sign * 0.683, 0]);
      }
    } else {
      rails.box(i % 4 ? 0x72432a : 0x53231e, at(R + 0.29, -0.051), [0.665, 0.551, arc * 1.07], [0, -a, 0]);
      rails.box(arena.palette.bowlAccent, at(R + 0.293, 0.196), [0.641, 0.157, arc * 0.978], [0, -a, 0]);
      rails.box(0xffdf95, at(R + 0.03, 0.154), [0.102, 0.291, arc * 1.055], [0, -a, 0]);
      if (i % 2 === 0) rails.drum(0x8e4727, at(R + 0.287, 0.288), 0.096, 0.039, 0.109, 8);
    }
  }
  for (const gap of arena.rimGaps) {
    for (const s of [-1, 1]) {
      const a = gap.angle + s * (gap.halfWidth + 0.016),
        x = Math.cos(a) * (R + 0.23),
        z = Math.sin(a) * (R + 0.23);
      rails.drum(0x69262a, [x, rimY + 0.221, z], 0.208, 0.998, 0.266, 10);
      rails.drum(0xffc044, [x, rimY + 0.646, z], 0.239, 0.139, 0.251, 10);
      lights.oval(0xff2516, [x, rimY + 0.786, z], [0.207, 0.206, 0.207]);
    }
  }
  rails.mount(root, 0.332, 0.31, true);
  const glow = lights.mount(root);
  glow.material.emissive.setHex(0xff2a05);
  glow.material.emissiveIntensity = 1.36;
  // Vertex positions follow the same parabola used by the physical contacts.
  function decal(x: number, z: number, radius: number, kind: Parameters<typeof hazardStamp>[0]) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, 10, 10).rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setY(i, bowlHeightAt(arena, x + pos.getX(i), z + pos.getZ(i)) + 0.039);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: hazardStamp(kind),
      emissive: 0xffffff,
      roughness: 0.53,
      transparent: true,
      depthWrite: false,
    });
    mat.emissiveMap = mat.map;
    mat.emissiveIntensity = 0.218;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z);
    root.add(mesh);
    return mesh;
  }
  for (const pad of state.coasters) coasterMeshes.push(decal(pad.x, pad.z, pad.radius, 'kopi'));
  for (const pad of state.puddles) decal(pad.x, pad.z, pad.radius, 'water');
  for (const pad of state.kilnVents) {
    kilnVentMeshes.push(decal(pad.x, pad.z, pad.radius, 'vent'));
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.77, 1.521, 10).translate(0, 0.76, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffb31e,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    flame.position.set(pad.x, bowlHeightAt(arena, pad.x, pad.z) + 0.125, pad.z);
    root.add(flame);
    kilnFlameMeshes.push(flame);
  }
  for (const pad of state.bumpers) {
    const x = pad.x,
      y = bowlHeightAt(arena, pad.x, pad.z),
      z = pad.z;
    const seat = new Sculpture();
    seat.drum(0x87503e, [x, y + 0.38, z], 0.731, 1.137, 0.783);
    seat.drum(0xe7b276, [x, y + 0.881, z], pad.radius, 0.173, pad.radius, 28);
    seat.ring(0xffdc96, [x, y + 0.964, z], 0.879, 0.061);
    for (let i = 0; i < 5; i++) {
      seat.ring(i % 2 ? 0x237979 : 0xd65d43, [x, y + 0.967, z], 0.132 + i * 0.127, 0.062);
    }
    bumperMeshes.push(seat.mount(root, 0.051, 0.47, true));
  }
  const neighbourhood = buildNeighbourhood(root, arena);
  return { root, bowlMat, neighbourhood, coasterMeshes, kilnVentMeshes, kilnFlameMeshes, bumperMeshes };
}
