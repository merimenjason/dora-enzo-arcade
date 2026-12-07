/**
 * Velvet Drift — Real Three.js 3D Stylized Touge Downhill Renderer.
 * Extruded vertex-colored highway ribbon, apex curbs, guardrails, neon corner chevrons,
 * layered mountain peaks, track-themed instanced scenery, Dora & Enzo's 3D Kei-Drift Truck,
 * translucent 3D Ghost Racer, tire smoke & spark particle pools, and dynamic chase camera.
 */

import * as THREE from 'three';
import {
  getCompiledTrack,
  getLiveryDef,
  sampleTrackAt,
  trackToWorld,
  type CompiledTrack,
  type LiveryId,
  type TrackId,
  type VelvetDriftState,
} from './velvet-drift-game';

interface SmokeParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale0: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface KeiTruckRig {
  root: THREE.Group;
  driftGroup: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  headLightBeam: THREE.Group;
  nitroFlames: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Object3D[];
  chinchillas: THREE.Group;
}

const SKY_VS = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FS = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y * 1.45 + 0.14, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(h, 0.62));
    float horizonBand = exp(-abs(vDir.y - 0.02) * 9.0);
    col += uHorizon * 0.28 * horizonBand;
    float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunAmt, 36.0) * 0.85;
    col += uSunColor * smoothstep(0.9965, 0.9992, sunAmt) * 1.4;
    gl_FragColor = vec4(col, 1.0);
  }
`;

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
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) m.dispose();
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function buildChinchillaHead(
  coatHex: number,
  earInnerHex: number,
  bellyHex: number,
): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    roughness: 0.78,
  });
  const earMat = new THREE.MeshStandardMaterial({
    color: earInnerHex,
    roughness: 0.65,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: bellyHex,
    roughness: 0.8,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
  });

  // Round chubby head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), coatMat);
  head.scale.set(1.06, 0.96, 1.02);
  g.add(head);

  // Cute round cheek / muzzle puff
  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    bellyMat,
  );
  muzzle.position.set(0, -0.05, 0.16);
  muzzle.scale.set(1.2, 0.85, 0.8);
  g.add(muzzle);

  // Big round chinchilla ears!
  for (const sx of [-1, 1]) {
    const earOuter = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      coatMat,
    );
    earOuter.scale.set(0.9, 1.12, 0.36);
    earOuter.position.set(sx * 0.19, 0.19, -0.02);
    earOuter.rotation.z = -sx * 0.32;
    earOuter.rotation.y = sx * 0.28;
    g.add(earOuter);

    const earInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 10, 8),
      earMat,
    );
    earInner.scale.set(0.85, 1.05, 0.25);
    earInner.position.set(sx * 0.19, 0.19, 0.025);
    earInner.rotation.z = -sx * 0.32;
    earInner.rotation.y = sx * 0.28;
    g.add(earInner);

    // Glossy eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeMat);
    eye.position.set(sx * 0.11, 0.03, 0.2);
    g.add(eye);
  }

  return g;
}

function buildKeiTruck(liveryId: LiveryId, isGhost = false): KeiTruckRig {
  const liv = getLiveryDef(liveryId);
  const root = new THREE.Group();
  const driftGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  driftGroup.add(bodyGroup);
  root.add(driftGroup);

  const ghostMat = (hex: number, opacity = 0.42) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity,
      roughness: 0.25,
      depthWrite: false,
    });

  const bodyMat = isGhost
    ? ghostMat(0x22d3ee, 0.4)
    : new THREE.MeshStandardMaterial({
        color: liv.bodyHex,
        roughness: 0.3,
        metalness: 0.35,
      });

  const stripeMat = isGhost
    ? ghostMat(0x67e8f9, 0.52)
    : new THREE.MeshStandardMaterial({
        color: liv.stripeHex,
        roughness: 0.32,
        metalness: 0.22,
      });

  const accentMat = isGhost
    ? ghostMat(0xa5f3fc, 0.55)
    : new THREE.MeshStandardMaterial({
        color: liv.accentHex,
        roughness: 0.25,
        metalness: 0.4,
      });

  const darkTrimMat = isGhost
    ? ghostMat(0x0891b2, 0.35)
    : new THREE.MeshStandardMaterial({
        color: 0x181b26,
        roughness: 0.75,
        metalness: 0.2,
      });

  const glassMat = isGhost
    ? ghostMat(0xecfeff, 0.28)
    : new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.12,
        metalness: 0.85,
        transparent: true,
        opacity: 0.58,
      });

  const rimMat = isGhost
    ? ghostMat(0x67e8f9, 0.45)
    : new THREE.MeshStandardMaterial({
        color: liv.rimHex,
        roughness: 0.25,
        metalness: 0.8,
      });

  const tailLightMat = isGhost
    ? ghostMat(0x22d3ee, 0.5)
    : new THREE.MeshStandardMaterial({
        color: 0xff2244,
        emissive: 0xff1133,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: isGhost ? 0x22d3ee : 0xfef08a,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  // Lower recessed underbody spine (narrowed so spinning/steering wheels sit cleanly in wheel wells!)
  const underSpine = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.42, 3.24),
    darkTrimMat,
  );
  underSpine.position.set(0, 0.46, 0);
  bodyGroup.add(underSpine);

  // Full-width upper beltline chassis (sits cleanly above wheel tops so tires never clip fenders!)
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.28, 3.68),
    bodyMat,
  );
  chassis.position.set(0, 0.88, 0);
  bodyGroup.add(chassis);

  // Mid door panels strictly between front & rear wheel arches (z: [-0.62, 0.62])
  const midBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.34, 1.24),
    bodyMat,
  );
  midBody.position.set(0, 0.49, 0);
  bodyGroup.add(midBody);

  // Front rounded nose bumper & aero splitter (placed strictly ahead of front wheel arc!)
  const frontNose = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.44, 0.36),
    bodyMat,
  );
  frontNose.position.set(0, 0.54, 1.82);
  bodyGroup.add(frontNose);

  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 0.1, 0.34),
    darkTrimMat,
  );
  splitter.position.set(0, 0.26, 1.88);
  bodyGroup.add(splitter);

  // Rear diffuser bumper behind rear wheels
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.38, 0.28),
    bodyMat,
  );
  rearBumper.position.set(0, 0.5, -1.78);
  bodyGroup.add(rearBumper);

  // Side aero skirts tucked strictly between the front & rear wheel arches
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 1.2),
      darkTrimMat,
    );
    skirt.position.set(sx * 0.96, 0.28, 0.0);
    bodyGroup.add(skirt);
  }

  // Open-top Kei cab frame (pillars + slanted windshield + rollbar so Dora & Enzo are clearly visible!)
  const cabBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.36, 1.48),
    bodyMat,
  );
  cabBase.position.set(0, 1.06, 0.62);
  bodyGroup.add(cabBase);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.62, 0.08),
    glassMat,
  );
  windshield.position.set(0, 1.42, 1.24);
  windshield.rotation.x = -0.32;
  bodyGroup.add(windshield);

  // Rollbar behind cab
  const rollTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 1.66, 8),
    accentMat,
  );
  rollTop.rotation.z = Math.PI / 2;
  rollTop.position.set(0, 1.72, -0.05);
  bodyGroup.add(rollTop);

  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.82, 8),
      accentMat,
    );
    post.position.set(sx * 0.78, 1.32, -0.05);
    bodyGroup.add(post);

    const aPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.64, 6),
      darkTrimMat,
    );
    aPillar.position.set(sx * 0.78, 1.42, 1.22);
    aPillar.rotation.x = -0.32;
    bodyGroup.add(aPillar);
  }

  // Rear flatbed walls + drift battery/nitro canisters in the bed!
  const bedFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.08, 1.54),
    darkTrimMat,
  );
  bedFloor.position.set(0, 0.96, -0.94);
  bodyGroup.add(bedFloor);

  for (const sx of [-1, 1]) {
    const bedWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.24, 1.58),
      bodyMat,
    );
    bedWall.position.set(sx * 0.86, 1.04, -0.94);
    bodyGroup.add(bedWall);

    // Glowing cyan Nitro tank inside flatbed
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.82, 10),
      accentMat,
    );
    tank.rotation.x = Math.PI / 2;
    tank.position.set(sx * 0.34, 1.12, -0.82);
    bodyGroup.add(tank);
  }

  // Dual racing stripes seated cleanly proud of beltline (zero z-fighting!)
  for (const sx of [-0.24, 0.24]) {
    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.03, 0.56),
      stripeMat,
    );
    hoodStripe.position.set(sx, 1.035, 1.58);
    bodyGroup.add(hoodStripe);

    const sideStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.14, 3.44),
      stripeMat,
    );
    sideStripe.position.set(sx > 0 ? 0.965 : -0.965, 0.88, 0);
    bodyGroup.add(sideStripe);
  }

  // Aggressive Touge GT Rear Drift Wing!
  const wingBlade = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.09, 0.42),
    accentMat,
  );
  wingBlade.position.set(0, 1.58, -1.66);
  wingBlade.rotation.x = 0.16;
  bodyGroup.add(wingBlade);

  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.56, 0.22),
      darkTrimMat,
    );
    strut.position.set(sx * 0.62, 1.28, -1.62);
    bodyGroup.add(strut);

    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.34, 0.52),
      bodyMat,
    );
    endplate.position.set(sx * 1.05, 1.56, -1.66);
    bodyGroup.add(endplate);
  }

  // Headlights & Tail-lights (cleanly proud of front/rear bumpers!)
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.06),
      headLightMat,
    );
    hl.position.set(sx * 0.62, 0.68, 2.02);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.06),
      tailLightMat,
    );
    tl.position.set(sx * 0.58, 0.72, -1.94);
    bodyGroup.add(tl);

    // Exhaust pipes
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.36, 8),
      darkTrimMat,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx * 0.48, 0.34, -1.96);
    bodyGroup.add(pipe);
  }

  // Subtle headlight volumetric cones (flattened vertically so beams never clip into asphalt!)
  const headLightBeam = new THREE.Group();
  if (!isGhost) {
    const coneGeo = new THREE.ConeGeometry(0.95, 8.5, 12, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(0, 0, 4.25);
    coneGeo.scale(1.35, 0.48, 1.0);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const sx of [-0.62, 0.62]) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(sx, 0.68, 2.04);
      headLightBeam.add(cone);
    }
  }
  bodyGroup.add(headLightBeam);

  // Twin Blue-Flame Nitro Cones!
  const nitroFlames: THREE.Mesh[] = [];
  if (!isGhost) {
    const flameGeo = new THREE.ConeGeometry(0.18, 1.65, 10);
    flameGeo.rotateX(-Math.PI / 2);
    flameGeo.translate(0, 0, -0.82);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreGeo = new THREE.ConeGeometry(0.1, 1.05, 8);
    coreGeo.rotateX(-Math.PI / 2);
    coreGeo.translate(0, 0, -0.52);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const sx of [-0.48, 0.48]) {
      const outer = new THREE.Mesh(flameGeo, flameMat);
      outer.position.set(sx, 0.32, -2.02);
      const inner = new THREE.Mesh(coreGeo, coreMat);
      outer.add(inner);
      outer.visible = false;
      bodyGroup.add(outer);
      nitroFlames.push(outer);
    }
  }

  // Dora & Enzo peeking inside the open cab!
  const chinchillas = new THREE.Group();
  if (!isGhost) {
    // Dora (cream-white, rosy ears) driving on right (JDM RHD!)
    const dora = buildChinchillaHead(0xf7f3eb, 0xf2a7b3, 0xfffdf9);
    dora.position.set(-0.36, 1.38, 0.56);
    chinchillas.add(dora);

    // Enzo (charcoal-silver, warm dusty ears) co-piloting on left!
    const enzo = buildChinchillaHead(0x646874, 0x9b8e96, 0xd8dae0);
    enzo.position.set(0.36, 1.36, 0.54);
    chinchillas.add(enzo);
  }
  bodyGroup.add(chinchillas);

  // 4 Spinning Wheels (front pair on steering pivots!)
  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Object3D[] = [];
  const tireMat = isGhost
    ? ghostMat(0x06b6d4, 0.35)
    : new THREE.MeshStandardMaterial({
        color: 0x11131a,
        roughness: 0.9,
      });

  const wheelPositions: Array<[number, number, number, boolean]> = [
    [-0.96, 0.34, 1.14, true],
    [0.96, 0.34, 1.14, true],
    [-0.98, 0.36, -1.14, false],
    [0.98, 0.36, -1.14, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wheelSpinGroup = new THREE.Group();

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isFront ? 0.34 : 0.36,
        isFront ? 0.34 : 0.36,
        0.28,
        16,
      ),
      tireMat,
    );
    tire.rotation.z = Math.PI / 2;
    wheelSpinGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.3, 10),
      rimMat,
    );
    rim.rotation.z = Math.PI / 2;
    wheelSpinGroup.add(rim);

    // Spoke bar so rotation is visibly crisp!
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.08),
      darkTrimMat,
    );
    wheelSpinGroup.add(spoke);

    pivot.add(wheelSpinGroup);
    driftGroup.add(pivot);
    wheelMeshes.push(wheelSpinGroup);
    if (isFront) frontWheelPivots.push(pivot);
  }

  return {
    root,
    driftGroup,
    bodyGroup,
    bodyMat,
    stripeMat,
    accentMat,
    rimMat,
    tailLightMat,
    headLightBeam,
    nitroFlames,
    frontWheelPivots,
    wheelMeshes,
    chinchillas,
  };
}

/**
 * Builds the extruded 3D highway ribbon mesh (road + center stripe + curbs + cliff aprons)
 * and continuous guardrails along both sides of the track.
 */
function buildRoadAndRails(track: CompiledTrack): THREE.Group {
  const group = new THREE.Group();
  const pal = track.def.palette;
  const hw = track.def.roadHalfWidth;
  // Prepend a 28m starting-grid apron behind s=0 so the car & title orbit camera never overhang a cliff!
  const leadSamples = [];
  const first = track.samples[0];
  const leadSteps = 14;
  for (let k = leadSteps; k >= 1; k--) {
    const back = k * track.step;
    leadSamples.push({
      ...first,
      s: -back,
      x: first.x - first.fwdX * back,
      y: first.y - Math.tan(first.pitch) * back,
      z: first.z - first.fwdZ * back,
    });
  }
  const samples = [...leadSamples, ...track.samples];

  // Cross-section offsets from centerline:
  // [-hw-11.5 (cliff L), -hw-1.35 (curb L out), -hw (road L), -0.17 (stripe L), +0.17 (stripe R), +hw (road R), +hw+1.35 (curb R out), +hw+11.5 (cliff R)]
  const profileOffsets = [
    -(hw + 11.5),
    -(hw + 1.35),
    -hw,
    -0.17,
    0.17,
    hw,
    hw + 1.35,
    hw + 11.5,
  ];
  const profileDrops = [-7.5, -0.05, 0.0, 0.015, 0.015, 0.0, -0.05, -7.5];
  const stripCount = profileOffsets.length - 1; // 7 strips

  const cRoadA = new THREE.Color(pal.roadColor);
  const cRoadB = cRoadA.clone().multiplyScalar(1.12);
  const cCurbA = new THREE.Color(pal.curbA);
  const cCurbB = new THREE.Color(pal.curbB);
  const cStripe = new THREE.Color(pal.stripeColor);
  const cShoulder = new THREE.Color(pal.roadShoulder);
  const cCliff = new THREE.Color(pal.mountainColor);

  const positions: number[] = [];
  const colors: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    col: THREE.Color,
  ) => {
    // Tri 1: a, b, c; Tri 2: b, d, c
    positions.push(
      a[0],
      a[1],
      a[2],
      b[0],
      b[1],
      b[2],
      c[0],
      c[1],
      c[2],
      b[0],
      b[1],
      b[2],
      d[0],
      d[1],
      d[2],
      c[0],
      c[1],
      c[2],
    );
    for (let k = 0; k < 6; k++) {
      colors.push(col.r, col.g, col.b);
    }
  };

  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    const bandEven = Math.floor(i / 3) % 2 === 0;
    const isFinishBand =
      s0.s >= track.def.length - 4 && s0.s <= track.def.length + 4;
    const isStartBand = s0.s >= -2 && s0.s <= 4;

    const roadCol = bandEven ? cRoadA : cRoadB;
    const curbCol = bandEven ? cCurbA : cCurbB;
    const dashVisible = Math.floor(i / 4) % 2 === 0;
    const centerCol =
      isFinishBand || isStartBand
        ? new THREE.Color(0xf8fafc)
        : dashVisible
          ? cStripe
          : roadCol;

    for (let j = 0; j < stripCount; j++) {
      const oL = profileOffsets[j];
      const oR = profileOffsets[j + 1];
      const dL = profileDrops[j];
      const dR = profileDrops[j + 1];

      const lift0L = -oL * Math.sin(s0.banking) * 0.45 + dL;
      const lift0R = -oR * Math.sin(s0.banking) * 0.45 + dR;
      const lift1L = -oL * Math.sin(s1.banking) * 0.45 + dL;
      const lift1R = -oR * Math.sin(s1.banking) * 0.45 + dR;

      const p0L: [number, number, number] = [
        s0.x + s0.rightX * oL,
        s0.y + lift0L,
        s0.z + s0.rightZ * oL,
      ];
      const p0R: [number, number, number] = [
        s0.x + s0.rightX * oR,
        s0.y + lift0R,
        s0.z + s0.rightZ * oR,
      ];
      const p1L: [number, number, number] = [
        s1.x + s1.rightX * oL,
        s1.y + lift1L,
        s1.z + s1.rightZ * oL,
      ];
      const p1R: [number, number, number] = [
        s1.x + s1.rightX * oR,
        s1.y + lift1R,
        s1.z + s1.rightZ * oR,
      ];

      let col = roadCol;
      if (j === 0 || j === 6) {
        col = bandEven ? cShoulder : cCliff;
      } else if (j === 1 || j === 5) {
        col = curbCol;
      } else if (j === 3) {
        col = centerCol;
      } else if (isFinishBand) {
        col =
          (i + j) % 2 === 0
            ? new THREE.Color(0xf8fafc)
            : new THREE.Color(0x0f172a);
      }

      pushQuad(p0L, p0R, p1L, p1R, col);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(roadGeo, roadMat));

  // Continuous Guardrails on both edges (set outside curb with grounded support posts!)
  const railPos: number[] = [];
  const railColor = new THREE.Color(pal.railColor);
  const railCols: number[] = [];
  const railOffset = hw + 1.25;
  const railH0 = 0.36;
  const railH1 = 0.88;

  for (const side of [-1, 1]) {
    const off = side * railOffset;
    for (let i = 0; i < samples.length - 1; i++) {
      const s0 = samples[i];
      const s1 = samples[i + 1];
      const lift0 = -off * Math.sin(s0.banking) * 0.45;
      const lift1 = -off * Math.sin(s1.banking) * 0.45;
      const x0 = s0.x + s0.rightX * off;
      const y0 = s0.y + lift0;
      const z0 = s0.z + s0.rightZ * off;
      const x1 = s1.x + s1.rightX * off;
      const y1 = s1.y + lift1;
      const z1 = s1.z + s1.rightZ * off;

      railPos.push(
        x0,
        y0 + railH0,
        z0,
        x1,
        y1 + railH0,
        z1,
        x0,
        y0 + railH1,
        z0,
        x1,
        y1 + railH0,
        z1,
        x1,
        y1 + railH1,
        z1,
        x0,
        y0 + railH1,
        z0,
      );
      const stripeShade = Math.floor(i / 6) % 2 === 0 ? 1.0 : 0.82;
      for (let k = 0; k < 6; k++) {
        railCols.push(
          railColor.r * stripeShade,
          railColor.g * stripeShade,
          railColor.b * stripeShade,
        );
      }
    }
  }

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(railPos, 3),
  );
  railGeo.setAttribute('color', new THREE.Float32BufferAttribute(railCols, 3));
  railGeo.computeVertexNormals();
  const railMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(railGeo, railMat));

  // Grounded guardrail support posts every 8m
  const postStep = 4; // samples are 2m apart -> 8m
  const postCount = Math.ceil(samples.length / postStep) * 2;
  const postGeo = new THREE.BoxGeometry(0.14, 1.35, 0.14);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.6,
    metalness: 0.5,
  });
  const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const postDummy = new THREE.Object3D();
  let postIdx = 0;
  for (
    let i = 0;
    i < samples.length && postIdx + 1 < postCount;
    i += postStep
  ) {
    const sp = samples[i];
    for (const side of [-1, 1]) {
      const off = side * (hw + 1.32);
      const lift = -off * Math.sin(sp.banking) * 0.45;
      postDummy.position.set(
        sp.x + sp.rightX * off,
        sp.y + lift + 0.22,
        sp.z + sp.rightZ * off,
      );
      postDummy.rotation.set(0, sp.heading, 0);
      postDummy.updateMatrix();
      posts.setMatrixAt(postIdx++, postDummy.matrix);
    }
  }
  posts.count = postIdx;
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  return group;
}

/**
 * Builds Start/Finish/Sector overhead gantries, neon chevron corner boards,
 * streetlamps, trees/bamboo, and dramatic low-poly mountain peaks.
 */
function buildScenery(track: CompiledTrack): THREE.Group {
  const group = new THREE.Group();
  const pal = track.def.palette;
  const hw = track.def.roadHalfWidth;
  const rand = seededRng(track.def.length * 31 + 125);
  const dummy = new THREE.Object3D();

  // Spatial clearance helper: guarantees zero mountains, trees, or props ever clip into ANY part of the highway!
  const checkSamples = track.samples;
  const minTrackXzDist = (wx: number, wz: number): number => {
    let minD2 = Infinity;
    for (let k = 0; k < checkSamples.length; k += 2) {
      const ts = checkSamples[k];
      const dx = wx - ts.x;
      const dz = wz - ts.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  };

  // 1. Gantries at Start, Sectors 1-3, and Finish
  const gantryPositions: Array<{
    s: number;
    color: number;
    isFinish: boolean;
  }> = [
    { s: 8, color: pal.accentColor, isFinish: false },
    { s: track.def.length * 0.25, color: 0x38bdf8, isFinish: false },
    { s: track.def.length * 0.5, color: 0x38bdf8, isFinish: false },
    { s: track.def.length * 0.75, color: 0x38bdf8, isFinish: false },
    { s: track.def.length, color: 0xfacc15, isFinish: true },
  ];

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.65,
  });

  for (const gp of gantryPositions) {
    const sp = sampleTrackAt(track, gp.s);
    const gantry = new THREE.Group();
    gantry.position.set(sp.x, sp.y, sp.z);
    gantry.rotation.y = sp.heading;

    const pillarOffset = hw + 1.65;
    const span = pillarOffset * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: gp.color,
      emissive: gp.color,
      emissiveIntensity: gp.isFinish ? 1.15 : 0.75,
      roughness: 0.25,
    });

    for (const sx of [-1, 1]) {
      // Extend foundations -2.4m down into the banked cliff edge so pillars never float!
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 9.8, 0.68),
        pillarMat,
      );
      pillar.position.set(sx * pillarOffset, 2.5, 0);
      gantry.add(pillar);
    }

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.85, gp.isFinish ? 1.35 : 0.78, 0.55),
      beamMat,
    );
    beam.position.set(0, 7.1, 0);
    gantry.add(beam);

    if (gp.isFinish) {
      // Checkered accent blocks across finish gantry
      const checkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      for (let k = -6; k <= 6; k += 2) {
        const sq = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 0.65, 0.6),
          checkMat,
        );
        sq.position.set(k * 1.15, 7.1, 0);
        gantry.add(sq);
      }
    }

    group.add(gantry);
  }

  // 2. Streetlamps along roadside every 44m (skipping gantries so poles never overlap pillars!)
  const lampCount = Math.floor(track.def.length / 44) * 2;
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.8, 6);
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.4,
  });
  const bulbGeo = new THREE.BoxGeometry(1.15, 0.22, 0.38);
  const bulbMat = new THREE.MeshBasicMaterial({ color: pal.lampColor });

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
  let li = 0;

  for (let s = 26; s < track.def.length && li + 1 < lampCount; s += 44) {
    if (gantryPositions.some((g) => Math.abs(g.s - s) < 12)) continue;
    const sp = sampleTrackAt(track, s);
    for (const side of [-1, 1]) {
      const off = side * (hw + 1.72);
      const wx = sp.x + sp.rightX * off;
      const wy = sp.y - off * Math.sin(sp.banking) * 0.45;
      const wz = sp.z + sp.rightZ * off;
      if (minTrackXzDist(wx, wz) < hw + 1.45) continue;

      dummy.position.set(wx, wy + 2.7, wz);
      dummy.rotation.set(0, sp.heading, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(li, dummy.matrix);

      // Lamp arm overhangs slightly toward the road
      const armOff = side * (hw + 0.92);
      dummy.position.set(
        sp.x + sp.rightX * armOff,
        wy + 6.55,
        sp.z + sp.rightZ * armOff,
      );
      dummy.updateMatrix();
      bulbs.setMatrixAt(li, dummy.matrix);
      li++;
    }
  }
  poles.count = li;
  bulbs.count = li;
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(poles, bulbs);

  // 3. Neon Chevron Turn Signs on outside of sharp corners (with grounded posts!)
  const chevronBoards: Array<{
    x: number;
    y: number;
    z: number;
    heading: number;
    turnRight: boolean;
  }> = [];

  for (let s = 40; s < track.def.length - 30; s += 20) {
    if (gantryPositions.some((g) => Math.abs(g.s - s) < 9)) continue;
    const sp = sampleTrackAt(track, s);
    if (Math.abs(sp.curvature) >= 0.0135) {
      // Outside of turn is -sign(curvature)
      const outsideSide = sp.curvature > 0 ? -1 : 1;
      const off = outsideSide * (hw + 1.85);
      const wx = sp.x + sp.rightX * off;
      const wz = sp.z + sp.rightZ * off;
      if (minTrackXzDist(wx, wz) < hw + 1.55) continue;
      chevronBoards.push({
        x: wx,
        y: sp.y - off * Math.sin(sp.banking) * 0.45 + 1.55,
        z: wz,
        heading: sp.heading,
        turnRight: sp.curvature > 0,
      });
    }
  }

  if (chevronBoards.length > 0) {
    const boardGeo = new THREE.BoxGeometry(1.5, 1.05, 0.14);
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
    });
    const arrowGeo = new THREE.BoxGeometry(0.95, 0.48, 0.18);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: pal.isNight ? 0x22d3ee : 0xfacc15,
    });
    const signPostGeo = new THREE.BoxGeometry(0.14, 2.4, 0.14);
    const boardsMesh = new THREE.InstancedMesh(
      boardGeo,
      boardMat,
      chevronBoards.length,
    );
    const arrowsMesh = new THREE.InstancedMesh(
      arrowGeo,
      arrowMat,
      chevronBoards.length,
    );
    const signPostsMesh = new THREE.InstancedMesh(
      signPostGeo,
      poleMat,
      chevronBoards.length,
    );

    for (let i = 0; i < chevronBoards.length; i++) {
      const cb = chevronBoards[i];
      dummy.position.set(cb.x, cb.y, cb.z);
      // Angle slightly toward oncoming traffic
      dummy.rotation.set(0, cb.heading + (cb.turnRight ? 0.28 : -0.28), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boardsMesh.setMatrixAt(i, dummy.matrix);
      arrowsMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cb.x, cb.y - 1.3, cb.z);
      dummy.updateMatrix();
      signPostsMesh.setMatrixAt(i, dummy.matrix);
    }
    boardsMesh.instanceMatrix.needsUpdate = true;
    arrowsMesh.instanceMatrix.needsUpdate = true;
    signPostsMesh.instanceMatrix.needsUpdate = true;
    group.add(boardsMesh, arrowsMesh, signPostsMesh);
  }

  // 4. Stylized Instanced Roadside Trees / Bamboo (strictly outside guardrails & all track curves!)
  const maxTrees = 360;
  const isBamboo = pal.sceneryStyle === 'bamboo';
  const trunkGeo = new THREE.CylinderGeometry(
    isBamboo ? 0.16 : 0.24,
    isBamboo ? 0.22 : 0.38,
    isBamboo ? 10.5 : 3.8,
    6,
  );
  const trunkMat = new THREE.MeshStandardMaterial({
    color: isBamboo ? 0x10b981 : 0x4a3525,
    roughness: 0.88,
  });

  const foliageBaseRadius = isBamboo
    ? 1.4
    : pal.sceneryStyle === 'palm'
      ? 2.1
      : 2.3;
  const foliageGeo = isBamboo
    ? new THREE.ConeGeometry(1.4, 3.6, 6)
    : pal.sceneryStyle === 'palm'
      ? new THREE.SphereGeometry(2.1, 7, 5)
      : new THREE.ConeGeometry(2.3, 6.8, 7);

  const foliageColor =
    pal.sceneryStyle === 'bamboo'
      ? 0x059669
      : pal.sceneryStyle === 'alpine'
        ? 0x334155
        : pal.sceneryStyle === 'palm'
          ? 0x0d9488
          : 0x166534;

  const foliageMat = new THREE.MeshStandardMaterial({
    color: foliageColor,
    roughness: 0.85,
  });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, maxTrees);
  let ti = 0;

  for (let s = 14; s < track.def.length + 80 && ti < maxTrees; s += 11) {
    const sp = sampleTrackAt(track, s);
    for (const side of [-1, 1]) {
      if (ti >= maxTrees || rand() < 0.22) continue;
      const scale = 0.75 + rand() * 0.85;
      const folR = foliageBaseRadius * scale;
      const dist = hw + 3.8 + folR + rand() * 14.0;
      const off = side * dist;
      const wx = sp.x + sp.rightX * off;
      const wz = sp.z + sp.rightZ * off;
      const rotY = rand() * Math.PI * 2;

      // Guarantee foliage clears the entire track corridor everywhere!
      if (minTrackXzDist(wx, wz) < hw + 3.0 + folR) continue;

      const bankAtEdge = -side * (hw + 1.35) * Math.sin(sp.banking) * 0.45;
      const slopeDrop = Math.min(8.5, Math.max(0, (dist - (hw + 1.35)) * 0.72));
      const wy = sp.y + bankAtEdge - slopeDrop - 0.55;

      dummy.position.set(wx, wy + (isBamboo ? 5.0 : 1.7) * scale, wz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti, dummy.matrix);

      dummy.position.set(wx, wy + (isBamboo ? 9.6 : 5.2) * scale, wz);
      dummy.updateMatrix();
      foliage.setMatrixAt(ti, dummy.matrix);
      ti++;
    }
  }
  trunks.count = ti;
  foliage.count = ti;
  trunks.instanceMatrix.needsUpdate = true;
  foliage.instanceMatrix.needsUpdate = true;
  group.add(trunks, foliage);

  // 5. Dramatic Low-Poly Mountain Peaks framing the pass (mathematically guaranteed clear of road!)
  const maxPeaks = 76;
  const peakGeo = new THREE.ConeGeometry(1, 1, 5);
  const peakMat = new THREE.MeshStandardMaterial({
    color: pal.mountainColor,
    roughness: 0.92,
    flatShading: true,
  });
  const capGeo = new THREE.ConeGeometry(0.42, 0.38, 5);
  const capMat = new THREE.MeshStandardMaterial({
    color: pal.mountainSnowColor,
    roughness: 0.72,
    flatShading: true,
  });

  const peaks = new THREE.InstancedMesh(peakGeo, peakMat, maxPeaks);
  const caps = new THREE.InstancedMesh(capGeo, capMat, maxPeaks);
  let pi = 0;

  for (let s = 30; s < track.def.length + 140 && pi < maxPeaks; s += 54) {
    const sp = sampleTrackAt(track, s);
    for (const side of [-1, 1]) {
      if (pi >= maxPeaks) break;
      const baseDist = 66 + rand() * 88;
      const radius = 26 + rand() * 32;
      const height = 44 + rand() * 72;
      const rotY = rand() * Math.PI * 2;
      const requiredClearance = radius + hw + 22;

      // Push mountain outward if needed so its base cone NEVER touches any bend on the track!
      let placedX = 0;
      let placedZ = 0;
      let cleared = false;
      for (let attempt = 0; attempt < 4; attempt++) {
        const dist = baseDist + attempt * 34;
        const off = side * dist;
        const cx = sp.x + sp.rightX * off;
        const cz = sp.z + sp.rightZ * off;
        if (minTrackXzDist(cx, cz) >= requiredClearance) {
          placedX = cx;
          placedZ = cz;
          cleared = true;
          break;
        }
      }
      if (!cleared) continue;

      const wy = sp.y - 26 + height * 0.45;
      dummy.position.set(placedX, wy, placedZ);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(radius, height, radius);
      dummy.updateMatrix();
      peaks.setMatrixAt(pi, dummy.matrix);

      dummy.position.set(placedX, wy + height * 0.32, placedZ);
      dummy.scale.set(radius, height, radius);
      dummy.updateMatrix();
      caps.setMatrixAt(pi, dummy.matrix);
      pi++;
    }
  }
  peaks.count = pi;
  caps.count = pi;
  peaks.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  group.add(peaks, caps);

  return group;
}

export class VelvetDriftScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uTop: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  private stars: THREE.Points;
  private ambientLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private trackGroup: THREE.Group | null = null;
  private currentTrackId: TrackId | null = null;
  private compiledTrack: CompiledTrack;

  private playerTruck: KeiTruckRig;
  private ghostTruck: KeiTruckRig;

  private smokePool: SmokeParticle[] = [];
  private sparkPool: SparkParticle[] = [];
  private smokeCursor = 0;
  private sparkCursor = 0;
  private smokeEmitAccum = 0;
  private sparkEmitAccum = 0;

  private camPos = new THREE.Vector3(0, 165, -10);
  private camLook = new THREE.Vector3(0, 161, 10);
  private camFov = 62;
  private camSwing = 0;
  private camInit = false;
  private titleOrbitAngle = 0;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialTrackId: TrackId,
    initialLivery: LiveryId,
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
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.35, 900);

    // Gradient Sky Dome
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x1b1448) },
      uHorizon: { value: new THREE.Color(0xf97316) },
      uSunColor: { value: new THREE.Color(0xfde047) },
      uSunDir: { value: new THREE.Vector3(0.25, 0.2, 0.95).normalize() },
    };
    const skyGeo = new THREE.SphereGeometry(540, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Night Starfield
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    const rand = seededRng(909);
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.44;
      const r = 460;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 20;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 2.2,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);

    // Lighting
    this.ambientLight = new THREE.HemisphereLight(0xffd29d, 0x2a1b3d, 0.9);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffeedd, 1.5);
    this.dirLight.position.set(40, 90, 50);
    this.scene.add(this.dirLight);

    // Hero Kei-Drift Truck & Translucent Ghost Truck
    this.playerTruck = buildKeiTruck(initialLivery, false);
    this.scene.add(this.playerTruck.root);

    this.ghostTruck = buildKeiTruck(initialLivery, true);
    this.ghostTruck.root.visible = false;
    this.scene.add(this.ghostTruck.root);

    // Pre-allocated Particle Pools (Zero GC pressure!)
    const smokeGeo = new THREE.SphereGeometry(0.45, 8, 6);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.55,
        scale0: 0.6,
      });
    }

    const sparkGeo = new THREE.BoxGeometry(0.1, 0.1, 0.58);
    for (let i = 0; i < 56; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfb923c,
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
        maxLife: 0.32,
      });
    }

    this.compiledTrack = getCompiledTrack(initialTrackId);
    this.setTrack(initialTrackId);
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setLivery(liveryId: LiveryId): void {
    const liv = getLiveryDef(liveryId);
    this.playerTruck.bodyMat.color.setHex(liv.bodyHex);
    this.playerTruck.stripeMat.color.setHex(liv.stripeHex);
    this.playerTruck.accentMat.color.setHex(liv.accentHex);
    this.playerTruck.rimMat.color.setHex(liv.rimHex);
  }

  setTrack(trackId: TrackId): void {
    if (this.currentTrackId === trackId) return;
    this.currentTrackId = trackId;
    this.compiledTrack = getCompiledTrack(trackId);
    const pal = this.compiledTrack.def.palette;

    if (this.trackGroup) {
      this.scene.remove(this.trackGroup);
      disposeObject3D(this.trackGroup);
      this.trackGroup = null;
    }

    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
    this.skyUniforms.uTop.value.setHex(pal.skyTop);
    this.skyUniforms.uHorizon.value.setHex(pal.skyHorizon);
    this.skyUniforms.uSunColor.value.setHex(pal.sunColor);

    const sunDir = new THREE.Vector3(
      Math.sin(pal.sunAzimuth) * Math.cos(pal.sunElevation),
      Math.sin(pal.sunElevation),
      Math.cos(pal.sunAzimuth) * Math.cos(pal.sunElevation),
    ).normalize();
    this.skyUniforms.uSunDir.value.copy(sunDir);

    this.stars.visible = pal.isNight;
    this.playerTruck.headLightBeam.visible = pal.isNight;

    this.ambientLight.color.setHex(pal.ambientColor);
    this.ambientLight.groundColor.setHex(pal.mountainColor);
    this.ambientLight.intensity = pal.ambientIntensity;
    this.dirLight.color.setHex(pal.dirLightColor);
    this.dirLight.intensity = pal.dirLightIntensity;
    this.dirLight.position.copy(sunDir).multiplyScalar(140);

    const tg = new THREE.Group();
    tg.add(buildRoadAndRails(this.compiledTrack));
    tg.add(buildScenery(this.compiledTrack));
    this.trackGroup = tg;
    this.scene.add(tg);

    // Clear active particles & reset camera snap
    for (const p of this.smokePool) {
      p.life = 0;
      p.mesh.visible = false;
    }
    for (const sp of this.sparkPool) {
      sp.life = 0;
      sp.mesh.visible = false;
    }
    this.camInit = false;
  }

  private spawnSmoke(x: number, y: number, z: number, intensity: number): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    p.life = p.maxLife;
    p.scale0 = 0.5 + intensity * 0.5;
    p.vx = (Math.random() - 0.5) * 1.6;
    p.vy = 0.8 + Math.random() * 0.9;
    p.vz = (Math.random() - 0.5) * 1.6;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(p.scale0);
    p.mat.opacity = 0.48;
    p.mesh.visible = true;
  }

  private spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
  ): void {
    const sp = this.sparkPool[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
    sp.life = sp.maxLife;
    sp.vx = vx;
    sp.vy = vy;
    sp.vz = vz;
    sp.mesh.position.set(x, y, z);
    sp.mesh.lookAt(x + vx, y + vy, z + vz);
    sp.mat.color.setHex(colorHex);
    sp.mat.opacity = 1;
    sp.mesh.visible = true;
  }

  render(state: VelvetDriftState, dt: number): void {
    if (this.disposed) return;

    if (this.currentTrackId !== state.trackId) {
      this.setTrack(state.trackId);
    }

    const track = this.compiledTrack;
    const hw = track.def.roadHalfWidth;
    const carWorld = trackToWorld(track, state.s, state.lateral, 0.04);
    const sp = carWorld.sample;
    const roadBankRoll = Math.atan(Math.sin(sp.banking) * 0.45);

    // Position & orient Dora & Enzo's Kei-Drift Truck strictly in the road surface plane!
    // root matches road heading/pitch/bank; driftGroup yaws in-plane; bodyGroup rolls on suspension.
    this.playerTruck.root.position.set(carWorld.x, carWorld.y, carWorld.z);
    this.playerTruck.root.rotation.order = 'YXZ';
    this.playerTruck.root.rotation.set(-sp.pitch, sp.heading, roadBankRoll);
    this.playerTruck.driftGroup.rotation.set(0, -state.driftAngle, 0);
    this.playerTruck.bodyGroup.rotation.set(0, 0, state.suspensionRoll);

    const carYaw = sp.heading - state.driftAngle;

    // Animate spinning wheels & front wheel steering (counter-steer visual!)
    const frontSteerVis = -state.steerSmooth * 0.42 + state.driftAngle * 0.35;
    for (const piv of this.playerTruck.frontWheelPivots) {
      piv.rotation.y = Math.max(-0.52, Math.min(0.52, frontSteerVis));
    }
    for (const wm of this.playerTruck.wheelMeshes) {
      wm.rotation.x = state.wheelSpin;
    }

    // Chinchillas lean excitedly into the drift!
    this.playerTruck.chinchillas.rotation.z = -state.driftAngle * 0.32;
    this.playerTruck.chinchillas.position.y =
      Math.sin(state.time * 12) * (state.speed > 5 ? 0.025 : 0.008);

    // Tail-light brightness & Nitro exhaust flames
    this.playerTruck.tailLightMat.emissiveIntensity =
      0.7 + state.brakeLights * 2.6;
    for (const flame of this.playerTruck.nitroFlames) {
      flame.visible = state.nitroActive;
      if (state.nitroActive) {
        const flicker = 0.85 + Math.sin(state.time * 68) * 0.25;
        flame.scale.set(1.0, 1.0, 0.9 + flicker * 0.65);
      }
    }

    // Translucent 3D Ghost Truck
    if (
      state.ghostPose &&
      state.phase !== 'title' &&
      !state.ghostPose.finished
    ) {
      const gw = trackToWorld(
        track,
        state.ghostPose.s,
        state.ghostPose.lateral,
        0.06,
      );
      this.ghostTruck.root.visible = true;
      this.ghostTruck.root.position.set(gw.x, gw.y, gw.z);
      this.ghostTruck.root.rotation.order = 'YXZ';
      this.ghostTruck.root.rotation.set(
        -gw.sample.pitch,
        gw.sample.heading,
        Math.atan(Math.sin(gw.sample.banking) * 0.45),
      );
      this.ghostTruck.driftGroup.rotation.set(
        0,
        -state.ghostPose.driftAngle,
        0,
      );
      this.ghostTruck.bodyGroup.rotation.set(0, 0, 0);
    } else {
      this.ghostTruck.root.visible = false;
    }

    // Emit Tire Smoke during Drifts
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    if (state.isDrifting && state.speed > 14 && state.phase === 'racing') {
      const intensity = Math.min(1, Math.abs(state.driftAngle) / 0.55);
      this.smokeEmitAccum += clampedDt * (24 + intensity * 26);
      while (this.smokeEmitAccum >= 1) {
        this.smokeEmitAccum -= 1;
        const cosY = Math.cos(carYaw);
        const sinY = Math.sin(carYaw);
        for (const sx of [-0.95, 0.95]) {
          const rx = sx * cosY - -1.25 * sinY;
          const rz = -sx * sinY + -1.25 * cosY;
          this.spawnSmoke(
            carWorld.x + rx,
            carWorld.y + 0.28,
            carWorld.z + rz,
            intensity,
          );
        }
      }
    }

    // Emit Orange Guardrail Sparks & Golden Apex Clip Sparks!
    if (
      state.phase === 'racing' &&
      (state.wallScrapeTimer > 0 || state.apexClipActive)
    ) {
      this.sparkEmitAccum += clampedDt * 55;
      while (this.sparkEmitAccum >= 1) {
        this.sparkEmitAccum -= 1;
        const isWall = state.wallScrapeTimer > 0;
        const side = isWall
          ? state.sparkSide || 1
          : state.lateral >= 0
            ? 1
            : -1;
        const sparkColor = isWall ? 0xfb923c : 0xfef08a;
        const px = carWorld.x + sp.rightX * (side * 1.02);
        const py = carWorld.y + (isWall ? 0.55 : 0.22);
        const pz = carWorld.z + sp.rightZ * (side * 1.02);
        const backSpeed = -state.speed * 0.35;
        this.spawnSpark(
          px,
          py,
          pz,
          sp.fwdX * backSpeed - sp.rightX * side * (3 + Math.random() * 5),
          2.2 + Math.random() * 4.2,
          sp.fwdZ * backSpeed - sp.rightZ * side * (3 + Math.random() * 5),
          sparkColor,
        );
      }
    }

    // Update Particle Pools
    for (const p of this.smokePool) {
      if (p.life <= 0) continue;
      p.life -= clampedDt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const prog = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * clampedDt;
      p.mesh.position.y += p.vy * clampedDt;
      p.mesh.position.z += p.vz * clampedDt;
      p.mesh.scale.setScalar(p.scale0 * (1 + prog * 2.2));
      p.mat.opacity = 0.42 * (1 - prog);
    }

    for (const spk of this.sparkPool) {
      if (spk.life <= 0) continue;
      spk.life -= clampedDt;
      if (spk.life <= 0) {
        spk.mesh.visible = false;
        continue;
      }
      spk.vy -= 14 * clampedDt;
      spk.mesh.position.x += spk.vx * clampedDt;
      spk.mesh.position.y += spk.vy * clampedDt;
      spk.mesh.position.z += spk.vz * clampedDt;
      spk.mat.opacity = spk.life / spk.maxLife;
    }

    // Dynamic 3D Chase Camera (or Title Showcase Orbit)
    if (state.phase === 'title') {
      this.titleOrbitAngle += clampedDt * 0.38;
      const dist = 6.0;
      const ox = Math.sin(this.titleOrbitAngle) * dist;
      const oz = Math.cos(this.titleOrbitAngle) * dist;
      this.camera.position.set(
        carWorld.x + ox,
        carWorld.y + 2.55,
        carWorld.z + oz,
      );
      this.camera.lookAt(carWorld.x, carWorld.y + 1.0, carWorld.z + 0.4);
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
      this.camInit = false;
    } else {
      // Swing camera gently outward into drift while staying strictly inside the highway corridor!
      const targetSwing = -state.driftAngle * 2.25;
      this.camSwing +=
        (targetSwing - this.camSwing) * Math.min(1, clampedDt * 6.5);

      const camBack = state.nitroActive ? 8.1 : 7.3;
      const camHeight = state.nitroActive ? 2.9 : 3.2;
      const camS = Math.max(0, state.s - camBack);
      const behindStart = Math.max(0, camBack - state.s);
      const camLatLimit = hw - 0.85;
      const camLat = Math.max(
        -camLatLimit,
        Math.min(camLatLimit, state.lateral * 0.72 + this.camSwing * 0.75),
      );
      const camRoad = trackToWorld(track, camS, camLat, 0);
      const camX = camRoad.x - camRoad.sample.fwdX * behindStart;
      const camZ = camRoad.z - camRoad.sample.fwdZ * behindStart;
      const camSurfaceY =
        camRoad.y - Math.tan(camRoad.sample.pitch) * behindStart;
      const minCamY = Math.max(
        camSurfaceY + 2.45,
        carWorld.y + camHeight - sp.pitch * 3.0,
      );
      const desiredPos = new THREE.Vector3(camX, minCamY, camZ);

      const lookRoad = trackToWorld(
        track,
        state.s + 15.5,
        Math.max(
          -camLatLimit,
          Math.min(camLatLimit, state.lateral * 0.55 + state.driftAngle * 2.1),
        ),
        1.35,
      );
      const desiredLook = new THREE.Vector3(lookRoad.x, lookRoad.y, lookRoad.z);

      if (!this.camInit) {
        this.camPos.copy(desiredPos);
        this.camLook.copy(desiredLook);
        this.camInit = true;
      } else {
        const followLerp = Math.min(1, clampedDt * 12.0);
        this.camPos.lerp(desiredPos, followLerp);
        this.camLook.lerp(desiredLook, Math.min(1, clampedDt * 15.0));
      }

      // Guardrail / Nitro camera shake
      const shakeAmt =
        state.cameraShake * 0.24 + (state.nitroActive ? 0.035 : 0);
      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

      this.camera.position.set(
        this.camPos.x + sx,
        this.camPos.y + sy,
        this.camPos.z,
      );
      this.camera.lookAt(this.camLook);

      // Subtle horizon tilt matching inward road banking & drift
      this.camera.rotation.z += sp.banking * 0.25 - state.driftAngle * 0.065;

      // Dynamic FOV surge during Nitro & high speed
      const speedFov = Math.min(7, (state.speed / 65) * 7);
      const targetFov = 61 + speedFov + (state.nitroActive ? 11 : 0);
      this.camFov += (targetFov - this.camFov) * Math.min(1, clampedDt * 6.0);
      if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Keep Sky Dome & Stars centered on camera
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
