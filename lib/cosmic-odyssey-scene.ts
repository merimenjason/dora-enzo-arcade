// Chinchilla Cosmic Odyssey: The Great Hay-Heist — Three.js 3D renderer (drawing only).
// Features an open-canopy sculpted Sunflower Seed starfighter with prominent, brightly lit
// 3D furred Dora & Enzo pilots (wearing aviator goggles and fluttering scarves), live visual
// ship upgrades, multi-part hay-bale/crate/dust-bunny hazards, atmospheric constellation planetoids,
// tabby-textured Meowthra with duct-taped crate armor and a laser-caged Golden Timothy hoard,
// and an orbiting Home Space Station celebration scene.
import * as T from 'three';
import {
  type Game,
  type GameEvent,
  type SectorId,
  SECTORS,
  getSectorDef,
} from './cosmic-odyssey-game';
import { makeChinchilla3d } from './chinchilla-3d';

const PI = Math.PI;

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = true,
): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
  }
  return tex;
}

function createGlowSpriteTex(inner: string, outer: string): T.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      gr.addColorStop(0, inner);
      gr.addColorStop(0.45, outer);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    false,
  );
}

function createHayTexture(): T.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cfa13e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 340; i++) {
      const y = (i * 23) % h;
      const x = (i * 47) % w;
      const len = 18 + (i % 34);
      g.strokeStyle =
        i % 4 === 0
          ? '#f3d478'
          : i % 4 === 1
            ? '#9a6e1c'
            : i % 4 === 2
              ? '#e3ba57'
              : '#b8872c';
      g.lineWidth = 2 + (i % 3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + ((i % 5) - 2) * 3);
      g.stroke();
    }
    // Braided twine bands
    g.fillStyle = '#5c3916';
    g.fillRect(0, 52, w, 14);
    g.fillRect(0, 190, w, 14);
    g.strokeStyle = '#9c6c34';
    g.lineWidth = 2;
    for (let x = 0; x < w; x += 16) {
      g.beginPath();
      g.moveTo(x, 52);
      g.lineTo(x + 12, 66);
      g.moveTo(x, 190);
      g.lineTo(x + 12, 204);
      g.stroke();
    }
  });
}

function createCrateTexture(): T.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c48d54';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) {
      g.fillStyle =
        y % 10 === 0 ? 'rgba(84,46,16,0.14)' : 'rgba(255,232,190,0.09)';
      g.fillRect(0, y, w, 2);
    }
    // Beveled wood slats & diagonal brace shadow
    g.strokeStyle = '#6b421e';
    g.lineWidth = 18;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.strokeStyle = '#8b582c';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(22, 22);
    g.lineTo(w - 22, h - 22);
    g.stroke();
    // Packing tape seam
    g.fillStyle = '#e6cb99';
    g.fillRect(w / 2 - 14, 16, 28, h - 32);
    // Red MEOW CORP cargo stamp
    g.fillStyle = 'rgba(160, 32, 28, 0.92)';
    g.strokeStyle = '#8f1f1a';
    g.lineWidth = 4;
    g.strokeRect(36, 38, 86, 46);
    g.font = 'bold 17px monospace';
    g.fillText('MEOW', 48, 59);
    g.fillText('CARGO', 44, 77);
    // Caution stripes along bottom
    g.fillStyle = '#2d241c';
    for (let x = 24; x < w - 24; x += 24) {
      g.fillRect(x, h - 34, 12, 12);
    }
  });
}

function createSeedHullTexture(): T.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#242732';
    g.fillRect(0, 0, w, h);
    // Iconic sunflower seed ivory & gold racing stripes
    for (let i = 0; i < 6; i++) {
      const x = i * (w / 6) + 8;
      g.fillStyle = i % 2 === 0 ? '#f6efe0' : '#ebd9b4';
      g.fillRect(x, 0, 16, h);
      g.fillStyle = '#d9a441';
      g.fillRect(x - 2, 0, 2, h);
      g.fillRect(x + 16, 0, 2, h);
    }
    // Riveted brass hull ribs
    for (const ry of [62, 148, 212]) {
      g.fillStyle = '#c8922f';
      g.fillRect(0, ry, w, 9);
      for (let x = 10; x < w; x += 22) {
        g.fillStyle = '#5c3f0e';
        g.beginPath();
        g.arc(x, ry + 4.5, 2.5, 0, PI * 2);
        g.fill();
      }
    }
  });
}

function createTabbyFurTexture(): T.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#40344b';
    g.fillRect(0, 0, w, h);
    // Stylized cosmic tabby stripes
    g.fillStyle = '#231b2c';
    for (let y = 0; y < h; y += 26) {
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.08 + y) * 7);
      }
      g.lineTo(w, y + 12);
      for (let x = w; x >= 0; x -= 32) {
        g.lineTo(x, y + 12 + Math.sin(x * 0.08 + y) * 7);
      }
      g.closePath();
      g.fill();
    }
    // Soft fur flecks
    for (let i = 0; i < 240; i++) {
      g.fillStyle =
        i % 2 === 0 ? 'rgba(130,112,155,0.22)' : 'rgba(20,14,28,0.25)';
      g.fillRect((i * 71) % w, (i * 43) % h, 3, 7);
    }
  });
}

function createMoonTexture(): T.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c5bae2';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) {
      const cx = (i * 89 + 23) % w;
      const cy = (i * 67 + 41) % h;
      const r = 9 + (i % 4) * 9;
      g.fillStyle =
        i % 2 === 0 ? 'rgba(78,66,114,0.38)' : 'rgba(242,236,255,0.32)';
      g.beginPath();
      g.arc(cx, cy, r, 0, PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 2;
      g.stroke();
    }
  });
}

function createNebulaBackdrop(
  c1: string,
  c2: string,
  c3: string,
  cloudA: string,
  cloudB: string,
): T.CanvasTexture {
  return makeCanvasTex(
    512,
    256,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, c1);
      gr.addColorStop(0.52, c2);
      gr.addColorStop(1, c3);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const cx = (i * 67 + 40) % w;
        const cy = (i * 43 + 30) % h;
        const r = 55 + (i % 4) * 38;
        const rad = g.createRadialGradient(cx, cy, 4, cx, cy, r);
        rad.addColorStop(0, i % 2 === 0 ? cloudA : cloudB);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    },
    false,
  );
}

interface BurstParticle {
  mesh: T.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface MapNodeRig {
  id: SectorId;
  group: T.Group;
  hitMesh: T.Mesh;
  halo: T.Mesh;
  lockCage: T.Mesh;
  orbiters: T.Group;
}

interface BeamRig {
  group: T.Group;
  core: T.Mesh;
  rings: T.Mesh[];
}

export class CosmicOdysseyScene {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(56, 16 / 9, 0.1, 450);

  // Lights
  private hemiLight: T.HemisphereLight;
  private keyLight: T.DirectionalLight;
  private rimLight: T.PointLight;
  private bossDangerLight: T.PointLight;

  // Shared procedural textures
  private hayTex: T.CanvasTexture;
  private crateTex: T.CanvasTexture;
  private hullTex: T.CanvasTexture;
  private tabbyTex: T.CanvasTexture;
  private moonTex: T.CanvasTexture;
  private glowGreenTex: T.CanvasTexture;
  private glowGoldTex: T.CanvasTexture;
  private glowRedTex: T.CanvasTexture;
  private glowCyanTex: T.CanvasTexture;
  private backdrops: Record<
    'title' | 'hay' | 'crates' | 'moon' | 'boss' | 'victory',
    T.CanvasTexture
  >;
  private activeBackdrop = '';

  // Starfield
  private stars: T.Points;

  // The Sunflower Seed hero ship + pilot & upgrade parts
  private shipGroup = new T.Group();
  private shipFlames: T.Mesh[] = [];
  private shipQuadEngines: T.Group[] = [];
  private shipWingPodsLv2: T.Group[] = [];
  private shipCenterCannonLv3: T.Group;
  private shipBeamCoilsLv2: T.Group;
  private shipBeamCoilsLv3: T.Group;
  private shipShieldRingLv2: T.Mesh;
  private shipShieldRingLv3: T.Mesh;
  private shipCargoBales: T.Mesh[] = [];
  private shipChins: T.Group[] = [];
  private shipScarves: T.Mesh[] = [];

  // Primary & Lv-3 Secondary Tractor Beams
  private primaryBeam: BeamRig;
  private secondaryBeam: BeamRig;

  // Exploration entities
  private exploreGroup = new T.Group();
  private pelletMeshes = new Map<number, T.Group>();
  private hazardMeshes = new Map<number, T.Group>();
  private vaultRig: T.Group;
  private vaultOuterRing: T.Mesh;
  private vaultInnerRing: T.Mesh;

  // 3D Galaxy Map
  private mapGroup = new T.Group();
  private mapNodes = new Map<SectorId, MapNodeRig>();
  private mapLinks: { from: SectorId; to: SectorId; line: T.Line }[] = [];
  private mapMiniShip: T.Group;

  // Meowthra Boss + Laser-Caged Hoard
  private bossGroup = new T.Group();
  private bossHoardGroup = new T.Group();
  private bossBodyMat: T.MeshStandardMaterial;
  private bossEyeMats: T.MeshStandardMaterial[] = [];
  private bossLeftPaw: T.Group;
  private bossRightPaw: T.Group;
  private bossTail: T.Group;
  private bossPlateMeshes = new Map<string, T.Group>();
  private bossWeakMeshes = new Map<string, T.Mesh>();
  private bossSwipeTelegraph: T.Mesh;

  // Victory Space Station
  private victoryGroup = new T.Group();
  private victoryChins: T.Group[] = [];
  private victoryConfetti: T.Points;

  // Dynamic pools
  private projMeshes: T.Mesh[] = [];
  private projMats: Record<
    'seed' | 'crate' | 'hairball' | 'swipe-wave',
    T.Material
  >;
  private exhaustPool: { mesh: T.Mesh; life: number }[] = [];
  private exhaustCursor = 0;
  private bursts: BurstParticle[] = [];

  // Reusable shared geometries
  private sparkGeo = new T.OctahedronGeometry(0.32, 0);

  // Helpers
  private raycaster = new T.Raycaster();
  private tmpVec = new T.Vector3();
  private tmpVec2 = new T.Vector3();
  private camPos = new T.Vector3(0, 6, 26);
  private camLook = new T.Vector3(0, 0, -10);

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.hayTex = createHayTexture();
    this.crateTex = createCrateTexture();
    this.hullTex = createSeedHullTexture();
    this.tabbyTex = createTabbyFurTexture();
    this.moonTex = createMoonTexture();
    this.glowGreenTex = createGlowSpriteTex(
      'rgba(140,255,165,0.9)',
      'rgba(48,220,105,0.32)',
    );
    this.glowGoldTex = createGlowSpriteTex(
      'rgba(255,240,150,0.92)',
      'rgba(255,180,45,0.34)',
    );
    this.glowRedTex = createGlowSpriteTex(
      'rgba(255,110,125,0.88)',
      'rgba(220,24,60,0.32)',
    );
    this.glowCyanTex = createGlowSpriteTex(
      'rgba(145,245,255,0.9)',
      'rgba(55,185,255,0.3)',
    );

    this.backdrops = {
      title: createNebulaBackdrop(
        '#070b22',
        '#1a2154',
        '#0a0f2a',
        'rgba(255,212,112,0.18)',
        'rgba(102,210,255,0.18)',
      ),
      hay: createNebulaBackdrop(
        '#081b28',
        '#153b40',
        '#1f2e22',
        'rgba(126,245,148,0.18)',
        'rgba(255,216,105,0.18)',
      ),
      crates: createNebulaBackdrop(
        '#1d1218',
        '#42251b',
        '#190f16',
        'rgba(255,180,95,0.2)',
        'rgba(255,112,82,0.16)',
      ),
      moon: createNebulaBackdrop(
        '#110e28',
        '#2c2257',
        '#171232',
        'rgba(202,175,255,0.2)',
        'rgba(120,210,255,0.16)',
      ),
      boss: createNebulaBackdrop(
        '#26050d',
        '#560c1d',
        '#18030a',
        'rgba(255,60,92,0.26)',
        'rgba(255,148,70,0.16)',
      ),
      victory: createNebulaBackdrop(
        '#14123b',
        '#352668',
        '#1e1a42',
        'rgba(255,222,120,0.22)',
        'rgba(130,245,175,0.18)',
      ),
    };
    this.scene.background = this.backdrops.title;
    this.activeBackdrop = 'title';

    // Scene lighting
    this.hemiLight = new T.HemisphereLight(0xe4f0ff, 0x2c254c, 1.25);
    this.keyLight = new T.DirectionalLight(0xfff4de, 1.95);
    this.keyLight.position.set(16, 28, 22);
    this.rimLight = new T.PointLight(0x6ae6ff, 2.4, 95);
    this.rimLight.position.set(-18, 12, -14);
    this.bossDangerLight = new T.PointLight(0xff2b44, 0, 120);
    this.bossDangerLight.position.set(0, 14, -18);
    this.scene.add(
      this.hemiLight,
      this.keyLight,
      this.rimLight,
      this.bossDangerLight,
    );

    this.stars = this.buildStarfield();
    this.scene.add(this.stars);

    // Build overhauled Sunflower Seed with visible Dora & Enzo pilots and modular upgrade parts
    const builtShip = this.buildSunflowerSeed();
    this.shipCenterCannonLv3 = builtShip.centerCannonLv3;
    this.shipBeamCoilsLv2 = builtShip.beamCoilsLv2;
    this.shipBeamCoilsLv3 = builtShip.beamCoilsLv3;
    this.shipShieldRingLv2 = builtShip.shieldRingLv2;
    this.shipShieldRingLv3 = builtShip.shieldRingLv3;
    this.scene.add(this.shipGroup);

    this.primaryBeam = this.createBeamRig(0xffd65c, 0x7ef58a);
    this.secondaryBeam = this.createBeamRig(0x7ef58a, 0xffe46b);
    this.scene.add(this.primaryBeam.group, this.secondaryBeam.group);

    // Exploration root + Ancient Data-Vault
    const vaultBuilt = this.buildDataVault();
    this.vaultRig = vaultBuilt.group;
    this.vaultOuterRing = vaultBuilt.outer;
    this.vaultInnerRing = vaultBuilt.inner;
    this.exploreGroup.add(this.vaultRig);
    this.scene.add(this.exploreGroup);

    // 3D Galaxy Map
    this.mapMiniShip = this.buildMiniShip();
    this.buildGalaxyMap();
    this.scene.add(this.mapGroup);

    // Meowthra Boss + Caged Hoard
    const bossBuilt = this.buildMeowthra();
    this.bossBodyMat = bossBuilt.bodyMat;
    this.bossLeftPaw = bossBuilt.leftPaw;
    this.bossRightPaw = bossBuilt.rightPaw;
    this.bossTail = bossBuilt.tail;
    this.bossSwipeTelegraph = bossBuilt.swipeTelegraph;
    this.buildBossHoardBackdrop();
    this.scene.add(this.bossGroup, this.bossHoardGroup);

    // Victory Space Station
    const vicBuilt = this.buildVictoryStation();
    this.victoryConfetti = vicBuilt.confetti;
    this.scene.add(this.victoryGroup);

    // Projectile pool
    this.projMats = {
      seed: new T.MeshBasicMaterial({ color: 0xffe875 }),
      crate: new T.MeshStandardMaterial({
        map: this.crateTex,
        roughness: 0.72,
      }),
      hairball: new T.MeshStandardMaterial({
        color: 0x7a2f5b,
        emissive: 0xff2f66,
        emissiveIntensity: 0.65,
        roughness: 0.9,
      }),
      'swipe-wave': new T.MeshBasicMaterial({
        color: 0xff3b58,
        transparent: true,
        opacity: 0.9,
      }),
    };
    for (let i = 0; i < 84; i++) {
      const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), this.projMats.seed);
      m.visible = false;
      this.scene.add(m);
      this.projMeshes.push(m);
    }

    // Thruster exhaust pool
    const exGeo = new T.SphereGeometry(0.28, 7, 7);
    for (let i = 0; i < 32; i++) {
      const exMat = new T.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x62f0ff : 0xffcb5c,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const m = new T.Mesh(exGeo, exMat);
      m.visible = false;
      this.scene.add(m);
      this.exhaustPool.push({ mesh: m, life: 1 });
    }

    // Impact / pickup burst pool
    for (let i = 0; i < 52; i++) {
      const mat = new T.MeshBasicMaterial({
        color: 0x8ef58c,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const m = new T.Mesh(this.sparkGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.bursts.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 1, maxLife: 1 });
    }
  }

  private createBeamRig(coreHex: number, ringHex: number): BeamRig {
    const group = new T.Group();
    const beamGeo = new T.CylinderGeometry(0.18, 0.72, 1, 12, 1, true);
    beamGeo.rotateX(PI / 2);
    const beamMat = new T.MeshBasicMaterial({
      color: coreHex,
      transparent: true,
      opacity: 0.48,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const core = new T.Mesh(beamGeo, beamMat);
    group.add(core);

    const rings: T.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ring = new T.Mesh(
        new T.TorusGeometry(0.45 + i * 0.08, 0.065, 8, 22),
        new T.MeshBasicMaterial({
          color: i % 2 === 0 ? coreHex : ringHex,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      group.add(ring);
      rings.push(ring);
    }
    group.visible = false;
    return { group, core, rings };
  }

  private buildStarfield(): T.Points {
    const count = 1100;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    let s = 1337;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const palette = [
      new T.Color(0xffffff),
      new T.Color(0xfff1c9),
      new T.Color(0xbce8ff),
      new T.Color(0xffc9e8),
    ];
    for (let i = 0; i < count; i++) {
      const r = 105 + rand() * 230;
      const theta = rand() * PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({
      size: 1.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    return new T.Points(geo, mat);
  }

  /** Build a cute pilot chinchilla (Dora or Enzo) with aviator goggles, fluttering scarf, and bright fur! */
  private buildPilotChinchilla(
    id: 'dora' | 'enzo',
    scarfColor: number,
  ): { group: T.Group; scarf: T.Mesh } {
    const holder = new T.Group();
    const sunDir = new T.Vector3(0.25, 0.85, 0.55).normalize();
    const chin = makeChinchilla3d(id, { layers: 16, sun: sunDir });
    chin.scale.setScalar(5.5);
    holder.add(chin);

    // Cute brass-rimmed aviator goggles perched right across the brow
    const brass = new T.MeshStandardMaterial({
      color: 0xe8b13e,
      roughness: 0.3,
      metalness: 0.78,
    });
    const lens = new T.MeshStandardMaterial({
      color: 0x62f2ff,
      emissive: 0x1ca8c8,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      metalness: 0.2,
    });
    const goggles = new T.Group();
    goggles.position.set(0, 0.72, 0.52);
    for (const sx of [-1, 1]) {
      const frame = new T.Mesh(new T.TorusGeometry(0.11, 0.024, 8, 16), brass);
      frame.position.set(sx * 0.13, 0, 0);
      const glass = new T.Mesh(new T.CircleGeometry(0.095, 14), lens);
      glass.position.set(sx * 0.13, 0, 0.015);
      goggles.add(frame, glass);
    }
    const strap = new T.Mesh(
      new T.TorusGeometry(0.27, 0.025, 6, 20),
      new T.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.8 }),
    );
    strap.rotation.x = PI / 2;
    strap.position.set(0, -0.02, -0.14);
    goggles.add(strap);
    holder.add(goggles);

    // Pilot scarf collar (front neck arc) + clean side-streaming scarf tail so it never clips their fluffy backs!
    const scarfMat = new T.MeshStandardMaterial({
      color: scarfColor,
      emissive: scarfColor,
      emissiveIntensity: 0.22,
      roughness: 0.7,
    });
    const collar = new T.Mesh(
      new T.TorusGeometry(0.32, 0.06, 8, 18, PI),
      scarfMat,
    );
    collar.rotation.x = PI / 2;
    collar.position.set(0, 0.34, 0.26);
    holder.add(collar);

    const sideSign = id === 'dora' ? -1 : 1;
    const scarfTail = new T.Mesh(
      new T.BoxGeometry(0.16, 0.045, 0.68),
      scarfMat,
    );
    scarfTail.position.set(sideSign * 0.48, 0.44, -0.35);
    scarfTail.rotation.y = -sideSign * 0.42;
    holder.add(scarfTail);

    return { group: holder, scarf: scarfTail };
  }

  private buildSunflowerSeed(): {
    centerCannonLv3: T.Group;
    beamCoilsLv2: T.Group;
    beamCoilsLv3: T.Group;
    shieldRingLv2: T.Mesh;
    shieldRingLv3: T.Mesh;
  } {
    const g = this.shipGroup;
    const hullMat = new T.MeshStandardMaterial({
      map: this.hullTex,
      roughness: 0.42,
      metalness: 0.25,
    });
    const brassMat = new T.MeshStandardMaterial({
      color: 0xe6ad3e,
      roughness: 0.32,
      metalness: 0.75,
    });
    const darkMetal = new T.MeshStandardMaterial({
      color: 0x363e52,
      roughness: 0.45,
      metalness: 0.65,
    });
    const velvetMat = new T.MeshStandardMaterial({
      color: 0x8f2438,
      roughness: 0.88,
    });
    const crateMat = new T.MeshStandardMaterial({
      map: this.crateTex,
      roughness: 0.78,
    });

    // Sculpted LatheGeometry sunflower-seed lower fuselage (flattened open-top deck!)
    const lathePts = [
      new T.Vector2(0.01, -3.2),
      new T.Vector2(0.55, -2.5),
      new T.Vector2(1.18, -1.4),
      new T.Vector2(1.52, -0.2),
      new T.Vector2(1.42, 1.15),
      new T.Vector2(1.02, 2.2),
      new T.Vector2(0.35, 2.75),
      new T.Vector2(0.01, 2.85),
    ];
    const hullGeo = new T.LatheGeometry(lathePts, 24);
    hullGeo.rotateX(PI / 2);
    const hull = new T.Mesh(hullGeo, hullMat);
    hull.scale.set(1.08, 0.5, 1.0);
    hull.position.set(0, -0.18, 0);
    g.add(hull);

    // Raised brass cockpit coaming rim framing the open panoramic seat bay
    const coaming = new T.Mesh(
      new T.TorusGeometry(1.18, 0.13, 10, 28),
      brassMat,
    );
    coaming.rotation.x = PI / 2;
    coaming.scale.set(1.06, 1.32, 1);
    coaming.position.set(0, 0.38, -0.08);
    g.add(coaming);

    // Recessed plush cockpit floor + twin red-velvet pilot seats
    const floor = new T.Mesh(
      new T.CylinderGeometry(1.12, 1.0, 0.16, 20),
      darkMetal,
    );
    floor.scale.set(1.05, 1, 1.28);
    floor.position.set(0, 0.25, -0.08);
    g.add(floor);

    for (const sx of [-0.55, 0.55]) {
      const cushion = new T.Mesh(
        new T.BoxGeometry(0.75, 0.16, 0.78),
        velvetMat,
      );
      cushion.position.set(sx, 0.36, -0.02);
      const seatBack = new T.Mesh(
        new T.BoxGeometry(0.72, 0.56, 0.14),
        velvetMat,
      );
      seatBack.position.set(sx, 0.62, 0.42);
      seatBack.rotation.x = -0.18;
      g.add(cushion, seatBack);
    }

    // Glowing holographic cockpit dashboard + mini steering yoke
    const dash = new T.Mesh(new T.BoxGeometry(1.72, 0.34, 0.32), darkMetal);
    dash.position.set(0, 0.52, -0.92);
    const screen = new T.Mesh(
      new T.PlaneGeometry(1.42, 0.22),
      new T.MeshBasicMaterial({ color: 0x58f7a6 }),
    );
    screen.position.set(0, 0.55, -0.75);
    screen.rotation.x = -0.35;
    g.add(dash, screen);

    // Crystal-clear low-profile front windscreen ONLY (never blocks view of Dora & Enzo!)
    const windscreen = new T.Mesh(
      new T.CylinderGeometry(
        1.15,
        1.22,
        0.66,
        20,
        1,
        true,
        PI * 0.68,
        PI * 0.64,
      ),
      new T.MeshPhysicalMaterial({
        color: 0xbaf6ff,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.28,
        side: T.DoubleSide,
      }),
    );
    windscreen.position.set(0, 0.68, -0.35);
    windscreen.rotation.x = 0.26;
    g.add(windscreen);

    // Dedicated warm cockpit light so Dora & Enzo always pop cleanly even in dark red space!
    const cockpitLight = new T.PointLight(0xfff4d6, 3.2, 8);
    cockpitLight.position.set(0, 1.85, -1.1);
    g.add(cockpitLight);

    // BIG, PROMINENT, ADORABLE 3D FURRED DORA & ENZO PILOTING SIDE-BY-SIDE!
    const doraRig = this.buildPilotChinchilla('dora', 0xff4b7d);
    doraRig.group.position.set(-0.56, 0.44, -0.05);
    doraRig.group.rotation.y = PI;
    g.add(doraRig.group);
    this.shipChins.push(doraRig.group);
    this.shipScarves.push(doraRig.scarf);

    const enzoRig = this.buildPilotChinchilla('enzo', 0x45a8ff);
    enzoRig.group.position.set(0.56, 0.44, -0.05);
    enzoRig.group.rotation.y = PI;
    g.add(enzoRig.group);
    this.shipChins.push(enzoRig.group);
    this.shipScarves.push(enzoRig.scarf);

    // Rear wooden hay-cargo rack (visibly fills with glowing green hay bundles as you collect!)
    const rack = new T.Mesh(new T.BoxGeometry(1.45, 0.24, 0.9), crateMat);
    rack.position.set(0, 0.4, 1.28);
    g.add(rack);
    const cargoMat = new T.MeshStandardMaterial({
      color: 0x62f590,
      emissive: 0x22b855,
      emissiveIntensity: 0.65,
      roughness: 0.6,
    });
    for (let i = 0; i < 6; i++) {
      const bale = new T.Mesh(new T.BoxGeometry(0.4, 0.28, 0.36), cargoMat);
      bale.position.set(
        ((i % 3) - 1) * 0.44,
        0.64 + Math.floor(i / 3) * 0.26,
        1.25,
      );
      bale.visible = false;
      g.add(bale);
      this.shipCargoBales.push(bale);
    }

    // Swept sculpted gull-wings (ExtrudeGeometry) + cobbled brass/crate patches + nav lights
    const wingShape = new T.Shape();
    wingShape.moveTo(0, -0.8);
    wingShape.lineTo(2.35, 0.25);
    wingShape.lineTo(2.1, 1.05);
    wingShape.lineTo(0, 0.85);
    wingShape.closePath();
    const wingGeo = new T.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    wingGeo.rotateX(PI / 2);

    for (const side of [-1, 1]) {
      const wing = new T.Mesh(wingGeo, brassMat);
      wing.scale.x = side;
      wing.position.set(side * 1.15, -0.06, 0.25);
      wing.rotation.z = -side * 0.14;
      g.add(wing);

      // Cobbled cardboard/wood reinforcement patch
      const patch = new T.Mesh(new T.BoxGeometry(0.92, 0.18, 0.72), crateMat);
      patch.position.set(side * 1.85, 0.02, 0.45);
      patch.rotation.z = -side * 0.14;
      g.add(patch);

      // Port (red) / Starboard (green) glowing nav lights
      const navLight = new T.Mesh(
        new T.SphereGeometry(0.14, 10, 8),
        new T.MeshBasicMaterial({ color: side < 0 ? 0xff4c66 : 0x58f795 }),
      );
      navLight.position.set(side * 3.42, -0.22, 0.72);
      g.add(navLight);

      // Base wingtip Seed-Blaster barrel
      const barrel = new T.Mesh(
        new T.CylinderGeometry(0.11, 0.16, 1.35, 10),
        darkMetal,
      );
      barrel.rotation.x = PI / 2;
      barrel.position.set(side * 2.55, -0.18, -0.35);
      g.add(barrel);

      // Lv 2 Upgrade: Twin Wing-Pod Heavy Blasters
      const podLv2 = new T.Group();
      const podBody = new T.Mesh(new T.BoxGeometry(0.45, 0.36, 1.45), brassMat);
      const podBarrel = new T.Mesh(
        new T.CylinderGeometry(0.14, 0.18, 1.65, 10),
        darkMetal,
      );
      podBarrel.rotation.x = PI / 2;
      podBarrel.position.set(0, 0, -0.85);
      const podGlow = new T.Mesh(
        new T.TorusGeometry(0.15, 0.04, 8, 16),
        new T.MeshBasicMaterial({ color: 0xffe46b }),
      );
      podGlow.position.set(0, 0, -1.62);
      podLv2.add(podBody, podBarrel, podGlow);
      podLv2.position.set(side * 3.1, -0.2, 0.05);
      podLv2.visible = false;
      g.add(podLv2);
      this.shipWingPodsLv2.push(podLv2);

      // Primary twin baffled thrusters
      const engine = new T.Mesh(
        new T.CylinderGeometry(0.36, 0.48, 1.25, 14),
        darkMetal,
      );
      engine.rotation.x = PI / 2;
      engine.position.set(side * 0.84, -0.14, 2.25);
      const engineRing = new T.Mesh(
        new T.TorusGeometry(0.44, 0.06, 8, 18),
        brassMat,
      );
      engineRing.position.set(side * 0.84, -0.14, 2.86);
      g.add(engine, engineRing);

      const flame = new T.Mesh(
        new T.ConeGeometry(0.34, 1.55, 12),
        new T.MeshBasicMaterial({
          color: 0x56f0ff,
          transparent: true,
          opacity: 0.88,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      flame.rotation.x = PI / 2;
      flame.position.set(side * 0.84, -0.14, 3.52);
      g.add(flame);
      this.shipFlames.push(flame);

      // Lv 3 Upgrade: Outer Quad Golden Afterburners!
      const quadPod = new T.Group();
      const qNoz = new T.Mesh(
        new T.CylinderGeometry(0.28, 0.38, 1.15, 12),
        brassMat,
      );
      qNoz.rotation.x = PI / 2;
      const qFlame = new T.Mesh(
        new T.ConeGeometry(0.28, 1.45, 10),
        new T.MeshBasicMaterial({
          color: 0xffd252,
          transparent: true,
          opacity: 0.88,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      qFlame.rotation.x = PI / 2;
      qFlame.position.set(0, 0, 1.15);
      quadPod.add(qNoz, qFlame);
      quadPod.position.set(side * 1.65, -0.16, 1.95);
      quadPod.visible = false;
      g.add(quadPod);
      this.shipQuadEngines.push(quadPod);
      this.shipFlames.push(qFlame);
    }

    // Dual canted tail stabilizers (split left/right so they NEVER block Dora & Enzo from behind!)
    for (const side of [-1, 1]) {
      const fin = new T.Mesh(new T.BoxGeometry(0.12, 0.88, 1.1), brassMat);
      fin.position.set(side * 1.15, 0.48, 1.95);
      fin.rotation.z = -side * 0.42;
      fin.rotation.x = -0.25;
      g.add(fin);
    }

    // Brass Tractor-Beam nose dish + modular Lv 2 & Lv 3 Emitter Coils
    const nose = new T.Mesh(new T.ConeGeometry(0.64, 1.35, 16), brassMat);
    nose.rotation.x = -PI / 2;
    nose.position.set(0, -0.12, -3.05);
    const dish = new T.Mesh(
      new T.TorusGeometry(0.46, 0.08, 10, 22),
      new T.MeshStandardMaterial({
        color: 0xffd65c,
        emissive: 0xffb300,
        emissiveIntensity: 0.75,
      }),
    );
    dish.position.set(0, -0.12, -3.28);
    g.add(nose, dish);

    const beamCoilsLv2 = new T.Group();
    const coil2 = new T.Mesh(
      new T.TorusGeometry(0.68, 0.06, 8, 24),
      new T.MeshBasicMaterial({ color: 0xffe46b }),
    );
    coil2.position.set(0, -0.12, -3.05);
    beamCoilsLv2.add(coil2);
    beamCoilsLv2.visible = false;
    g.add(beamCoilsLv2);

    const beamCoilsLv3 = new T.Group();
    const coil3 = new T.Mesh(
      new T.TorusGeometry(0.88, 0.07, 8, 24),
      new T.MeshBasicMaterial({ color: 0x6ef79e }),
    );
    coil3.position.set(0, -0.12, -3.35);
    beamCoilsLv3.add(coil3);
    beamCoilsLv3.visible = false;
    g.add(beamCoilsLv3);

    // Lv 3 Center Tri-Spread Golden Sun-Cannon mounted under the nose
    const centerCannonLv3 = new T.Group();
    const cTube = new T.Mesh(
      new T.CylinderGeometry(0.18, 0.24, 1.65, 12),
      brassMat,
    );
    cTube.rotation.x = PI / 2;
    const cTip = new T.Mesh(
      new T.TorusGeometry(0.2, 0.05, 8, 16),
      new T.MeshBasicMaterial({ color: 0xffb830 }),
    );
    cTip.position.set(0, 0, -0.85);
    centerCannonLv3.add(cTube, cTip);
    centerCannonLv3.position.set(0, -0.68, -1.75);
    centerCannonLv3.visible = false;
    g.add(centerCannonLv3);

    // Fluff-Tech Shield Generator Lv 2 & Lv 3 shimmering energy halos
    const shieldRingLv2 = new T.Mesh(
      new T.TorusGeometry(2.85, 0.055, 8, 40),
      new T.MeshBasicMaterial({
        color: 0x52e8ff,
        transparent: true,
        opacity: 0.42,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    shieldRingLv2.rotation.x = PI / 2;
    shieldRingLv2.visible = false;
    g.add(shieldRingLv2);

    const shieldRingLv3 = new T.Mesh(
      new T.TorusGeometry(3.25, 0.07, 8, 44),
      new T.MeshBasicMaterial({
        color: 0x7ef59a,
        transparent: true,
        opacity: 0.48,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    shieldRingLv3.rotation.x = PI / 2;
    shieldRingLv3.visible = false;
    g.add(shieldRingLv3);

    return {
      centerCannonLv3,
      beamCoilsLv2,
      beamCoilsLv3,
      shieldRingLv2,
      shieldRingLv3,
    };
  }

  private buildMiniShip(): T.Group {
    const g = new T.Group();
    const body = new T.Mesh(
      new T.SphereGeometry(0.46, 14, 10),
      new T.MeshStandardMaterial({
        map: this.hullTex,
        emissive: 0x3b2c0a,
        emissiveIntensity: 0.45,
      }),
    );
    body.scale.set(1.05, 0.52, 2.0);
    const wings = new T.Mesh(
      new T.BoxGeometry(1.65, 0.09, 0.62),
      new T.MeshStandardMaterial({
        color: 0xf6c453,
        emissive: 0x7a5008,
        emissiveIntensity: 0.4,
      }),
    );
    // Tiny white & grey dots representing Dora & Enzo on the Galaxy Map ship!
    const miniDora = new T.Mesh(
      new T.SphereGeometry(0.18, 8, 8),
      new T.MeshBasicMaterial({ color: 0xfff9f0 }),
    );
    miniDora.position.set(-0.16, 0.34, 0);
    const miniEnzo = new T.Mesh(
      new T.SphereGeometry(0.18, 8, 8),
      new T.MeshBasicMaterial({ color: 0x8b92a6 }),
    );
    miniEnzo.position.set(0.16, 0.34, 0);
    const glow = new T.Mesh(
      new T.SphereGeometry(0.24, 8, 8),
      new T.MeshBasicMaterial({ color: 0x66f0ff }),
    );
    glow.position.set(0, 0, 0.95);
    g.add(body, wings, miniDora, miniEnzo, glow);
    return g;
  }

  private buildDataVault(): { group: T.Group; outer: T.Mesh; inner: T.Mesh } {
    const group = new T.Group();
    const core = new T.Mesh(
      new T.OctahedronGeometry(1.45, 0),
      new T.MeshStandardMaterial({
        color: 0x2de2e6,
        emissive: 0x18b4c4,
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.65,
      }),
    );
    const cage = new T.Mesh(
      new T.BoxGeometry(1.75, 1.75, 1.75),
      new T.MeshStandardMaterial({
        color: 0xe8b13e,
        wireframe: true,
        emissive: 0x8a5f10,
        emissiveIntensity: 0.4,
      }),
    );
    const outer = new T.Mesh(
      new T.TorusGeometry(2.5, 0.13, 10, 30),
      new T.MeshBasicMaterial({ color: 0xffd65c }),
    );
    const inner = new T.Mesh(
      new T.TorusGeometry(1.95, 0.1, 10, 26),
      new T.MeshBasicMaterial({ color: 0x5ff5ff }),
    );
    inner.rotation.x = PI / 2;
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: this.glowCyanTex,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.scale.setScalar(6.5);
    group.add(core, cage, outer, inner, glow);
    return { group, outer, inner };
  }

  private buildGalaxyMap(): void {
    const g = this.mapGroup;

    // Decorative Chinchilla Constellation background silhouette stars
    const silhouettePts = [
      [-15, 7.8, -6],
      [-11.5, 10.0, -6],
      [-9.5, 7.4, -6],
      [-6.5, 9.0, -6],
      [-3.2, 10.4, -6],
      [-2, 7.6, -6],
      [-16, 1.5, -5],
      [-9, -3.5, -5],
      [2, -4.5, -5],
      [11.5, -2.5, -5],
      [18, 1.5, -5],
      [20, 6.8, -6],
    ];
    const starMat = new T.MeshBasicMaterial({
      color: 0xaad0ff,
      transparent: true,
      opacity: 0.72,
    });
    const starGeo = new T.SphereGeometry(0.2, 8, 8);
    for (const [x, y, z] of silhouettePts) {
      const m = new T.Mesh(starGeo, starMat);
      m.position.set(x, y, z);
      g.add(m);
    }
    const silGeo = new T.BufferGeometry().setFromPoints(
      silhouettePts.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const silLine = new T.Line(
      silGeo,
      new T.LineDashedMaterial({
        color: 0x6a86cc,
        dashSize: 0.85,
        gapSize: 0.65,
        transparent: true,
        opacity: 0.38,
      }),
    );
    silLine.computeLineDistances();
    g.add(silLine);

    // Dotted orbital paths between sectors
    const seen = new Set<string>();
    for (const s of SECTORS) {
      for (const linkId of s.links) {
        const key = [s.id, linkId].sort().join('--');
        if (seen.has(key)) continue;
        seen.add(key);
        const other = getSectorDef(linkId);
        const mid = new T.Vector3(
          (s.mapPos.x + other.mapPos.x) * 0.5,
          (s.mapPos.y + other.mapPos.y) * 0.5 + 1.5,
          (s.mapPos.z + other.mapPos.z) * 0.5,
        );
        const curve = new T.QuadraticBezierCurve3(
          new T.Vector3(s.mapPos.x, s.mapPos.y, s.mapPos.z),
          mid,
          new T.Vector3(other.mapPos.x, other.mapPos.y, other.mapPos.z),
        );
        const lineGeo = new T.BufferGeometry().setFromPoints(
          curve.getPoints(36),
        );
        const lineMat = new T.LineDashedMaterial({
          color: 0xffe07d,
          dashSize: 0.65,
          gapSize: 0.45,
          transparent: true,
          opacity: 0.88,
        });
        const line = new T.Line(lineGeo, lineMat);
        line.computeLineDistances();
        g.add(line);
        this.mapLinks.push({ from: s.id, to: linkId, line });
      }
    }

    // Build atmospheric 3D sector planetoids
    for (const s of SECTORS) {
      const node = new T.Group();
      node.position.set(s.mapPos.x, s.mapPos.y, s.mapPos.z);

      const orbiters = new T.Group();
      node.add(orbiters);

      const atmoTex =
        s.theme === 'hay'
          ? this.glowGreenTex
          : s.theme === 'crates'
            ? this.glowGoldTex
            : s.theme === 'moon'
              ? this.glowCyanTex
              : this.glowRedTex;
      const atmo = new T.Sprite(
        new T.SpriteMaterial({
          map: atmoTex,
          transparent: true,
          opacity: 0.72,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      atmo.scale.setScalar(s.isBoss ? 9.5 : 8.2);
      node.add(atmo);

      let core: T.Mesh;
      if (s.theme === 'hay') {
        core = new T.Mesh(
          new T.DodecahedronGeometry(2.1, 2),
          new T.MeshStandardMaterial({ map: this.hayTex, roughness: 0.76 }),
        );
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * PI * 2;
          const bale = new T.Mesh(
            new T.BoxGeometry(0.68, 0.46, 0.5),
            new T.MeshStandardMaterial({ map: this.hayTex, roughness: 0.82 }),
          );
          bale.position.set(
            Math.cos(a) * 3.25,
            Math.sin(a * 2) * 0.55,
            Math.sin(a) * 3.25,
          );
          bale.rotation.set(a, a * 0.7, 0);
          orbiters.add(bale);
        }
      } else if (s.theme === 'crates') {
        core = new T.Mesh(
          new T.SphereGeometry(2.15, 24, 18),
          new T.MeshStandardMaterial({ map: this.crateTex, roughness: 0.68 }),
        );
        const ring = new T.Mesh(
          new T.RingGeometry(2.85, 4.15, 36),
          new T.MeshStandardMaterial({
            color: 0xe6ac58,
            side: T.DoubleSide,
            transparent: true,
            opacity: 0.78,
            roughness: 0.55,
          }),
        );
        ring.rotation.x = PI * 0.42;
        ring.rotation.y = 0.25;
        orbiters.add(ring);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * PI * 2;
          const crate = new T.Mesh(
            new T.BoxGeometry(0.62, 0.62, 0.62),
            new T.MeshStandardMaterial({ map: this.crateTex }),
          );
          crate.position.set(Math.cos(a) * 3.5, 0.28, Math.sin(a) * 3.5);
          crate.rotation.set(a, a, 0);
          orbiters.add(crate);
        }
      } else if (s.theme === 'moon') {
        core = new T.Mesh(
          new T.SphereGeometry(2.05, 24, 18),
          new T.MeshStandardMaterial({ map: this.moonTex, roughness: 0.82 }),
        );
        const fluffMat = new T.MeshStandardMaterial({
          color: 0xe7e0ff,
          emissive: 0x513f8e,
          emissiveIntensity: 0.38,
          roughness: 0.95,
        });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * PI * 2;
          const puff = new T.Mesh(
            new T.DodecahedronGeometry(0.55, 1),
            fluffMat,
          );
          puff.position.set(
            Math.cos(a) * 3.05,
            Math.cos(a * 2) * 0.65,
            Math.sin(a) * 3.05,
          );
          orbiters.add(puff);
        }
      } else {
        core = new T.Mesh(
          new T.SphereGeometry(2.4, 22, 16),
          new T.MeshStandardMaterial({
            map: this.tabbyTex,
            color: 0x5c2638,
            emissive: 0x7a1022,
            emissiveIntensity: 0.6,
            roughness: 0.6,
          }),
        );
        const earMat = new T.MeshStandardMaterial({
          map: this.crateTex,
          color: 0xe3906e,
        });
        for (const side of [-1, 1]) {
          const ear = new T.Mesh(new T.ConeGeometry(0.92, 2.05, 4), earMat);
          ear.position.set(side * 1.5, 2.25, 0);
          ear.rotation.z = -side * 0.28;
          orbiters.add(ear);
          const eye = new T.Mesh(
            new T.SphereGeometry(0.36, 12, 8),
            new T.MeshBasicMaterial({ color: 0xffd54f }),
          );
          eye.position.set(side * 0.88, 0.48, 2.22);
          orbiters.add(eye);
        }
        const dangerRing = new T.Mesh(
          new T.TorusGeometry(3.45, 0.1, 8, 32),
          new T.MeshBasicMaterial({ color: 0xff4562 }),
        );
        dangerRing.rotation.x = PI * 0.44;
        orbiters.add(dangerRing);
      }
      node.add(core);

      const halo = new T.Mesh(
        new T.TorusGeometry(3.15, 0.12, 10, 34),
        new T.MeshBasicMaterial({
          color: s.accent,
          transparent: true,
          opacity: 0.45,
        }),
      );
      halo.rotation.x = PI / 2;
      node.add(halo);

      const lockCage = new T.Mesh(
        new T.IcosahedronGeometry(2.95, 0),
        new T.MeshBasicMaterial({
          color: 0x8795b5,
          wireframe: true,
          transparent: true,
          opacity: 0.48,
        }),
      );
      node.add(lockCage);

      const hitMesh = new T.Mesh(
        new T.SphereGeometry(3.55, 12, 10),
        new T.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.userData.sectorId = s.id;
      node.add(hitMesh);

      g.add(node);
      this.mapNodes.set(s.id, {
        id: s.id,
        group: node,
        hitMesh,
        halo,
        lockCage,
        orbiters,
      });
    }

    g.add(this.mapMiniShip);
    g.visible = false;
  }

  /** Build a framed shipping-crate armor piece with corner timber struts and duct-tape straps! */
  private buildCrateArmorPiece(w: number, h: number, d: number): T.Group {
    const grp = new T.Group();
    const coreMat = new T.MeshStandardMaterial({
      map: this.crateTex,
      roughness: 0.72,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const core = new T.Mesh(new T.BoxGeometry(w, h, d), coreMat);
    core.name = 'plateCore';
    grp.add(core);

    // Raised wooden frame edges + silver duct-tape straps
    const tapeMat = new T.MeshStandardMaterial({
      color: 0xc8d0dc,
      roughness: 0.35,
      metalness: 0.55,
    });
    const strap1 = new T.Mesh(
      new T.BoxGeometry(w + 0.18, 0.36, d + 0.18),
      tapeMat,
    );
    strap1.position.y = h * 0.25;
    const strap2 = new T.Mesh(
      new T.BoxGeometry(w + 0.18, 0.36, d + 0.18),
      tapeMat,
    );
    strap2.position.y = -h * 0.25;
    grp.add(strap1, strap2);

    return grp;
  }

  private buildMeowthra(): {
    bodyMat: T.MeshStandardMaterial;
    leftPaw: T.Group;
    rightPaw: T.Group;
    tail: T.Group;
    swipeTelegraph: T.Mesh;
  } {
    const g = this.bossGroup;
    const bodyMat = new T.MeshStandardMaterial({
      map: this.tabbyTex,
      roughness: 0.76,
      metalness: 0.12,
    });
    const bellyMat = new T.MeshStandardMaterial({
      color: 0x806c8a,
      roughness: 0.88,
    });
    const noseMat = new T.MeshStandardMaterial({
      color: 0xff8ab4,
      roughness: 0.35,
    });
    const goldMat = new T.MeshStandardMaterial({
      color: 0xffd04a,
      roughness: 0.28,
      metalness: 0.78,
    });
    const collarMat = new T.MeshStandardMaterial({
      color: 0xb81d38,
      roughness: 0.45,
    });
    const whiskerMat = new T.MeshBasicMaterial({ color: 0xfff5e8 });

    // Hulking tabby space-cat torso & fluffy belly
    const torso = new T.Mesh(new T.SphereGeometry(5.7, 24, 18), bodyMat);
    torso.scale.set(1.14, 1.06, 0.94);
    torso.position.set(0, -1.2, 0);
    g.add(torso);

    const belly = new T.Mesh(new T.SphereGeometry(4.1, 18, 14), bellyMat);
    belly.position.set(0, -1.5, 2.3);
    belly.scale.set(0.95, 0.9, 0.65);
    g.add(belly);

    // Red spiked hoarder collar + giant golden bell
    const collar = new T.Mesh(
      new T.TorusGeometry(3.85, 0.45, 10, 28),
      collarMat,
    );
    collar.rotation.x = PI / 2;
    collar.position.set(0, 1.55, 0.75);
    g.add(collar);

    const bell = new T.Mesh(new T.SphereGeometry(1.05, 16, 12), goldMat);
    bell.position.set(0, 0.9, 4.55);
    g.add(bell);

    // Sculpted feline head with prominent cheeks & snaggletooth smirk
    const head = new T.Mesh(new T.SphereGeometry(4.25, 24, 18), bodyMat);
    head.position.set(0, 4.25, 0.9);
    head.scale.set(1.22, 0.96, 1.02);
    g.add(head);

    for (const side of [-1, 1]) {
      // Fluffy cheek tuft
      const cheek = new T.Mesh(new T.SphereGeometry(1.75, 14, 12), bodyMat);
      cheek.position.set(side * 3.4, 3.25, 2.55);
      cheek.scale.set(1.2, 0.85, 0.9);
      g.add(cheek);

      // Triangular ear + pink inner ear + brass ear-cuff
      const ear = new T.Mesh(new T.ConeGeometry(1.65, 3.4, 4), bodyMat);
      ear.position.set(side * 2.95, 7.8, 0.7);
      ear.rotation.z = -side * 0.28;
      g.add(ear);

      const innerEar = new T.Mesh(new T.ConeGeometry(0.95, 2.2, 4), noseMat);
      innerEar.position.set(side * 2.9, 7.65, 1.2);
      innerEar.rotation.z = -side * 0.28;
      g.add(innerEar);

      const cuff = new T.Mesh(new T.TorusGeometry(0.65, 0.14, 8, 16), goldMat);
      cuff.position.set(side * 3.4, 7.45, 0.8);
      cuff.rotation.y = PI / 2;
      g.add(cuff);

      // Furrowed angry brow ridge + glowing slitted cat eye
      const brow = new T.Mesh(new T.BoxGeometry(2.1, 0.42, 0.85), bodyMat);
      brow.position.set(side * 1.75, 5.42, 4.65);
      brow.rotation.z = -side * 0.28;
      g.add(brow);

      const eyeMat = new T.MeshStandardMaterial({
        color: 0xffd54f,
        emissive: 0xffaa00,
        emissiveIntensity: 1.5,
      });
      this.bossEyeMats.push(eyeMat);
      const eye = new T.Mesh(new T.SphereGeometry(0.9, 14, 10), eyeMat);
      eye.scale.set(1.18, 0.78, 0.62);
      eye.position.set(side * 1.78, 4.65, 4.6);
      g.add(eye);

      const pupil = new T.Mesh(
        new T.BoxGeometry(0.24, 1.2, 0.26),
        new T.MeshBasicMaterial({ color: 0x11050c }),
      );
      pupil.position.set(side * 1.78, 4.65, 5.1);
      g.add(pupil);

      // Cute snaggletooth fang
      const fang = new T.Mesh(
        new T.ConeGeometry(0.26, 0.78, 6),
        new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }),
      );
      fang.rotation.x = PI;
      fang.position.set(side * 1.1, 2.55, 4.78);
      g.add(fang);

      // 3 sweeping whiskers per side
      for (let w = -1; w <= 1; w++) {
        const whisk = new T.Mesh(
          new T.CylinderGeometry(0.055, 0.03, 4.1, 6),
          whiskerMat,
        );
        whisk.rotation.z = PI / 2 + side * w * 0.19;
        whisk.position.set(side * 4.7, 3.35 + w * 0.56, 3.85);
        g.add(whisk);
      }
    }

    const nose = new T.Mesh(new T.ConeGeometry(0.65, 0.75, 3), noseMat);
    nose.rotation.x = PI;
    nose.position.set(0, 3.5, 5.15);
    g.add(nose);

    // Articulated armored gauntleted cat paws
    const makePaw = (side: -1 | 1): T.Group => {
      const paw = new T.Group();
      paw.position.set(side * 7.1, -1.6, 2.9);
      const arm = new T.Mesh(new T.SphereGeometry(2.25, 16, 12), bodyMat);
      arm.scale.set(1.12, 0.88, 1.38);
      paw.add(arm);
      const cuff = this.buildCrateArmorPiece(3.1, 1.75, 2.75);
      cuff.position.set(0, 0.2, -1.45);
      paw.add(cuff);
      for (let c = -1; c <= 1; c++) {
        const claw = new T.Mesh(
          new T.ConeGeometry(0.32, 1.65, 8),
          new T.MeshStandardMaterial({
            color: 0xfff5e0,
            emissive: 0xff3b5c,
            emissiveIntensity: 0.45,
          }),
        );
        claw.rotation.x = PI / 2;
        claw.position.set(c * 0.78, -0.35, 2.65);
        paw.add(claw);
      }
      g.add(paw);
      return paw;
    };
    const leftPaw = makePaw(-1);
    const rightPaw = makePaw(1);

    // Swishing segmented tabby tail
    const tail = new T.Group();
    tail.position.set(0, -4.5, -4.5);
    for (let i = 0; i < 7; i++) {
      const seg = new T.Mesh(
        new T.SphereGeometry(1.18 - i * 0.08, 10, 8),
        bodyMat,
      );
      seg.position.set(Math.sin(i * 0.6) * 1.45, i * 1.4, -i * 0.92);
      tail.add(seg);
    }
    g.add(tail);

    // 4 detachable makeshift shipping-crate armor plates with duct tape
    const plateSpecs: {
      slot: string;
      size: [number, number, number];
      pos: [number, number, number];
    }[] = [
      { slot: 'chest', size: [5.5, 4.4, 1.7], pos: [0, -0.6, 4.8] },
      { slot: 'left-shoulder', size: [3.7, 3.2, 3.1], pos: [-5.5, 1.6, 2.4] },
      { slot: 'right-shoulder', size: [3.7, 3.2, 3.1], pos: [5.5, 1.6, 2.4] },
      { slot: 'crown', size: [4.7, 1.8, 3.3], pos: [0, 6.1, 1.6] },
    ];
    for (const sp of plateSpecs) {
      const plate = this.buildCrateArmorPiece(
        sp.size[0],
        sp.size[1],
        sp.size[2],
      );
      plate.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      g.add(plate);
      this.bossPlateMeshes.set(sp.slot, plate);
    }

    // 3 Phase-2 glowing weak-point crystals
    const wpSpecs: {
      slot: string;
      pos: [number, number, number];
      r: number;
    }[] = [
      { slot: 'collar', pos: [0, 0.3, 5.3], r: 1.6 },
      { slot: 'left-ear', pos: [-3.6, 6.7, 1.6], r: 1.3 },
      { slot: 'right-ear', pos: [3.6, 6.7, 1.6], r: 1.3 },
    ];
    for (const wp of wpSpecs) {
      const m = new T.Mesh(
        new T.OctahedronGeometry(wp.r, 1),
        new T.MeshStandardMaterial({
          color: 0xffd54f,
          emissive: 0xff2a55,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        }),
      );
      m.position.set(wp.pos[0], wp.pos[1], wp.pos[2]);
      m.visible = false;
      g.add(m);
      this.bossWeakMeshes.set(wp.slot, m);
    }

    const swipeTelegraph = new T.Mesh(
      new T.PlaneGeometry(18, 42),
      new T.MeshBasicMaterial({
        color: 0xff2244,
        transparent: true,
        opacity: 0.3,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    swipeTelegraph.rotation.x = -PI / 2;
    swipeTelegraph.position.set(0, -2, 22);
    swipeTelegraph.visible = false;
    g.add(swipeTelegraph);

    g.visible = false;
    return { bodyMat, leftPaw, rightPaw, tail, swipeTelegraph };
  }

  /** Build the glowing stolen Golden Timothy mountain trapped in a red laser-cage behind Meowthra! */
  private buildBossHoardBackdrop(): void {
    const g = this.bossHoardGroup;
    g.position.set(0, -2, -46);
    const hayMat = new T.MeshStandardMaterial({
      map: this.hayTex,
      emissive: 0x8a640c,
      emissiveIntensity: 0.55,
      roughness: 0.7,
    });
    const coords: [number, number, number][] = [
      [-6, 0, 0],
      [-2, 0, 1],
      [2, 0, 1],
      [6, 0, 0],
      [-4, 3, -1],
      [0, 3.2, 0],
      [4, 3, -1],
      [-2, 6, -1],
      [2, 6, -1],
      [0, 9, -1],
    ];
    for (const [x, y, z] of coords) {
      const bale = new T.Mesh(new T.BoxGeometry(4.2, 2.8, 3.0), hayMat);
      bale.position.set(x, y, z);
      bale.rotation.y = (x + y) * 0.1;
      g.add(bale);
    }
    const cage = new T.Mesh(
      new T.CylinderGeometry(13.5, 13.5, 15, 12, 1, true),
      new T.MeshBasicMaterial({
        color: 0xff3050,
        wireframe: true,
        transparent: true,
        opacity: 0.32,
      }),
    );
    cage.position.set(0, 5.5, 0);
    g.add(cage);
    g.visible = false;
  }

  private buildVictoryStation(): { confetti: T.Points } {
    const g = this.victoryGroup;

    const rock = new T.Mesh(
      new T.CylinderGeometry(12.2, 9.0, 3.4, 24),
      new T.MeshStandardMaterial({
        map: this.moonTex,
        color: 0x7b719c,
        roughness: 0.88,
      }),
    );
    rock.position.set(0, -1.8, 0);
    g.add(rock);

    const pad = new T.Mesh(
      new T.CylinderGeometry(11.4, 11.8, 0.5, 32),
      new T.MeshStandardMaterial({
        color: 0x3b4568,
        roughness: 0.45,
        metalness: 0.52,
      }),
    );
    g.add(pad);

    const padGlow = new T.Mesh(
      new T.TorusGeometry(10.8, 0.2, 10, 44),
      new T.MeshBasicMaterial({ color: 0xffe066 }),
    );
    padGlow.rotation.x = PI / 2;
    padGlow.position.set(0, 0.3, 0);
    g.add(padGlow);

    // Cozy home burrow dome with glowing porthole arch
    const dome = new T.Mesh(
      new T.SphereGeometry(5.8, 26, 18, 0, PI * 2, 0, PI / 2),
      new T.MeshPhysicalMaterial({
        color: 0xaef4ff,
        transparent: true,
        opacity: 0.24,
        roughness: 0.1,
      }),
    );
    dome.position.set(0, 0.25, -2.8);
    g.add(dome);

    const hayMat = new T.MeshStandardMaterial({
      map: this.hayTex,
      emissive: 0x7a5a0c,
      emissiveIntensity: 0.5,
      roughness: 0.7,
    });
    const baleCoords: [number, number, number, number][] = [
      [-5.6, 1.0, -3.5, 0.3],
      [-3.8, 1.0, -4.6, -0.2],
      [-4.6, 2.3, -4.0, 0.5],
      [5.5, 1.0, -3.2, -0.4],
      [3.8, 1.0, -4.4, 0.2],
      [4.5, 2.3, -3.7, -0.3],
      [-6.8, 0.9, 1.5, 0.8],
      [6.6, 0.9, 1.8, -0.7],
      [0, 1.0, -6.2, 0],
    ];
    for (const [x, y, z, ry] of baleCoords) {
      const bale = new T.Mesh(new T.BoxGeometry(2.2, 1.4, 1.5), hayMat);
      bale.position.set(x, y, z);
      bale.rotation.y = ry;
      g.add(bale);
    }

    // Bright celebration light on Dora & Enzo
    const celebLight = new T.PointLight(0xfff5d8, 4.0, 26);
    celebLight.position.set(0, 6.5, 7.5);
    g.add(celebLight);

    const doraRig = this.buildPilotChinchilla('dora', 0xff4b7d);
    doraRig.group.scale.setScalar(2.2);
    doraRig.group.position.set(-2.4, 0.3, 3.5);
    doraRig.group.rotation.y = 0.22;
    g.add(doraRig.group);

    const enzoRig = this.buildPilotChinchilla('enzo', 0x45a8ff);
    enzoRig.group.scale.setScalar(2.2);
    enzoRig.group.position.set(2.4, 0.3, 3.5);
    enzoRig.group.rotation.y = -0.22;
    g.add(enzoRig.group);
    this.victoryChins.push(doraRig.group, enzoRig.group);

    // Floating celebratory star confetti
    const count = 180;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cList = [
      new T.Color(0xffe066),
      new T.Color(0x7ee787),
      new T.Color(0xff80b5),
      new T.Color(0x74e8ff),
    ];
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (PI * 2);
      const r = 2 + (i % 13);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 1 + (i % 11) * 1.1;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const c = cList[i % cList.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const cGeo = new T.BufferGeometry();
    cGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    cGeo.setAttribute('color', new T.BufferAttribute(col, 3));
    const confetti = new T.Points(
      cGeo,
      new T.PointsMaterial({
        size: 0.6,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
      }),
    );
    g.add(confetti);

    g.visible = false;
    return { confetti };
  }

  private buildHazardRig(kind: 'hay-bale' | 'crate' | 'dust-bunny'): T.Group {
    const grp = new T.Group();
    if (kind === 'hay-bale') {
      const hayMat = new T.MeshStandardMaterial({
        map: this.hayTex,
        roughness: 0.85,
      });
      const main = new T.Mesh(new T.BoxGeometry(2.1, 1.45, 1.55), hayMat);
      grp.add(main);
      const side = new T.Mesh(new T.BoxGeometry(1.15, 0.95, 1.1), hayMat);
      side.position.set(0.65, 0.65, 0.25);
      side.rotation.set(0.25, 0.4, 0.2);
      grp.add(side);
      // Stray golden straw spikes sticking out!
      const strawMat = new T.MeshStandardMaterial({
        color: 0xf2cf66,
        roughness: 0.7,
      });
      for (let i = 0; i < 4; i++) {
        const spike = new T.Mesh(new T.ConeGeometry(0.11, 0.9, 5), strawMat);
        const a = (i / 4) * PI * 2;
        spike.position.set(
          Math.cos(a) * 1.15,
          (i % 2 ? 1 : -1) * 0.4,
          Math.sin(a) * 0.9,
        );
        spike.rotation.z = Math.cos(a) * 1.2;
        grp.add(spike);
      }
    } else if (kind === 'crate') {
      const crate = this.buildCrateArmorPiece(1.9, 1.9, 1.9);
      grp.add(crate);
    } else {
      // Fluffy multi-lobed cosmic dust bunny with cute glowing golden eyes!
      const fluffMat = new T.MeshStandardMaterial({
        map: this.moonTex,
        color: 0xe2dbff,
        emissive: 0x3b2c6e,
        emissiveIntensity: 0.35,
        roughness: 0.95,
      });
      const center = new T.Mesh(new T.DodecahedronGeometry(1.1, 1), fluffMat);
      grp.add(center);
      const offsets: [number, number, number, number][] = [
        [-0.7, 0.35, 0.2, 0.65],
        [0.72, 0.28, -0.15, 0.68],
        [0, 0.82, 0.1, 0.62],
        [0, -0.65, 0.3, 0.6],
      ];
      for (const [x, y, z, r] of offsets) {
        const puff = new T.Mesh(new T.SphereGeometry(r, 10, 8), fluffMat);
        puff.position.set(x, y, z);
        grp.add(puff);
      }
      const eyeMat = new T.MeshBasicMaterial({ color: 0xffe46b });
      for (const sx of [-0.36, 0.36]) {
        const eye = new T.Mesh(new T.SphereGeometry(0.16, 8, 8), eyeMat);
        eye.position.set(sx, 0.12, 0.95);
        grp.add(eye);
      }
    }
    return grp;
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 8,
    speed = 12,
  ): void {
    let spawned = 0;
    for (const p of this.bursts) {
      if (p.life < p.maxLife && p.mesh.visible) continue;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as T.MeshBasicMaterial).color.setHex(colorHex);
      const a = (spawned / Math.max(1, count)) * PI * 2 + Math.random() * 0.5;
      const elev = (Math.random() - 0.5) * 1.6;
      const sp = speed * (0.55 + Math.random() * 0.6);
      p.vx = Math.cos(a) * sp;
      p.vy = elev * sp;
      p.vz = Math.sin(a) * sp;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.25;
      spawned++;
      if (spawned >= count) break;
    }
  }

  handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.k === 'pellet') {
        this.spawnBurst(
          ev.x,
          ev.y,
          ev.z,
          ev.golden ? 0xffe066 : 0x7ef58a,
          10,
          11,
        );
      } else if (ev.k === 'hit-player') {
        this.spawnBurst(ev.x, ev.y, ev.z, 0xff5a6e, 14, 15);
      } else if (ev.k === 'hazard-break') {
        this.spawnBurst(ev.x, ev.y, ev.z, 0xf2b84b, 12, 14);
      } else if (ev.k === 'boss-hit') {
        this.spawnBurst(
          ev.x,
          ev.y,
          ev.z,
          ev.crit ? 0xffe46b : 0xff7a66,
          ev.crit ? 14 : 7,
          16,
        );
      } else if (ev.k === 'armor-rip') {
        this.spawnBurst(ev.x, ev.y, ev.z, 0xffc845, 18, 18);
      } else if (ev.k === 'boost') {
        this.spawnBurst(ev.x, ev.y, ev.z + 2.5, 0x62f0ff, 12, 14);
      }
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  pickMapNode(ndcX: number, ndcY: number): SectorId | null {
    if (!this.mapGroup.visible) return null;
    this.raycaster.setFromCamera(new T.Vector2(ndcX, ndcY), this.camera);
    const hitMeshes = [...this.mapNodes.values()].map((n) => n.hitMesh);
    const hits = this.raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.sectorId as SectorId | undefined;
    return id ?? null;
  }

  project(
    x: number,
    y: number,
    z: number,
  ): { x: number; y: number; on: boolean } {
    this.tmpVec.set(x, y, z).project(this.camera);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * w,
      y: (-this.tmpVec.y * 0.5 + 0.5) * h,
      on:
        this.tmpVec.z < 1 &&
        Math.abs(this.tmpVec.x) < 1.02 &&
        Math.abs(this.tmpVec.y) < 1.02,
    };
  }

  private setBackdrop(key: keyof CosmicOdysseyScene['backdrops']): void {
    if (this.activeBackdrop === key) return;
    this.activeBackdrop = key;
    this.scene.background = this.backdrops[key];
  }

  private syncShipUpgrades(g: Game, time: number): void {
    const u = g.upgrades;
    this.shipBeamCoilsLv2.visible = u.beam >= 2;
    this.shipBeamCoilsLv3.visible = u.beam >= 3;
    if (u.beam >= 2) this.shipBeamCoilsLv2.rotation.z = time * 2.5;
    if (u.beam >= 3) this.shipBeamCoilsLv3.rotation.z = -time * 3.2;

    for (const pod of this.shipWingPodsLv2) pod.visible = u.blaster >= 2;
    this.shipCenterCannonLv3.visible = u.blaster >= 3;

    this.shipShieldRingLv2.visible = u.shields >= 2;
    this.shipShieldRingLv3.visible = u.shields >= 3;
    if (u.shields >= 2) {
      this.shipShieldRingLv2.rotation.z = time * 0.9;
      (this.shipShieldRingLv2.material as T.MeshBasicMaterial).opacity =
        0.28 + Math.sin(time * 4) * 0.12;
    }
    if (u.shields >= 3) {
      this.shipShieldRingLv3.rotation.z = -time * 1.1;
      (this.shipShieldRingLv3.material as T.MeshBasicMaterial).opacity =
        0.34 + Math.cos(time * 5) * 0.14;
    }

    for (const q of this.shipQuadEngines) q.visible = u.thrusters >= 3;

    // Fill the rear hay cargo rack visually as the player harvests pellets!
    const filled = Math.min(
      this.shipCargoBales.length,
      Math.floor((g.sectorPellets + g.totalPellets * 0.35) / 2),
    );
    this.shipCargoBales.forEach((b, i) => {
      b.visible = i < filled;
    });
  }

  private syncPellets(g: Game, time: number): void {
    const live = new Set<number>();
    for (const p of g.pellets) {
      if (p.collected) continue;
      live.add(p.id);
      let rig = this.pelletMeshes.get(p.id);
      if (!rig) {
        rig = new T.Group();
        const mat = new T.MeshStandardMaterial({
          color: p.golden ? 0xffe46b : 0x57f287,
          emissive: p.golden ? 0xffb300 : 0x22d964,
          emissiveIntensity: p.golden ? 1.25 : 1.05,
          roughness: 0.25,
        });
        const core = new T.Mesh(
          new T.CylinderGeometry(0.45, 0.45, 1.35, 12),
          mat,
        );
        core.rotation.z = 0.55;
        const capA = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), mat);
        capA.position.set(-0.35, 0.55, 0);
        const capB = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), mat);
        capB.position.set(0.35, -0.55, 0);
        const halo = new T.Mesh(
          new T.TorusGeometry(1.0, 0.08, 8, 22),
          new T.MeshBasicMaterial({
            color: p.golden ? 0xfff099 : 0x9effb5,
            transparent: true,
            opacity: 0.7,
          }),
        );
        const glow = new T.Sprite(
          new T.SpriteMaterial({
            map: p.golden ? this.glowGoldTex : this.glowGreenTex,
            transparent: true,
            opacity: 0.85,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        );
        glow.scale.setScalar(p.golden ? 4.4 : 3.5);
        rig.add(core, capA, capB, halo, glow);
        if (p.golden) rig.scale.setScalar(1.22);
        this.exploreGroup.add(rig);
        this.pelletMeshes.set(p.id, rig);
      }
      rig.position.set(p.x, p.y, p.z);
      rig.rotation.y = p.spin;
      rig.rotation.x = Math.sin(time * 2 + p.id) * 0.4;
      const pulse = p.reeled
        ? 1.25 + Math.sin(time * 18) * 0.15
        : 1 + Math.sin(time * 4 + p.id) * 0.08;
      rig.scale.setScalar((p.golden ? 1.22 : 1) * pulse);
    }
    for (const [id, rig] of this.pelletMeshes) {
      if (!live.has(id)) {
        this.exploreGroup.remove(rig);
        rig.traverse((o) => {
          const m = o as T.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material && !Array.isArray(m.material)) m.material.dispose();
        });
        this.pelletMeshes.delete(id);
      }
    }
  }

  private syncHazards(g: Game): void {
    const live = new Set<number>();
    for (const h of g.hazards) {
      if (!h.alive) continue;
      live.add(h.id);
      let rig = this.hazardMeshes.get(h.id);
      if (!rig) {
        rig = this.buildHazardRig(h.kind);
        rig.scale.setScalar(h.radius * 0.9);
        this.exploreGroup.add(rig);
        this.hazardMeshes.set(h.id, rig);
      }
      rig.position.set(h.x, h.y, h.z);
      rig.rotation.set(h.rx, h.ry, h.rz);
    }
    for (const [id, rig] of this.hazardMeshes) {
      if (!live.has(id)) {
        this.exploreGroup.remove(rig);
        rig.traverse((o) => {
          const m = o as T.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material && !Array.isArray(m.material)) m.material.dispose();
        });
        this.hazardMeshes.delete(id);
      }
    }
  }

  private positionBeamRig(
    rig: BeamRig,
    start: T.Vector3,
    end: T.Vector3,
    locked: boolean,
    time: number,
  ): void {
    const dist = Math.max(1.5, start.distanceTo(end));
    rig.group.visible = true;
    rig.group.position.copy(start);
    rig.group.lookAt(end);
    rig.core.position.set(0, 0, dist * 0.5);
    rig.core.scale.set(locked ? 1.2 : 0.78, locked ? 1.2 : 0.78, dist);
    (rig.core.material as T.MeshBasicMaterial).opacity = locked
      ? 0.55 + Math.sin(time * 24) * 0.12
      : 0.25;

    rig.rings.forEach((ring, i) => {
      const phase = (i / rig.rings.length - time * 1.95 + 10) % 1;
      ring.position.set(0, 0, Math.max(0.5, phase * dist));
      const sc = locked ? 0.7 + phase * 0.95 : 0.5 + phase * 0.5;
      ring.scale.setScalar(sc);
      ring.rotation.z = time * 4 + i;
    });
  }

  private updateTractorBeams(g: Game, time: number): void {
    const s = g.ship;
    if (
      !s.beamActive ||
      (g.state !== 'EXPLORING' && g.state !== 'BOSS_FIGHT')
    ) {
      this.primaryBeam.group.visible = false;
      this.secondaryBeam.group.visible = false;
      return;
    }

    const start = this.tmpVec.set(s.x, s.y - 0.12, s.z - 3.2);
    const end = this.tmpVec2.set(s.x, s.y, s.z - 15);
    let locked = false;

    if (s.beamTargetKind === 'pellet' && s.beamTargetId !== null) {
      const p = g.pellets.find(
        (item) => item.id === s.beamTargetId && !item.collected,
      );
      if (p) {
        end.set(p.x, p.y, p.z);
        locked = true;
      }
    } else if (
      s.beamTargetKind === 'armor' &&
      s.beamTargetId !== null &&
      g.boss
    ) {
      const pl = g.boss.plates.find(
        (item) => item.id === s.beamTargetId && !item.detached,
      );
      if (pl) {
        end.set(g.boss.x + pl.ox, g.boss.y + pl.oy, g.boss.z + pl.oz);
        locked = true;
      }
    } else if (s.beamTargetKind === 'vault' && g.vault && !g.vault.hacked) {
      end.set(g.vault.x, g.vault.y, g.vault.z);
      locked = true;
    }

    this.positionBeamRig(this.primaryBeam, start, end, locked, time);

    // Lv 3 Dual-Tether Tractor Beam!
    if (s.beamSecondaryId !== null) {
      const p2 = g.pellets.find(
        (item) => item.id === s.beamSecondaryId && !item.collected,
      );
      if (p2) {
        this.positionBeamRig(
          this.secondaryBeam,
          start,
          new T.Vector3(p2.x, p2.y, p2.z),
          true,
          time + 0.5,
        );
      } else {
        this.secondaryBeam.group.visible = false;
      }
    } else {
      this.secondaryBeam.group.visible = false;
    }
  }

  private updateParticles(g: Game, dt: number): void {
    if (
      g.state === 'EXPLORING' ||
      g.state === 'BOSS_FIGHT' ||
      g.state === 'TITLE'
    ) {
      const ex =
        this.exhaustPool[this.exhaustCursor++ % this.exhaustPool.length];
      ex.life = 0;
      ex.mesh.visible = true;
      const side = this.exhaustCursor % 2 === 0 ? -0.84 : 0.84;
      ex.mesh.position.set(
        this.shipGroup.position.x + side,
        this.shipGroup.position.y - 0.14,
        this.shipGroup.position.z + 3.4,
      );
      const boostScale = g.ship.boostTimer > 0 ? 1.8 : 1.0;
      ex.mesh.scale.setScalar((0.95 + g.ship.thrust * 0.6) * boostScale);
    }
    for (const ex of this.exhaustPool) {
      if (!ex.mesh.visible) continue;
      ex.life += dt * 3.4;
      if (ex.life >= 1) {
        ex.mesh.visible = false;
      } else {
        ex.mesh.position.z += dt * 15;
        ex.mesh.scale.setScalar((1 - ex.life) * 1.15);
        (ex.mesh.material as T.MeshBasicMaterial).opacity = (1 - ex.life) * 0.7;
      }
    }

    for (const p of this.bursts) {
      if (!p.mesh.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
        const t = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(t * 1.35);
        (p.mesh.material as T.MeshBasicMaterial).opacity = t * 0.92;
      }
    }
  }

  render(g: Game, time: number, dt: number): void {
    this.stars.rotation.y = time * 0.015;
    this.stars.rotation.x = Math.sin(time * 0.01) * 0.05;

    // Animate Dora & Enzo breathing, excited head bob, swishing tails & fluttering scarves!
    this.shipChins.forEach((holder, i) => {
      const ph = i * 1.7;
      holder.position.y = 0.44 + Math.sin(time * 3.2 + ph) * 0.035;
      holder.rotation.z = Math.sin(time * 2.1 + ph) * 0.05;
      const tail = holder.getObjectByName('tail');
      if (tail) tail.rotation.y = Math.sin(time * 3.4 + ph) * 0.35;
    });
    this.shipScarves.forEach((scarf, i) => {
      scarf.rotation.x = 0.14 + Math.sin(time * 14 + i * 2) * 0.16;
      scarf.rotation.y = Math.cos(time * 11 + i) * 0.22;
    });

    this.syncShipUpgrades(g, time);

    this.mapGroup.visible = g.state === 'GALAXY_MAP';
    this.exploreGroup.visible =
      g.state === 'EXPLORING' ||
      g.state === 'GAME_OVER' ||
      g.state === 'BOSS_FIGHT';
    this.bossGroup.visible = g.state === 'BOSS_FIGHT';
    this.bossHoardGroup.visible = g.state === 'BOSS_FIGHT';
    this.victoryGroup.visible = g.state === 'VICTORY';
    this.shipGroup.visible = g.state !== 'GALAXY_MAP';

    this.bossDangerLight.intensity = 0;
    this.hemiLight.color.setHex(0xe4f0ff);
    this.hemiLight.groundColor.setHex(0x2c254c);
    this.keyLight.color.setHex(0xfff4de);
    this.keyLight.intensity = 1.95;

    if (g.state === 'TITLE') {
      this.setBackdrop('title');
      this.exploreGroup.visible = false;
      this.primaryBeam.group.visible = false;
      this.secondaryBeam.group.visible = false;
      // Showcase Dora & Enzo right in the open cockpit from a heroic front-3/4 angle!
      this.shipGroup.position.set(
        1.6 + Math.sin(time * 0.7) * 0.35,
        -0.25 + Math.sin(time * 1.4) * 0.28,
        0,
      );
      this.shipGroup.rotation.set(
        0.08 + Math.sin(time * 0.9) * 0.05,
        PI * 0.78 + Math.sin(time * 0.45) * 0.14,
        Math.cos(time * 0.7) * 0.08,
      );
      this.shipFlames.forEach((f) =>
        f.scale.set(1, 0.85 + Math.sin(time * 18) * 0.2, 1),
      );
      this.camera.position.set(
        1.1 + Math.sin(time * 0.25) * 0.6,
        2.35 + Math.cos(time * 0.35) * 0.25,
        6.2,
      );
      this.camera.lookAt(0.4, 0.35, 0);
    } else if (g.state === 'GALAXY_MAP') {
      this.setBackdrop('title');
      this.primaryBeam.group.visible = false;
      this.secondaryBeam.group.visible = false;

      for (const s of SECTORS) {
        const rig = this.mapNodes.get(s.id);
        if (!rig) continue;
        const unlocked = g.unlockedSectors.includes(s.id);
        const hovered = g.hoveredSector === s.id;
        const current = g.currentSector === s.id;
        rig.orbiters.rotation.y = time * (s.isBoss ? 0.55 : 0.42);
        rig.group.position.y =
          s.mapPos.y + Math.sin(time * 1.5 + s.mapPos.x * 0.3) * 0.28;
        rig.lockCage.visible = !unlocked;
        rig.lockCage.rotation.y = -time * 0.4;
        const haloMat = rig.halo.material as T.MeshBasicMaterial;
        haloMat.opacity = !unlocked
          ? 0.12
          : hovered
            ? 0.96
            : current
              ? 0.75
              : 0.38;
        const scale = hovered && unlocked ? 1.18 : current ? 1.08 : 1.0;
        rig.group.scale.lerp(
          this.tmpVec.set(scale, scale, scale),
          Math.min(1, dt * 10),
        );
      }

      for (const ln of this.mapLinks) {
        const bothOpen =
          g.unlockedSectors.includes(ln.from) &&
          g.unlockedSectors.includes(ln.to);
        const mat = ln.line.material as T.LineDashedMaterial;
        mat.color.setHex(bothOpen ? 0xffe07d : 0x566485);
        mat.opacity = bothOpen ? 0.9 : 0.3;
      }

      const docked = getSectorDef(g.currentSector);
      const orbitAng = time * 1.25;
      this.mapMiniShip.position.set(
        docked.mapPos.x + Math.cos(orbitAng) * 4.3,
        docked.mapPos.y + 0.95 + Math.sin(time * 2.2) * 0.3,
        docked.mapPos.z + Math.sin(orbitAng) * 4.3,
      );
      this.mapMiniShip.rotation.y = -orbitAng;

      this.camera.position.set(Math.sin(time * 0.2) * 1.6, 8.2, 29.5);
      this.camera.lookAt(0.5, 3.2, 0);
    } else if (g.state === 'EXPLORING' || g.state === 'GAME_OVER') {
      const def = getSectorDef(g.currentSector);
      this.setBackdrop(
        def.theme === 'crates'
          ? 'crates'
          : def.theme === 'moon'
            ? 'moon'
            : 'hay',
      );
      this.syncPellets(g, time);
      this.syncHazards(g);

      if (g.vault && !g.vault.hacked) {
        this.vaultRig.visible = true;
        this.vaultRig.position.set(
          g.vault.x,
          g.vault.y + Math.sin(time * 2.4) * 0.35,
          g.vault.z,
        );
        this.vaultOuterRing.rotation.z = time * 1.2;
        this.vaultOuterRing.rotation.x = time * 0.7;
        this.vaultInnerRing.rotation.y = -time * 1.6;
      } else {
        this.vaultRig.visible = false;
      }

      const s = g.ship;
      this.shipGroup.position.set(s.x, s.y, s.z);
      this.shipGroup.rotation.set(s.pitch, s.yaw, s.roll);
      this.shipGroup.visible = s.invuln <= 0 || Math.floor(time * 16) % 2 === 0;
      const boostExtra = s.boostTimer > 0 ? 1.15 : 0;
      const flameLen =
        0.7 + s.thrust * 1.1 + boostExtra + Math.sin(time * 28) * 0.18;
      this.shipFlames.forEach((f) => f.scale.set(1, flameLen, 1));

      this.updateTractorBeams(g, time);

      // Closer, clearer behind-ship camera so Dora & Enzo's ears, goggles, and scarves shine in flight!
      const desiredX = s.x * 0.88;
      const desiredY = s.y * 0.8 + 3.65;
      const desiredZ = s.z + 9.6;
      this.camPos.lerp(
        this.tmpVec.set(desiredX, desiredY, desiredZ),
        Math.min(1, dt * 7),
      );
      const shakeAmt = g.shake * 0.85;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * shakeAmt,
        this.camPos.y + (Math.random() - 0.5) * shakeAmt,
        this.camPos.z,
      );
      this.camLook.lerp(
        this.tmpVec2.set(s.x * 0.92, s.y * 0.8 + 0.85, s.z - 16),
        Math.min(1, dt * 8),
      );
      this.camera.lookAt(this.camLook);
    } else if (g.state === 'BOSS_FIGHT') {
      this.setBackdrop('boss');
      this.hemiLight.color.setHex(0xff9aa8);
      this.hemiLight.groundColor.setHex(0x400a18);
      this.keyLight.color.setHex(0xffd6be);
      this.keyLight.intensity = 1.65;
      this.bossDangerLight.intensity = 4.0 + Math.sin(time * 5.5) * 1.25;

      this.syncPellets(g, time);
      this.vaultRig.visible = false;
      this.syncHazards(g);

      const s = g.ship;
      this.shipGroup.position.set(s.x, s.y, s.z);
      this.shipGroup.rotation.set(s.pitch, s.yaw, s.roll);
      this.shipGroup.visible = s.invuln <= 0 || Math.floor(time * 16) % 2 === 0;
      const boostExtra = s.boostTimer > 0 ? 1.15 : 0;
      const flameLen =
        0.8 + s.thrust * 1.1 + boostExtra + Math.sin(time * 30) * 0.2;
      this.shipFlames.forEach((f) => f.scale.set(1, flameLen, 1));

      this.updateTractorBeams(g, time);

      if (g.boss) {
        const b = g.boss;
        this.bossGroup.position.set(b.x, b.y + Math.sin(time * 2.2) * 0.4, b.z);
        this.bossGroup.rotation.y = Math.sin(time * 0.9) * 0.14;
        const roarScale = b.roarTimer > 0 ? 1 + Math.sin(time * 26) * 0.08 : 1;
        this.bossGroup.scale.setScalar(roarScale);

        this.bossBodyMat.emissive.setHex(
          b.hitFlash > 0.1 ? 0xff4455 : b.phase === 2 ? 0x420a18 : 0x000000,
        );
        this.bossBodyMat.emissiveIntensity =
          b.hitFlash > 0.1 ? b.hitFlash * 0.95 : b.phase === 2 ? 0.55 : 0;
        for (const em of this.bossEyeMats) {
          em.color.setHex(b.phase === 2 ? 0xff2942 : 0xffd54f);
          em.emissive.setHex(b.phase === 2 ? 0xff1133 : 0xffaa00);
        }

        this.bossTail.rotation.y =
          Math.sin(time * (b.phase === 2 ? 5.2 : 2.8)) * 0.55;
        const swiping = b.attack === 'paw-swipe' && b.telegraphTimer > 0;
        const lungeL =
          swiping && b.swipeSide === -1 ? 4.4 : Math.sin(time * 2.1) * 0.6;
        const lungeR =
          swiping && b.swipeSide === 1 ? 4.4 : Math.cos(time * 2.1) * 0.6;
        this.bossLeftPaw.position.z = 2.9 + lungeL;
        this.bossRightPaw.position.z = 2.9 + lungeR;

        this.bossSwipeTelegraph.visible = swiping;
        if (swiping) {
          this.bossSwipeTelegraph.position.x = b.swipeSide * 7;
          (this.bossSwipeTelegraph.material as T.MeshBasicMaterial).opacity =
            0.24 + Math.sin(time * 28) * 0.16;
        }

        for (const pl of b.plates) {
          const grp = this.bossPlateMeshes.get(pl.slot);
          if (!grp) continue;
          grp.visible = !pl.detached;
          if (!pl.detached) {
            const core = grp.getObjectByName('plateCore') as T.Mesh | undefined;
            const mat = core?.material as T.MeshStandardMaterial | undefined;
            if (pl.cracked && mat) {
              mat.emissive.setHex(0xffb800);
              mat.emissiveIntensity = 0.6 + Math.sin(time * 14) * 0.35;
              grp.position.set(
                pl.ox + (Math.random() - 0.5) * pl.yankProgress * 0.85,
                pl.oy + (Math.random() - 0.5) * pl.yankProgress * 0.85,
                pl.oz + pl.yankProgress * 2.5,
              );
            } else if (mat) {
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
              grp.position.set(pl.ox, pl.oy, pl.oz);
            }
          }
        }

        for (const wp of b.weakPoints) {
          const mesh = this.bossWeakMeshes.get(wp.slot);
          if (!mesh) continue;
          mesh.visible = wp.active;
          if (wp.active) {
            mesh.rotation.y = time * 3.5;
            mesh.rotation.x = time * 2.2;
            const sc = 1 + Math.sin(time * 10) * 0.16 + wp.hitFlash * 0.35;
            mesh.scale.setScalar(sc);
            (mesh.material as T.MeshStandardMaterial).emissive.setHex(
              wp.hitFlash > 0.2 ? 0xffffff : 0xff2a55,
            );
          }
        }
      }

      const shakeAmt = g.shake * 1.1;
      const desiredX = s.x * 0.58;
      const desiredY = s.y * 0.58 + 4.4;
      const desiredZ = s.z + 11.8;
      this.camPos.lerp(
        this.tmpVec.set(desiredX, desiredY, desiredZ),
        Math.min(1, dt * 6.5),
      );
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * shakeAmt,
        this.camPos.y + (Math.random() - 0.5) * shakeAmt,
        this.camPos.z,
      );
      this.camera.lookAt(g.boss ? g.boss.x * 0.5 : 0, 1.8, -16);
    } else if (g.state === 'VICTORY') {
      this.setBackdrop('victory');
      this.primaryBeam.group.visible = false;
      this.secondaryBeam.group.visible = false;
      this.exploreGroup.visible = false;

      this.shipGroup.visible = true;
      this.shipGroup.position.set(0, 1.15, -2.1);
      this.shipGroup.rotation.set(0, 0.35, 0);
      this.shipFlames.forEach((f) => f.scale.set(0.4, 0.2, 0.4));

      this.victoryChins.forEach((c, idx) => {
        const hop = Math.abs(Math.sin(time * 4.4 + idx * 1.4)) * 1.25;
        c.position.y = 0.3 + hop;
        c.rotation.y =
          (idx === 0 ? 0.25 : -0.25) + Math.sin(time * 2.6 + idx) * 0.25;
        const tail = c.getObjectByName('tail');
        if (tail) tail.rotation.y = Math.sin(time * 5 + idx) * 0.45;
      });
      this.victoryConfetti.rotation.y = time * 0.35;

      const camAng = time * 0.28;
      this.camera.position.set(
        Math.sin(camAng) * 16.0,
        7.0 + Math.sin(time * 0.5) * 0.8,
        Math.cos(camAng) * 16.0,
      );
      this.camera.lookAt(0, 2.2, 0);
    }

    // Sync projectiles
    for (let i = 0; i < this.projMeshes.length; i++) {
      const mesh = this.projMeshes[i];
      const pr = g.projectiles[i];
      if (!pr || (g.state !== 'EXPLORING' && g.state !== 'BOSS_FIGHT')) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(pr.x, pr.y, pr.z);
      mesh.material = this.projMats[pr.kind];
      if (pr.kind === 'seed') {
        mesh.scale.set(0.38, 0.38, 1.35);
      } else if (pr.kind === 'crate') {
        mesh.scale.setScalar(pr.radius * 0.92);
        mesh.rotation.set(time * 3 + pr.id, time * 2.5, 0);
      } else if (pr.kind === 'swipe-wave') {
        mesh.scale.set(pr.radius * 1.25, 0.45, pr.radius * 0.95);
      } else {
        mesh.scale.setScalar(pr.radius * 0.92);
      }
    }

    this.updateParticles(g, dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      const m = obj as T.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as T.Material | T.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((item) => item.dispose());
      else mat?.dispose();
    });
    this.sparkGeo.dispose();
    this.hayTex.dispose();
    this.crateTex.dispose();
    this.hullTex.dispose();
    this.tabbyTex.dispose();
    this.moonTex.dispose();
    this.glowGreenTex.dispose();
    this.glowGoldTex.dispose();
    this.glowRedTex.dispose();
    this.glowCyanTex.dispose();
    Object.values(this.backdrops).forEach((t) => t.dispose());
    this.renderer.dispose();
  }
}
