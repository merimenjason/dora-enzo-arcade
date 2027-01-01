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

  // 1. Modular Tip Pivot
  if (tip === 'coaster') {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.26, 18), tipMat);
    dome.position.y = 0.13;
    spinGroup.add(dome);
  } else if (tip === 'spike') {
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 14), tipMat);
    needle.rotation.x = Math.PI;
    needle.position.y = 0.2;
    spinGroup.add(needle);
  } else if (tip === 'twinedge') {
    const bevel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.09, 0.34, 8), tipMat);
    bevel.position.y = 0.17;
    spinGroup.add(bevel);
  } else if (tip === 'diamond') {
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), tipMat);
    oct.scale.set(0.95, 1.4, 0.95);
    oct.position.y = 0.2;
    spinGroup.add(oct);
  } else {
    const peg = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 14), tipMat);
    peg.rotation.x = Math.PI;
    peg.position.y = 0.17;
    spinGroup.add(peg);
  }

  // 2. Lathed Gasing Body Silhouette tailored to Crown
  const pts: THREE.Vector2[] =
    crown === 'ironwood'
      ? [
          new THREE.Vector2(0.18, 0.24),
          new THREE.Vector2(0.68, 0.42),
          new THREE.Vector2(0.92, 0.66),
          new THREE.Vector2(0.9, 0.88),
          new THREE.Vector2(0.56, 1.02),
          new THREE.Vector2(0.24, 1.08),
        ]
      : crown === 'porcelain'
        ? [
            new THREE.Vector2(0.16, 0.26),
            new THREE.Vector2(0.58, 0.5),
            new THREE.Vector2(0.86, 0.72),
            new THREE.Vector2(0.76, 0.96),
            new THREE.Vector2(0.38, 1.08),
            new THREE.Vector2(0.2, 1.12),
          ]
        : crown === 'astrolabe'
          ? [
              new THREE.Vector2(0.17, 0.26),
              new THREE.Vector2(0.72, 0.46),
              new THREE.Vector2(0.94, 0.72),
              new THREE.Vector2(0.84, 0.9),
              new THREE.Vector2(0.42, 1.02),
              new THREE.Vector2(0.22, 1.08),
            ]
          : crown === 'dragon'
            ? [
                new THREE.Vector2(0.18, 0.25),
                new THREE.Vector2(0.7, 0.44),
                new THREE.Vector2(0.95, 0.7),
                new THREE.Vector2(0.88, 0.92),
                new THREE.Vector2(0.46, 1.05),
                new THREE.Vector2(0.22, 1.1),
              ]
            : [
                new THREE.Vector2(0.17, 0.24),
                new THREE.Vector2(0.64, 0.48),
                new THREE.Vector2(0.86, 0.7),
                new THREE.Vector2(0.74, 0.92),
                new THREE.Vector2(0.36, 1.04),
                new THREE.Vector2(0.2, 1.08),
              ];

  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), bodyMat);
  lathe.castShadow = true;
  lathe.receiveShadow = true;
  spinGroup.add(lathe);

  // 3. Glowing Core Energy Band around equator
  const coreBand = new THREE.Mesh(new THREE.TorusGeometry(pts[2].x + 0.012, 0.056, 8, 48), coreMat);
  coreBand.rotation.x = Math.PI / 2;
  coreBand.position.y = 0.71;
  spinGroup.add(coreBand);

  // Continuous turned edges, stepped pedestal and inlaid hand-cut decorations.
  const bands = new Sculpture();
  const radius = pts[2].x;
  bands.ring(trimHex, [0, 0.446, 0], pts[1].x, 0.035, undefined, 48);
  bands.ring(trimHex, [0, 0.649, 0], radius - 0.005, 0.039, undefined, 48);
  bands.ring(trimHex, [0, 0.79, 0], radius - 0.015, 0.036, undefined, 48);
  bands.ring(trimHex, [0, 0.94, 0], pts[3].x - 0.017, 0.029, undefined, 48);
  bands.ring(trimHex, [0, 0.249, 0], 0.174, 0.042);
  bands.drum(trimHex, [0, 1.04, 0], 0.326, 0.092, 0.472, 32);
  bands.drum(primaryHex, [0, 1.096, 0], 0.29, 0.052, 0.33);
  const count = crown === 'ironwood' ? 10 : 8;
  for (let i = 0; i < count; i++) {
    const a = (TURN * i) / count;
    const x = Math.cos(a),
      z = Math.sin(a);
    if (crown === 'teak') {
      bands.oval(trimHex, [x * 0.783, 0.87, z * 0.783], [0.054, 0.054, 0.054]);
      bands.oval(trimHex, [x * 0.53, 1.006, z * 0.53], [0.113, 0.022, 0.053], [0, -a, 0]);
    } else if (crown === 'ironwood') {
      bands.box(trimHex, [x * 0.886, 0.857, z * 0.886], [0.181, 0.161, 0.424], [0, -a, 0]);
      bands.oval(0x5a5149, [x * 0.986, 0.866, z * 0.986], [0.06, 0.06, 0.06]);
    } else if (crown === 'porcelain') {
      bands.oval(trimHex, [x * 0.695, 0.934, z * 0.695], [0.265, 0.068, 0.114], [0, -a, 0]);
      bands.oval(accentHex, [x * 0.737, 0.98, z * 0.737], [0.108, 0.025, 0.061], [0, -a, 0]);
    } else if (crown === 'astrolabe') {
      bands.box(trimHex, [x * 0.986, 0.779, z * 0.986], [i % 2 ? 0.126 : 0.244, 0.088, 0.099], [0, -a, 0]);
    } else {
      bands.add(
        new THREE.ConeGeometry(0.106, 0.353, 6).rotateZ(-0.67),
        trimHex,
        [x * 0.871, 0.938, z * 0.871],
        [0, -a, 0]
      );
      bands.oval(0xff4317, [x * 0.908, 0.904, z * 0.908], [0.079, 0.063, 0.079]);
    }
  }
  if (crown === 'astrolabe') bands.ring(trimHex, [0, 0.777, 0], 1.042, 0.037, undefined, 48);
  bands.mount(spinGroup, 0.55, 0.29, true);

  // Wounds follow the contour of the actual crown and stay attached as it spins.
  const cuts = new Sculpture();
  for (let i = 0; i < 5; i++) {
    const a = (i * TURN) / 5;
    const seam: [number, number, number][] = pts.slice(1).map(({ x, y }, j) => {
      const b = a + Math.sin(17 * j + i) * 0.13;
      return [(x + 0.022) * Math.cos(b), y + 0.012, (x + 0.022) * Math.sin(b)];
    });
    cuts.cord(0x2b1420, seam, 0.039, 10);
    cuts.cord(
      0xffc28f,
      seam.map(([x, y, z]) => [x + 0.015, y + 0.015, z]),
      0.019,
      10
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
