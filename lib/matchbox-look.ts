// Matchbox: how things take the light. One low sun behind the leaf, a sky, the leaf's green from below and a painted world
// to be reflected, shared by the spiders, their hair, their eyes and the drops of water. Everything here is worked out in
// the shader from those few numbers, so both renderers draw the same picture. Drawing only.
import * as T from 'three/webgpu';
import * as TSL from 'three/tsl';

// the node types change with every release of three: these are plain shader maths, checked by looking
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type N = any;
const { uniform, texture, vec2, vec3, vec4, float, attribute, positionGeometry, positionWorld, normalWorld, cameraPosition, modelWorldMatrix, modelWorldMatrixInverse, varying, mix, smoothstep, pow, max, dot, normalize, reflect, cross, abs, sqrt, uv, vertexColor, equirectUV, sin } = TSL as unknown as Record<string, N>;

/** where the sun is, and what colour each side of a thing is lit; the scene sets these for day, dusk and indoors */
export const LIGHT: { dir: N; sun: N; sky: N; ground: N; shine: N } = { dir: uniform(new T.Vector3(0.4, 0.5, -0.76).normalize()), sun: uniform(new T.Color(1, 0.8, 0.5)), sky: uniform(new T.Color(0.4, 0.5, 0.6)), ground: uniform(new T.Color(0.1, 0.16, 0.04)), shine: uniform(1) };
export const rgb = (h: number | T.Color): N => { const c = new T.Color(h as number); return vec3(c.r, c.g, c.b); };

const blank = () => { const t = new T.DataTexture(new Uint8Array([90, 110, 90, 255]), 1, 1); t.needsUpdate = true; return t; };
const worldT: N = texture(blank());
/** the painted world all round, to be mirrored in eyes and bent in drops: the yard on both sides, sky above, leaf below */
export function setWorld(t: T.Texture) { worldT.value = t; }
export function paintWorld(yard: HTMLImageElement, sun: T.Vector3, o: { top: string; sky: string; leaf: string; deep: string; glow: string }) {
  const e = document.createElement('canvas'); e.width = 1024; e.height = 512; const c = e.getContext('2d')!; let g = c.createLinearGradient(0, 0, 0, 230); g.addColorStop(0, o.top); g.addColorStop(1, o.sky); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const iw = yard.naturalWidth, ih = yard.naturalHeight * 0.62; for (let i = 0; i < 2; i++) { c.save(); c.translate(i ? 1024 : 0, 0); if (i) c.scale(-1, 1); c.drawImage(yard, 0, 0, iw, ih, 0, 96, 512, 172); c.restore(); } // the middle of the first is dead ahead, behind the leaf
  g = c.createLinearGradient(0, 70, 0, 150); g.addColorStop(0, o.sky); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.7; c.fillStyle = g; c.fillRect(0, 60, 1024, 90); c.globalAlpha = 1;
  g = c.createLinearGradient(0, 262, 0, 512); g.addColorStop(0, o.leaf); g.addColorStop(0.16, o.deep); g.addColorStop(1, '#0a1405'); c.fillStyle = g; c.fillRect(0, 262, 1024, 250);
  const x = (Math.atan2(sun.z, sun.x) / (Math.PI * 2) + 0.5) * 1024, y = (0.5 - Math.asin(sun.y) / Math.PI) * 512; g = c.createRadialGradient(x, y, 4, x, y, 90); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.25, o.glow); g.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const t = new T.CanvasTexture(e); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
/** the world in one direction; `soft` 0 is sharp, 5 only light and dark */
export const world = (d: N, soft: number): N => worldT.sample(equirectUV(d)).level(float(soft)).rgb;

/** tiny scales, each tilted its own way (red, green, blue) with a dark seam between (alpha): what makes a shell glitter */
let cellsT: T.DataTexture | null = null;
function cells() {
  if (cellsT) return cellsT; const S = 256, G = 20, data = new Uint8Array(S * S * 4), px: number[] = [], rr: number[] = []; let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < G * G; i++) { px.push(((i % G) + 0.15 + r() * 0.7) / G, (Math.floor(i / G) + 0.15 + r() * 0.7) / G); rr.push(r(), r(), r()); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x + 0.5) / S, v = (y + 0.5) / S, cx = Math.floor(u * G), cy = Math.floor(v * G); let a = 9, b = 9, at = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const gx = (cx + i + G) % G, gy = (cy + j + G) % G, k = gy * G + gx; let dx = Math.abs(px[k * 2] - u), dy = Math.abs(px[k * 2 + 1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy * 0.8) * G; if (d < a) { b = a; a = d; at = k; } else if (d < b) b = d; } const o = (y * S + x) * 4; data[o] = rr[at * 3] * 255; data[o + 1] = rr[at * 3 + 1] * 255; data[o + 2] = rr[at * 3 + 2] * 255; data[o + 3] = Math.min(1, (b - a) * 3.2) * 255; }
  cellsT = new T.DataTexture(data, S, S); cellsT.wrapS = cellsT.wrapT = T.RepeatWrapping; cellsT.magFilter = T.LinearFilter; cellsT.minFilter = T.LinearMipmapLinearFilter; cellsT.generateMipmaps = true; cellsT.anisotropy = 4; cellsT.needsUpdate = true; return cellsT;
}

export type Gem = [number, number, number];
/** a metal's colour from straight on to edge on */
const gemAt = (g: Gem, t: N): N => mix(mix(rgb(g[0]), rgb(g[1]), smoothstep(0.02, 0.45, t)), rgb(g[2]), smoothstep(0.45, 0.95, t));
const ambient = (n: N): N => mix(LIGHT.ground, LIGHT.sky, n.y.mul(0.5).add(0.5));
const toEye = (): N => normalize(cameraPosition.sub(positionWorld));
export type Glow = { heat: N; flash: N };
const basic = (color: N, o: T.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicNodeMaterial(o); (m as unknown as { colorNode: N }).colorNode = color; return m; };

/** a dark shell over metal: scales that turn through the gem's three colours. The geometry's vertex colours are the coat
 *  under it, its `metal` attribute how much of the shell shows */
export function shell(gem: Gem, glow: Glow, o: { rep: [number, number]; tilt?: number; bright?: number }) {
  const V = toEye(), c = texture(cells(), uv().mul(vec2(...o.rep))), n0 = normalize(normalWorld), nn = normalize(n0.add(c.rgb.sub(0.5).mul(o.tilt ?? 0.85))), t = float(1).sub(max(dot(nn, V), 0)).mul(1.05).add(c.r.sub(0.5).mul(0.5)), G = gemAt(gem, t), R = reflect(V.negate(), nn), H = normalize(V.add(LIGHT.dir)), hot = smoothstep(0.55, 0.97, dot(normalize(n0.add(c.rgb.sub(0.5).mul(0.3))), H)); /* one broad place where the sun lies, and a dark shell round it */
  const wrap = dot(n0, LIGHT.dir).mul(0.6).add(0.4).clamp(0, 1), amb = ambient(n0), seam = c.a.mul(0.75).add(0.25), metal = attribute('metal', 'float'), edge = pow(float(1).sub(max(dot(n0, V), 0)), 3.2);
  const env = world(R, 3.2), spark = pow(max(dot(nn, H), 0), 12).mul(1.7), up = smoothstep(-0.35, 0.8, n0.y.add(dot(n0, LIGHT.dir).mul(0.4))), look = env.mul(1.6).mul(env.g.mul(1.2).add(0.25)).mul(up.mul(0.75).add(0.25)).add(LIGHT.sun.mul(spark)).add(amb.mul(0.2)).mul(c.g.mul(0.9).add(0.45)).mul(hot.mul(1.25).add(0.6)); // a dark shell: it is the light on it that glitters
  return basic(vertexColor().rgb.mul(amb.add(LIGHT.sun.mul(wrap).mul(0.75))).add(G.mul(look).mul(seam).mul(metal).mul(LIGHT.shine).mul(o.bright ?? 1)).add(LIGHT.sun.mul(edge).mul(0.3)).add(glow.heat.mul(edge.mul(1.4).add(0.3))).add(glow.flash));
}
/** something plain and matt: a paw, a claw */
export function matt(h: number | T.Color, glow: Glow, k = 1) { const n = normalize(normalWorld), V = toEye(), edge = pow(float(1).sub(max(dot(n, V), 0)), 2.6); return basic(rgb(h).mul(ambient(n).mul(1.15).add(LIGHT.sun.mul(dot(n, LIGHT.dir).mul(0.6).add(0.4).clamp(0, 1)).mul(0.9))).add(LIGHT.sun.mul(edge).mul(0.4 * k)).add(glow.heat).add(glow.flash)); }
/** a great black eye: wet glass with the trees, the sky and the leaf in it */
export function glass(glow: Glow) { const n = normalize(normalWorld), V = toEye(), R = reflect(V.negate(), n), f = pow(float(1).sub(max(dot(n, V), 0)), 2.2), e = world(R, 1.4), up = smoothstep(-0.25, 0.3, R.y).mul(0.75).add(0.25); return basic(vec3(0.005, 0.005, 0.008).add(e.mul(f.mul(0.6).add(0.1)).mul(up).mul(LIGHT.shine)).add(e.mul(e).mul(0.22).mul(up).mul(LIGHT.shine)).add(glow.flash.mul(0.5))); }

/** hairs to be: where, which way, the skin's normal there, colour, and [length, width, only on the outline 0 to 1, metal 0 to 1] */
export type Hairs = { p: number[]; d: number[]; n: number[]; c: number[]; k: number[]; count: number };
export const hairs = (): Hairs => ({ p: [], d: [], n: [], c: [], k: [], count: 0 });
export function hair(h: Hairs, p: T.Vector3, d: T.Vector3, n: T.Vector3, c: T.Color, len: number, wide: number, edge: number, metal: number) { h.p.push(p.x, p.y, p.z); h.d.push(d.x, d.y, d.z); h.n.push(n.x, n.y, n.z); h.c.push(c.r, c.g, c.b); h.k.push(len, wide, edge, metal); h.count++; }
export function hairGeo(h: Hairs) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.9, 0.5, 0, 0.9, 0.5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  for (const [n, a, s] of [['hP', h.p, 3], ['hD', h.d, 3], ['hN', h.n, 3], ['hC', h.c, 3], ['hK', h.k, 4]] as [string, number[], number][]) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(a), s)); g.instanceCount = h.count; return g;
}
/** the coat: fine ribbons that always turn their width to the eye. Short hairs lie along the body and shine along their
 *  length in the gem's colours; the long pale ones grow only where the body turns away, and let the sun through */
export function hairMat(gem: Gem, glow: Glow) {
  const hP = attribute('hP', 'vec3'), hD = attribute('hD', 'vec3'), hN = attribute('hN', 'vec3'), hK = attribute('hK', 'vec4'), y = positionGeometry.y, eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, v = normalize(eye.sub(hP)), nv = dot(hN, v), out = float(1).sub(smoothstep(0.06, 0.46, abs(nv)));
  const len = hK.x.mul(mix(float(1), out, hK.z)), side = normalize(cross(hD, v)), at = hP.add(hD.mul(len.mul(y))).add(hN.mul(len.mul(y).mul(float(1).sub(y)).mul(0.5))).add(side.mul(positionGeometry.x.mul(hK.y).mul(float(1).sub(y.mul(0.55)))));
  const nW = varying(normalize(modelWorldMatrix.mul(vec4(hN, 0)).xyz)), tW = varying(normalize(modelWorldMatrix.mul(vec4(hD, 0)).xyz)), col = varying(attribute('hC', 'vec3')), k = varying(vec2(hK.z, hK.w)), yy = varying(y), V = toEye(), turn = float(1).sub(max(dot(nW, V), 0)), H = normalize(V.add(LIGHT.dir)), H2 = normalize(V.add(vec3(0.1, 1.1, 0.1)));
  const streak = (h: N, p: N) => { const q = dot(tW, h); return pow(sqrt(max(float(1).sub(q.mul(q)), 0.0001)), p); }, wrap = dot(nW, LIGHT.dir).mul(0.55).add(0.45).clamp(0, 1), amb = ambient(nW), G = gemAt(gem, turn.add(yy.mul(0.18)));
  const through = pow(turn, 1.7).mul(yy.mul(0.75).add(0.25)).mul(max(dot(V.negate(), LIGHT.dir), 0).mul(0.75).add(0.25)), lit = col.mul(yy.mul(0.7).add(0.3)).mul(amb.mul(1.1).add(LIGHT.sun.mul(wrap).mul(0.8))), sheen = G.mul(LIGHT.sun.mul(streak(H, 34)).mul(0.6).add(LIGHT.sky.mul(streak(H2, 14)).mul(0.62))).mul(k.y).mul(LIGHT.shine);
  const m = basic(lit.add(sheen).add(LIGHT.sun.mul(mix(col, vec3(1, 0.86, 0.6), 0.35)).mul(through).mul(k.x.mul(0.7).add(0.42))).add(glow.heat.mul(yy.mul(yy)).mul(turn.mul(1.1).add(0.25))).add(glow.flash), { side: T.DoubleSide }); (m as unknown as { positionNode: N }).positionNode = at; return m;
}

/** a round drop of clear water: the world behind it upside down, a bright rim, the sun in it */
export function water() {
  const n = normalize(normalWorld), V = toEye(), f = pow(float(1).sub(max(dot(n, V), 0)), 3), off = n.sub(V.mul(dot(n, V))), bent = normalize(V.negate().sub(off.mul(1.05)).add(vec3(0, 0.34, 0))), R = reflect(V.negate(), n), H = normalize(V.add(LIGHT.dir)), inside = world(bent, 0.8);
  const glow = pow(max(dot(n.negate(), LIGHT.dir), 0), 2.5).mul(0.5), dark = smoothstep(0.62, 0.95, float(1).sub(max(dot(n, V), 0))); return basic(inside.mul(float(1).sub(dark.mul(0.45))).mul(0.92).add(LIGHT.sun.mul(glow)).add(world(R, 1).mul(f).mul(0.8)).add(LIGHT.sun.mul(pow(max(dot(n, H), 0), 160)).mul(4)));
}
export { basic, ambient, toEye, sin };
