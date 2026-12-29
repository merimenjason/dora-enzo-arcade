// Block 88: the struck and plucked sounds, worked out sample by sample (no recordings, no Web Audio here, so Node can
// check them too). Each instrument is rendered at a few pitches and the player bends the nearest one to the note.
// The bowed, sung and whistled voices need to glide, so app/block-88/sound.ts plays those live.
export type Shot = 'rhodes' | 'bass' | 'slap' | 'felt' | 'box' | 'vibes' | 'lid' | 'cup' | 'pluck' | 'clang' | 'scrape' | 'sizzle' | 'needle' | 'clack' | 'wash' | 'slam' | 'dum' | 'pak' | 'na' | 'tin' | 'ge'
  | 'leaf' | 'snap' | 'knock' | 'plonk' | 'coin' | 'door' | 'ding' | 'pop' | 'switch' | 'boom' | 'lorry';
const TAU = Math.PI * 2, hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const noise = (seed: number) => { let s = seed | 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; };

/** ringing partials: [ratio, loudness, seconds to die away] */
const ring = (sr: number, secs: number, f: number, parts: [number, number, number][], attack = .002) => {
  const o = new Float32Array(Math.floor(sr * secs));
  for (const [ratio, amp, die] of parts) {
    const w = TAU * f * ratio / sr; if (w > 2.8) continue; const r = Math.exp(-6.9 / (die * sr)), k = 2 * r * Math.cos(w), r2 = r * r; let y1 = 0, y2 = -amp * Math.sin(w) / r;
    for (let i = 0; i < o.length; i++) { const y = k * y1 - r2 * y2; o[i] += y; y2 = y1; y1 = y; }
  }
  const a = Math.max(1, Math.floor(attack * sr)); for (let i = 0; i < a && i < o.length; i++) o[i] *= .5 - .5 * Math.cos(Math.PI * i / a); return o;
};
/** filtered noise: `lo` and `hi` in Hz, dying away in `die` seconds */
const hiss = (sr: number, secs: number, lo: number, hi: number, die: number, seed: number, attack = .001) => {
  const o = new Float32Array(Math.floor(sr * secs)), n = noise(seed), kl = 1 - Math.exp(-TAU * hi / sr), kh = 1 - Math.exp(-TAU * lo / sr); let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < o.length; i++) { a += kl * (n() - a); b += kl * (a - b); c += kh * (b - c); const h = b - c; d += kh * (h - d); o[i] = (h - d) * Math.exp(-6.9 * i / (die * sr)) * Math.min(1, i / (attack * sr)); }
  let p = 0; for (const v of o) p = Math.max(p, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] /= p || 1; return o;
};
const mix = (...l: [Float32Array, number, number?][]) => { const n = Math.max(...l.map(([b, , at = 0]) => b.length + at)), o = new Float32Array(n); for (const [b, g, at = 0] of l) for (let i = 0; i < b.length; i++) o[i + at] += b[i] * g; return o; };
/** no click at the end, loudest point at 1 */
const finish = (o: Float32Array, fade = .02, sr = 44100) => { let p = 0; for (const v of o) p = Math.max(p, Math.abs(v)); const n = Math.floor(fade * sr); for (let i = 0; i < o.length; i++) o[i] = o[i] / (p || 1) * Math.min(1, (o.length - 1 - i) / n); return o; };
/** a plucked string: a burst of noise going round a loop that loses its top a little each time */
const string = (sr: number, secs: number, f: number, die: number, bright: number, pick: number, seed: number) => {
  const o = new Float32Array(Math.floor(sr * secs)), len = sr / f - (1 - bright) - .02, n = Math.ceil(len) + 2, line = new Float32Array(n), rnd = noise(seed), loss = Math.exp(-6.9 / (die * f)); let lp = 0;
  const ex = new Float32Array(Math.ceil(len)); for (let i = 0; i < ex.length; i++) { lp += pick * (rnd() - lp); ex[i] = lp; }
  const comb = Math.floor(ex.length * .22); for (let i = ex.length - 1; i >= comb; i--) ex[i] -= ex[i - comb] * .8; let dc = 0; for (const v of ex) dc += v / ex.length;
  let w = 0, last = 0;
  for (let i = 0; i < o.length; i++) {
    let rp = w - len; while (rp < 0) rp += n; const j = Math.floor(rp), fr = rp - j, y = line[j % n] * (1 - fr) + line[(j + 1) % n] * fr;
    const s = (bright * y + (1 - bright) * last) * loss; last = y; line[w] = s + (i < ex.length ? ex[i] - dc : 0); o[i] = line[w]; w = (w + 1) % n;
  }
  return o;
};

const tap = (sr: number, i: number) => mix([ring(sr, .12, [2150, 1900, 2420][i % 3], [[1, 1, .05], [1.58, .7, .035], [2.46, .4, .022], [.43, .5, .04]], .0004), 1], [hiss(sr, .02, 2500, 9000, .008, 11 + i), .35]);
const make: Record<Shot, (sr: number, m: number) => Float32Array> = {
  rhodes(sr, m) { // a sine whose own feedback fades: warm "bark" first, then a round bell
    const f = hz(m), secs = 2.6, o = new Float32Array(Math.floor(sr * secs)), die = 2.9 - (m - 52) * .028, w = TAU * f / sr, tine = Math.min(7.02, 5200 / f);
    for (let i = 0; i < o.length; i++) { const t = i / sr, e = Math.exp(-4.2 * t / die), b = Math.exp(-t / .32); o[i] = Math.min(1, t / .004) * (Math.sin(w * i + (.95 * b + .16) * Math.sin(w * i)) * e + .16 * Math.sin(w * 1.0012 * i) * e + .055 * Math.sin(w * tine * i) * Math.exp(-t / .09)); }
    return o;
  },
  bass: (sr, m) => { const s = string(sr, 1.9, hz(m), 2.4, .62, .22, 5), b = ring(sr, 1.9, hz(m), [[1, 1, 1.7], [2, .32, .9], [3, .12, .5]], .006); finish(s); finish(b); return mix([s, .5], [b, .8]); },
  slap: (sr, m) => { const s = string(sr, .8, hz(m), .9, .86, .75, 9); finish(s); return mix([s, .9], [hiss(sr, .02, 1500, 7000, .01, 3), .4], [ring(sr, .4, hz(m), [[1, .5, .3]], .004), .5]); },
  felt(sr, m) { // three strings a hair apart, stiff wire, soft hammer
    const f = hz(m), l = 1 - (m - 57) * .014, parts: [number, number, number][] = []; for (let n = 1; n < 10; n++) { const r = n * Math.sqrt(1 + .00035 * n * n), a = n ** -1.75 * Math.exp(-n * f / 5200), d = (2.6 * l) / (1 + .42 * (n - 1)); parts.push([r, a, d], [r * 1.0006, a * .45, d * 1.4]); }
    return mix([ring(sr, 2.2, f, parts, .005), 1], [hiss(sr, .06, 90, 900, .035, 21), .35]);
  },
  box: (sr, m) => mix([ring(sr, 1.7, hz(m), [[1, 1, 1.5], [2.006, .1, .5], [5.8, .1, .14]], .0012), 1], [hiss(sr, .012, 3000, 9000, .006, 4), .08]),
  vibes(sr, m) { const o = ring(sr, 2.2, hz(m), [[1, 1, 2.2], [3.98, .16, .5], [9.2, .03, .1]], .004); for (let i = 0; i < o.length; i++) o[i] *= 1 - .14 * (1 - Math.cos(TAU * 4.4 * i / sr)) / 2; return o; },
  lid: (sr, m) => mix([ring(sr, .6, hz(m), [[1, 1, .5], [2.01, .3, .28], [2.98, .24, .18], [5.1, .12, .08]], .0008), 1], [hiss(sr, .02, 2500, 8000, .012, 6), .2]),
  cup: (sr, m) => ring(sr, 1.2, hz(m), [[1, 1, 1], [2.74, .16, .4], [5.2, .07, .15]], .0008),
  pluck(sr, m) { const o = string(sr, 1.3, hz(m), 1.3, .8, .6, 13); finish(o); for (let i = 0; i < o.length; i++) { const t = i / sr, b = Math.max(0, o[i] - .12) * Math.exp(-t / .5); o[i] = Math.tanh(o[i] * 1.3 + b * 1.2); } return o; },
  clang: (sr, m) => mix([ring(sr, .5, hz(m), [[1, .8, .3], [1.5, .6, .24], [2, .5, .22], [2.67, .5, .15], [3.56, .3, .1], [4.76, .22, .07]], .0008), 1], [hiss(sr, .05, 1800, 7000, .03, 8), .7]),
  scrape(sr) { const o = hiss(sr, .14, 2200, 6500, .16, 31, .03); for (let i = 0; i < o.length; i++) o[i] *= .55 + .45 * Math.sin(TAU * 95 * i / sr); return o; },
  sizzle(sr) { const o = hiss(sr, 1.3, 3800, 9500, 1.7, 77, .05), r = noise(5); let e = .3; for (let i = 0; i < o.length; i++) { if (r() > .9985) e = 1; e += (.32 - e) * .0016; o[i] *= e; } return o; },
  needle: sr => mix([hiss(sr, .03, 3200, 9000, .014, 41), 1], [hiss(sr, .03, 2400, 7000, .01, 42), .5, Math.floor(sr * .02)], [ring(sr, .05, 185, [[1, .3, .04]], .001), 1]),
  clack: (sr, m) => tap(sr, m),
  wash(sr) { const o = new Float32Array(Math.floor(sr * 1.5)), r = noise(99), taps = [0, 1, 2].map(i => tap(sr, i)); for (let k = 0; k < 46; k++) { const at = Math.floor((r() * .5 + .5) * sr * 1.32), g = (.25 + .35 * (r() * .5 + .5)) * Math.sin(Math.PI * Math.min(1, at / sr / 1.34 + .06)), b = taps[k % 3]; for (let i = 0; i < b.length && at + i < o.length; i++) o[at + i] += b[i] * g; } return o; },
  slam: sr => mix([tap(sr, 0), .9], [tap(sr, 2), .5, Math.floor(sr * .028)], [ring(sr, .25, 118, [[1, 1, .18], [1.9, .4, .1]], .001), .9]),
  dum(sr, m) { const f = hz(m), o = new Float32Array(Math.floor(sr * .7)); let p = 0, q = 0; for (let i = 0; i < o.length; i++) { const t = i / sr, w = TAU * f * (1 + .16 * Math.exp(-t / .035)) / sr; p += w; q += w * 1.593; o[i] = Math.min(1, t / .0015) * (Math.sin(p) * Math.exp(-6.9 * t / .55) + .35 * Math.sin(q) * Math.exp(-6.9 * t / .26)); } return mix([o, 1], [hiss(sr, .03, 300, 2400, .02, 51), .5]); },
  pak: sr => mix([ring(sr, .16, 330, [[1, .8, .1], [1.62, .7, .08], [2.5, .5, .05]], .0006), 1], [hiss(sr, .05, 900, 5200, .035, 52), 1]),
  na: (sr, m) => mix([ring(sr, .9, hz(m), [[1, .5, .75], [2, .9, .5], [3, .45, .3], [4.02, .22, .18], [5.03, .1, .1]], .0008), 1], [hiss(sr, .015, 1200, 6000, .009, 61), .35]),
  tin: (sr, m) => mix([ring(sr, .5, hz(m), [[1, .9, .4], [2, .35, .2], [3.01, .12, .1]], .001), 1], [hiss(sr, .012, 800, 4000, .008, 62), .3]),
  ge(sr, m) { const o = new Float32Array(Math.floor(sr * .75)), to = m ? 152 : 112; let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr, f = 84 + (to - 84) * (1 - Math.exp(-t / .11)); p += TAU * f / sr; o[i] = Math.min(1, t / .003) * (Math.sin(p) + .22 * Math.sin(2 * p)) * Math.exp(-6.9 * t / .6); } return mix([o, 1], [hiss(sr, .02, 200, 1500, .014, 63), .3]); },
  leaf: sr => hiss(sr, .2, 4200, 9000, .17, 71, .025),
  snap: sr => mix([hiss(sr, .06, 1100, 3800, .035, 81), 1], [hiss(sr, .05, 1300, 4200, .03, 82), .6, Math.floor(sr * .009)]),
  knock: sr => mix([ring(sr, .2, 172, [[1, 1, .11], [1.7, .6, .07], [2.9, .4, .04]], .001), 1], [hiss(sr, .02, 300, 1800, .012, 91), .4]),
  plonk: (sr, m) => { const a = make.felt(sr, m), b = make.felt(sr, m + 1), c = make.felt(sr, m + 6); return mix([a, .6], [b, .5], [c, .5]).slice(0, Math.floor(sr * 1.1)); },
  coin: (sr, m) => mix([ring(sr, .5, hz(m), [[1, 1, .35], [2.76, .3, .12]], .0006), .8], [ring(sr, .5, hz(m + 5), [[1, 1, .4], [2.76, .25, .12]], .0006), .8, Math.floor(sr * .055)]),
  door: sr => mix([ring(sr, .25, 96, [[1, 1, .16], [2.1, .5, .08]], .002), 1], [hiss(sr, .05, 200, 1600, .03, 101), .5], [hiss(sr, .02, 1500, 5000, .012, 102), .4, Math.floor(sr * .07)]),
  ding: (sr, m) => ring(sr, 1.5, hz(m), [[1, 1, 1.3], [2, .3, .7], [3.01, .12, .3]], .002),
  pop(sr) { const o = new Float32Array(Math.floor(sr * .09)); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * (300 + 520 * t / .09) / sr; o[i] = Math.sin(p) * Math.sin(Math.PI * Math.min(1, t / .09)) ** 1.5; } return o; },
  switch: sr => mix([hiss(sr, .03, 900, 5000, .012, 111), 1], [ring(sr, .1, 140, [[1, 1, .06]], .001), .8], [hiss(sr, .03, 1200, 6000, .01, 112), .6, Math.floor(sr * .045)]),
  boom(sr) { const o = new Float32Array(Math.floor(sr * 2)); let p = 0; const r = noise(7); let e = 0, lp = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * (48 + 40 * Math.exp(-t / .06)) / sr; if (t > .16 && r() > .9994) e = .5 * Math.exp(-t); e *= .9965; const n = r(); lp += .08 * (n - lp); o[i] = Math.sin(p) * Math.exp(-t / .22) + lp * 1.1 * Math.exp(-t / .3) + n * e * .5; } return o; },
  lorry(sr) { const o = new Float32Array(Math.floor(sr * .5)); for (let i = 0; i < o.length; i++) { const t = i / sr, g = Math.min(1, t / .012, (.46 - t) / .03) * (t > .16 && t < .2 ? 0 : 1); let v = 0; for (const f of [370, 466]) for (let n = 1; n < 6; n++) v += Math.sin(TAU * f * n * t) / n; o[i] = Math.max(0, g) * v; } return o; },
};
/** the pitches each instrument is rendered at; the rest have one */
const ROOTS: Partial<Record<Shot, number[]>> = {
  rhodes: [53, 56, 59, 62, 65, 68, 71, 75, 79, 83], bass: [38, 41, 44, 47, 51, 55], slap: [51, 55, 59, 63], felt: [58, 62, 65, 68, 71, 74, 77, 80, 83, 86, 90], box: [81, 85, 89, 93, 97], vibes: [60, 64, 68, 72, 76], lid: [74, 78, 82, 86],
  cup: [82, 86, 90, 95], pluck: [59, 63, 67, 71, 75], clang: [74, 81], na: [62, 67], tin: [62], dum: [45], plonk: [50], coin: [86], ding: [76], clack: [0, 1, 2], ge: [0, 1],
};
const cache = new Map<string, Float32Array>();
/** the recording nearest a pitch, and how fast to play it */
export const shot = (kind: Shot, midi: number, sr: number): { data: Float32Array; rate: number; key: string } => {
  const roots = ROOTS[kind] ?? [0], root = roots.reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a), key = `${kind}${root}@${sr}`;
  let data = cache.get(key); if (!data) { data = finish(make[kind](sr, root), .02, sr); cache.set(key, data); }
  return { data, rate: root > 20 ? 2 ** ((midi - root) / 12) : 1, key };
};
export const allShots = (Object.keys(make) as Shot[]).flatMap(k => (ROOTS[k] ?? [0]).map(m => [k, m] as [Shot, number]));

/** the sound of an open corridor under a concrete roof: a few hard slaps, then a tail that darkens as it goes */
export const corridor = (sr: number, secs = 2.2): [Float32Array, Float32Array] => [0, 1].map(side => {
  const n = Math.floor(sr * secs), o = new Float32Array(n), r = noise(1234 + side * 999); let lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * (6200 * Math.exp(-t / .55) + 700) / sr); lp += k * (r() - lp); lp2 += k * (lp - lp2); o[i] = lp2 * Math.exp(-t / .42) * Math.min(1, t / .018) * .7; }
  for (const [ms, g] of side ? [[13, .5], [23, -.34], [37, .28], [58, -.2]] : [[11, .5], [19, .36], [41, -.26], [53, .22]]) { const at = Math.floor(ms / 1000 * sr); for (let i = 0; i < 60; i++) o[at + i] += g * Math.exp(-i / 14) * (i ? .5 : 1); }
  return o;
}) as [Float32Array, Float32Array];
/** four seconds of a record's surface: dust, one scratch a turn, no hum */
export const crackle = (sr: number) => { const o = new Float32Array(sr * 4), r = noise(4242); let e = 0, lp = 0; for (let i = 0; i < o.length; i++) { const x = r(); if (x > .99955) e = .3 + .7 * Math.abs(r()); if (i % Math.floor(sr * 1.818) < 2) e = 1; lp += .3 * (r() * e - lp); e *= .93; o[i] = lp + r() * .004; } return o; };
