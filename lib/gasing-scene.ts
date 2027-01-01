// Full 60 FPS Three.js WebGL2 diorama renderer for Crown of the Gasing.
// Features tapered 3D luminous ribbon trails, thick braided catenary silk whip-cord,
// live GLSL shockwave ripples, falling 3D monsoon rain, rising kiln embers,
// astrolabe magnet vortex, 3D Dora & Enzo riders, and sunlit Forge turntable mode.

import * as THREE from 'three';
import { type BossPatternKind, coreById } from './gasing-data.js';
import { GasingState, TopEntity, bowlHeightAt, counterTarget, counterWindow } from './gasing-game.js';
import { ArenaRig, RiderKind, TopRig, buildArenaDiorama, buildGasingTopRig } from './gasing-models.js';
import { GasingCamera } from './gasing-camera.js';
import { buildRider } from './gasing-riders.js';
import { makeMagnet, makeTurntable } from './gasing-cues.js';
import { trailStamp, softDisc } from './gasing-textures.js';
import { createVignette, lightSculptures, createSkyDomeMaterial } from './gasing-shaders.js';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  color: THREE.Color;
}

interface RibbonTrail {
  points: THREE.Vector3[];
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshBasicMaterial;
}

const MAX_PARTICLES = 280;
const TRAIL_SEGS = 18;
const WHIP_SEGS = 14;

// Rigs are not shared. Release geometry, texture uniforms and maps as soon
// as a player previews a new part or leaves a bowl, including transient FX.
function release(root: THREE.Object3D) {
  root.removeFromParent();
  const maps = new Set<THREE.Texture>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      const materials: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uMap) maps.add(mat.uniforms.uMap.value);
        if ('map' in mat && mat.map instanceof THREE.Texture) maps.add(mat.map);
        mat.dispose();
      }
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
    }
  });
  for (const texture of maps) texture.dispose();
}

export class GasingScene {
  private readonly stage = makeTurntable();
  private readonly magnet = makeMagnet();
  private replayFrame = 0;
  private replayStart = 0;
  private readonly coach = buildRider(false, false);
  private readonly enzoGroup = this.coach.root;
  private response = 0;
  private releaseKick = 0;
  private studioIdle = 0;
  private lastReplay = false;
  private lastClock = 0;
  private lastEvents = new WeakSet<object>();
  private reduced = false;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private readonly director = new GasingCamera();
  readonly dashCue = { current: null as HTMLDivElement | null };
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.PointLight;
  private flashLight: THREE.PointLight;

  private arenaRig: ArenaRig | null = null;
  private loadedArenaIndex = -1;
  private mirrored = false;
  private pattern: BossPatternKind = 'mortar';

  private playerRig: TopRig | null = null;
  private rivalRigs = new Map<string, TopRig>();

  // Thick braided 3D Silk Whip-Cord (ribbon mesh instead of 1px WebGL line!)
  private whipMesh: THREE.Mesh;
  private whipGeo: THREE.BufferGeometry;
  private whipMat: THREE.MeshBasicMaterial;

  // Thick glowing Twin Aces Tether Ribbon
  private twinTetherMesh: THREE.Mesh;
  private twinTetherMat: THREE.MeshBasicMaterial;

  // Astrolabe Magnet Vortex Ring

  // Launch Aim Arrow + Tension Ring
  private aimGroup: THREE.Group;

  private aimGaugeRing: THREE.Mesh;

  private sparkMeshes = new Map<number, THREE.Mesh>();
  private trails = new Map<string, RibbonTrail>();

  // Instanced burst particles + ambient fireflies + monsoon 3D rain streaks
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private ambientPoints: THREE.Points;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private dummy = new THREE.Object3D();

  // Camera smoothing

  private lastPhase = '';
  private forgeYaw = -0.32;
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.981;

    this.scene = new THREE.Scene();
    this.scene.add(this.stage, this.magnet.field);
    this.scene.add(createVignette());
    lightSculptures(this.stage);
    lightSculptures(this.enzoGroup);

    this.skyMat = createSkyDomeMaterial('#1a1428', '#8a4c2d');
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(75, 24, 18), this.skyMat);
    this.scene.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(0xffeed9, 0x975068, 1.252);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd89c, 2.026);
    this.sunLight.position.set(-11, 19, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 50;
    const d = 14;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.PointLight(0xff9c4a, 71, 44);
    this.rimLight.position.set(9, 6, -8);
    this.scene.add(this.rimLight);

    this.flashLight = new THREE.PointLight(0xffe07a, 0, 18);
    this.scene.add(this.flashLight);

    // 3D Enzo on the bowl rim

    this.enzoGroup.scale.setScalar(1.34);
    this.scene.add(this.enzoGroup);

    // Thick glowing 3D braided silk whip-cord ribbon mesh
    this.whipGeo = this.createRibbonGeometry(WHIP_SEGS);
    this.whipMat = new THREE.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const silk = document.createElement('canvas');
    silk.width = 64;
    silk.height = 16;
    const weave = silk.getContext('2d')!;
    weave.fillStyle = '#93503a';
    weave.fillRect(0, 0, 64, 16);
    weave.lineWidth = 9;
    weave.strokeStyle = '#ffffe8';
    for (let i = 0; i < 6; i++) {
      weave.beginPath();
      weave.moveTo(i * 16 - 14, 0);
      weave.lineTo(i * 16, 16);
      weave.stroke();
    }
    this.whipMat.map = new THREE.CanvasTexture(silk);
    this.whipMat.map.wrapS = THREE.RepeatWrapping;
    this.whipMat.map.repeat.x = 7;
    this.whipMesh = new THREE.Mesh(this.whipGeo, this.whipMat);
    this.whipMesh.frustumCulled = false;
    this.scene.add(this.whipMesh);

    // Thick glowing Twin Aces tether beam
    this.twinTetherMat = new THREE.MeshBasicMaterial({
      color: 0x5effbe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.twinTetherMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 8), this.twinTetherMat);
    this.scene.add(this.twinTetherMesh);

    // Launch Aim Arrow + Tension Ring
    this.aimGroup = new THREE.Group();
    this.aimGaugeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.48, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.aimGaugeRing.rotation.x = -Math.PI / 2;
    this.aimGaugeRing.position.y = 0.212;
    this.aimGroup.add(this.aimGaugeRing);
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);

    // Instanced burst particles
    const pGeo = new THREE.OctahedronGeometry(0.15, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    // Ambient twilight fireflies / kiln embers
    const ambCount = 130;
    const ambPos = new Float32Array(ambCount * 3);
    for (let i = 0; i < ambCount; i++) {
      ambPos[i * 3] = (Math.random() - 0.5) * 34;
      ambPos[i * 3 + 1] = 0.5 + Math.random() * 14;
      ambPos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const ambGeo = new THREE.BufferGeometry();
    ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
    this.ambientPoints = new THREE.Points(
      ambGeo,
      new THREE.PointsMaterial({
        map: softDisc(),
        color: 0xffdf99,
        size: 0.218,
        transparent: true,
        opacity: 0.826,
        depthWrite: false,
      })
    );
    this.scene.add(this.ambientPoints);

    // 3D Falling Monsoon Rain Streaks (visible on Arena 3 Monsoon Verandah!)
    const rainCount = 140;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 28;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 28;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.25;
      this.rainPositions[i * 6 + 4] = ry - 1.35;
      this.rainPositions[i * 6 + 5] = rz + 0.15;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0x9ceeff, transparent: true, opacity: 0.42 })
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    this.resize();
  }

  private createRibbonGeometry(segments: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array(segments * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    const uv = new Float32Array(segments * 4);
    for (let i = 0; i < segments; i++) {
      uv[i * 4] = uv[i * 4 + 2] = i / (segments - 1);
      uv[i * 4 + 3] = 1;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(indices);
    return geo;
  }

  private writeRibbonPoints(geo: THREE.BufferGeometry, pts: THREE.Vector3[], baseWidth: number, taper: boolean) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const n = Math.min(pts.length, pos.count / 2);
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const cur = pts[i];
      const next = pts[Math.min(n - 1, i + 1)];
      const prev = pts[Math.max(0, i - 1)];
      dir.subVectors(next, prev);
      if (dir.lengthSq() < 0.0001) dir.set(1, 0, 0);
      else dir.normalize();
      side.crossVectors(dir, up);
      if (side.lengthSq() < 0.0001) side.set(0, 0, 1);
      else side.normalize();
      const w = taper ? baseWidth * (1 - i / Math.max(1, n - 1)) : baseWidth;
      pos.setXYZ(i * 2, cur.x + side.x * w, cur.y + side.y * w, cur.z + side.z * w);
      pos.setXYZ(i * 2 + 1, cur.x - side.x * w, cur.y - side.y * w, cur.z - side.z * w);
    }
    pos.needsUpdate = true;
  }

  public resize() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    this.director.resize(w, h);
  }

  public spinForgePreview(deltaYaw: number) {
    this.forgeYaw += deltaYaw;
    this.studioIdle = 0;
  }

  public dispose() {
    release(this.scene);
    this.renderer.resetState();
    this.sunLight.shadow.dispose();
    this.renderer.dispose();
  }

  private ensureArena(state: GasingState) {
    // Career challengers can bring any of the seven weapon families.
    // Two-player puddles and exit positions differ even on the same table.
    this.pattern = state.arena.bossPattern;
    const mirrored = state.mode === 'versus';
    if (this.loadedArenaIndex === state.arenaIndex && this.mirrored === mirrored && this.arenaRig) return;
    this.mirrored = mirrored;
    if (this.arenaRig) {
      release(this.arenaRig.root);
    }
    this.arenaRig = buildArenaDiorama(state.arena, state);
    lightSculptures(this.arenaRig.root);
    this.scene.add(this.arenaRig.root);
    this.loadedArenaIndex = state.arenaIndex;

    const pal = state.arena.palette;
    this.skyMat.uniforms.uTop.value.set(pal.skyTop);
    this.skyMat.uniforms.uBottom.value.set(pal.skyBottom);
    this.scene.fog = new THREE.Fog(pal.fog, 23, 49);
    this.hemiLight.color.setHex(pal.ambient).lerp(new THREE.Color(0xfff4eb), 0.6);
    this.sunLight.color.setHex(pal.sun).lerp(new THREE.Color(0xffebd7), 0.46);
    this.rimLight.color.setHex(pal.rimLight);

    // Tailor ambient motes & monsoon rain per arena!
    const ambMat = this.ambientPoints.material as THREE.PointsMaterial;
    if (state.arena.hazard === 'kiln') {
      ambMat.color.setHex(0xff7722);
      ambMat.size = 0.24;
    } else if (state.arena.hazard === 'astrolabe') {
      ambMat.color.setHex(0xb8c2ff);
      ambMat.size = 0.2;
    } else {
      ambMat.color.setHex(0xffdf99);
      ambMat.size = 0.17;
    }
    this.rainLines.visible = state.arena.hazard === 'monsoon';

    for (const tr of this.trails.values()) release(tr.mesh);
    this.trails.clear();
  }

  private syncTopMesh(top: TopEntity, existing: TopRig | null, riderKind: RiderKind): TopRig {
    const sig = `${top.crown}-${top.core}-${top.tip}-${top.color}-${top.trimColor}-${riderKind}-${top.isDecoy}-${this.pattern}-${top.scale}-${top.accentColor}`;
    if (existing && existing.signatureKey === sig) return existing;
    if (existing) {
      release(existing.root);
      release(existing.lane.mesh);
    }
    const rig = buildGasingTopRig(
      top.crown,
      top.core,
      top.tip,
      top.color,
      top.trimColor,
      top.accentColor,
      top.scale,
      riderKind,
      top.isDecoy,
      this.pattern
    );
    lightSculptures(rig.root);
    this.scene.add(rig.root, rig.lane.mesh);
    return rig;
  }

  private updateTopVisual(rig: TopRig, top: TopEntity, dt: number, state: GasingState) {
    const studio = state.phase === 'forge';
    const player = top.isPlayer;
    const win = (player ? state.phase === 'victory' : state.phase === 'defeat') && top.alive;
    const driving = state.phase === 'duel';
    rig.root.visible = studio ? player : top.alive || top.ringOut || top.spinOut;
    if (studio) rig.lane.mesh.visible = false;
    else rig.lane.update(state, top, this.time);
    if (!rig.root.visible) return;
    const live = !top.spinOut && !top.ringOut && !studio;
    const charge = player && state.phase === 'launch' ? state.launchCharge : 0;
    const tiltX = studio ? 0 : top.tiltX,
      tiltZ = studio ? 0 : top.tiltZ;
    const impact = (rig.recoil = Math.max(0, rig.recoil - dt * 4.3));
    const t = this.time;
    if (studio) rig.root.position.set(0, -0.017, 0);
    else rig.root.position.set(top.x, top.y, top.z);
    rig.root.rotation.y = studio ? this.forgeYaw : 0;
    rig.tiltGroup.rotation.set(
      tiltX + 0.053 * impact * Math.sin(t * 31),
      0,
      tiltZ - 0.094 * charge + 0.104 * impact
    );
    rig.tiltGroup.scale.y = 1 - 0.084 * impact - 0.048 * charge;
    rig.spinGroup.rotation.y = studio ? t * 0.29 : top.spinAngle + charge * 5.733 + (win ? t * 3.244 : 0);
    const slope = (2 * state.arena.bowlDepth) / state.arena.bowlRadius ** 2;
    rig.ballast.rotation.set(-top.z * slope, 0, top.x * slope);
    rig.ballast.visible = live;
    rig.insignia?.(top, t);
    const rpmFrac = Math.min(1.2, top.rpm / Math.max(1, top.maxRpm));
    const distress = Math.max(top.precession, 1 - rpmFrac);
    rig.wounds.visible = !studio && distress > 0.422;
    rig.wounds.material.opacity = Math.min(0.941, (distress - 0.42) * 2.45);
    rig.shell.visible = live && (top.guardTimer > 0 || top.invulnTimer > 0);
    rig.shell.material.uniforms.uPulse.value = 0.91 + 0.081 * Math.sin(t * 16);
    rig.shell.material.uniforms.uTint.value.setHex(top.guardTimer > 0 ? 0x8eeeff : 0xffef6a);
    rig.coreMat.emissiveIntensity = 0.632 + top.momentum * 1.022 + top.heat * 3.411 + impact * 2.83;
    rig.coreMat.emissive.setHex(
      top.heat > 0.88 ? 0xff5b1d : top.momentum > 0.82 ? 0xffffff : coreById(top.core).glowColor
    );
    if (rig.riderGroup) {
      const speed = Math.hypot(top.vx, top.vz);
      const target =
        studio || win
          ? 0
          : driving && speed > 0.56
            ? Math.atan2(top.vx, Math.abs(top.vz) * 0.52 + 0.85) * 0.77
            : player
              ? 0.54
              : -0.54;
      const delta = target - rig.riderGroup.rotation.y;
      rig.riderGroup.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) * (studio ? 1 : 1 - Math.exp(-dt * 11.8));
      rig.actor?.animate(t, {
        studio,
        drive: studio ? 0 : Math.min(1, speed * 0.057 + charge * 0.59),
        recoil: impact,
        cheer: win,
        slump: !studio && (top.spinOut || top.ringOut),
      });
    }
    rig.auraMat.uniforms.uTime.value = this.time;
    rig.auraMat.uniforms.uIntensity.value =
      top.ringOut || !top.alive
        ? 0
        : (0.246 + rpmFrac * 0.486 + top.momentum * 0.56 + top.heat * 0.62) *
          (top.dashTimer > 0 || top.whipBoostTimer > 0 ? 1.55 : 1.0);
    if (top.blazeTimer > 0 || top.heat > 0.7) {
      rig.auraMat.uniforms.uColor.value.setHex(0xff5a1f);
    } else if (top.whipBoostTimer > 0) {
      rig.auraMat.uniforms.uColor.value.setHex(0xffe46b);
    } else if (top.precession > 0.73) {
      rig.auraMat.uniforms.uColor.value.setHex(0xff2913);
    } else if (top.isPlayer) {
      rig.auraMat.uniforms.uColor.value.setHex(coreById(top.core).glowColor);
    } else {
      rig.auraMat.uniforms.uColor.value.setHex(top.accentColor);
    }

    const teleMat = rig.telegraphRing.material as THREE.MeshBasicMaterial;
    if (!top.isPlayer && top.telegraphTimer > 0 && top.alive && !top.ringOut) {
      const ready = counterWindow(top);
      const pulse = ready ? 1 : 0.744 + 0.219 * Math.sin(this.time * 22);
      teleMat.opacity = 0.78 * pulse;
      teleMat.color.setHex(
        ready
          ? 0xffff8f
          : top.telegraphKind === 'magnet'
            ? 0x9b87ff
            : top.telegraphKind === 'scissor'
              ? 0x5effbe
              : top.telegraphKind === 'ring'
                ? 0xff922b
                : 0xff3b30
      );
      const prog = 1 - top.telegraphTimer / Math.max(0.05, top.telegraphMax);
      const sc = 1.65 - prog * 0.65;
      rig.telegraphRing.scale.set(sc, sc, 1);
    } else if (driving && top.momentum > 0.71) {
      teleMat.opacity = 0.34 * top.momentum;
      teleMat.color.setHex(0xffee9c);
      rig.telegraphRing.scale.set(0.884, 0.884, 1);
    } else {
      teleMat.opacity = 0;
    }
  }

  private updateTrail(top: TopEntity, active: boolean) {
    let tr = this.trails.get(top.id);
    if (!tr && !active) return;
    if (!tr) {
      const pts = Array.from({ length: TRAIL_SEGS }, () => new THREE.Vector3(top.x, top.y + 0.25, top.z));
      const geo = this.createRibbonGeometry(TRAIL_SEGS);
      const col = top.isPlayer ? coreById(top.core).glowColor : top.accentColor;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        map: trailStamp(),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      tr = { points: pts, mesh, geo, mat };
      this.trails.set(top.id, tr);
    }
    tr.mesh.visible = active && !this.reduced && top.alive && !top.ringOut;
    if (!tr.mesh.visible) return;
    tr.mat.color.setHex(
      top.blazeTimer > 0
        ? 0xff6222
        : top.whipBoostTimer > 0
          ? 0xffe875
          : top.isPlayer
            ? coreById(top.core).glowColor
            : top.accentColor
    );
    tr.mat.opacity = top.dashTimer > 0 || top.blazeTimer > 0 ? 0.94 : 0.43 + top.momentum * 0.31;
    for (let i = tr.points.length - 1; i > 0; i--) {
      tr.points[i].copy(tr.points[i - 1]);
    }
    tr.points[0].set(top.x, top.y + 0.24, top.z);
    const width = top.dashTimer > 0 || top.blazeTimer > 0 ? 0.728 : 0.31 + 0.27 * top.momentum;
    this.writeRibbonPoints(tr.geo, tr.points, width, true);
  }

  private burstParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 8) {
    const base = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * s,
        vy: 2.2 + Math.random() * 6.4,
        vz: Math.sin(a) * s,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.48,
        size: 0.65 + Math.random() * 0.95,
        color: base.clone().offsetHSL((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.12),
      });
    }
  }

  public render(
    state: GasingState,
    dt: number,
    options: { replay?: boolean; reducedMotion?: boolean; replayPlaying?: boolean; replayFrame?: number } = {}
  ) {
    const replay = !!options.replay;
    this.reduced = !!options.reducedMotion;
    const studio = state.phase === 'forge';
    const frame = options.replayFrame ?? 0;
    const sought = replay && (frame < this.replayFrame || frame - this.replayFrame > 7);
    const resetTracks =
      this.lastReplay !== replay ||
      this.lastClock > state.elapsed + 0.12 ||
      this.lastPhase !== state.phase ||
      sought;
    if (replay && (!options.replayPlaying || this.replayFrame === frame) && options.replayFrame !== undefined)
      dt = 0;
    else if (replay && options.replayFrame !== undefined)
      dt = Math.min(6, Math.max(0, frame - this.replayFrame)) / 60;
    if (sought || this.lastReplay !== replay) this.lastEvents = new WeakSet();
    if (replay && !this.lastReplay) this.replayStart = this.time;
    this.replayFrame = frame;
    if (resetTracks) {
      this.flashLight.intensity = 0;
      this.particles.length = 0;
      for (const trail of this.trails.values()) release(trail.mesh);
      this.trails.clear();
      this.response = this.releaseKick = 0;
    }
    this.lastReplay = replay;
    this.lastClock = state.elapsed;

    this.time = replay && options.replayFrame !== undefined ? this.replayStart + frame / 60 : this.time + dt;
    this.studioIdle += dt;
    this.response = Math.max(0, this.response - dt * 2.615);
    this.releaseKick = Math.max(0, this.releaseKick - dt * 2.312);
    this.ensureArena(state);
    this.stage.visible = studio;
    this.sunLight.intensity = studio ? 2.115 : state.arenaIndex >= 2 ? 1.512 : 1.867;
    this.hemiLight.intensity = studio ? 1.492 : state.arenaIndex >= 2 ? 1.044 : 1.214;
    this.rimLight.intensity = studio ? 96 : state.arenaIndex === 6 ? 145 : 83;
    if (this.arenaRig) this.arenaRig.root.visible = !studio;
    this.skyMat.uniforms.uTop.value.set(studio ? '#184643' : state.arena.palette.skyTop);
    this.skyMat.uniforms.uBottom.value.set(studio ? '#321f21' : state.arena.palette.skyBottom);

    // 1. Sync player & rival sculpted 3D tops (Enzo rides P2 top in Versus mode!)
    this.playerRig = this.syncTopMesh(state.player, this.playerRig, 'dora');
    this.updateTopVisual(this.playerRig, state.player, dt, state);
    if (!replay || dt > 0) this.updateTrail(state.player, state.phase === 'duel');

    const activeIds = new Set<string>();
    for (const rival of state.rivals) {
      activeIds.add(rival.id);
      const rk: RiderKind = state.mode === 'versus' && rival.id === 'enzo-p2' ? 'enzo' : 'none';
      const rig = this.syncTopMesh(rival, this.rivalRigs.get(rival.id) ?? null, rk);
      this.rivalRigs.set(rival.id, rig);
      this.updateTopVisual(rig, rival, dt, state);
      if (state.phase === 'forge') rig.root.visible = false;
      if (!replay || dt > 0) this.updateTrail(rival, state.phase === 'duel');
    }
    for (const [id, rig] of this.rivalRigs.entries()) {
      if (!activeIds.has(id)) {
        release(rig.root);
        release(rig.lane.mesh);
        this.rivalRigs.delete(id);
        const tr = this.trails.get(id);
        if (tr) {
          release(tr.mesh);
          this.trails.delete(id);
        }
      }
    }

    // 2. Position Rim Enzo (hidden during Forge & 2P Versus since Enzo rides P2's top!)
    const rimDist = state.arena.bowlRadius + 0.39;
    const ex = Math.cos(state.enzoAngle) * rimDist;
    const ez = Math.sin(state.enzoAngle) * rimDist;
    const ey = bowlHeightAt(state.arena, state.arena.bowlRadius, 0) + 0.45;
    const cheerHop =
      state.phase === 'victory' ? Math.abs(Math.sin(this.time * 9)) * 0.55 : state.whipVisualTimer > 0 ? 0.28 : 0;
    this.enzoGroup.position.set(ex, ey + cheerHop, ez);
    this.enzoGroup.lookAt(state.player.x, ey + 0.4, state.player.z);
    this.coach.animate(this.time, {
      throwCord: Math.min(1, state.whipVisualTimer * 3.391),
      cheer: state.phase === 'victory',
      slump: state.phase === 'defeat',
      recoil: this.response * 0.489,
    });
    this.enzoGroup.visible = state.phase !== 'forge' && state.mode !== 'versus';

    // 3. Thick Braided 3D Catenary Silk Whip-Cord Ribbon!
    const showWhip =
      !studio &&
      state.mode !== 'versus' &&
      (state.whipVisualTimer > 0 || (state.phase === 'launch' && state.launchCharging));
    if (showWhip) {
      this.whipMesh.visible = true;
      if (this.whipMat.map) this.whipMat.map.offset.x = -this.time * 2.432;
      this.whipMat.opacity = state.phase === 'launch' ? 0.95 : Math.min(0.95, state.whipVisualTimer * 3.2);
      this.whipMat.color.setHex(state.whipVisualMode === 'save' ? 0x70f5ff : 0xffe48a);
      const start = this.coach.cordTip();
      const end = new THREE.Vector3(state.player.x, state.player.y + 0.85, state.player.z);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < WHIP_SEGS; i++) {
        const t = i / (WHIP_SEGS - 1);
        const p = new THREE.Vector3().lerpVectors(start, end, t);
        const sag =
          Math.sin(t * Math.PI) *
          (state.phase === 'launch' ? 0.45 * (1 - state.launchCharge) : 0.72 * Math.sin(this.time * 28));
        p.y += sag;
        pts.push(p);
      }
      this.writeRibbonPoints(this.whipGeo, pts, 0.085, false);
    } else {
      this.whipMesh.visible = false;
    }

    // 4. Twin Aces Glowing Jade Tether Cylinder
    const livingTwins = state.rivals.filter((r) => !r.isDecoy && r.alive && !r.ringOut);
    if (!studio && state.twinTetherActive && livingTwins.length >= 2) {
      const a = new THREE.Vector3(livingTwins[0].x, livingTwins[0].y + 0.75, livingTwins[0].z);
      const b = new THREE.Vector3(livingTwins[1].x, livingTwins[1].y + 0.75, livingTwins[1].z);
      const dist = a.distanceTo(b);
      this.twinTetherMesh.visible = true;
      this.twinTetherMat.opacity = 0.78 + 0.2 * Math.sin(this.time * 18);
      this.twinTetherMesh.position.lerpVectors(a, b, 0.5);
      this.twinTetherMesh.scale.set(1, dist, 1);
      this.twinTetherMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    } else {
      this.twinTetherMesh.visible = false;
    }

    // 5. Astrolabe Magnet Vortex Visual
    this.magnet.update(state, this.time);
    if (studio) this.magnet.field.visible = false;
    // 6. Launch Aim Arrow & Sweet-Spot Tension Ring
    this.aimGroup.visible = state.phase === 'launch';
    if (this.aimGroup.visible) {
      this.aimGroup.position.set(state.player.x, state.player.y, state.player.z);
      const grade = (2 * state.arena.bowlDepth) / state.arena.bowlRadius ** 2;
      this.aimGroup.rotation.set(-grade * state.player.z, 0, grade * state.player.x);
      const inSweet = state.launchCharge >= state.launchSweetMin && state.launchCharge <= state.launchSweetMax;
      const col = inSweet ? 0xffe45e : 0x81f6ff;
      (this.aimGaugeRing.material as THREE.MeshBasicMaterial).color.setHex(col);
      const rScale = 0.868 + state.launchCharge * 0.326;
      this.aimGaugeRing.scale.set(rScale, rScale, 1);
    }

    // 7. Collectible Spin Sparks
    const sparkIds = new Set<number>();
    for (const sp of studio ? [] : state.sparks) {
      sparkIds.add(sp.id);
      let mesh = this.sparkMeshes.get(sp.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.224).scale(1, 1.414, 1),
          new THREE.MeshBasicMaterial({ color: sp.color, toneMapped: false })
        );
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.287, 0.023, 5, 16),
          new THREE.MeshBasicMaterial({ color: 0xfff0a1, toneMapped: false })
        );
        halo.rotation.x = -0.71;
        mesh.add(halo);
        this.scene.add(mesh);
        this.sparkMeshes.set(sp.id, mesh);
      }
      mesh.position.set(
        sp.x,
        bowlHeightAt(state.arena, sp.x, sp.z) + 0.35 + Math.sin(this.time * 8 + sp.id) * 0.12,
        sp.z
      );
      mesh.rotation.y = this.time * 4 + sp.id;
      mesh.scale.setScalar(sp.maxAge - sp.age < 1 ? 0.77 + 0.23 * Math.sin(this.time * 24) : 1);
    }
    for (const [id, mesh] of this.sparkMeshes.entries()) {
      if (!sparkIds.has(id)) {
        release(mesh);
        this.sparkMeshes.delete(id);
      }
    }

    // 8. Arena Shader Uniforms & Diorama Animations
    const bossPhase = state.rivals[0]?.aiPhase ?? 1;
    if (this.arenaRig) {
      const uniforms = this.arenaRig.bowlMat.uniforms;
      uniforms.uTime.value = this.time;
      uniforms.uWind.value.set(
        Math.cos(state.tideAngle),
        Math.sin(state.tideAngle),
        state.tideTimer < 0.8 ? 1 : 0
      );
      uniforms.uFury.value = state.arenaIndex === 6 ? (bossPhase - 1) * 0.5 : 0;
      for (let i = 0; i < uniforms.uBodies.value.length; i++) {
        const b = i === 0 ? state.player : state.rivals[i - 1];
        const body = uniforms.uBodies.value[i];
        if (!b || b.ringOut) body.set(0, 0, 0, 0);
        else body.set(b.x, b.z, b.scale, b.isDecoy ? 0.441 : 1);
      }
      this.arenaRig.bowlMat.uniforms.uAstrolabeAngle.value = state.astrolabeAngle;
      for (let i = 0; i < 4; i++) {
        const u = this.arenaRig.bowlMat.uniforms[`uWave${i}`].value as THREE.Vector4;
        const sw = state.shockwaves[i];
        if (sw) {
          const fade = Math.max(0, 1 - sw.radius / sw.maxRadius);
          u.set(sw.x, sw.z, sw.radius, fade * sw.intensity);
          uniforms.uWaveTints.value[i].setHex(sw.color);
        } else {
          u.set(0, 0, -10, 0);
        }
      }

      for (let i = 0; i < this.arenaRig.coasterMeshes.length; i++) {
        const pad = state.coasters[i];
        const m = this.arenaRig.coasterMeshes[i].material as THREE.MeshStandardMaterial;
        if (pad) {
          m.emissiveIntensity = pad.cd <= 0 ? 0.359 + 0.223 * Math.sin(this.time * 5) : 0;
          m.opacity = pad.cd <= 0 ? 1 : 0.421;
        }
      }
      for (let i = 0; i < this.arenaRig.kilnVentMeshes.length; i++) {
        const v = state.kilnVents[i];
        const m = this.arenaRig.kilnVentMeshes[i].material as THREE.MeshStandardMaterial;
        if (v) m.emissiveIntensity = v.active ? 1.3 + 0.35 * Math.sin(this.time * 10) : 0.08;
        const flame = this.arenaRig.kilnFlameMeshes[i];
        if (flame && v) {
          const fm = flame.material as THREE.MeshBasicMaterial;
          fm.opacity = v.active ? 0.55 + 0.2 * Math.sin(this.time * 18 + i) : 0;
          flame.scale.set(1, v.active ? 0.9 + 0.25 * Math.sin(this.time * 15 + i) : 0.1, 1);
        }
      }
      for (let i = 0; i < this.arenaRig.bumperMeshes.length; i++) {
        const b = state.bumpers[i];
        const m = this.arenaRig.bumperMeshes[i].material as THREE.MeshStandardMaterial;
        if (b) {
          m.emissive.setHex(0xffd257);
          m.emissiveIntensity = b.flash * 2.2;
        }
      }

      this.arenaRig.neighbourhood(this.reduced ? 0 : this.time, this.reduced ? 0 : this.response, bossPhase);
    }
    this.rainLines.visible = state.arenaIndex === 2 && !studio && !this.reduced;
    // 9. Animate 3D Falling Monsoon Rain & Rising Kiln Embers
    if (this.rainLines.visible) {
      const pos = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        this.rainPositions[i + 1] -= 24 * dt;
        this.rainPositions[i + 4] -= 24 * dt;
        if (this.rainPositions[i + 1] < -2) {
          const rx = (Math.random() - 0.5) * 28;
          const ry = 16 + Math.random() * 4;
          const rz = (Math.random() - 0.5) * 28;
          this.rainPositions[i] = rx;
          this.rainPositions[i + 1] = ry;
          this.rainPositions[i + 2] = rz;
          this.rainPositions[i + 3] = rx - 0.25;
          this.rainPositions[i + 4] = ry - 1.35;
          this.rainPositions[i + 5] = rz + 0.15;
        }
      }
      pos.needsUpdate = true;
    }

    // 10. Burst Particles & Clash Flash Light
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 85);
    for (const ev of state.events) {
      if (studio || this.lastEvents.has(ev) || this.reduced) continue;
      this.lastEvents.add(ev);
      if (ev.type === 'launch') this.releaseKick = ev.perfect ? 1 : 0.62;
      if (['break', 'counter', 'cut', 'ringout', 'clash', 'spinout', 'phase2'].includes(ev.type)) {
        this.response = Math.min(1, ev.intensity);
        for (const top of [state.player, ...state.rivals]) {
          const rig = top.isPlayer ? this.playerRig : this.rivalRigs.get(top.id);
          if (rig && Math.hypot(ev.x - top.x, ev.z - top.z) < 2.826) rig.recoil = this.response;
        }
      }
      if (ev.type === 'cut' || ev.type === 'break' || ev.type === 'phase2') {
        this.burstParticles(ev.x, ev.y + 0.812, ev.z, 48, ev.type === 'cut' ? 0x67ffec : 0xffcf78, 8.322);
      }
      if (ev.type === 'clash' || ev.type === 'counter') {
        const n = ev.type === 'counter' ? 46 : 24;
        this.burstParticles(
          ev.x,
          ev.y,
          ev.z,
          n,
          ev.type === 'counter' ? 0xfff08a : 0xffaa38,
          ev.type === 'counter' ? 12.5 : 8.8
        );
        this.flashLight.position.set(ev.x, ev.y + 1.2, ev.z);
        this.flashLight.color.setHex(ev.type === 'counter' ? 0xfff099 : 0xff9f38);
        this.flashLight.intensity = ev.type === 'counter' ? 19.2 : 8.88;
      } else if (ev.type === 'ringout' || ev.type === 'spinout') {
        this.burstParticles(ev.x, ev.y, ev.z, 40, 0xffd257, 11.5);
      } else if (ev.type === 'launch' || ev.type === 'whip') {
        this.burstParticles(ev.x, ev.y + 0.4, ev.z, ev.perfect ? 32 : 18, ev.perfect ? 0xffe875 : 0x70f0ff, 9.2);
      } else if (ev.type === 'decoy_break') {
        this.burstParticles(ev.x, ev.y, ev.z, 26, 0x56c9e8, 9);
      } else if (ev.type === 'blaze') {
        this.burstParticles(ev.x, ev.y, ev.z, 20, 0xff5a18, 7.5);
      } else if (ev.type === 'spark' || ev.type === 'coaster' || ev.type === 'bumper') {
        this.burstParticles(ev.x, ev.y, ev.z, 12, 0xffe066, 6.2);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 18 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
    }
    this.particleMesh.count = this.particles.length;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      const life = 1 - pt.age / pt.maxAge;
      this.dummy.position.set(pt.x, pt.y, pt.z);
      const scale = pt.size * life;
      this.dummy.scale.set(scale * 0.51, scale * (1 + 0.12 * Math.abs(pt.vy)), scale * 0.53);
      this.dummy.rotation.set(pt.age * 8, pt.age * 11, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, pt.color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    this.ambientPoints.visible = !this.reduced;
    this.ambientPoints.rotation.y = this.time * 0.045;
    this.skyMat.uniforms.uTime.value = this.time;

    if (studio && this.studioIdle > 2 && !this.reduced) this.forgeYaw += Math.sin(this.time * 0.722) * dt * 0.203;
    const cut = resetTracks && (!replay || sought || this.lastPhase !== 'duel');
    this.director.frame(state, dt, {
      time: this.time,
      kick: this.releaseKick,
      reduced: this.reduced,
      replay,
      cut,
    });
    this.lastPhase = state.phase;
    this.renderer.render(this.scene, this.director.camera);

    // Keep the cue on the rendered top between slower HUD updates.
    const cue = this.dashCue.current;
    if (cue) {
      const target = !replay && counterTarget(state);
      if (cue.hidden !== !target) cue.hidden = !target;
      if (target) {
        const { x, y, side } = this.director.dashAnchor(target, state.player);
        cue.dataset.side = side;
        cue.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    }
  }
}
