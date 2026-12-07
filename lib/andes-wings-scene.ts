/**
 * Game 128 · Andes Wings: Skyline Gliders — Three.js 3D Open-Sky Renderer
 * Custom GLSL Sky Dome with sun halo & live Northern Lights Aurora shader,
 * continuous analytic heightfield Andean terrain (zero clipping!), valley water,
 * drifting sea of clouds, grounded pine/sakura trees, stone arches / torii / windmills,
 * swirling updraft thermals, luminous Sky Rings, Golden Rosehips, and articulated
 * 3D Dora & Enzo Chinchilla Gliders (active pilot + live AI Wingman!).
 */

import * as THREE from 'three';
import {
  LANDING_PAD_RADIUS,
  WATER_LEVEL,
  WORLD_HALF_EXTENT,
  getCompiledWorld,
  getTerrainHeight,
  getWingStyleDef,
  type AndesWingsState,
  type CompiledWorld,
  type PilotId,
  type WingStyleId,
  type WorldId,
} from './andes-wings-game';

const SKY_VS = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FS = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uAurora;
  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.15, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.04, 0.28, h));
    col = mix(col, uTop, smoothstep(0.22, 0.85, h));

    // Warm horizon atmospheric haze band
    float band = exp(-abs(d.y - 0.01) * 10.5);
    col += uHorizon * 0.24 * band;

    // Glowing Sun / Moon disc & corona
    float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunAmt, 24.0) * 0.65;
    col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * 1.45;

    // Live animated Northern Lights Aurora curtains (Starlight Aurora Peak)
    if (uAurora > 0.5 && d.y > 0.04) {
      float wave1 = sin(d.x * 5.2 + uTime * 0.45 + sin(d.z * 3.1 - uTime * 0.3));
      float wave2 = cos(d.z * 4.4 - uTime * 0.38 + sin(d.x * 2.8 + uTime * 0.25));
      float ribbon = exp(-abs(d.y - 0.34 - wave1 * 0.1) * 10.5);
      float ribbon2 = exp(-abs(d.y - 0.52 - wave2 * 0.09) * 13.0);
      float shimmer = 0.65 + 0.35 * sin(d.x * 18.0 + d.z * 14.0 - uTime * 1.8);
      vec3 auroraA = vec3(0.18, 0.96, 0.72) * ribbon * shimmer;
      vec3 auroraB = vec3(0.62, 0.36, 0.98) * ribbon2 * (1.2 - shimmer * 0.4);
      col += (auroraA + auroraB) * smoothstep(0.04, 0.22, d.y) * 0.85;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface ChinchillaGliderRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  scarfSegments: THREE.Mesh[];
  tailGroup: THREE.Group;
  propeller: THREE.Group | null;
  wingMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  scarfMat: THREE.MeshStandardMaterial;
  boostGlow: THREE.Mesh;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
}

interface ThermalVisual {
  group: THREE.Group;
  rings: THREE.Mesh[];
  baseY: number;
  height: number;
}

function seededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) m.dispose();
      } else {
        mesh.material.dispose();
      }
    }
  });
}

/**
 * Builds an expressive, articulated 3D Chinchilla Glider rig (Dora or Enzo)
 * with hinged velvety ears, aviator goggles, delta silk wings that fold on dives,
 * fluttering 5-segment silk scarf, fluffy curled tail, and optional spinning brass prop.
 */
function buildChinchillaGlider(
  pilot: PilotId,
  styleId: WingStyleId,
): ChinchillaGliderRig {
  const isDora = pilot === 'dora';
  const style = getWingStyleDef(styleId);

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: isDora ? 0xfbf5ec : 0x6c7282,
    roughness: 0.78,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: isDora ? 0xfffdf9 : 0xdbe0ea,
    roughness: 0.82,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: isDora ? 0xf6a5b9 : 0xb395a6,
    roughness: 0.7,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf5c85c,
    roughness: 0.32,
    metalness: 0.75,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: isDora ? 0x38bdf8 : 0xfacc15,
    emissive: isDora ? 0x0284c7 : 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.6,
  });

  // Wing & scarf materials use pilot signature palette or equipped WingStyle
  const wingMat = new THREE.MeshStandardMaterial({
    color: isDora ? style.wingMain : 0x2563eb,
    roughness: 0.42,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isDora ? style.wingTrim : 0x38bdf8,
    emissive: isDora ? style.wingTrim : 0x38bdf8,
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: isDora ? style.scarfColor : 0x22d3ee,
    roughness: 0.55,
  });

  // 1. Streamlined plush chinchilla body (local +Z is forward!)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), furMat);
  torso.scale.set(0.95, 0.78, 1.55);
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 10),
    bellyMat,
  );
  belly.scale.set(0.85, 0.52, 1.32);
  belly.position.set(0, -0.22, 0.08);
  bodyGroup.add(belly);

  // Cute tucked gliding paws
  for (const sx of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bellyMat);
    paw.scale.set(0.9, 0.7, 1.3);
    paw.position.set(sx * 0.42, -0.32, 0.65);
    bodyGroup.add(paw);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bellyMat);
    foot.scale.set(0.85, 0.65, 1.45);
    foot.position.set(sx * 0.34, -0.26, -0.82);
    bodyGroup.add(foot);
  }

  // 2. Expressive Chinchilla Head + Rosy Muzzle + Glossy Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.28, 1.05);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 14), furMat);
  head.scale.set(1.06, 0.94, 1.04);
  headGroup.add(head);

  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 10, 8),
    bellyMat,
  );
  muzzle.position.set(0, -0.1, 0.42);
  muzzle.scale.set(1.25, 0.82, 0.75);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    earInnerMat,
  );
  nose.position.set(0, -0.02, 0.6);
  headGroup.add(nose);

  // Big adorable hinged round chinchilla ears (sweep back with airspeed!)
  const makeEar = (sx: number): THREE.Group => {
    const eg = new THREE.Group();
    eg.position.set(sx * 0.42, 0.36, -0.05);
    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      furMat,
    );
    outer.scale.set(0.88, 1.15, 0.32);
    outer.position.set(sx * 0.08, 0.14, 0);
    outer.rotation.z = -sx * 0.36;
    outer.rotation.y = sx * 0.25;
    eg.add(outer);

    const inner = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 10, 8),
      earInnerMat,
    );
    inner.scale.set(0.82, 1.05, 0.22);
    inner.position.set(sx * 0.08, 0.14, 0.05);
    inner.rotation.z = -sx * 0.36;
    inner.rotation.y = sx * 0.25;
    eg.add(inner);
    return eg;
  };
  const leftEar = makeEar(1);
  const rightEar = makeEar(-1);
  headGroup.add(leftEar, rightEar);

  // Eyes & Brass Aviator Goggles perched on forehead!
  const goggleStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.045, 6, 18),
    brassMat,
  );
  goggleStrap.rotation.x = Math.PI * 0.5;
  goggleStrap.position.set(0, 0.22, -0.02);
  headGroup.add(goggleStrap);

  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
    eye.position.set(sx * 0.24, 0.04, 0.46);
    headGroup.add(eye);

    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.036, 8, 14),
      brassMat,
    );
    frame.position.set(sx * 0.21, 0.26, 0.44);
    frame.rotation.y = sx * 0.24;
    frame.rotation.x = -0.22;
    headGroup.add(frame);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12),
      lensMat,
    );
    lens.rotation.x = Math.PI / 2 - 0.22;
    lens.rotation.z = -sx * 0.24;
    lens.position.set(sx * 0.21, 0.26, 0.45);
    headGroup.add(lens);
  }

  // 3. Articulated Left & Right Silk Delta Glider Wings!
  const buildWingSide = (sx: number): THREE.Group => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.5, 0.18, 0.28);

    // Sculpted wing silhouette using Extrude-free custom BufferGeometry (super crisp & lightweight!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.45);
    wingShape.quadraticCurveTo(sx * 1.45, 0.55, sx * 2.65, -0.15);
    wingShape.quadraticCurveTo(sx * 2.25, -0.92, sx * 1.15, -1.02);
    wingShape.quadraticCurveTo(sx * 0.45, -1.12, 0, -0.95);
    wingShape.closePath();

    const wingGeo = new THREE.ShapeGeometry(wingShape, 12);
    wingGeo.rotateX(Math.PI / 2);
    const fabric = new THREE.Mesh(wingGeo, wingMat);
    piv.add(fabric);

    // Leading-edge brass/gold glider spar & glowing wingtip feather accent
    const spar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.035, 2.75, 8),
      brassMat,
    );
    spar.rotation.z = Math.PI / 2;
    spar.rotation.y = sx * 0.22;
    spar.position.set(sx * 1.32, 0.03, 0.15);
    piv.add(spar);

    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.06, 0.22),
      trimMat,
    );
    tip.position.set(sx * 2.45, 0.02, -0.16);
    tip.rotation.y = sx * 0.28;
    piv.add(tip);

    return piv;
  };

  const leftWingPivot = buildWingSide(1);
  const rightWingPivot = buildWingSide(-1);
  bodyGroup.add(leftWingPivot, rightWingPivot);

  // 4. Fluffy Curled Chinchilla Tail streaming behind!
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.05, -1.02);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      new THREE.SphereGeometry(0.26 - i * 0.025, 10, 8),
      i === 3 ? bellyMat : furMat,
    );
    seg.scale.set(0.85, 0.95, 1.35);
    seg.position.set(0, i * 0.14, -i * 0.34);
    tailGroup.add(seg);
  }
  bodyGroup.add(tailGroup);

  // 5. Multi-Segment Fluttering Silk Aviator Scarf!
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.11, 8, 16),
    scarfMat,
  );
  collar.rotation.x = Math.PI * 0.45;
  collar.position.set(0, 0.14, 0.65);
  bodyGroup.add(collar);

  const scarfSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 - i * 0.025, 0.055, 0.44),
      scarfMat,
    );
    seg.position.set(0.18, 0.24 + i * 0.03, 0.32 - i * 0.42);
    bodyGroup.add(seg);
    scarfSegments.push(seg);
  }

  // 6. Optional Spinning Brass Tailwind Pack for Enzo!
  let propeller: THREE.Group | null = null;
  if (!isDora) {
    const pack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.46, 10),
      brassMat,
    );
    pack.rotation.x = Math.PI / 2;
    pack.position.set(0, 0.46, -0.25);
    bodyGroup.add(pack);

    propeller = new THREE.Group();
    propeller.position.set(0, 0.46, -0.52);
    for (let k = 0; k < 2; k++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.1, 0.03),
        trimMat,
      );
      blade.rotation.z = (k * Math.PI) / 2;
      propeller.add(blade);
    }
    bodyGroup.add(propeller);
  }

  // 7. Jet-Puff Golden Boost Aura Cone
  const boostGeo = new THREE.ConeGeometry(0.72, 2.8, 12, 1, true);
  boostGeo.rotateX(-Math.PI / 2);
  boostGeo.translate(0, 0, -1.5);
  const boostMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const boostGlow = new THREE.Mesh(boostGeo, boostMat);
  boostGlow.position.set(0, 0.08, -0.6);
  boostGlow.visible = false;
  bodyGroup.add(boostGlow);

  return {
    root,
    bodyGroup,
    leftWingPivot,
    rightWingPivot,
    leftEar,
    rightEar,
    scarfSegments,
    tailGroup,
    propeller,
    wingMat,
    trimMat,
    scarfMat,
    boostGlow,
  };
}

/**
 * Builds the continuous vertex-colored 3D Andean heightfield terrain mesh
 * matching `getTerrainHeight(worldId, x, z)` 1-to-1!
 */
function buildTerrainAndWater(world: CompiledWorld): THREE.Group {
  const group = new THREE.Group();
  const pal = world.def.palette;
  const worldId = world.def.id;

  const size = WORLD_HALF_EXTENT * 2 + 120;
  const segs = 112;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cGrassLow = new THREE.Color(pal.grassLow);
  const cGrassMid = new THREE.Color(pal.grassMid);
  const cRock = new THREE.Color(pal.rockColor);
  const cSnow = new THREE.Color(pal.snowColor);
  const cSand = new THREE.Color(0xd6c096);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(worldId, x, z);
    pos.setY(i, y);

    // Estimate local slope via finite differences for crisp cliff rock shading!
    const hx = getTerrainHeight(worldId, x + 4, z);
    const hz = getTerrainHeight(worldId, x, z + 4);
    const slope = Math.hypot(hx - y, hz - y) / 4;

    if (y < WATER_LEVEL + 3.2) {
      tmp.copy(cSand);
    } else if (y > 96) {
      const snowT = Math.min(1, (y - 96) / 28);
      tmp.copy(cRock).lerp(cSnow, snowT);
    } else if (slope > 0.42) {
      const rockT = Math.min(1, (slope - 0.42) / 0.35);
      tmp.copy(cGrassMid).lerp(cRock, rockT);
    } else {
      const grassT = Math.min(1, Math.max(0, (y - 16) / 60));
      tmp.copy(cGrassLow).lerp(cGrassMid, grassT);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  group.add(new THREE.Mesh(geo, terrainMat));

  // Shimmering Andean Valley Lake Plane
  const waterGeo = new THREE.PlaneGeometry(size * 1.4, size * 1.4);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: pal.waterColor,
    roughness: 0.22,
    metalness: 0.45,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  group.add(waterMesh);

  // Soft Drifting Low-Poly Alpine Cloud Deck
  const cloudCount = 58;
  const cloudGeo = new THREE.DodecahedronGeometry(1, 0);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: pal.cloudColor,
    roughness: 0.95,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
  });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const rand = seededRng(world.def.seed + 505);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < cloudCount; i++) {
    const cx = (rand() - 0.5) * 1120;
    const cz = (rand() - 0.5) * 1120;
    const groundY = getTerrainHeight(worldId, cx, cz);
    const cy = Math.max(groundY + 55, 118 + rand() * 75);
    const sx = 24 + rand() * 34;
    const sy = 7 + rand() * 9;
    const sz = 16 + rand() * 24;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  group.add(clouds);

  return group;
}

/**
 * Builds grounded Launch Dock, Summit Sanctuary Landing Pad, Stone Sky-Arches / Torii Gates,
 * 520 grounded pine/sakura trees, Floating Lanterns, and rotating Windmills!
 */
function buildLandmarksAndProps(world: CompiledWorld): {
  group: THREE.Group;
  windmillBlades: THREE.Object3D[];
  lanternMesh: THREE.InstancedMesh | null;
  lanternData: Array<{ x: number; y: number; z: number; phase: number }>;
  sanctuaryBeacon: THREE.Mesh;
} {
  const group = new THREE.Group();
  const pal = world.def.palette;
  const worldId = world.def.id;
  const rand = seededRng(world.def.seed + 888);
  const dummy = new THREE.Object3D();
  const windmillBlades: THREE.Object3D[] = [];

  // 1. Wooden Cloudspire Launch Dock perched on the launch cliff
  const dockGroup = new THREE.Group();
  const launchGround = getTerrainHeight(worldId, 0, -340);
  dockGroup.position.set(0, launchGround, -340);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    roughness: 0.85,
  });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 24), woodMat);
  deck.position.set(0, 1.2, 6);
  dockGroup.add(deck);

  for (const sx of [-6.8, 6.8]) {
    for (const sz of [-4, 15]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 14, 0.9), woodMat);
      post.position.set(sx, -2.5, sz);
      dockGroup.add(post);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 8, 8),
        lanternMat,
      );
      lamp.position.set(sx, 4.8, sz);
      dockGroup.add(lamp);
    }
  }
  group.add(dockGroup);

  // 2. Glowing Summit Sanctuary Landing Pad (bullseye platform!)
  const padGroup = new THREE.Group();
  padGroup.position.set(
    world.sanctuaryPos.x,
    world.sanctuaryPos.y,
    world.sanctuaryPos.z,
  );
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.78,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.32,
    metalness: 0.65,
  });

  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(
      LANDING_PAD_RADIUS,
      LANDING_PAD_RADIUS + 4,
      8,
      24,
    ),
    stoneMat,
  );
  padBase.position.y = -3.2;
  padGroup.add(padBase);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(
      LANDING_PAD_RADIUS - 3.2,
      LANDING_PAD_RADIUS - 0.6,
      32,
    ),
    goldMat,
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.95;
  padGroup.add(outerRing);

  const bullseye = new THREE.Mesh(
    new THREE.CircleGeometry(9.5, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.75,
    }),
  );
  bullseye.rotation.x = -Math.PI / 2;
  bullseye.position.y = 1.0;
  padGroup.add(bullseye);

  // Ring of 8 warm sanctuary lanterns around pad edge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lx = Math.cos(a) * (LANDING_PAD_RADIUS - 1.5);
    const lz = Math.sin(a) * (LANDING_PAD_RADIUS - 1.5);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 5.2, 6),
      woodMat,
    );
    pillar.position.set(lx, 2.8, lz);
    padGroup.add(pillar);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 8, 8),
      lanternMat,
    );
    orb.position.set(lx, 5.9, lz);
    padGroup.add(orb);
  }

  // Tall translucent golden sky-beacon column rising from Summit Sanctuary!
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sanctuaryBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 11.5, 220, 16, 1, true),
    beaconMat,
  );
  sanctuaryBeacon.position.y = 110;
  padGroup.add(sanctuaryBeacon);
  group.add(padGroup);

  // 3. Monumental Grounded Sky-Arches (Inca Stone / Crimson Torii / Crystal / Brass!)
  const archMat = new THREE.MeshStandardMaterial({
    color: pal.archColor,
    roughness: 0.65,
    metalness: pal.hasWindmills ? 0.55 : 0.15,
  });
  const archTrimMat = new THREE.MeshStandardMaterial({
    color: pal.archAccent,
    emissive: pal.archAccent,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  for (const ar of world.arches) {
    const ag = new THREE.Group();
    ag.position.set(ar.x, ar.baseY, ar.z);
    ag.rotation.y = ar.yaw;

    const halfSpan = ar.span * 0.5;
    const pillarH = ar.height + 16;
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, pillarH, 5.2),
        archMat,
      );
      p.position.set(sx * halfSpan, ar.height * 0.5 - 6, 0);
      ag.add(p);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 2.2, 6.8),
        archTrimMat,
      );
      cap.position.set(sx * halfSpan, ar.height + 1.5, 0);
      ag.add(cap);
    }

    // Main overhead lintel beam (sweeping Torii-style overhang!)
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(ar.span + 14, 4.4, 6.2),
      archMat,
    );
    beam.position.set(0, ar.height + 4.2, 0);
    ag.add(beam);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(ar.span + 16, 1.4, 6.8),
      archTrimMat,
    );
    trim.position.set(0, ar.height + 6.8, 0);
    ag.add(trim);

    group.add(ag);
  }

  // 4. Grounded Instanced Alpine Pines / Sakura Blossom Trees (520 trees, zero floating!)
  const maxTrees = 520;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.72, 6.5, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3322,
    roughness: 0.9,
  });
  const crownGeo = pal.hasPetals
    ? new THREE.DodecahedronGeometry(4.4, 0)
    : new THREE.ConeGeometry(4.2, 13.5, 6);
  const crownMat = new THREE.MeshStandardMaterial({
    color: pal.treeColor,
    roughness: 0.86,
    flatShading: true,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, maxTrees);

  let ti = 0;
  for (let attempt = 0; attempt < 2200 && ti < maxTrees; attempt++) {
    const tx = (rand() - 0.5) * 960;
    const tz = (rand() - 0.5) * 960;
    const ty = getTerrainHeight(worldId, tx, tz);
    if (ty < WATER_LEVEL + 4.5 || ty > 95) continue;

    // Skip sheer cliffs
    const slope =
      Math.hypot(
        getTerrainHeight(worldId, tx + 4, tz) - ty,
        getTerrainHeight(worldId, tx, tz + 4) - ty,
      ) / 4;
    if (slope > 0.52) continue;

    // Keep clear of Launch Dock, Summit Sanctuary, Arches, and Thermals
    if (Math.hypot(tx, tz + 340) < 34) continue;
    if (
      Math.hypot(tx - world.sanctuaryPos.x, tz - world.sanctuaryPos.z) <
      LANDING_PAD_RADIUS + 14
    ) {
      continue;
    }
    let blocked = false;
    for (const ar of world.arches) {
      if (Math.hypot(tx - ar.x, tz - ar.z) < ar.span * 0.65) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (const th of world.thermals) {
      if (Math.hypot(tx - th.x, tz - th.z) < th.radius + 6) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const sc = 0.72 + rand() * 0.95;
    const rotY = rand() * Math.PI * 2;
    dummy.position.set(tx, ty + 2.1 * sc, tz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti, dummy.matrix);

    dummy.position.set(tx, ty + (pal.hasPetals ? 6.8 : 9.4) * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(ti, dummy.matrix);
    ti++;
  }
  trunks.count = ti;
  crowns.count = ti;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);

  // 5. Floating Sky Lanterns (Sakura Canyon & Aurora Peak)
  let lanternMesh: THREE.InstancedMesh | null = null;
  const lanternData: Array<{ x: number; y: number; z: number; phase: number }> =
    [];
  if (pal.hasLanterns) {
    const lCount = 65;
    const lGeo = new THREE.CylinderGeometry(1.1, 0.85, 2.2, 6);
    const lMat = new THREE.MeshBasicMaterial({
      color: pal.hasAurora ? 0x5eead4 : 0xffb74d,
    });
    lanternMesh = new THREE.InstancedMesh(lGeo, lMat, lCount);
    for (let i = 0; i < lCount; i++) {
      const lx = (rand() - 0.5) * 680;
      const lz = (rand() - 0.5) * 760;
      const ground = getTerrainHeight(worldId, lx, lz);
      const ly = Math.max(ground + 22, 42 + rand() * 95);
      lanternData.push({ x: lx, y: ly, z: lz, phase: rand() * Math.PI * 2 });
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lanternMesh.setMatrixAt(i, dummy.matrix);
    }
    lanternMesh.instanceMatrix.needsUpdate = true;
    group.add(lanternMesh);
  }

  // 6. Turning Andean Brass Windmills (Emerald Mist Archipelago!)
  if (pal.hasWindmills) {
    const wmCoords: Array<[number, number]> = [
      [-125, -170],
      [135, -35],
      [-130, 120],
      [115, 235],
    ];
    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    for (const [wx, wz] of wmCoords) {
      const wy = getTerrainHeight(worldId, wx, wz);
      const wm = new THREE.Group();
      wm.position.set(wx, wy - 3, wz);
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 6.4, 34, 8),
        archMat,
      );
      tower.position.y = 17;
      wm.add(tower);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(5.2, 8.5, 8),
        archTrimMat,
      );
      roof.position.y = 37;
      wm.add(roof);

      const hub = new THREE.Group();
      hub.position.set(0, 31, 4.8);
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.z = (b * Math.PI) / 2;
        const spar = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 19, 0.5),
          woodMat,
        );
        spar.position.y = 9.5;
        arm.add(spar);
        const sail = new THREE.Mesh(
          new THREE.PlaneGeometry(4.4, 15.5),
          sailMat,
        );
        sail.position.set(2.4, 10.5, 0.3);
        arm.add(sail);
        hub.add(arm);
      }
      wm.add(hub);
      wm.rotation.y = Math.atan2(-wx, -wz);
      windmillBlades.push(hub);
      group.add(wm);
    }
  }

  return { group, windmillBlades, lanternMesh, lanternData, sanctuaryBeacon };
}

export class AndesWingsScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uTop: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uAurora: { value: number };
  };
  private stars: THREE.Points;
  private ambientLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private worldGroup: THREE.Group | null = null;
  private currentWorldId: WorldId | null = null;
  private compiledWorld: CompiledWorld;

  private ringMeshes: THREE.Mesh[] = [];
  private ringMatDefault: THREE.MeshStandardMaterial;
  private ringMatActive: THREE.MeshStandardMaterial;
  private ringMatPassed: THREE.MeshStandardMaterial;
  private rosehipMeshes: THREE.Mesh[] = [];
  private thermalVisuals: ThermalVisual[] = [];
  private windmillBlades: THREE.Object3D[] = [];
  private lanternMesh: THREE.InstancedMesh | null = null;
  private lanternData: Array<{
    x: number;
    y: number;
    z: number;
    phase: number;
  }> = [];
  private sanctuaryBeacon: THREE.Mesh | null = null;

  private doraRig: ChinchillaGliderRig;
  private enzoRig: ChinchillaGliderRig;

  private sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;
  private trailAccum = 0;

  private camPos = new THREE.Vector3(0, 110, -355);
  private camLook = new THREE.Vector3(0, 96, -300);
  private camFov = 62;
  private camInit = false;
  private titleOrbit = 0;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialWorldId: WorldId,
    initialStyle: WingStyleId,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.4, 1450);

    // Custom GLSL Sky Dome (Sunrise / Sunset / Animated Northern Lights Aurora!)
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x1e40af) },
      uMid: { value: new THREE.Color(0x38bdf8) },
      uHorizon: { value: new THREE.Color(0xfdba74) },
      uSunColor: { value: new THREE.Color(0xfef08a) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.25, 0.92).normalize() },
      uTime: { value: 0 },
      uAurora: { value: 0 },
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(950, 28, 18),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        vertexShader: SKY_VS,
        fragmentShader: SKY_FS,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.scene.add(this.skyMesh);

    // Crisp Starfield for dusk & aurora skies
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    const rand = seededRng(12899);
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.45;
      const r = 820;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 25;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xe0f2fe,
        size: 3.0,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    this.scene.add(this.stars);

    // Lighting
    this.ambientLight = new THREE.HemisphereLight(0xffedd5, 0x3f6212, 0.95);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4d2, 1.55);
    this.dirLight.position.set(120, 180, 160);
    this.scene.add(this.dirLight);

    // Shared Sky Ring materials
    this.ringMatDefault = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.5,
    });
    this.ringMatActive = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.6,
    });
    this.ringMatPassed = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.35,
      roughness: 0.35,
    });

    // Both Dora & Enzo 3D Chinchilla Gliders live in the sky together!
    this.doraRig = buildChinchillaGlider('dora', initialStyle);
    this.enzoRig = buildChinchillaGlider('enzo', initialStyle);
    this.scene.add(this.doraRig.root, this.enzoRig.root);

    // Pre-allocated Wind / Wingtip / Dust-Poof Spark Pool
    const sparkGeo = new THREE.SphereGeometry(0.32, 6, 6);
    for (let i = 0; i < 110; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.65,
        scale0: 1,
      });
    }

    this.compiledWorld = getCompiledWorld(initialWorldId);
    this.setWorld(initialWorldId);
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setWingStyle(styleId: WingStyleId): void {
    const st = getWingStyleDef(styleId);
    this.doraRig.wingMat.color.setHex(st.wingMain);
    this.doraRig.trimMat.color.setHex(st.wingTrim);
    this.doraRig.trimMat.emissive.setHex(st.wingTrim);
    this.doraRig.scarfMat.color.setHex(st.scarfColor);

    this.enzoRig.wingMat.color.setHex(st.wingMain);
    this.enzoRig.trimMat.color.setHex(st.wingTrim);
    this.enzoRig.trimMat.emissive.setHex(st.wingTrim);
  }

  setWorld(worldId: WorldId): void {
    if (this.currentWorldId === worldId) return;
    this.currentWorldId = worldId;
    this.compiledWorld = getCompiledWorld(worldId);
    const pal = this.compiledWorld.def.palette;

    if (this.worldGroup) {
      this.scene.remove(this.worldGroup);
      disposeObject3D(this.worldGroup);
      this.worldGroup = null;
    }

    this.ringMeshes = [];
    this.rosehipMeshes = [];
    this.thermalVisuals = [];
    this.windmillBlades = [];
    this.lanternMesh = null;
    this.lanternData = [];
    this.sanctuaryBeacon = null;

    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
    this.skyUniforms.uTop.value.setHex(pal.skyTop);
    this.skyUniforms.uMid.value.setHex(pal.skyMid);
    this.skyUniforms.uHorizon.value.setHex(pal.skyHorizon);
    this.skyUniforms.uSunColor.value.setHex(pal.sunColor);
    this.skyUniforms.uAurora.value = pal.hasAurora ? 1.0 : 0.0;

    const sunDir = new THREE.Vector3(
      Math.sin(pal.sunAzimuth) * Math.cos(pal.sunElevation),
      Math.sin(pal.sunElevation),
      Math.cos(pal.sunAzimuth) * Math.cos(pal.sunElevation),
    ).normalize();
    this.skyUniforms.uSunDir.value.copy(sunDir);

    this.stars.visible = pal.hasStars;
    this.ambientLight.color.setHex(pal.ambientColor);
    this.ambientLight.groundColor.setHex(pal.ambientGround);
    this.ambientLight.intensity = pal.ambientIntensity;
    this.dirLight.color.setHex(pal.dirColor);
    this.dirLight.intensity = pal.dirIntensity;
    this.dirLight.position.copy(sunDir).multiplyScalar(220);

    const wg = new THREE.Group();
    wg.add(buildTerrainAndWater(this.compiledWorld));

    const props = buildLandmarksAndProps(this.compiledWorld);
    wg.add(props.group);
    this.windmillBlades = props.windmillBlades;
    this.lanternMesh = props.lanternMesh;
    this.lanternData = props.lanternData;
    this.sanctuaryBeacon = props.sanctuaryBeacon;

    // Luminous Rotating Sky Rings
    const ringGeo = new THREE.TorusGeometry(13.5, 0.88, 12, 32);
    for (const r of this.compiledWorld.rings) {
      const mesh = new THREE.Mesh(ringGeo, this.ringMatDefault);
      mesh.position.set(r.x, r.y, r.z);
      mesh.rotation.y = r.yaw;
      wg.add(mesh);
      this.ringMeshes.push(mesh);
    }

    // Golden Rosehips / Acorn Treat Orbs trailing between rings!
    const rhGeo = new THREE.OctahedronGeometry(1.85, 1);
    const rhMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xf97316,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.45,
    });
    for (const rh of this.compiledWorld.rosehips) {
      const m = new THREE.Mesh(rhGeo, rhMat);
      m.position.set(rh.x, rh.y, rh.z);
      wg.add(m);
      this.rosehipMeshes.push(m);
    }

    // Swirling Updraft Thermal Vortices
    const thRingGeo = new THREE.TorusGeometry(1, 0.08, 6, 20);
    const thMat = new THREE.MeshBasicMaterial({
      color: pal.hasAurora ? 0x5eead4 : 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const th of this.compiledWorld.thermals) {
      const tg = new THREE.Group();
      tg.position.set(th.x, th.baseY, th.z);
      const rings: THREE.Mesh[] = [];
      for (let k = 0; k < 6; k++) {
        const rm = new THREE.Mesh(thRingGeo, thMat);
        rm.rotation.x = Math.PI / 2;
        rm.scale.setScalar(th.radius * (0.65 + (k % 2) * 0.22));
        rm.position.y = (k / 6) * th.height;
        tg.add(rm);
        rings.push(rm);
      }
      wg.add(tg);
      this.thermalVisuals.push({
        group: tg,
        rings,
        baseY: th.baseY,
        height: th.height,
      });
    }

    this.worldGroup = wg;
    this.scene.add(wg);
    this.camInit = false;
  }

  private spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale = 1,
    maxLife = 0.55,
  ): void {
    const p = this.sparkPool[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.scale0 = scale;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scale);
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.85;
    p.mesh.visible = true;
  }

  private animateRig(
    rig: ChinchillaGliderRig,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    wingFold: number,
    flapTimer: number,
    barrelRollProgress: number,
    barrelRollDir: number,
    boostActive: boolean,
    time: number,
    speed: number,
    cheering: boolean,
  ): void {
    rig.root.position.set(x, y, z);
    rig.root.rotation.order = 'YXZ';
    const extraSpin =
      barrelRollProgress > 0
        ? barrelRollDir * barrelRollProgress * Math.PI * 2
        : 0;
    rig.root.rotation.set(-pitch, yaw, roll + extraSpin);

    // Wing sweep-back on dives + joyful flap on boost or cheer!
    const flapWave =
      flapTimer > 0
        ? Math.sin(flapTimer * 28) * 0.42
        : cheering
          ? Math.sin(time * 16) * 0.22
          : Math.sin(time * 3.5) * 0.04;
    const sweepBack = wingFold * 0.58;
    rig.leftWingPivot.rotation.set(0, -sweepBack, flapWave - wingFold * 0.14);
    rig.rightWingPivot.rotation.set(0, sweepBack, -flapWave + wingFold * 0.14);

    // Big velvety chinchilla ears sweep back dynamically with airspeed!
    const earBack = Math.min(0.65, (speed / 65) * 0.58);
    const earFlutter = Math.sin(time * 24) * 0.06;
    rig.leftEar.rotation.x = -earBack + earFlutter;
    rig.rightEar.rotation.x = -earBack - earFlutter;

    // Multi-segment silk scarf billows smoothly in the alpine wind!
    for (let i = 0; i < rig.scarfSegments.length; i++) {
      const seg = rig.scarfSegments[i];
      const wave = Math.sin(time * (12 + speed * 0.14) - i * 0.9);
      seg.position.x = 0.18 + wave * (0.08 + i * 0.055) - roll * i * 0.09;
      seg.position.y = 0.22 + Math.cos(time * 10 - i * 0.8) * (0.04 + i * 0.03);
    }

    // Fluffy tail gently balances roll
    rig.tailGroup.rotation.y = -roll * 0.35 + Math.sin(time * 7) * 0.08;

    // Enzo's tiny brass tailwind propeller spins faster with speed/boost!
    if (rig.propeller) {
      rig.propeller.rotation.z += boostActive ? 0.65 : 0.22 + speed * 0.006;
    }

    // Golden Jet-Puff Boost Cone
    rig.boostGlow.visible = boostActive;
    if (boostActive) {
      const f = 0.85 + Math.sin(time * 54) * 0.2;
      rig.boostGlow.scale.set(f, f, 0.9 + f * 0.45);
    }
  }

  render(state: AndesWingsState, dt: number): void {
    if (this.disposed) return;
    if (this.currentWorldId !== state.worldId) {
      this.setWorld(state.worldId);
    }

    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.skyUniforms.uTime.value = state.time;

    // 1. Animate Sky Rings, Rosehips, Thermals, Windmills, and Floating Lanterns
    for (let i = 0; i < state.rings.length && i < this.ringMeshes.length; i++) {
      const r = state.rings[i];
      const m = this.ringMeshes[i];
      if (r.passed) {
        m.material = this.ringMatPassed;
        m.scale.setScalar(1.0);
      } else if (i === state.nextRingIndex) {
        m.material = this.ringMatActive;
        const pulse = 1.04 + Math.sin(state.time * 6) * 0.07;
        m.scale.setScalar(pulse);
      } else {
        m.material = this.ringMatDefault;
        m.scale.setScalar(1.0);
      }
      m.rotation.z = state.time * 0.65 + i * 0.4;
    }

    for (
      let i = 0;
      i < state.rosehips.length && i < this.rosehipMeshes.length;
      i++
    ) {
      const rh = state.rosehips[i];
      const m = this.rosehipMeshes[i];
      m.visible = !rh.collected;
      if (!rh.collected) {
        m.rotation.y = state.time * 2.4 + i;
        m.position.y = rh.y + Math.sin(state.time * 3.2 + i) * 0.65;
      }
    }

    for (const tv of this.thermalVisuals) {
      for (let k = 0; k < tv.rings.length; k++) {
        const rm = tv.rings[k];
        const frac = (state.time * 0.24 + k / tv.rings.length) % 1;
        rm.position.y = frac * tv.height;
        rm.rotation.z = state.time * 1.4 + k;
      }
    }

    for (const hub of this.windmillBlades) {
      hub.rotation.z -= clampedDt * 0.9;
    }

    if (this.lanternMesh && this.lanternData.length > 0) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.lanternData.length; i++) {
        const ld = this.lanternData[i];
        dummy.position.set(
          ld.x + Math.sin(state.time * 0.6 + ld.phase) * 2.2,
          ld.y + Math.sin(state.time * 0.9 + ld.phase) * 3.0,
          ld.z,
        );
        dummy.rotation.set(0, state.time * 0.4 + ld.phase, 0);
        dummy.updateMatrix();
        this.lanternMesh.setMatrixAt(i, dummy.matrix);
      }
      this.lanternMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.sanctuaryBeacon) {
      const allCleared = state.ringsPassed === state.rings.length;
      const mat = this.sanctuaryBeacon.material as THREE.MeshBasicMaterial;
      mat.opacity = allCleared ? 0.28 + Math.sin(state.time * 5) * 0.08 : 0.11;
    }

    // 2. Position & Animate Both 3D Chinchillas (Active Pilot + Live AI Wingman!)
    const activeRig = state.pilot === 'dora' ? this.doraRig : this.enzoRig;
    const wingmanRig = state.pilot === 'dora' ? this.enzoRig : this.doraRig;

    this.animateRig(
      activeRig,
      state.x,
      state.y,
      state.z,
      state.yaw,
      state.pitch,
      state.roll,
      state.wingFold,
      state.flapTimer,
      state.barrelRollProgress,
      state.barrelRollDir,
      state.boostActive,
      state.time,
      state.speed,
      state.phase === 'landed',
    );

    this.animateRig(
      wingmanRig,
      state.wingman.x,
      state.wingman.y,
      state.wingman.z,
      state.wingman.yaw,
      state.wingman.pitch,
      state.wingman.roll,
      state.wingman.wingFold,
      0,
      0,
      1,
      false,
      state.time + 0.7,
      state.speed,
      state.wingman.cheerTimer > 0,
    );

    // 3. Emit Wingtip Wind Ribbons, Whisker Graze Golden Sparks, & Dust-Bath Poof
    const style = getWingStyleDef(state.wingStyle);
    if (state.phase === 'flying') {
      const rate = state.grazing || state.boostActive ? 42 : 18;
      this.trailAccum += clampedDt * rate;
      const rightX = -Math.cos(state.yaw);
      const rightZ = Math.sin(state.yaw);
      const trailCol = state.grazing
        ? 0xfef08a
        : state.boostActive
          ? 0x38bdf8
          : style.trailColor;
      while (this.trailAccum >= 1) {
        this.trailAccum -= 1;
        for (const sx of [-1, 1]) {
          this.spawnSpark(
            state.x + rightX * (sx * 2.5),
            state.y + 0.15,
            state.z + rightZ * (sx * 2.5),
            (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 1.4,
            trailCol,
            state.grazing || state.boostActive ? 1.25 : 0.72,
            0.48,
          );
        }
      }
      if (state.poofTimer > 0.75) {
        for (let k = 0; k < 6; k++) {
          this.spawnSpark(
            state.x + (Math.random() - 0.5) * 3,
            state.y + (Math.random() - 0.5) * 2,
            state.z + (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 12,
            2 + Math.random() * 8,
            (Math.random() - 0.5) * 12,
            0xfef3c7,
            2.1,
            0.65,
          );
        }
      }
    }

    for (const sp of this.sparkPool) {
      if (sp.life <= 0) continue;
      sp.life -= clampedDt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      const frac = sp.life / sp.maxLife;
      sp.mesh.position.x += sp.vx * clampedDt;
      sp.mesh.position.y += sp.vy * clampedDt;
      sp.mesh.position.z += sp.vz * clampedDt;
      sp.mesh.scale.setScalar(sp.scale0 * frac);
      sp.mat.opacity = frac * 0.85;
    }

    // 4. Terrain-Clamped Dynamic 3D Chase Camera (Zero Terrain Clipping!)
    if (state.phase === 'title') {
      this.titleOrbit += clampedDt * 0.26;
      const ox = Math.sin(this.titleOrbit) * 16.5;
      const oz = Math.cos(this.titleOrbit) * 16.5;
      const cx = state.x + ox;
      const cz = state.z + oz;
      const minCy =
        Math.max(WATER_LEVEL, getTerrainHeight(state.worldId, cx, cz)) + 6.5;
      this.camera.position.set(cx, Math.max(minCy, state.y + 4.8), cz);
      this.camera.lookAt(state.x + 2.5, state.y + 0.6, state.z + 6);
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      this.camInit = false;
    } else {
      const fwdX = Math.sin(state.yaw);
      const fwdZ = Math.cos(state.yaw);
      const camBack = state.boostActive ? 16.8 : 14.2;
      const camUp = state.phase === 'landed' ? 6.2 : 4.2 - state.pitch * 3.2;

      const rawCx = state.x - fwdX * camBack;
      const rawCz = state.z - fwdZ * camBack;
      const camGround = Math.max(
        WATER_LEVEL,
        getTerrainHeight(state.worldId, rawCx, rawCz),
      );
      const desiredPos = new THREE.Vector3(
        rawCx,
        Math.max(camGround + 5.0, state.y + camUp),
        rawCz,
      );

      const desiredLook = new THREE.Vector3(
        state.x + fwdX * 22,
        state.y + Math.sin(state.pitch) * 14 + 0.8,
        state.z + fwdZ * 22,
      );

      if (!this.camInit) {
        this.camPos.copy(desiredPos);
        this.camLook.copy(desiredLook);
        this.camInit = true;
      } else {
        this.camPos.lerp(desiredPos, Math.min(1, clampedDt * 8.5));
        this.camLook.lerp(desiredLook, Math.min(1, clampedDt * 11.0));
      }

      // Guarantee interpolated camPos NEVER dips below terrain either!
      const lerpGround = Math.max(
        WATER_LEVEL,
        getTerrainHeight(state.worldId, this.camPos.x, this.camPos.z),
      );
      if (this.camPos.y < lerpGround + 4.5) {
        this.camPos.y = lerpGround + 4.5;
      }

      const shake = state.cameraShake * 0.35 + (state.boostActive ? 0.04 : 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      this.camera.position.set(
        this.camPos.x + sx,
        this.camPos.y + sy,
        this.camPos.z,
      );
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z += -state.roll * 0.24;

      const speedFov = Math.min(12, Math.max(0, (state.speed - 32) * 0.3));
      const targetFov = 60 + speedFov + (state.boostActive ? 8 : 0);
      this.camFov += (targetFov - this.camFov) * Math.min(1, clampedDt * 5.5);
      if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Keep sky dome & starfield centered on camera
    this.skyMesh.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);

    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeObject3D(this.scene);
    this.renderer.dispose();
  }
}
