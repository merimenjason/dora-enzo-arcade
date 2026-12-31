// Sculpted Three.js 3D builders for modular Gasing tops, expressive 3D Dora & Enzo,
// and all 7 handcrafted miniature Singapore craft diorama arenas.

import * as THREE from 'three';
import { ArenaSpec, CoreId, CrownId, TipId, coreById, tipById } from './gasing-data.js';
import { bowlHeightAt, isInRimGap } from './gasing-game.js';
import { createBowlShaderMaterial, createSpinAuraMaterial } from './gasing-shaders.js';
import { createBowlTexture, createWoodTopTexture } from './gasing-textures.js';

export type RiderKind = 'dora' | 'enzo' | 'none';

export interface TopRig {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  spinGroup: THREE.Group;
  riderGroup: THREE.Group | null;
  auraMesh: THREE.Mesh;
  auraMat: THREE.ShaderMaterial;
  telegraphRing: THREE.Mesh;
  signatureKey: string;
}

export interface ArenaRig {
  root: THREE.Group;
  bowlMat: THREE.ShaderMaterial;
  animatedProps: { obj: THREE.Object3D; kind: 'lantern' | 'ring' | 'float' | 'steam' | 'orbit' | 'cloud'; phase: number; speed: number }[];
  coasterMeshes: THREE.Mesh[];
  kilnVentMeshes: THREE.Mesh[];
  kilnFlameMeshes: THREE.Mesh[];
  bumperMeshes: THREE.Mesh[];
  phase2Beams: THREE.Mesh[];
}

export function buildChinchilla3D(isDora: boolean): THREE.Group {
  const g = new THREE.Group();
  const furColor = isDora ? 0xfaf3e6 : 0x9b9ba6;
  const bellyColor = isDora ? 0xfffaf2 : 0xc6c5d0;
  const earPink = 0xf4a5b2;
  const eyeColor = isDora ? 0x961428 : 0x1e1820;

  const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.72, metalness: 0.04 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: bellyColor, roughness: 0.78 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: earPink, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.15, metalness: 0.1 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), furMat);
  body.scale.set(1.0, 1.08, 0.94);
  body.position.set(0, 0.28, 0);
  body.castShadow = true;
  g.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bellyMat);
  belly.scale.set(0.92, 0.95, 0.65);
  belly.position.set(0, 0.25, 0.17);
  g.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), furMat);
  head.scale.set(1.08, 0.96, 0.98);
  head.position.set(0, 0.68, 0.03);
  head.castShadow = true;
  g.add(head);

  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.24, 0.96, -0.02);
    earGroup.rotation.z = -side * 0.28;
    earGroup.rotation.y = side * 0.18;
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), furMat);
    outer.scale.set(0.95, 1.12, 0.42);
    earGroup.add(outer);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), pinkMat);
    inner.scale.set(0.88, 1.02, 0.32);
    inner.position.set(0, -0.01, 0.045);
    earGroup.add(inner);
    g.add(earGroup);
  }

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), eyeMat);
    eye.position.set(side * 0.145, 0.72, 0.31);
    g.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), whiteMat);
    glint.position.set(side * 0.128, 0.745, 0.365);
    g.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pinkMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * 0.22, 0.62, 0.27);
    g.add(cheek);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), pinkMat);
  nose.scale.set(1.25, 0.85, 0.8);
  nose.position.set(0, 0.64, 0.36);
  g.add(nose);

  for (const side of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), furMat);
    paw.position.set(side * 0.2, 0.36, 0.26);
    g.add(paw);
  }

  const tail1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), furMat);
  tail1.position.set(0, 0.26, -0.32);
  g.add(tail1);
  const tail2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), furMat);
  tail2.position.set(0, 0.42, -0.39);
  g.add(tail2);
  const tail3 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), bellyMat);
  tail3.position.set(0, 0.56, -0.36);
  g.add(tail3);

  if (isDora) {
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd94b43, roughness: 0.52 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.058, 10, 20), scarfMat);
    collar.rotation.x = Math.PI / 2 + 0.14;
    collar.position.set(0, 0.47, 0.02);
    g.add(collar);
    const knotTail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 8), scarfMat);
    knotTail.rotation.x = -0.85;
    knotTail.rotation.z = 0.28;
    knotTail.position.set(-0.14, 0.44, -0.2);
    g.add(knotTail);
  } else {
    const vestMat = new THREE.MeshStandardMaterial({ color: 0xd4852a, roughness: 0.58 });
    const vest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.33, 0.36, 16, 1, true, -Math.PI * 0.82, Math.PI * 1.64),
      vestMat
    );
    vest.position.set(0, 0.31, 0);
    g.add(vest);
    const spoolMat = new THREE.MeshStandardMaterial({ color: 0xf4e3b8, roughness: 0.55 });
    const spool = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.036, 8, 16), spoolMat);
    spool.position.set(0.24, 0.36, 0.3);
    spool.rotation.y = 0.5;
    g.add(spool);
  }

  return g;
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
  isDecoy: boolean
): TopRig {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(tiltGroup);
  tiltGroup.add(spinGroup);

  const coreSpec = coreById(core);
  const tipSpec = tipById(tip);
  const woodTex = createWoodTopTexture(primaryHex, trimHex);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: crown === 'porcelain' ? 0.22 : crown === 'astrolabe' || crown === 'dragon' ? 0.3 : 0.42,
    metalness: crown === 'astrolabe' || crown === 'dragon' ? 0.64 : crown === 'ironwood' ? 0.34 : 0.16,
    transparent: isDecoy,
    opacity: isDecoy ? 0.62 : 1.0,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.24,
    metalness: 0.8,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: isDecoy ? 0.5 : 0.12,
    transparent: isDecoy,
    opacity: isDecoy ? 0.68 : 1.0,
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

  // Soft contact grounding shadow directly under the pivot tip
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 24),
    new THREE.MeshBasicMaterial({ color: 0x100804, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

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

  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
  lathe.castShadow = true;
  lathe.receiveShadow = true;
  spinGroup.add(lathe);

  // 3. Glowing Core Energy Band around equator
  const coreBand = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.068, 10, 28), coreMat);
  coreBand.rotation.x = Math.PI / 2;
  coreBand.position.y = 0.71;
  spinGroup.add(coreBand);

  // 4. Sculpted Crown Ornaments
  if (crown === 'teak') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), trimMat);
      stud.position.set(Math.cos(a) * 0.78, 0.8, Math.sin(a) * 0.78);
      spinGroup.add(stud);
    }
  } else if (crown === 'ironwood') {
    const heavyRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.095, 10, 24), trimMat);
    heavyRing.rotation.x = Math.PI / 2;
    heavyRing.position.y = 0.76;
    spinGroup.add(heavyRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rivet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), trimMat);
      rivet.position.set(Math.cos(a) * 0.94, 0.76, Math.sin(a) * 0.94);
      rivet.rotation.y = -a;
      spinGroup.add(rivet);
    }
  } else if (crown === 'porcelain') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), trimMat);
      petal.scale.set(1.5, 0.45, 0.75);
      petal.position.set(Math.cos(a) * 0.76, 0.84, Math.sin(a) * 0.76);
      petal.rotation.y = -a;
      spinGroup.add(petal);
    }
  } else if (crown === 'astrolabe') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.055, 8, 32), trimMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.74;
    spinGroup.add(halo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const notch = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), trimMat);
      notch.rotation.z = -Math.PI / 2;
      notch.rotation.y = -a;
      notch.position.set(Math.cos(a) * 1.06, 0.74, Math.sin(a) * 1.06);
      spinGroup.add(notch);
    }
  } else if (crown === 'dragon') {
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 28), trimMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 0.78;
    spinGroup.add(crownRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 5), trimMat);
      fin.position.set(Math.cos(a) * 0.9, 0.88, Math.sin(a) * 0.9);
      fin.rotation.z = -Math.cos(a) * 0.55;
      fin.rotation.x = Math.sin(a) * 0.55;
      spinGroup.add(fin);
    }
  }

  // Non-rotating brass saddle rider (Dora for P1, Enzo for P2 Versus!) or boss spindle knob
  let riderGroup: THREE.Group | null = null;
  if (riderKind !== 'none') {
    riderGroup = new THREE.Group();
    riderGroup.position.y = 1.02;
    const saddleMat = new THREE.MeshStandardMaterial({
      color: riderKind === 'dora' ? 0xe6b54c : 0x6ac7e0,
      roughness: 0.26,
      metalness: 0.82,
    });
    const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.14, 16), saddleMat);
    riderGroup.add(saddle);
    const handlebar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 16, Math.PI), saddleMat);
    handlebar.position.set(0, 0.16, 0.24);
    riderGroup.add(handlebar);
    const rider = buildChinchilla3D(riderKind === 'dora');
    rider.scale.setScalar(0.86);
    rider.position.y = 0.06;
    riderGroup.add(rider);
    tiltGroup.add(riderGroup);
  } else {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.34, 14), trimMat);
    knob.position.y = 1.18;
    spinGroup.add(knob);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), trimMat);
    cap.position.y = 1.34;
    spinGroup.add(cap);
  }

  const auraMat = createSpinAuraMaterial(riderKind === 'dora' ? coreSpec.glowColor : accentHex);
  const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.75), auraMat);
  auraMesh.rotation.x = -Math.PI / 2;
  auraMesh.position.y = 0.14;
  root.add(auraMesh);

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
  root.add(telegraphRing);

  root.scale.setScalar(scale);

  return {
    root,
    tiltGroup,
    spinGroup,
    riderGroup,
    auraMesh,
    auraMat,
    telegraphRing,
    signatureKey: `${crown}-${core}-${tip}-${primaryHex}-${trimHex}-${riderKind}-${isDecoy}`,
  };
}

export function buildArenaDiorama(arena: ArenaSpec): ArenaRig {
  const root = new THREE.Group();
  const animatedProps: ArenaRig['animatedProps'] = [];
  const coasterMeshes: THREE.Mesh[] = [];
  const kilnVentMeshes: THREE.Mesh[] = [];
  const kilnFlameMeshes: THREE.Mesh[] = [];
  const bumperMeshes: THREE.Mesh[] = [];
  const phase2Beams: THREE.Mesh[] = [];

  const R = arena.bowlRadius;
  const modeIndex = ['coasters', 'whirlpool', 'monsoon', 'astrolabe', 'kiln', 'voiddeck', 'gong'].indexOf(arena.hazard);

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
  const underMesh = new THREE.Mesh(new THREE.LatheGeometry(underProfile, 64), outerMat);
  root.add(underMesh);

  // 3. Segmented Carved Rim Lip with PHYSICAL Ring-Out Gaps + Glowing Bollards
  const rimSegs = 64;
  const rimY = bowlHeightAt(arena, R, 0) + 0.22;
  const rimMat = new THREE.MeshStandardMaterial({
    color: arena.palette.bowlAccent,
    roughness: 0.32,
    metalness: 0.58,
  });
  const gapWarnMat = new THREE.MeshStandardMaterial({
    color: 0xff6238,
    emissive: 0xff4518,
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });

  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / rimSegs) * Math.PI * 2 - Math.PI;
    const aMid = a0 + Math.PI / rimSegs;
    const inGap = isInRimGap(arena, aMid);
    const arcLen = (Math.PI * 2 * (R + 0.28)) / rimSegs;
    if (!inGap) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, arcLen * 1.06), rimMat);
      seg.position.set(Math.cos(aMid) * (R + 0.28), rimY, Math.sin(aMid) * (R + 0.28));
      seg.rotation.y = -aMid;
      seg.castShadow = true;
      seg.receiveShadow = true;
      root.add(seg);
    } else {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, arcLen * 0.85), gapWarnMat);
      marker.position.set(Math.cos(aMid) * (R + 0.08), rimY - 0.2, Math.sin(aMid) * (R + 0.08));
      marker.rotation.y = -aMid;
      root.add(marker);
    }
  }

  const postMat = new THREE.MeshStandardMaterial({ color: 0xf2c65e, roughness: 0.26, metalness: 0.84 });
  for (const gap of arena.rimGaps) {
    for (const side of [-1, 1]) {
      const ang = gap.angle + side * (gap.halfWidth + 0.04);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.94, 10), postMat);
      post.position.set(Math.cos(ang) * (R + 0.34), rimY + 0.22, Math.sin(ang) * (R + 0.34));
      post.castShadow = true;
      root.add(post);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), gapWarnMat);
      orb.position.set(Math.cos(ang) * (R + 0.34), rimY + 0.74, Math.sin(ang) * (R + 0.34));
      root.add(orb);
    }
  }

  // 4. Handcrafted Miniature Scenery & Interactive Hazards for All 7 Arenas!
  if (arena.hazard === 'coasters') {
    // Warm cream marble kopitiam tabletop beneath the teak bowl!
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 9.5, R + 9.8, 0.9, 48),
      new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.35, metalness: 0.05 })
    );
    table.position.y = -2.9;
    table.receiveShadow = true;
    root.add(table);
    const tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(R + 9.6, 0.36, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0x6b3b1e, roughness: 0.45 })
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = -2.45;
    root.add(tableRim);

    const padCoords = [
      [-3.5, -2.2],
      [3.5, 2.2],
    ];
    for (const [x, z] of padCoords) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.55, 0.12, 28),
        new THREE.MeshStandardMaterial({
          color: 0xe8b548,
          emissive: 0xffa824,
          emissiveIntensity: 0.35,
          roughness: 0.28,
          metalness: 0.72,
        })
      );
      m.position.set(x, bowlHeightAt(arena, x, z) + 0.05, z);
      root.add(m);
      coasterMeshes.push(m);
    }

    // Classic green-striped Singapore Kopi cup & saucer + condensed milk tin!
    const cupGroup = new THREE.Group();
    cupGroup.position.set(-11.8, -2.35, -9.2);
    const porcMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.2 });
    const greenStripe = new THREE.MeshStandardMaterial({ color: 0x2d7a4d, roughness: 0.35 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 0.38, 24), porcMat);
    cupGroup.add(saucer);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.5, 2.8, 24), porcMat);
    cup.position.y = 1.55;
    cupGroup.add(cup);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.94, 0.12, 8, 24), greenStripe);
    band.rotation.x = Math.PI / 2;
    band.position.y = 2.1;
    cupGroup.add(band);
    const kopi = new THREE.Mesh(
      new THREE.CircleGeometry(1.98, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b1f0f, roughness: 0.1 })
    );
    kopi.rotation.x = -Math.PI / 2;
    kopi.position.y = 2.86;
    cupGroup.add(kopi);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.22, 8, 16, Math.PI), porcMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(2.1, 1.65, 0);
    cupGroup.add(handle);
    root.add(cupGroup);

    // Vintage red-and-cream sweetened condensed milk tin on the right!
    const tinGroup = new THREE.Group();
    tinGroup.position.set(11.6, -1.0, -8.8);
    const tinBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 3.0, 24),
      new THREE.MeshStandardMaterial({ color: 0xc93b32, roughness: 0.38, metalness: 0.35 })
    );
    tinGroup.add(tinBody);
    const tinBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.53, 1.53, 1.15, 24),
      new THREE.MeshStandardMaterial({ color: 0xf7ecd2, roughness: 0.4 })
    );
    tinGroup.add(tinBand);
    const tinLid = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.18, 24),
      new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.25, metalness: 0.85 })
    );
    tinLid.position.y = 1.52;
    tinGroup.add(tinLid);
    root.add(tinGroup);

    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.48 + i * 0.16, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xfff4e0, transparent: true, opacity: 0.24 })
      );
      puff.position.set(-11.8 + (i - 1) * 0.5, 1.5 + i * 1.1, -9.2);
      root.add(puff);
      animatedProps.push({ obj: puff, kind: 'steam', phase: i * 1.8, speed: 0.9 });
    }
    addHangingLanterns(root, animatedProps, R + 4.4, 5, 0xff9b42);
  } else if (arena.hazard === 'whirlpool') {
    // Carved octagonal Peranakan rosewood lacquer tray beneath the blue-willow saucer!
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 5.8, R + 5.0, 0.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x521d1b, roughness: 0.32, metalness: 0.15 })
    );
    tray.position.y = -2.75;
    root.add(tray);
    const trayTrim = new THREE.Mesh(
      new THREE.TorusGeometry(R + 5.75, 0.24, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe6b856, roughness: 0.28, metalness: 0.78 })
    );
    trayTrim.rotation.x = Math.PI / 2;
    trayTrim.position.y = -2.35;
    root.add(trayTrim);

    // Floating carved hibiscus blossoms & cobalt tea bowls
    const petalColors = [0xff6b7a, 0xff9eb0, 0xf7c96e, 0x56c9be];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dist = R + 3.2 + (i % 2) * 1.5;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.68, 0),
        new THREE.MeshStandardMaterial({ color: petalColors[i % petalColors.length], roughness: 0.4 })
      );
      fl.scale.set(1.4, 0.36, 1.15);
      fl.position.set(Math.cos(a) * dist, 1.5 + (i % 3) * 0.75, Math.sin(a) * dist);
      root.add(fl);
      animatedProps.push({ obj: fl, kind: 'float', phase: i * 0.9, speed: 1.25 });
    }
    addHangingLanterns(root, animatedProps, R + 4.2, 6, 0x70d8eb);
  } else if (arena.hazard === 'monsoon') {
    // Silver puddles on the wet slate floor
    const pudCoords = [
      [-3.2, -2.6, 1.85],
      [3.4, 2.1, 1.95],
      [0.4, -3.8, 1.65],
    ];
    for (const [x, z, pr] of pudCoords) {
      const pud = new THREE.Mesh(
        new THREE.CircleGeometry(pr, 24),
        new THREE.MeshStandardMaterial({
          color: 0x62d6d8,
          emissive: 0x1b6375,
          emissiveIntensity: 0.45,
          roughness: 0.06,
          metalness: 0.7,
          transparent: true,
          opacity: 0.76,
        })
      );
      pud.rotation.x = -Math.PI / 2;
      pud.position.set(x, bowlHeightAt(arena, x, z) + 0.07, z);
      root.add(pud);
    }
    // Weathered kampong wooden verandah deck + zinc eaves in rear
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.7, 34),
      new THREE.MeshStandardMaterial({ color: 0x2a3338, roughness: 0.65 })
    );
    deck.position.y = -3.0;
    root.add(deck);
    const eaveMat = new THREE.MeshStandardMaterial({ color: 0x4b636e, roughness: 0.4, metalness: 0.52 });
    const eave = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 5.5), eaveMat);
    eave.position.set(0, 7.6, -13.5);
    eave.rotation.x = 0.25;
    root.add(eave);
    addHangingLanterns(root, animatedProps, R + 3.2, 6, 0xffa63d);
  } else if (arena.hazard === 'astrolabe') {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf2c65e,
      roughness: 0.24,
      metalness: 0.86,
      emissive: 0x5c3e0a,
      emissiveIntensity: 0.28,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 2.5 + i * 1.45, 0.16, 10, 64), brassMat);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.34;
      ring.rotation.y = i * 0.7;
      ring.position.y = 0.8;
      root.add(ring);
      animatedProps.push({ obj: ring, kind: 'ring', phase: i * 1.1, speed: 0.3 + i * 0.12 });
    }
    // Orbiting miniature celestial brass planetoids!
    const orbColors = [0xffd257, 0x8d80ff, 0x5ad4e6, 0xff8a5c];
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.55 + (i % 2) * 0.22, 16, 14),
        new THREE.MeshStandardMaterial({
          color: orbColors[i],
          emissive: orbColors[i],
          emissiveIntensity: 0.35,
          roughness: 0.28,
          metalness: 0.65,
        })
      );
      sphere.position.set(R + 3.8 + i * 0.9, 1.8 + (i % 2) * 1.6, 0);
      pivot.add(sphere);
      pivot.rotation.y = (i * Math.PI) / 2;
      root.add(pivot);
      animatedProps.push({ obj: pivot, kind: 'orbit', phase: i, speed: 0.22 + i * 0.08 });
    }
  } else if (arena.hazard === 'kiln') {
    // Four glowing kiln ember vents + rising flickering flame cones!
    const r = 4.4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = bowlHeightAt(arena, x, z);
      const vent = new THREE.Mesh(
        new THREE.CylinderGeometry(1.38, 1.48, 0.12, 24),
        new THREE.MeshStandardMaterial({
          color: 0x45170e,
          emissive: 0xff5a18,
          emissiveIntensity: 0.15,
          roughness: 0.4,
        })
      );
      vent.position.set(x, y + 0.06, z);
      root.add(vent);
      kilnVentMeshes.push(vent);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 2.2, 10),
        new THREE.MeshBasicMaterial({ color: 0xff8c2b, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      flame.position.set(x, y + 1.15, z);
      root.add(flame);
      kilnFlameMeshes.push(flame);
    }
    // Curved Dragon Kiln brick archway framing the rear hearth!
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x7a2f1d, roughness: 0.72 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 1.35, 10, 32, Math.PI), brickMat);
    arch.position.set(0, -1.2, -11.5);
    root.add(arch);
    const clayMat = new THREE.MeshStandardMaterial({ color: 0xb04e2a, roughness: 0.52 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 1.9, 14), clayMat);
      jar.position.set(Math.cos(a) * (R + 2.9), 1.4, Math.sin(a) * (R + 2.9));
      root.add(jar);
    }
  } else if (arena.hazard === 'voiddeck') {
    const r = 5.4;
    const stoolTopMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.32 });
    const stoolBodyMat = new THREE.MeshStandardMaterial({ color: 0x2f8a73, roughness: 0.42 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.78, 0.95, 16), stoolBodyMat.clone());
      stool.position.set(x, bowlHeightAt(arena, x, z) + 0.45, z);
      stool.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 16), stoolTopMat);
      cap.position.y = 0.48;
      stool.add(cap);
      root.add(stool);
      bumperMeshes.push(stool);
    }
    // Iconic Singapore HDB void-deck pillars + warm glowing distant apartment window blocks!
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.68 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd785 });
    for (const [px, pz] of [
      [-13.5, -10.5],
      [13.5, -10.5],
      [-15.5, 4.5],
      [15.5, 4.5],
    ]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12.5, 1.8), pillarMat);
      col.position.set(px, 3.2, pz);
      root.add(col);
    }
    for (let b = 0; b < 4; b++) {
      const blk = new THREE.Group();
      blk.position.set(-16 + b * 10.6, 5.5, -20);
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 14, 4),
        new THREE.MeshStandardMaterial({ color: 0x2a223d, roughness: 0.8 })
      );
      blk.add(tower);
      for (let row = 0; row < 4; row++) {
        for (let c = 0; c < 3; c++) {
          if ((b + row + c) % 2 === 0) {
            const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), winMat);
            win.position.set(-1.8 + c * 1.8, -3.5 + row * 2.5, 2.05);
            blk.add(win);
          }
        }
      }
      root.add(blk);
    }
    addHangingLanterns(root, animatedProps, R + 3.0, 8, 0xff5a4a);
  } else {
    // Arena 7: Grandmaster Keng's Floating Bronze Gong!
    // Moonlit sea of drifting clouds below the gong + 4 temple pillars + carved archways + crescent moon + Phase II beams!
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8c1f1a, roughness: 0.36 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf54, roughness: 0.24, metalness: 0.86 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa2b });

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const d = R + 3.5;
      const pGroup = new THREE.Group();
      pGroup.position.set(Math.cos(a) * d, -1.5, Math.sin(a) * d);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 6.6, 14), pillarMat);
      col.position.y = 2.8;
      pGroup.add(col);
      const ringCap = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 8, 16), goldMat);
      ringCap.rotation.x = Math.PI / 2;
      ringCap.position.y = 5.4;
      pGroup.add(ringCap);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.6, 0.72, 14), goldMat);
      bowl.position.y = 6.2;
      pGroup.add(bowl);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), flameMat);
      flame.scale.set(0.85, 1.5, 0.85);
      flame.position.y = 7.0;
      pGroup.add(flame);
      animatedProps.push({ obj: flame, kind: 'float', phase: i * 1.4, speed: 3.2 });

      // Phase II Imperial Golden Resonance Beam (flares skyward when Grandmaster Keng awakens!)
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.75, 18, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffd766,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = 14.5;
      pGroup.add(beam);
      phase2Beams.push(beam);
      root.add(pGroup);
    }

    // Moonlit drifting cloud puffs floating softly below the gong!
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c4a,
      emissive: 0x45283a,
      emissiveIntensity: 0.35,
      roughness: 0.9,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = R + 2.5 + (i % 3) * 3.5;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.4 + (i % 3) * 0.9, 12, 10), cloudMat);
      puff.scale.set(1.8, 0.45, 1.3);
      puff.position.set(Math.cos(a) * dist, -4.4 - (i % 2) * 1.1, Math.sin(a) * dist);
      root.add(puff);
      animatedProps.push({ obj: puff, kind: 'cloud', phase: i * 0.7, speed: 0.45 });
    }

    // Glowing golden moon in the twilight sky behind the gong
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 20, 18),
      new THREE.MeshBasicMaterial({ color: 0xffe6a6 })
    );
    moon.position.set(-14, 15.5, -28);
    root.add(moon);

    addHangingLanterns(root, animatedProps, R + 4.2, 8, 0xffb83b);
  }

  return { root, bowlMat, animatedProps, coasterMeshes, kilnVentMeshes, kilnFlameMeshes, bumperMeshes, phase2Beams };
}

function addHangingLanterns(
  root: THREE.Group,
  animatedProps: ArenaRig['animatedProps'],
  dist: number,
  count: number,
  colorHex: number
) {
  const lanternMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.5, metalness: 0.4 });
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.35;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * dist, 4.4 + (i % 2) * 1.2, Math.sin(a) * dist);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), lanternMat);
    body.scale.set(1.0, 1.24, 1.0);
    g.add(body);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 10), capMat);
    capT.position.y = 0.68;
    g.add(capT);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.12, 10), capMat);
    capB.position.y = -0.68;
    g.add(capB);
    root.add(g);
    animatedProps.push({ obj: g, kind: 'lantern', phase: i * 1.3, speed: 1.4 });
  }
}
