// Block 88: the band. Plays the notes from lib/block-88-music.ts; nothing here decides what is played. Struck sounds come
// ready-made from lib/block-88-voices.ts; the erhu, the singer, the kettle and the choir are played live so they can
// slide from note to note. Works on any audio context, so the same band renders to a file for measuring.
import { COLS, FAMILIES, colOf, partyOf, songOf, type Song, type State, type Who } from '@/lib/block-88-game';
import { BAR_SEC, SHOW_BARS, STEP_SEC, score, secOf, type Kind, type Note } from '@/lib/block-88-music';
import { strokes } from '@/lib/block-88-art';
import { allShots, corridor, crackle, shot, type Shot } from '@/lib/block-88-voices';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** loudness of each sound, and how much of it goes to the corridor. Set by measuring stems, not by ear: see docs/block-88.md */
export const LEVEL: Record<Kind, [number, number]> = {
  rhodes: [.2, .22], bass: [.37, .04], slap: [.4, .12], erhu: [.112, .42], felt: [.33, .3], box: [.18, .5], whistle: [.07, .5], croon: [.215, .6], choir: [.065, .5], vibes: [.28, .4], lid: [.36, .25], cup: [.2, .45], pluck: [.32, .34],
  clang: [.36, .2], scrape: [.18, .12], sizzle: [.13, .12], needle: [.26, .06], clack: [.3, .2], wash: [.24, .24], slam: [.36, .2], dum: [.42, .14], pak: [.3, .2], na: [.34, .2], tin: [.34, .18], ge: [.42, .1], leaf: [.12, .2], snap: [.2, .4],
  sag: [.2, .2], yelp: [.17, .5], cry: [.12, .35], sigh: [.13, .4], knock: [.4, .25], plonk: [.36, .3],
};
type Chan = { in: GainNode; duck: GainNode; tone: BiquadFilterNode; pan: StereoPannerNode; send: GainNode };

export class Band {
  private bufs = new Map<string, AudioBuffer>(); private chans = new Map<string, Chan>(); readonly out: GainNode; readonly sum: GainNode; readonly wet: GainNode; private saw: PeriodicWave; private reed: PeriodicWave; private grit: AudioBuffer; private dust: AudioBufferSourceNode | null = null; private dustGain: GainNode;
  readonly limiter: DynamicsCompressorNode;
  constructor(readonly c: BaseAudioContext, dest: AudioNode = c.destination) {
    this.sum = c.createGain(); this.sum.gain.value = .62; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 32;
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 1.8; glue.attack.value = .025; glue.release.value = .28;
    const air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 6500; air.gain.value = -1; const mud = c.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 310; mud.Q.value = .8; mud.gain.value = -2;
    this.limiter = c.createDynamicsCompressor(); this.limiter.threshold.value = -7; this.limiter.knee.value = 3; this.limiter.ratio.value = 20; this.limiter.attack.value = .002; this.limiter.release.value = .09;
    this.out = c.createGain(); this.out.gain.value = .8; this.sum.connect(hp).connect(mud).connect(air).connect(glue).connect(this.limiter).connect(this.out).connect(dest);
    const conv = c.createConvolver(), [l, r] = corridor(c.sampleRate), ir = c.createBuffer(2, l.length, c.sampleRate); ir.copyToChannel(l as Float32Array<ArrayBuffer>, 0); ir.copyToChannel(r as Float32Array<ArrayBuffer>, 1); conv.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 1; const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 230; this.wet.connect(low).connect(conv).connect(this.sum);
    const wave = (f: (n: number) => number) => { const im = new Float32Array(40); for (let n = 1; n < 40; n++) im[n] = f(n); return c.createPeriodicWave(new Float32Array(40), im); };
    this.saw = wave(n => 1 / n * Math.exp(-n / 26)); this.reed = wave(n => (1 / n ** 1.7) * (n % 2 ? 1 : .8));
    this.grit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const g = this.grit.getChannelData(0); let s = 77; for (let i = 0; i < g.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; g[i] = (s >>> 0) / 2147483648 - 1; }
    this.dustGain = c.createGain(); this.dustGain.gain.value = 0;
  }
  /** make every struck sound ready, a few at a time, so the first note never waits */
  async warm() { let t = performance.now(); for (const [k, m] of allShots) { this.buf(k, m); if (performance.now() - t > 9) { await new Promise(r => setTimeout(r)); t = performance.now(); } } }
  private buf(kind: Shot, midi: number): [AudioBuffer, number] {
    const q = shot(kind, midi, this.c.sampleRate); let b = this.bufs.get(q.key); if (!b) { b = this.c.createBuffer(1, q.data.length, this.c.sampleRate); b.copyToChannel(q.data as Float32Array<ArrayBuffer>, 0); this.bufs.set(q.key, b); } return [b, q.rate];
  }
  private chan(id: string): Chan {
    let k = this.chans.get(id); if (k) return k; const c = this.c; k = { in: c.createGain(), duck: c.createGain(), tone: c.createBiquadFilter(), pan: c.createStereoPanner(), send: c.createGain() };
    k.tone.type = 'lowpass'; k.tone.frequency.automationRate = 'k-rate'; k.tone.frequency.value = 18000; k.in.connect(k.tone).connect(k.duck).connect(k.pan).connect(this.sum); k.duck.connect(k.send).connect(this.wet);
    if (id === 'records') { this.dust = c.createBufferSource(); const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); b.copyToChannel(crackle(c.sampleRate) as Float32Array<ArrayBuffer>, 0); this.dust.buffer = b; this.dust.loop = true; this.dust.connect(this.dustGain).connect(k.in); this.dust.start(); }
    this.chans.set(id, k); return k;
  }
  /** where each home sits left to right, who is turned down, and who is behind a closed door */
  stage(song: Song, soft: Partial<Record<Who, number>> = {}, muffled: Who | null = null, at = this.c.currentTime) {
    const pos = (w: Who) => { const h = song.homes.find(q => q.who === w); return h ? (colOf(h.flat) - (COLS - 1) / 2) / ((COLS - 1) / 2) : 0; };
    for (const w of Object.keys(FAMILIES) as Who[]) if (this.chans.has(w) || song.homes.some(h => h.who === w)) {
      const k = this.chan(w), here = song.homes.some(h => h.who === w && h.lit); k.pan.pan.setTargetAtTime(pos(w) * (w === 'bass' || w === 'kompang' ? .2 : w === 'records' ? .35 : .8), at, .05);
      k.duck.gain.setTargetAtTime(here || w === muffled ? soft[w] ?? 1 : 0, at, .06); k.tone.frequency.setTargetAtTime(w === muffled ? 700 : 18000, at, .05); if (w === 'records') this.dustGain.gain.setTargetAtTime(here ? .035 : 0, at, .1);
    }
    for (const [id, k] of this.chans) if (id.startsWith('set:')) { const on = song.sets.some(q => 'set:' + q.key === id); k.duck.gain.setTargetAtTime(on ? soft['set' as Who] ?? 1 : 0, at, .08); const [x, y] = id.slice(4).split('+') as Who[]; if (on) k.pan.pan.setTargetAtTime((pos(x) + pos(y)) * (x === 'bass' ? .15 : .4), at, .05); }
  }
  play(n: Note, at: number) {
    const id = n.set ? 'set:' + n.set : n.who ?? 'block', k = this.chan(id), [lv, send] = LEVEL[n.kind], secs = n.dur * STEP_SEC, bend = 2 ** ((n.cents ?? 0) / 1200); k.send.gain.value = send;
    switch (n.kind) {
      case 'erhu': this.bow(k.in, n, at, secs, lv, bend); break; case 'croon': this.sing(k.in, n, at, secs, lv, bend); break; case 'whistle': this.whistle(k.in, n, at, secs, lv, bend); break; case 'choir': this.hoo(k.in, n, at, secs, lv); break;
      case 'sigh': case 'yelp': case 'cry': case 'sag': this.joke(k.in, n, at, secs, lv); break;
      default: this.hit(k.in, n.kind as Shot, n.midi, at, lv * n.vel * (.55 + .45 * n.vel) * 1.4, bend, secs);
    }
  }
  /** one of the struck sounds. Harder is also brighter */
  hit(to: AudioNode, kind: Shot, midi: number, at: number, gain: number, bend = 1, secs = 9) {
    const c = this.c, [b, rate] = this.buf(kind, midi), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate * bend; g.gain.setValueAtTime(gain, at);
    const held = kind === 'rhodes' ? secs + .12 : kind === 'bass' ? secs + .03 : kind === 'felt' ? secs + .5 : 0; if (held) g.gain.setTargetAtTime(0, at + held, kind === 'bass' ? .035 : .12);
    s.connect(g).connect(to); s.start(at); if (held) s.stop(at + held + 1); s.onended = () => { s.disconnect(); g.disconnect(); };
  }
  sfx(kind: Shot, midi = 0, gain = .3, at = this.c.currentTime + .005) { const k = this.chan('sfx'); k.send.gain.value = .3; this.hit(k.in, kind, midi, at, gain); }

  private osc(wave: PeriodicWave | OscillatorType, f: number, from: number | undefined, at: number, end: number, glide = .07) {
    const o = this.c.createOscillator(); if (wave instanceof PeriodicWave) o.setPeriodicWave(wave); else o.type = wave; o.frequency.setValueAtTime(from ?? f, at); if (from && from !== f) o.frequency.exponentialRampToValueAtTime(f, at + glide); o.start(at); o.stop(end); return o;
  }
  private shake(o: AudioParam[], rate: number, depth: number, at: number, wait: number, end: number) { const l = this.c.createOscillator(), g = this.c.createGain(); l.frequency.value = rate; g.gain.setValueAtTime(0, at); g.gain.setValueAtTime(0, at + wait); g.gain.linearRampToValueAtTime(depth, at + wait + .28); l.connect(g); for (const p of o) g.connect(p); l.start(at); l.stop(end); }
  private band(f: number, q: number, type: BiquadFilterType = 'bandpass') { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.automationRate = 'k-rate'; b.frequency.value = f; b.Q.value = q; return b; }
  private breath(to: AudioNode, at: number, end: number, f: number, q: number, gain: number) { const c = this.c, s = c.createBufferSource(), b = this.band(f, q), g = c.createGain(); s.buffer = this.grit; s.loop = true; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .05); g.gain.setTargetAtTime(0, end - .16, .05); s.connect(b).connect(g).connect(to); s.start(at, (at * .37) % 1.5); s.stop(end); }
  private swell(at: number, secs: number, gain: number, up: number, down: number) { const g = this.c.createGain(), hold = Math.max(at + up, at + secs - .05); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + up); g.gain.linearRampToValueAtTime(gain * .8, hold); g.gain.setTargetAtTime(0, hold, down); return { g, end: hold + down * 7 }; }

  /** erhu: a bowed string through a small snakeskin box. Slides up into the note, and the shake comes in late */
  private bow(to: AudioNode, n: Note, at: number, secs: number, lv: number, bend: number) {
    const f = hz(n.midi) * bend, { g, end } = this.swell(at, secs, lv * n.vel, .055, .06), o = this.osc(this.saw, f, n.from ? hz(n.from) * bend : f * .965, at, end, n.from ? .085 : .06), low = this.band(4300, .5, 'lowpass'), nose = this.band(1250, 1.3, 'peaking'), box = this.band(640, 1.6, 'peaking'), thin = this.band(300, .6, 'highpass'); nose.gain.value = 6; box.gain.value = 4.5;
    low.frequency.setValueAtTime(2200, at); low.frequency.linearRampToValueAtTime(3000 + n.vel * 2000, at + .16); if (secs > .35) this.shake([o.detune], 5.5, 21, at, .2, end); o.connect(thin).connect(box).connect(nose).connect(low).connect(g).connect(to); this.breath(g, at, end, 3200, .8, .035);
  }
  /** Mr Goh: "doo", opening to "aah" on the long notes, with plenty of bathroom */
  private sing(to: AudioNode, n: Note, at: number, secs: number, lv: number, bend: number) {
    const c = this.c, f = hz(n.midi) * bend, { g, end } = this.swell(at, secs, lv * n.vel * 2.6, .045, .07), o = this.osc(this.saw, f, n.from ? hz(n.from) * bend : f * .94, at, end, .06), long = secs > .7;
    [[330, 610, 7, 1], [820, 1010, 9, .42], [2350, 2500, 11, .13], [3200, 3250, 12, .05]].forEach(([a, b, q, v]) => { const x = this.band(a, q), y = c.createGain(); y.gain.value = v; x.frequency.setValueAtTime(a, at); if (long) x.frequency.linearRampToValueAtTime(b, at + .3); else x.frequency.linearRampToValueAtTime((a + b) / 2, at + .1); o.connect(x).connect(y).connect(g); });
    const chest = this.band(260, .7, 'lowpass'), y = c.createGain(); y.gain.value = .16; o.connect(chest).connect(y).connect(g); if (long) this.shake([o.detune], 5.1, 26, at, .28, end); this.breath(g, at, end, 1700, .9, .012); g.connect(to);
  }
  /** the kettle: nearly a pure tone with steam round it, creeping up to pitch */
  private whistle(to: AudioNode, n: Note, at: number, secs: number, lv: number, bend: number) {
    const f = hz(n.midi) * bend, up = Math.min(.5, secs * .4), { g, end } = this.swell(at, secs, lv * n.vel * 1.7, up, .1), o = this.osc('sine', f, n.from ? hz(n.from) * bend : f * .9, at, end, n.from ? .12 : up * .8), p = this.osc('sine', f * 2, n.from ? hz(n.from) * 2 * bend : f * 1.8, at, end, n.from ? .12 : up * .8), q = this.c.createGain(); q.gain.value = .07; this.shake([o.detune, p.detune], 5.8, 13, at, .25, end); o.connect(g); p.connect(q).connect(g); this.breath(g, at, end, f, 7, .16); g.connect(to);
  }
  /** the Tan sisters: "hoo", three voices to a part */
  private hoo(to: AudioNode, n: Note, at: number, secs: number, lv: number) {
    const f = hz(n.midi), { g, end } = this.swell(at, secs, lv * n.vel, .16, .16), a = this.band(420, 1.1, 'lowpass'), b = this.band(780, 4), y = this.c.createGain(); y.gain.value = .45; a.connect(g); b.connect(y).connect(g); for (const d of [-6, 6]) { const o = this.osc(this.reed, f, undefined, at, end); o.detune.value = d; o.connect(a); o.connect(b); this.shake([o.detune], 4.7 + d * .04, 9, at, .3, end); } g.connect(to);
  }
  /** the jokes: a bow that gives up, cold water, a woken baby, a record slowing down */
  private joke(to: AudioNode, n: Note, at: number, secs: number, lv: number) {
    const c = this.c, f = hz(n.midi);
    if (n.kind === 'sag') { const [b, rate] = this.buf('rhodes', n.midi), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.setValueAtTime(rate, at); s.playbackRate.exponentialRampToValueAtTime(rate * .45, at + secs); g.gain.setValueAtTime(lv * n.vel, at); g.gain.linearRampToValueAtTime(0, at + secs + .1); s.connect(g).connect(to); s.start(at); s.stop(at + secs + .12); return; }
    const { g, end } = this.swell(at, secs, lv * n.vel * (n.kind === 'yelp' ? 2.2 : 1), n.kind === 'cry' ? .07 : .04, .06), o = this.osc(this.saw, f, undefined, at, end);
    if (n.kind === 'sigh') { o.frequency.setValueAtTime(f * 1.06, at); o.frequency.exponentialRampToValueAtTime(f, at + .1); o.frequency.exponentialRampToValueAtTime(f * .5, at + secs); this.shake([o.detune], 6.5, 55, at, .1, end); const l = this.band(2600, .6, 'lowpass'); l.frequency.linearRampToValueAtTime(700, at + secs); o.connect(l).connect(g); }
    else if (n.kind === 'yelp') { o.frequency.exponentialRampToValueAtTime(f * 2.1, at + .16); o.frequency.exponentialRampToValueAtTime(f * 1.5, at + secs); this.shake([o.detune], 9.5, 70, at, .14, end); for (const [a, q, v] of [[720, 6, 1], [1250, 8, .6], [2500, 9, .2]]) { const x = this.band(a, q), y = c.createGain(); y.gain.value = v; o.connect(x).connect(y).connect(g); } }
    else { o.frequency.setValueAtTime(f * .72, at); o.frequency.exponentialRampToValueAtTime(f, at + .12); o.frequency.exponentialRampToValueAtTime(f * .66, at + secs); const x = this.band(500, 4), z = this.band(1700, 6), y = c.createGain(); y.gain.value = .4; x.frequency.setValueAtTime(450, at); x.frequency.linearRampToValueAtTime(1050, at + .16); x.frequency.linearRampToValueAtTime(500, at + secs); this.shake([o.detune], 7, 30, at, .1, end); o.connect(x).connect(g); o.connect(z).connect(y).connect(g); }
    g.connect(to);
  }
}

export type Heard = { n: Note; at: number };
/** keeps the place in the song. Its clock is the audio clock when there is one, so picture and sound can't drift apart */
export class Player {
  song: Song | null = null; t0 = 0; running = false; show: { t0: number; order: Who[] } | null = null; private to = 0; private memo = new Map<number, Note[]>();
  set(song: Song | null) { this.song = song; this.memo.clear(); this.when.clear(); }
  start(now: number) { this.t0 = now; this.to = now; this.running = true; this.memo.clear(); this.when.clear(); }
  bar(now: number) { return Math.max(0, Math.floor((now - this.t0) / BAR_SEC)); }
  /** position in bars, with the fraction */
  pos(now: number) { return Math.max(0, (now - this.t0) / BAR_SEC); }
  begin(now: number, order: Who[]) { this.start(now); this.show = { t0: now, order }; this.memo.clear(); }
  get showEnd() { return this.show ? this.show.t0 + SHOW_BARS * BAR_SEC + 1.6 : 0; }
  /** the notes that fall due before `until`, each once. A change of song takes hold at the next one */
  take(until: number): Heard[] {
    const r: Heard[] = []; if (!this.running || !this.song || until <= this.to) return r;
    for (let b = this.bar(this.to); this.t0 + b * BAR_SEC < until; b++) { for (const n of this.at(b)) { const at = this.t0 + b * BAR_SEC + secOf(n.step); if (at >= this.to && at < until) r.push({ n, at }); } }
    this.to = until; return r;
  }
  /** when this home plays its next note, by the score: the hand is already going up. It looks up to three bars on */
  next(who: Who, now: number): number {
    if (!this.running || !this.song) return Infinity; const b0 = this.bar(now); for (let b = b0; b < b0 + 3; b++) { let m = this.when.get(b); if (!m) { m = new Map(); for (const n of this.at(b)) if (n.who && strokes(n)) { const at = this.t0 + b * BAR_SEC + secOf(n.step), l = m.get(n.who); if (l) l.push(at); else m.set(n.who, [at]); } for (const l of m.values()) l.sort((x, y) => x - y); this.when.set(b, m); this.when.delete(b - 4); } const at = m.get(who)?.find(x => x > now + 1e-6); if (at !== undefined) return at; } return Infinity;
  }
  private when = new Map<number, Map<Who, number[]>>();
  private at(b: number) { let l = this.memo.get(b); if (!l) { l = score(this.song!, b, this.show ? { bar: b, order: this.show.order } : undefined); this.memo.set(b, l); this.memo.delete(b - 4); } return l; }
  /** after a long pause (a hidden tab), pick up from now without a burst of late notes */
  skip(now: number) { if (this.to < now - .25) this.to = now; }
}

/** render `bars` of a block to samples, for listening to and measuring outside the game */
export const render = async (s: State, bars: number, o: { from?: number; focus?: Who; only?: string[]; show?: boolean; song?: Partial<Song>; soft?: Partial<Record<Who, number>> } = {}) => {
  const sr = 44100, c = new OfflineAudioContext(2, Math.ceil(sr * (bars * BAR_SEC + 2.5)), sr), b = new Band(c), song: Song = { ...songOf(s, o.focus), ...o.song }; b.stage(song, o.soft, null, 0); const order = partyOf(s).map(p => p.who); let count = 0;
  for (let i = 0; i < bars; i++) for (const n of score(song, i + (o.from ?? 0), o.show ? { bar: i, order } : undefined)) { if (o.only && !o.only.includes(n.set ?? n.who!)) continue; b.play(n, i * BAR_SEC + secOf(n.step) + .05); count++; }
  const r = await c.startRendering(); return { left: r.getChannelData(0), right: r.getChannelData(1), sr, count, reduction: b.limiter.reduction };
};
