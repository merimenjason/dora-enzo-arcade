// Same Rain's people, painted frame by frame: Dora (ivory, ruby eyes, a butter-yellow raincoat, the red umbrella), Enzo
// (soft grey, dark eyes, a cream shirt and rolled khaki shorts) and Timah, who sells kueh in 1965 and waits for a bus
// tonight. Every state in the rules has frames of its own; a little lean, squash and bob is added on top.
import * as T from 'three/webgpu';
import { length, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import { FINALE, HANDS, L, SINK, type Body, type Era, type SameRainGame, type ThingId, type Who } from './same-rain-game';
import { Sprite, card, type Painter } from './same-rain-paint';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
const group = (p: T.Object3D, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };

/** the red umbrella. It is held by the straight part of its handle, which is this group's origin. */
export class Umbrella {
  g = new T.Group(); private open: T.Mesh; private half: T.Mesh; private u = 0;
  constructor(P: Painter, old = false) { this.open = card(P, this.g, 'props-b', old ? 'umbOld' : 'umbOpen', 0, 0, { w: 2.35, ax: old ? 0.49 : 0.507, y: -0.3, rim: 2 }); this.half = card(P, this.g, 'props-b', 'umbHalf', 0, 0, { w: 1.34, ax: 0.507, y: -0.3, rim: 2, tint: old ? 0xd8b0b0 : 0xffffff }); this.set(0); }
  set(k: number) { this.u = k; this.g.visible = k > 0.03; this.half.visible = k < 0.55; this.open.visible = !this.half.visible; const o = this.open.visible ? 0.72 + 0.28 * min(1, (k - 0.55) / 0.4) : 0.75 + k * 0.45; (this.open.visible ? this.open : this.half).scale.set(o, 1.04 - (1 - o) * 0.15, 1); }
  ease(k: number, dt: number) { this.set(this.u + (k - this.u) * min(1, dt * 11)); }
}

/** what Enzo hugs: the seedling's tin or the coconut's */
export class Tin {
  g = new T.Group(); private a: T.Mesh; private b: T.Mesh;
  constructor(P: Painter, h = 1.05) { { const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), d = length(uv().sub(0.5)).mul(2); m.colorNode = vec4(vec3(1, 0.95, 0.76), smoothstep(1, 0.2, d).mul(0.34)); const o = new T.Mesh(new T.PlaneGeometry(h * 1.9, h * 1.9), m); o.position.set(0, h * 0.56, -0.004); this.g.add(o); } this.a = card(P, this.g, 'leaves', 'tin', 0, 0, { h, rim: 2, sx: 2, sy: 3 }); this.b = card(P, this.g, 'nut', 'nut', 0, 0.001, { h: h * 1.16, rim: 2, sx: 2, sy: 3 }); this.show('sap'); }
  show(id: string) { const nut = id.startsWith('palm'); this.a.visible = !nut; this.b.visible = nut; }
}

/** paws, metres from the point under the body: where an umbrella goes */
const PAW: Record<string, [number, number]> = { floatA: [-0.06, 1.62], floatB: [0, 1.68], hold: [0.17, 0.82], give0: [0.71, 0.93], give1: [0.79, 1.18] };
/** how far a crouch lowers the back, where the shut umbrella hangs */
const LOW: Record<string, number> = { crouch: 0.32, land: 0.45, recover: 0.2, touch0: 0.5, touch1: 0.55, tuck: 0.5, dive0: 0.4, feed: 0.45, valve0: 0.32, apex: 0.2 };

export class Chin {
  root = new T.Group(); private turn: T.Group; s: Sprite; umb: Umbrella | null = null; private shut: T.Mesh | null = null; tin: Tin; hasUmb = true; private dist = 0; private lastX = 0; private dir = 1; private squash = 0; private landT = 1; private wasGround = true; private blink = 2; private lean = 0; private umbK = 0; private whisk = 0;
  constructor(readonly who: Who, P: Painter) {
    this.turn = group(this.root); this.s = new Sprite(P, who, who === 'enzo' ? { lift: P.light.era === 'then' ? 0.62 : 0.4, tone: 0.76 } : {}); if (who === 'dora') { this.shut = card(P, this.turn, 'props-b', 'umbShut', -0.3, -0.03, { h: 1.42, y: 0.32, rz: 0.52, rim: 2, sx: 2, sy: 2 }); this.umb = new Umbrella(P); this.turn.add(this.umb.g); this.umb.g.position.z = -0.012; }
    this.turn.add(this.s.root); this.tin = new Tin(P); this.tin.g.position.set(0.56, 0.5, 0.012); this.turn.add(this.tin.g); this.s.show('out');
  }
  /** which picture, for what they are doing */
  private pick(b: Body, g: SameRainGame, t: number, act: ThingId | null, actT: number, carry: string | null, era: Era): [string, string?, number?] {
    const D = this.who === 'dora', st = b.st, step = (n: number, m = 8) => Math.floor((((this.dist % n) + n) % n) / n * m) % m, k = g.act?.kind;
    switch (b.state) {
      case 'walk': if (g.onBoat() && g.boat.v) return D ? [sin(t * 9) > 0 ? 'wave0' : 'wave1'] : ['aboard']; if (carry && !D) return [`carry${step(2)}`]; return [`walk${step(2.15)}`];
      case 'hop': if (!D && carry) return [b.vy > 4 ? 'cRise' : 'cApex']; return [st < 3 ? 'crouch' : b.vy > 4 ? 'rise' : 'apex'];
      case 'fall': return [!D && carry ? 'cFall' : 'fall'];
      case 'float': return D ? [sin(t * 2.6) > 0 ? 'floatA' : 'floatB'] : ['fall'];
      case 'bounce': return D ? [st < 5 ? 'crouch' : st < 34 ? 'tuck' : 'star'] : ['apex'];
      case 'climb': return D ? [`climb${Math.floor(b.y * 3.1) % 4}`] : [Math.floor(b.y * 3) % 2 ? 'stall0' : 'push1'];
      case 'lift': return D ? [st < 46 ? 'liftA' : 'liftB'] : ['teeter1'];
      case 'bump': return [!D && carry ? 'cBump' : 'bump'];
      case 'teeter': return [st % 22 < 12 ? 'teeter0' : 'teeter1'];
      case 'touch': return [sin(t * 2.4) > -0.1 ? 'touch0' : 'touch1'];
      case 'look': return ['look'];
      case 'toss': return D ? [g.toss && g.toss.t >= SINK ? 'toss' : 'sink'] : ['out'];
      case 'dive': return D ? [st < 9 ? 'dive0' : st < 27 ? 'dive1' : 'dive2'] : [st < 9 ? 'dive0' : 'rise'];
      case 'act': case 'carry': {
        const u = actT;
        if (act === 'girl') return [u < 22 ? 'hold' : u < 38 ? 'give0' : u < 118 ? 'give1' : 'heart'];
        if (act === 'granny') return ['down'];
        if (D && act === 'bucket') return [u < 13 ? 'tip0' : u < 38 ? 'tip1' : 'recover'];
        if (D && act === 'cord') return [u < 16 ? 'cord0' : u < 44 ? 'cord1' : 'up'];
        if (D && (act === 'drainB' || act === 'drainC' || act === 'wheel' || act === 'tap')) return [u < 10 ? 'valve0' : u < 20 ? 'valve1' : u < 48 ? 'valve2' : 'recover'];
        if (act === 'cat') return ['feed'];
        if (D) return [u < 26 ? 'feed' : 'up'];
        if (act === 'boat') return [u < 14 ? 'boat0' : u < 24 ? 'boat1' : u < 60 ? 'boat2' : 'look'];
        if (act === 'stall') return [u < 14 ? 'stall0' : u < HANDS ? 'stall1' : u < 60 ? 'stall2' : Math.floor(u / 9) % 2 ? 'cheer0' : 'cheer1'];
        if (act === 'mural') { if (u > 70) return [Math.floor(u / 9) % 2 ? 'cheer0' : 'cheer1']; return [`paint${[0, 1, 2, 1][Math.floor(u / 8) % 4]}`]; }
        if (act === 'hens') return [u < HANDS ? 'coop0' : u < 66 ? 'coop1' : 'cheer1'];
        if (k === 'pick') return [u < 9 ? 'pick0' : 'pick1'];
        if (k === 'pull') return [u < 9 ? 'pull0' : u < 17 ? 'pull1' : u < HANDS ? 'pull2' : u < 46 ? 'pull3' : 'out'];
        return [u < 9 ? 'plant0' : u < 18 ? 'plant1' : u < 30 ? 'plant2' : u < 78 ? 'plant3' : Math.floor(u / 9) % 2 ? 'cheer0' : 'cheer1'];
      }
    }
    // standing: what the other is doing comes first, then a breath, a blink, a look about
    if (!D && g.toss) return [g.toss.t < SINK - 6 ? 'push0' : g.toss.t < SINK + 26 ? 'push1' : 'up'];
    if (g.phase === 'finale' || g.phase === 'done') { if (D) { const f = g.phase === 'done' ? 9999 : g.phaseT; return f < 26 ? ['recover'] : f < FINALE[2] ? ['gaze'] : f < FINALE[3] + 60 ? ['gaze'] : [sin(t * 0.8) > -0.2 ? 'smile' : 'gaze']; } }
    if (D && g.granny.point > 20) return [g.granny.point > 90 ? 'down' : 'up'];
    // while one of them has their paws in something, the other watches it in the water, then looks up at what has come of it
    if (g.act && g.act.id !== 'girl' && g.act.id !== 'granny' && !(this.landT < 0.2)) return [g.act.t < HANDS + 4 ? 'down' : g.act.t < 96 ? 'up' : 'out'];
    if (D && g.peek) return ['look']; if (D && g.gift.on && era === 'then') return [g.gift.k < 0.98 ? 'heart' : 'out'];
    if (this.landT < 0.11) return [!D && carry ? 'cLand' : 'land']; if (this.landT < 0.2 && !(carry && !D)) return ['recover'];
    if (!D && g.phase === 'play' && b.state === 'stand' && g.maxX > L.deep[0] - 5 && g.x > L.deep[0] - 6 && !g.act && !g.dive && b.st % 420 > 40 && b.st % 420 < 190) return ['palm']; // the first rain 1965 has had: he puts a paw out to it
    if (carry && !D) return ['hug'];
    if (g.idle > 200) { const w = (g.idle - 200) % 520; if (w < 130) return ['up']; if (w > 260 && w < 390) return [D ? 'down' : 'hail']; }
    if (this.blink < 0.11) return ['blink']; return ['out', 'in', 0.5 - 0.5 * cos(t * 1.9 + (D ? 0 : 1.4))];
  }
  /** one frame. `face` is -1 or 1, `act` the thing in hand if this is the one doing it */
  update(b: Body, g: SameRainGame, x: number, face: number, dt: number, time: number, act: ThingId | null, actT: number, carry: string | null, era: Era) {
    const t = time, dx = x - this.lastX; this.lastX = x; if (abs(dx) < 1.2 && !(g.onBoat() && g.boat.v)) this.dist += dx * face; this.landT += dt; if (b.ground && !this.wasGround && b.state !== 'lift') this.landT = 0; this.wasGround = b.ground; if (b.state === 'walk') this.landT = max(this.landT, 0.12);
    this.blink -= dt; if (this.blink < 0) this.blink = 2.2 + ((sin(t * 12.9) * 43758.5) % 1 + 1) % 1 * 2.6;
    const [f, f2, m] = this.pick(b, g, t, act, actT, carry, era); this.s.show(this.s.has(f) ? f : 'out', f2, m);
    // turning round is a quick flip, as a card turns
    this.dir += (face - this.dir) * (1 - Math.exp(-30 * dt)); const sx = abs(this.dir) < 0.16 ? 0.16 * (this.dir < 0 ? -1 : 1) : this.dir;
    let sq = 0, lean = 0, y = 0, spin = 0; const w = (this.dist / 2.15) * PI * 4;
    if (b.state === 'walk') { lean = -0.05; if (g.onBoat() && g.boat.v) { lean = -0.06 + sin(t * 8) * 0.03; y = abs(sin(t * 10)) * 0.05; } }
    else if (b.state === 'hop') { sq = b.st < 3 ? -0.12 : 0.07; lean = -0.04; } else if (b.state === 'fall') { sq = 0.04; lean = sin(t * 22) * 0.025; }
    else if (b.state === 'float') lean = sin(t * 2.6) * 0.1; else if (b.state === 'bounce') { const u = min(1, b.st / 34); spin = -PI * 2 * u * u * (3 - 2 * u); sq = 0.12 * b.bounceK; }
    else if (b.state === 'lift') { const v = max(-1, min(1, b.vy / 16)); sq = -0.12 * v; lean = sin(t * 11) * 0.05; } else if (b.state === 'bump') { const u = min(1, b.st / 26); lean = sin(u * PI) * (1 - u) * 0.3; sq = -0.12 * sin(u * PI) * (1 - u); }
    else if (b.state === 'teeter') lean = sin(t * 9) * 0.07; else if (b.state === 'toss') { if (g.toss && g.toss.t >= SINK) spin = 0.25 * sin(t * 7); else lean = sin(t * 14) * 0.05; }
    else if (b.state === 'act') { if (f.startsWith('pull') && actT < HANDS) lean = sin(actT * 1.1) * 0.05; if (f.startsWith('plant0')) y = abs(sin(actT * 0.7)) * 0.03; if (f === 'give1') y = 0.02; if (f === 'boat1') lean = sin(actT * 0.6) * 0.04; }
    if (f === 'out') sq += 0.012 * (m ?? 0); if (this.landT < 0.2) sq -= 0.16 * (1 - this.landT / 0.2);
    this.squash += (sq - this.squash) * min(1, dt * 26); this.lean += (lean - this.lean) * min(1, dt * 18);
    this.turn.scale.set(sx * (1 - this.squash * 0.55), 1 + this.squash, 1); this.turn.position.y = y; this.turn.rotation.z = -this.lean * -1 * (sx < 0 ? -1 : 1); this.s.pivot.rotation.z = spin;
    if (carry) this.tin.show(carry); this.tin.g.visible = !!carry && this.who === 'enzo'; this.tin.g.rotation.z = sin(this.dist * 5.6) * 0.04; const lift = f === 'pick0' ? -0.42 : f === 'pick1' ? -0.2 : 0; this.tin.g.position.y = 0.52 + lift + (f.startsWith('carry') ? abs(sin(w * 0.5)) * 0.03 : 0);
    if (this.umb && this.shut) {
      const up = this.hasUmb && (b.state === 'float' || f === 'hold' || f.startsWith('give')); this.umbK += ((up ? 1 : 0) - this.umbK) * min(1, dt * 12); this.umb.set(up ? max(0.12, this.umbK) : 0); this.umb.g.visible = up; const p = PAW[f] ?? PAW.floatA; if (up) { this.umb.g.position.set(p[0], p[1], b.state === 'float' ? -0.012 : 0.014); this.umb.g.rotation.z = b.state === 'float' ? sin(t * 2.6) * 0.07 : f === 'give1' ? -0.16 : -0.04; }
      this.shut.visible = this.hasUmb && !up; const low = LOW[f] ?? 0; this.shut.position.set(-0.3 - low * 0.2, 0.32 - low, -0.03); this.shut.rotation.z = 0.52 + low * 0.5 + this.lean; if (f === 'dive1' || f === 'dive2' || b.state === 'bounce') this.shut.visible = false;
    }
  }
  hit(v: number) { this.squash = -min(0.3, v * 0.018); this.landT = 0; }
}

const FIST: Record<string, [number, number]> = { shade: [-0.33, 1.62], over: [-0.9, 2.52], near: [-1.24, 2.3], take: [-0.62, 1.12] };
/** Timah, at any age: the girl with the kueh, the woman under the umbrella. Painted facing left. */
export class Timah {
  root = new T.Group(); s: Sprite; umb: Umbrella; private turn: T.Group; private f = '';
  constructor(P: Painter, old: boolean) { this.turn = group(this.root); this.s = new Sprite(P, 'timah', { mid: 1.1, lift: 0.42 }); this.umb = new Umbrella(P, old); this.umb.g.position.z = -0.012; this.turn.add(this.umb.g, this.s.root); this.s.show(old ? 'sit' : 'tray0'); }
  /** a frame, which way she faces, and how far her umbrella is open (0 for none) */
  update(f: string, face: number, umb: number, dt: number, t: number) { this.f = f; this.s.show(f); this.turn.scale.x = face > 0 ? -1 : 1; this.umb.ease(umb, dt); if (umb <= 0) this.umb.g.visible = false; const p = FIST[f]; if (p) this.umb.g.position.set(p[0], p[1], f === 'shade' ? -0.012 : 0.012); this.umb.g.rotation.z = sin(t * 1.4) * 0.03 + (f === 'shade' ? -0.12 : 0.06); this.turn.scale.y = 1 + sin(t * 1.8) * 0.006; }
}
