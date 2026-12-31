// Full 60 FPS Three.js WebGL2 diorama renderer for Crown of the Gasing.
// Features tapered 3D luminous ribbon trails, thick braided catenary silk whip-cord,
// live GLSL shockwave ripples, falling 3D monsoon rain, rising kiln embers,
// astrolabe magnet vortex, 3D Dora & Enzo riders, and sunlit Forge turntable mode.

import * as THREE from 'three';
import { coreById } from './gasing-data.js';
import { GasingState, TopEntity, bowlHeightAt } from './gasing-game.js';
import { ArenaRig, RiderKind, TopRig, buildArenaDiorama, buildChinchilla3D, buildGasingTopRig } from './gasing-models.js';
import { createSkyDomeMaterial } from './gasing-shaders.js';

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

export class GasingScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.PointLight;
  private flashLight: THREE.PointLight;

  private arenaRig: ArenaRig | null = null;
  private loadedArenaIndex = -1;

  private playerRig: TopRig | null = null;
  private rivalRigs = new Map<string, TopRig>();
  private enzoGroup: THREE.Group;

  // Thick braided 3D Silk Whip-Cord (ribbon mesh instead of 1px WebGL line!)
  private whipMesh: THREE.Mesh;
  private whipGeo: THREE.BufferGeometry;
  private whipMat: THREE.MeshBasicMaterial;

  // Thick glowing Twin Aces Tether Ribbon
  private twinTetherMesh: THREE.Mesh;
  private twinTetherMat: THREE.MeshBasicMaterial;

  // Astrolabe Magnet Vortex Ring
  private magnetVortex: THREE.Mesh;

  // Launch Aim Arrow + Tension Ring
  private aimGroup: THREE.Group;
  private aimShaft: THREE.Mesh;
  private aimHead: THREE.Mesh;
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
  private camPos = new THREE.Vector3(0, 14.5, 16.5);
  private camLook = new THREE.Vector3(0, 0.8, 0);
  private lastPhase = '';
  private forgeYaw = 0.6;
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 160);
    this.camera.position.copy(this.camPos);

    this.skyMat = createSkyDomeMaterial('#1a1428', '#8a4c2d');
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(75, 24, 18), this.skyMat);
    this.scene.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(0xffe7c2, 0x30202e, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd89c, 2.05);
    this.sunLight.position.set(12, 22, 11);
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

    this.rimLight = new THREE.PointLight(0xff9c4a, 2.3, 44);
    this.rimLight.position.set(-10, 8, -11);
    this.scene.add(this.rimLight);

    this.flashLight = new THREE.PointLight(0xffe07a, 0, 18);
    this.scene.add(this.flashLight);

    // 3D Enzo on the bowl rim
    this.enzoGroup = buildChinchilla3D(false);
    this.enzoGroup.scale.setScalar(1.16);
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

    // Astrolabe Magnet Vortex Ring
    this.magnetVortex = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 4.4, 36),
      new THREE.MeshBasicMaterial({
        color: 0x9b87ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.magnetVortex.rotation.x = -Math.PI / 2;
    this.magnetVortex.position.y = 0.25;
    this.scene.add(this.magnetVortex);

    // Launch Aim Arrow + Tension Ring
    this.aimGroup = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.92 });
    this.aimShaft = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.26), arrowMat);
    this.aimShaft.position.set(1.8, 0.24, 0);
    this.aimGroup.add(this.aimShaft);
    this.aimHead = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.76, 8), arrowMat);
    this.aimHead.rotation.z = -Math.PI / 2;
    this.aimHead.position.set(3.25, 0.24, 0);
    this.aimGroup.add(this.aimHead);
    this.aimGaugeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.48, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.aimGaugeRing.rotation.x = -Math.PI / 2;
    this.aimGaugeRing.position.y = 0.16;
    this.aimGroup.add(this.aimGaugeRing);
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);

    // Instanced burst particles
    const pGeo = new THREE.OctahedronGeometry(0.15, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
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
      new THREE.PointsMaterial({ color: 0xffdf99, size: 0.17, transparent: true, opacity: 0.68 })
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public spinForgePreview(deltaYaw: number) {
    this.forgeYaw += deltaYaw;
  }

  public dispose() {
    this.renderer.dispose();
  }

  private ensureArena(state: GasingState) {
    if (this.loadedArenaIndex === state.arenaIndex && this.arenaRig) return;
    if (this.arenaRig) {
      this.scene.remove(this.arenaRig.root);
    }
    this.arenaRig = buildArenaDiorama(state.arena);
    this.scene.add(this.arenaRig.root);
    this.loadedArenaIndex = state.arenaIndex;

    const pal = state.arena.palette;
    this.skyMat.uniforms.uTop.value.set(pal.skyTop);
    this.skyMat.uniforms.uBottom.value.set(pal.skyBottom);
    this.scene.fog = new THREE.FogExp2(pal.fog, 0.0155);
    this.hemiLight.color.setHex(pal.ambient);
    this.sunLight.color.setHex(pal.sun);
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

    for (const tr of this.trails.values()) this.scene.remove(tr.mesh);
    this.trails.clear();
  }

  private syncTopMesh(top: TopEntity, existing: TopRig | null, riderKind: RiderKind): TopRig {
    const sig = `${top.crown}-${top.core}-${top.tip}-${top.color}-${top.trimColor}-${riderKind}-${top.isDecoy}`;
    if (existing && existing.signatureKey === sig) return existing;
    if (existing) this.scene.remove(existing.root);
    const rig = buildGasingTopRig(
      top.crown,
      top.core,
      top.tip,
      top.color,
      top.trimColor,
      top.accentColor,
      top.scale,
      riderKind,
      top.isDecoy
    );
    this.scene.add(rig.root);
    return rig;
  }

  private updateTopVisual(rig: TopRig, top: TopEntity, dt: number) {
    rig.root.visible = top.alive || top.ringOut;
    rig.root.position.set(top.x, top.y, top.z);
    rig.tiltGroup.rotation.x = top.tiltX;
    rig.tiltGroup.rotation.z = top.tiltZ;
    rig.spinGroup.rotation.y = top.spinAngle;

    if (rig.riderGroup) {
      const spd = Math.hypot(top.vx, top.vz);
      if (spd > 0.4) {
        const targetYaw = Math.atan2(top.vx, top.vz);
        let diff = targetYaw - rig.riderGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.riderGroup.rotation.y += diff * Math.min(1, dt * 10);
      }
      rig.riderGroup.position.y = 1.02 + Math.sin(this.time * 12) * 0.025 + (top.dashTimer > 0 ? 0.09 : 0);
    }

    const rpmFrac = Math.min(1.2, top.rpm / Math.max(1, top.maxRpm));
    rig.auraMat.uniforms.uTime.value = this.time;
    rig.auraMat.uniforms.uIntensity.value =
      top.ringOut || !top.alive
        ? 0
        : (0.3 + rpmFrac * 0.65) * (top.dashTimer > 0 || top.whipBoostTimer > 0 ? 1.55 : 1.0);
    if (top.blazeTimer > 0) {
      rig.auraMat.uniforms.uColor.value.setHex(0xff5a1f);
    } else if (top.whipBoostTimer > 0) {
      rig.auraMat.uniforms.uColor.value.setHex(0xffe46b);
    } else if (top.isPlayer) {
      rig.auraMat.uniforms.uColor.value.setHex(coreById(top.core).glowColor);
    } else {
      rig.auraMat.uniforms.uColor.value.setHex(top.accentColor);
    }

    const teleMat = rig.telegraphRing.material as THREE.MeshBasicMaterial;
    if (!top.isPlayer && top.telegraphTimer > 0 && top.alive && !top.ringOut) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 22);
      teleMat.opacity = 0.78 * pulse;
      teleMat.color.setHex(
        top.telegraphKind === 'magnet'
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
    } else {
      teleMat.opacity = 0;
    }
  }

  private updateTrail(top: TopEntity, active: boolean) {
    let tr = this.trails.get(top.id);
    if (!tr) {
      const pts = Array.from({ length: TRAIL_SEGS }, () => new THREE.Vector3(top.x, top.y + 0.25, top.z));
      const geo = this.createRibbonGeometry(TRAIL_SEGS);
      const col = top.isPlayer ? coreById(top.core).glowColor : top.accentColor;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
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
    tr.mesh.visible = active && top.alive && !top.ringOut;
    if (!tr.mesh.visible) return;
    tr.mat.color.setHex(
      top.blazeTimer > 0 ? 0xff6222 : top.whipBoostTimer > 0 ? 0xffe875 : top.isPlayer ? coreById(top.core).glowColor : top.accentColor
    );
    tr.mat.opacity = top.dashTimer > 0 || top.blazeTimer > 0 ? 0.78 : 0.48;
    for (let i = tr.points.length - 1; i > 0; i--) {
      tr.points[i].copy(tr.points[i - 1]);
    }
    tr.points[0].set(top.x, top.y + 0.24, top.z);
    const width = top.dashTimer > 0 || top.blazeTimer > 0 ? 0.52 : 0.34;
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

  public render(state: GasingState, dt: number) {
    this.time += dt;
    this.ensureArena(state);

    // 1. Sync player & rival sculpted 3D tops (Enzo rides P2 top in Versus mode!)
    this.playerRig = this.syncTopMesh(state.player, this.playerRig, 'dora');
    this.updateTopVisual(this.playerRig, state.player, dt);
    this.updateTrail(state.player, state.phase === 'duel');

    const activeIds = new Set<string>();
    for (const rival of state.rivals) {
      activeIds.add(rival.id);
      const rk: RiderKind = state.mode === 'versus' && rival.id === 'enzo-p2' ? 'enzo' : 'none';
      const rig = this.syncTopMesh(rival, this.rivalRigs.get(rival.id) ?? null, rk);
      this.rivalRigs.set(rival.id, rig);
      this.updateTopVisual(rig, rival, dt);
      if (state.phase === 'forge') rig.root.visible = false;
      this.updateTrail(rival, state.phase === 'duel');
    }
    for (const [id, rig] of this.rivalRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.rivalRigs.delete(id);
        const tr = this.trails.get(id);
        if (tr) {
          this.scene.remove(tr.mesh);
          this.trails.delete(id);
        }
      }
    }

    // 2. Position Rim Enzo (hidden during Forge & 2P Versus since Enzo rides P2's top!)
    const rimDist = state.arena.bowlRadius + 0.72;
    const ex = Math.cos(state.enzoAngle) * rimDist;
    const ez = Math.sin(state.enzoAngle) * rimDist;
    const ey = bowlHeightAt(state.arena, state.arena.bowlRadius, 0) + 0.45;
    const cheerHop =
      state.phase === 'victory' ? Math.abs(Math.sin(this.time * 9)) * 0.55 : state.whipVisualTimer > 0 ? 0.28 : 0;
    this.enzoGroup.position.set(ex, ey + cheerHop, ez);
    this.enzoGroup.lookAt(state.player.x, ey + 0.4, state.player.z);
    this.enzoGroup.visible = state.phase !== 'forge' && state.mode !== 'versus';

    // 3. Thick Braided 3D Catenary Silk Whip-Cord Ribbon!
    const showWhip =
      state.mode !== 'versus' && (state.whipVisualTimer > 0 || (state.phase === 'launch' && state.launchCharging));
    if (showWhip) {
      this.whipMesh.visible = true;
      this.whipMat.opacity = state.phase === 'launch' ? 0.95 : Math.min(0.95, state.whipVisualTimer * 3.2);
      this.whipMat.color.setHex(state.whipVisualMode === 'save' ? 0x70f5ff : 0xffe48a);
      const start = new THREE.Vector3(ex, ey + 0.55, ez);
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
      this.writeRibbonPoints(this.whipGeo, pts, 0.11, false);
    } else {
      this.whipMesh.visible = false;
    }

    // 4. Twin Aces Glowing Jade Tether Cylinder
    const livingTwins = state.rivals.filter((r) => !r.isDecoy && r.alive && !r.ringOut);
    if (state.twinTetherActive && livingTwins.length >= 2) {
      const a = new THREE.Vector3(livingTwins[0].x, livingTwins[0].y + 0.75, livingTwins[0].z);
      const b = new THREE.Vector3(livingTwins[1].x, livingTwins[1].y + 0.75, livingTwins[1].z);
      const dist = a.distanceTo(b);
      this.twinTetherMesh.visible = true;
      this.twinTetherMat.opacity = 0.78 + 0.2 * Math.sin(this.time * 18);
      this.twinTetherMesh.position.lerpVectors(a, b, 0.5);
      this.twinTetherMesh.scale.set(1, dist, 1);
      this.twinTetherMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize()
      );
    } else {
      this.twinTetherMesh.visible = false;
    }

    // 5. Astrolabe Magnet Vortex Visual
    const magMat = this.magnetVortex.material as THREE.MeshBasicMaterial;
    if (state.magnetActive) {
      this.magnetVortex.visible = true;
      magMat.opacity = 0.52 + 0.22 * Math.sin(this.time * 16);
      this.magnetVortex.rotation.z = this.time * 3.5;
      const sc = 0.85 + 0.22 * Math.sin(this.time * 8);
      this.magnetVortex.scale.setScalar(sc);
    } else {
      this.magnetVortex.visible = false;
    }

    // 6. Launch Aim Arrow & Sweet-Spot Tension Ring
    this.aimGroup.visible = state.phase === 'launch';
    if (this.aimGroup.visible) {
      this.aimGroup.position.set(state.player.x, state.player.y, state.player.z);
      this.aimGroup.rotation.y = -state.launchAimAngle;
      const inSweet = state.launchCharge >= state.launchSweetMin && state.launchCharge <= state.launchSweetMax;
      const shaftScale = 0.55 + state.launchCharge * 1.15;
      this.aimShaft.scale.x = shaftScale;
      this.aimShaft.position.x = 1.2 + shaftScale * 0.9;
      this.aimHead.position.x = 1.2 + shaftScale * 1.85;
      const col = inSweet ? 0xffe45e : 0xff8c42;
      (this.aimShaft.material as THREE.MeshBasicMaterial).color.setHex(col);
      (this.aimGaugeRing.material as THREE.MeshBasicMaterial).color.setHex(col);
      const rScale = 0.7 + state.launchCharge * 0.85;
      this.aimGaugeRing.scale.set(rScale, rScale, 1);
    }

    // 7. Collectible Spin Sparks
    const sparkIds = new Set<number>();
    for (const sp of state.sparks) {
      sparkIds.add(sp.id);
      let mesh = this.sparkMeshes.get(sp.id);
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), new THREE.MeshBasicMaterial({ color: sp.color }));
        this.scene.add(mesh);
        this.sparkMeshes.set(sp.id, mesh);
      }
      mesh.position.set(
        sp.x,
        bowlHeightAt(state.arena, sp.x, sp.z) + 0.35 + Math.sin(this.time * 8 + sp.id) * 0.12,
        sp.z
      );
      mesh.rotation.y = this.time * 4 + sp.id;
    }
    for (const [id, mesh] of this.sparkMeshes.entries()) {
      if (!sparkIds.has(id)) {
        this.scene.remove(mesh);
        this.sparkMeshes.delete(id);
      }
    }

    // 8. Arena Shader Uniforms & Diorama Animations
    const bossPhase2 = state.rivals.some((r) => !r.isDecoy && r.alive && r.aiPhase === 2);
    if (this.arenaRig) {
      this.arenaRig.bowlMat.uniforms.uTime.value = this.time;
      this.arenaRig.bowlMat.uniforms.uAstrolabeAngle.value = state.astrolabeAngle;
      for (let i = 0; i < 4; i++) {
        const u = this.arenaRig.bowlMat.uniforms[`uWave${i}`].value as THREE.Vector4;
        const sw = state.shockwaves[i];
        if (sw) {
          const fade = Math.max(0, 1 - sw.radius / sw.maxRadius);
          u.set(sw.x, sw.z, sw.radius, fade * sw.intensity);
          if (i === 0) this.arenaRig.bowlMat.uniforms.uWaveColor.value.setHex(sw.color);
        } else {
          u.set(0, 0, -10, 0);
        }
      }

      for (let i = 0; i < this.arenaRig.coasterMeshes.length; i++) {
        const pad = state.coasters[i];
        const m = this.arenaRig.coasterMeshes[i].material as THREE.MeshStandardMaterial;
        if (pad) m.emissiveIntensity = pad.cd <= 0 ? 0.48 + 0.22 * Math.sin(this.time * 5) : 0.05;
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
      for (const beam of this.arenaRig.phase2Beams) {
        const bm = beam.material as THREE.MeshBasicMaterial;
        bm.opacity = bossPhase2 ? 0.34 + 0.12 * Math.sin(this.time * 8) : 0;
      }

      for (const p of this.arenaRig.animatedProps) {
        if (p.kind === 'lantern') {
          p.obj.position.y += Math.sin(this.time * p.speed + p.phase) * 0.004;
          p.obj.rotation.z = Math.sin(this.time * 1.1 + p.phase) * 0.08;
        } else if (p.kind === 'ring') {
          p.obj.rotation.z += dt * p.speed;
        } else if (p.kind === 'orbit') {
          p.obj.rotation.y += dt * p.speed;
        } else if (p.kind === 'float') {
          p.obj.position.y += Math.sin(this.time * p.speed + p.phase) * 0.008;
          p.obj.rotation.y += dt * 0.6;
        } else if (p.kind === 'cloud') {
          p.obj.position.y += Math.sin(this.time * p.speed + p.phase) * 0.006;
        } else if (p.kind === 'steam') {
          p.obj.position.y = 1.1 + ((this.time * p.speed + p.phase) % 3.2);
          const sc = 0.7 + ((this.time * p.speed + p.phase) % 3.2) * 0.25;
          p.obj.scale.setScalar(sc);
        }
      }
    }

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
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 16);
    for (const ev of state.events) {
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
        this.flashLight.intensity = ev.type === 'counter' ? 6.8 : 3.8;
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
      this.dummy.scale.setScalar(pt.size * life);
      this.dummy.rotation.set(pt.age * 8, pt.age * 11, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, pt.color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    this.ambientPoints.rotation.y = this.time * 0.045;
    this.skyMat.uniforms.uTime.value = this.time;

    // 11. Cinematic Camera
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (state.phase === 'forge') {
      this.forgeYaw += dt * 0.55;
      const px = state.player.x;
      const py = state.player.y + 0.9;
      const pz = state.player.z;
      desiredPos.set(px + Math.cos(this.forgeYaw) * 4.4, py + 2.1, pz + Math.sin(this.forgeYaw) * 4.4);
      desiredLook.set(px, py + 0.1, pz);
    } else if (
      state.phase === 'title' ||
      state.phase === 'map' ||
      state.phase === 'codex' ||
      state.phase === 'versus-setup'
    ) {
      const orbitA = this.time * 0.22;
      desiredPos.set(Math.cos(orbitA) * 18.5, 11.8, Math.sin(orbitA) * 18.5);
      desiredLook.set(0, 1.0, 0);
    } else if (state.phase === 'launch') {
      desiredPos.set(state.player.x - 4.2, 8.2, state.player.z + 9.2);
      desiredLook.set(0.6, 0.8, 0);
    } else if (state.phase === 'victory') {
      const a = this.time * 0.55;
      desiredPos.set(state.player.x + Math.cos(a) * 8.2, 6.2, state.player.z + Math.sin(a) * 8.2);
      desiredLook.set(state.player.x, state.player.y + 0.9, state.player.z);
    } else {
      const lead = state.rivals.find((r) => !r.isDecoy && r.alive && !r.ringOut);
      const midX = lead ? (state.player.x * 0.5 + lead.x * 0.5) * 0.25 : state.player.x * 0.22;
      const midZ = lead ? (state.player.z * 0.5 + lead.z * 0.5) * 0.25 : state.player.z * 0.22;
      const spread = lead ? Math.hypot(state.player.x - lead.x, state.player.z - lead.z) : 5;
      const zoom = 16.8 + Math.min(4.8, spread * 0.32);
      desiredPos.set(midX, zoom * 0.94, midZ + zoom * 1.06);
      desiredLook.set(midX * 0.5, 0.7, midZ * 0.5);
    }

    const phaseSwitched = state.phase !== this.lastPhase;
    this.lastPhase = state.phase;
    const lerpRate = phaseSwitched ? 1 : Math.min(1, dt * 5.2);
    this.camPos.lerp(desiredPos, lerpRate);
    this.camLook.lerp(desiredLook, lerpRate);

    const shake = state.cameraShake * 0.55;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake,
      this.camPos.y + (Math.random() - 0.5) * shake,
      this.camPos.z + (Math.random() - 0.5) * shake
    );
    this.camera.lookAt(this.camLook);

    this.renderer.render(this.scene, this.camera);
  }
}
