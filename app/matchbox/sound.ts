// Matchbox: every sound is made here with Web Audio. A small kampong band after keroncong: nylon strings and a ukulele
// (plucked-string synthesis, rendered once per note), a plucked cello for the bass, bamboo angklung for the tune, a
// kompang and a shaker, all in one room (a reverb from a generated impulse). Two pieces: a lazy morning in G for the
// boxes and the pandan, and a duel in A minor that adds players as the matchsticks go. Under a rival's crouch the band
// drops behind a filter, so his purr can be heard. Silent until the first key or click.
import type { CatchEv, Ev } from '@/lib/matchbox-game';

type Song = { bpm: number; swing: number; chords: number[][]; bass: number[]; tune: [number, number, number][]; steps: number };
// chords and bass one to a bar; the tune is [step of the piece in sixteenths, midi note, length in sixteenths]
const MORNING: Song = {
  bpm: 84, swing: 0.16, steps: 128,
  chords: [[55, 59, 62, 67], [52, 55, 59, 64], [57, 60, 64, 67], [54, 57, 60, 62], [55, 59, 62, 67], [48, 55, 60, 64], [50, 55, 59, 67], [50, 54, 57, 60]], bass: [43, 40, 45, 38, 43, 36, 38, 38],
  tune: [[0, 74, 3], [4, 71, 2], [6, 74, 2], [8, 79, 5], [14, 78, 2], [16, 76, 6], [24, 74, 2], [26, 71, 5], [32, 72, 3], [36, 71, 2], [38, 72, 2], [40, 76, 5], [48, 74, 3], [52, 72, 2], [54, 69, 6], [64, 71, 3], [68, 74, 2], [70, 79, 3], [74, 83, 5], [80, 81, 3], [84, 79, 2], [86, 76, 6], [96, 74, 3], [100, 76, 2], [102, 79, 3], [106, 74, 3], [112, 72, 3], [116, 69, 2], [118, 66, 2], [120, 67, 7]],
};
const DUEL: Song = {
  bpm: 112, swing: 0.06, steps: 128,
  chords: [[57, 60, 64, 69], [57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [57, 60, 64, 69], [50, 57, 62, 65], [52, 56, 59, 64], [52, 56, 62, 64]], bass: [45, 45, 43, 41, 45, 38, 40, 40],
  tune: [[0, 81, 2], [3, 79, 1], [4, 76, 3], [8, 72, 2], [10, 74, 2], [12, 76, 4], [18, 76, 2], [20, 79, 2], [22, 81, 4], [28, 84, 3], [32, 83, 2], [35, 81, 1], [36, 79, 4], [42, 74, 2], [44, 71, 3], [48, 72, 3], [52, 76, 2], [54, 77, 2], [56, 76, 6], [64, 81, 2], [67, 84, 1], [68, 88, 4], [74, 86, 2], [76, 84, 3], [80, 86, 3], [84, 81, 2], [86, 77, 5], [96, 76, 2], [98, 80, 2], [100, 83, 4], [106, 88, 4], [112, 86, 2], [114, 83, 2], [116, 80, 2], [118, 76, 2], [120, 81, 6]],
};
const VOICES = ['poke', 'jump', 'still', 'go', 'push', 'wait', 'tiger', 'permata', 'dragon', 'wayang', 'raja'], SAY = 1.1;
export type Tune = 'morning' | 'duel' | 'none';

export class MatchboxSound {
  private c: AudioContext | null = null; private master!: GainNode; private dry!: GainNode; private wet!: GainNode; private band!: GainNode; private hush!: BiquadFilterNode; private noise!: AudioBuffer; private strings = new Map<string, AudioBuffer>();
  private timer: ReturnType<typeof setInterval> | null = null; private tune: Tune = 'none'; private step = 0; private at = 0; private heat = 0; private creak: { o: OscillatorNode; o2: OscillatorNode; g: GainNode } | null = null; private purrs: { g: GainNode; o: OscillatorNode; l: OscillatorNode } | null = null; private lastStep = 0; private air: { s: AudioBufferSourceNode; g: GainNode } | null = null; private bird = 0;
  constructor(private muted: boolean) {}
  unlock() {
    if (!this.c) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return; const c = this.c = new AC(), len = c.sampleRate;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.85; const press = c.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 3.5; press.attack.value = 0.004; press.release.value = 0.18; this.master.connect(press); press.connect(c.destination);
      this.dry = c.createGain(); this.dry.connect(this.master); this.noise = c.createBuffer(1, len * 2, len); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // the room: an open verandah, early taps off the boards and a soft short tail that loses its top
      const L = Math.floor(len * 1.5), ir = c.createBuffer(2, L, len); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / len, k = Math.exp(-t * 4.6), a = 0.25 + 0.6 * Math.exp(-t * 5); lp += ((Math.random() * 2 - 1) - lp) * a; q[i] = lp * k * 0.9; } for (const [t, g] of [[0.011, 0.7], [0.019, 0.5], [0.031, 0.42], [0.043, 0.3]]) q[Math.floor((t + ch * 0.003) * len)] += g; }
      const rv = c.createConvolver(); rv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.42; this.wet.connect(rv); rv.connect(this.master);
      this.hush = c.createBiquadFilter(); this.hush.type = 'lowpass'; this.hush.frequency.value = 14000; this.band = c.createGain(); this.band.gain.value = 0.62; this.hush.connect(this.band); this.band.connect(this.dry); const send = c.createGain(); send.gain.value = 0.5; this.band.connect(send); send.connect(this.wet);
      // the morning itself: insects and wind, very low, and a bird now and then
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 5; const g = c.createGain(); g.gain.value = 0.02; s.connect(f); f.connect(g); g.connect(this.dry); s.start(); this.air = { s, g };
      void this.fetchVoices(); this.timer = setInterval(() => this.pump(), 60); if (this.tune !== 'none') { this.step = 0; this.at = c.currentTime + 0.1; }
    }
    if (this.c.state === 'suspended') void this.c.resume();
  }
  /** Enzo's calls and the owners' boasts, fetched with the first key press */
  private clips = new Map<string, AudioBuffer>(); private saying: { id: string; s: AudioBufferSourceNode; g: GainNode } | null = null; private wants: { id: string; by: number } | null = null; said: { id: string; at: number }[] = [];
  private async fetchVoices() { await Promise.all(VOICES.map(async (id) => { try { const r = await fetch(`/matchbox/voice/${id}.mp3`), b = await this.c?.decodeAudioData(await r.arrayBuffer()); if (b) this.clips.set(id, b); if (this.wants?.id === id && performance.now() < this.wants.by) this.voice(id); } catch { /* the words are on the screen anyway */ } })); }
  /** say this from now on, or nothing. What was being said stops at once, so that no voice outlasts the pose it is about. A boast (`late`) may wait for its file; a call may not, because a late call is a wrong one */
  voice(id: string | null, late = false) {
    this.wants = null; if (id === (this.saying?.id ?? null)) return; const c = this.c;
    if (this.saying && c) { const { s, g } = this.saying; g.gain.setTargetAtTime(0, c.currentTime, 0.012); s.stop(c.currentTime + 0.07); } this.saying = null; if (!c || !id) { this.band?.gain.setTargetAtTime(0.62, c?.currentTime ?? 0, 0.12); return; }
    const b = this.clips.get(id); if (!b) { if (late) this.wants = { id, by: performance.now() + 2500 }; return; }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = SAY; s.connect(g); g.connect(this.dry); const me = this.saying = { id, s, g }; this.band.gain.setTargetAtTime(0.4, c.currentTime, 0.03); s.onended = () => { if (this.saying === me && this.c) this.band.gain.setTargetAtTime(0.62, this.c.currentTime, 0.12); }; s.start(); this.said.push({ id, at: performance.now() });
  }
  setMuted(m: boolean) { this.muted = m; if (this.c) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.c.currentTime, 0.03); }
  suspend() { void this.c?.suspend(); } resume() { if (this.c?.state === 'suspended') void this.c.resume(); }
  dispose() { if (this.timer) clearInterval(this.timer); void this.c?.close(); this.c = null; }
  play(t: Tune) { if (t === this.tune) return; this.tune = t; this.step = 0; if (this.c) { this.at = this.c.currentTime + 0.12; this.hush.frequency.setTargetAtTime(14000, this.c.currentTime, 0.1); } }
  /** how many players are in: 0 (bass and shaker) to 3 (the lot) */
  setHeat(h: number) { this.heat = h; }
  /** drop the band behind a curtain while a tell is up */
  curtain(on: boolean) { if (this.c) this.hush.frequency.setTargetAtTime(on ? 620 : 14000, this.c.currentTime, on ? 0.06 : 0.16); }

  // ---- instruments
  /** a plucked string (Karplus-Strong), rendered once a note */
  private string(midi: number, bright: number, secs: number) {
    const key = `${midi}:${bright}:${secs}`, had = this.strings.get(key); if (had) return had; const c = this.c!, sr = c.sampleRate, f = 440 * 2 ** ((midi - 69) / 12), N = sr / f - 0.5, n = Math.floor(N), fr = N - n, b = c.createBuffer(1, Math.floor(sr * secs), sr), o = b.getChannelData(0), ring = new Float32Array(n + 2); let lp = 0;
    for (let i = 0; i < ring.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; ring[i] = lp; } let mean = 0; for (const v of ring) mean += v / ring.length; for (let i = 0; i < ring.length; i++) ring[i] -= mean;
    const M = ring.length, damp = 0.4965 + Math.min(0.0032, 0.3 / f); let p = 0, max = 0.01; for (let i = 0; i < o.length; i++) { const a = ring[p], z = ring[(p + 1) % M], w = ring[(p + 2) % M], q = a + (z - a) * 0, nxt = (z * (1 - fr) + a * fr) * damp + (w * (1 - fr) + z * fr) * damp; o[i] = q; ring[p] = nxt; p = (p + 1) % M; max = Math.max(max, Math.abs(q)); }
    for (let i = 0; i < o.length; i++) o[i] *= (0.8 / max) * Math.min(1, (o.length - i) / (sr * 0.06)) * Math.min(1, i / 30); this.strings.set(key, b); return b;
  }
  private out(at: AudioNode, vol: number, t: number, pan = 0, band = true, wet = 0.4) { const c = this.c!, g = c.createGain(), p = c.createStereoPanner(); g.gain.value = vol; p.pan.value = pan; at.connect(g); g.connect(p); if (band) p.connect(this.hush); else { p.connect(this.dry); const w = c.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.wet); } return g; void t; }
  private pluck(midi: number, t: number, vol: number, bright = 0.5, secs = 1.4, pan = 0, band = true) { const s = this.c!.createBufferSource(); s.buffer = this.string(midi, bright, secs); s.playbackRate.value = 1 + (Math.random() - 0.5) * 0.003; this.out(s, vol, t, pan, band); s.start(t); }
  /** bamboo: three tubes an octave apart, shaken */
  private angklung(midi: number, t: number, len: number, vol: number, band = true) { const c = this.c!, f = 440 * 2 ** ((midi - 69) / 12), m = c.createGain(), sh = c.createOscillator(), sg = c.createGain(); m.gain.value = 0.62; sh.frequency.value = 11.5; sg.gain.value = 0.36; sh.connect(sg); sg.connect(m.gain); sh.start(t); sh.stop(t + len + 0.5); const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.012); env.gain.setValueAtTime(0.85, t + Math.max(0.02, len * 0.7)); env.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.4); for (const [k, v, d] of [[1, 0.6, 0], [2.003, 0.3, 4], [3.01, 0.09, -3], [0.5, 0.12, 0]]) { const o = c.createOscillator(), g = c.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k; o.detune.value = d; g.gain.value = v; o.connect(g); g.connect(m); o.start(t); o.stop(t + len + 0.5); } m.connect(env); this.out(env, vol, t, 0.12, band, 0.5); }
  private drum(t: number, kind: 'dum' | 'tak' | 'shk', vol: number, band = true) {
    const c = this.c!; if (kind !== 'dum') { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = kind === 'shk' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'shk' ? 7200 : 1500; f.Q.value = kind === 'shk' ? 0.4 : 1.6; const d = kind === 'shk' ? 0.05 : 0.075; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + (kind === 'shk' ? 0.012 : 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); this.out(g, vol, t, kind === 'shk' ? -0.3 : 0.2, band); s.start(t, Math.random()); s.stop(t + d + 0.02); if (kind === 'shk') return; }
    const o = c.createOscillator(), g = c.createGain(), hi = kind === 'tak'; o.frequency.setValueAtTime(hi ? 420 : 190, t); o.frequency.exponentialRampToValueAtTime(hi ? 330 : 92, t + (hi ? 0.05 : 0.12)); g.gain.setValueAtTime(hi ? 0.4 : 1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (hi ? 0.1 : 0.34)); o.connect(g); this.out(g, vol, t, 0.1, band); o.start(t); o.stop(t + 0.4);
  }
  // ---- the band, scheduled a little ahead
  private pump() {
    const c = this.c; if (!c || c.state !== 'running') return; const now = c.currentTime;
    if (now > this.bird && this.tune !== 'none') { this.bird = now + 3 + Math.random() * 7; const base = 2100 + Math.random() * 900; for (let k = 0; k < 2 + Math.random() * 3; k++) this.sing(base * (1 + (k % 2) * 0.16), base * (1.25 - (k % 2) * 0.3), 0.09, 0.012, now + k * 0.13, 'sine', (Math.random() - 0.5) * 1.6); }
    if (this.tune === 'none') return; if (this.at < now - 0.4) this.at = now + 0.05;
    const s = this.tune === 'duel' ? DUEL : MORNING, six = 60 / s.bpm / 4;
    while (this.at < now + 0.22) { const k = this.step % s.steps, t = this.at + (k % 2 ? six * s.swing : 0); this.bar(s, k, t, six, this.tune === 'duel'); this.at += six; this.step++; }
  }
  private bar(s: Song, k: number, t: number, six: number, duel: boolean) {
    const b = Math.floor(k / 16), q = k % 16, ch = s.chords[b], v = 0.92 + Math.random() * 0.16, H = duel ? this.heat : 2, second = Math.floor(this.step / s.steps) % 2 === 1;
    if (q === 0) this.pluck(s.bass[b], t, 0.5 * v, 0.3, 1.8, -0.05); if (q === (duel ? 6 : 8)) this.pluck(s.bass[b] + (duel ? 12 : 7), t, 0.34 * v, 0.3, 1.2, -0.05); if (duel && q === 11) this.pluck(s.bass[b] + 7, t, 0.3 * v, 0.3, 0.9, -0.05);
    // cak and cuk: two ukuleles answering each other off the beat
    if (duel ? H >= 1 : true) { if (q % 4 === 2) { ch.slice(1).forEach((n, i) => this.pluck(n + 12, t + i * 0.007, 0.1 * v, 0.75, 0.42, -0.35)); } if (q % 8 === 5 || (!duel && q % 8 === 7)) this.pluck(ch[(q + b) % 4] + 12, t, 0.13 * v, 0.7, 0.7, 0.35); }
    if (!duel && q % 2 === 0) this.pluck(ch[[0, 2, 1, 3, 2, 1, 3, 2][q / 2]], t, 0.15 * v, 0.45, 1.5, -0.15);
    if (duel) { if (q % 2 === 0) this.drum(t, 'shk', (q % 4 ? 0.07 : 0.045) * v); if (H >= 1) { if (q === 0 || q === 7 || q === 10) this.drum(t, 'dum', 0.4 * v); if (q === 4 || q === 12 || (H >= 2 && (q === 14 || q === 9))) this.drum(t, 'tak', 0.2 * v); } if (H >= 3 && q % 4 === 3) this.drum(t, 'tak', 0.1 * v); } else { if (q % 4 === 2) this.drum(t, 'shk', 0.035 * v); if (q === 0 || q === 10) this.drum(t, 'dum', 0.13 * v); }
    if (duel ? H >= 2 || (H >= 1 && second) : second || b >= 4 || this.step >= s.steps) for (const [a, n, l] of s.tune) if (a === k) this.angklung(n - (duel ? 0 : 0), t, l * six, duel ? 0.13 : 0.12);
  }
  // ---- effects
  private sing(f: number, to: number, dur: number, vol: number, t = this.c!.currentTime, type: OscillatorType = 'sine', pan = 0, wet = 0.4) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); this.out(g, vol, t, pan, false, wet); o.start(t); o.stop(t + dur + 0.03); return o; }
  private hiss(dur: number, f0: number, f1: number, vol: number, t = this.c!.currentTime, q = 1, type: BiquadFilterType = 'bandpass', pan = 0) { const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); this.out(g, vol, t, pan, false); s.start(t, Math.random()); s.stop(t + dur + 0.03); }
  /** a spider's own small voice, wordless: a run of quick chirrups, up when pleased and down when not */
  private chirp(midi: number, t: number, n: number, bend: number, pan = 0) { const f = 440 * 2 ** ((midi - 69) / 12); for (let k = 0; k < n; k++) { const q = f * (1 + bend * 0.35 * k); this.sing(q, q * (1 + bend), 0.055, 0.075, t + k * 0.075, 'triangle', pan, 0.25); } }
  /** wood on wood */
  private tok(f: number, vol: number, t = this.c!.currentTime) { this.sing(f, f * 0.86, 0.09, vol, t, 'triangle'); this.sing(f * 2.71, f * 2.3, 0.04, vol * 0.5, t); }
  private thud(vol: number, f = 150, t = this.c!.currentTime) { this.sing(f, 42, 0.24, vol, t); this.hiss(0.07, 900, 300, vol * 0.6, t, 0.8); }
  private match(t: number) { this.hiss(0.16, 3200, 6500, 0.22, t, 0.7); this.hiss(0.55, 5200, 1400, 0.13, t + 0.1, 0.5); }
  private crowd(up: boolean, vol: number) { const c = this.c!, t = c.currentTime; for (let k = 0; k < 6; k++) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), base = 260 + k * 47 + Math.random() * 30, T0 = t + Math.random() * 0.1; o.type = 'sawtooth'; o.frequency.setValueAtTime(base, T0); o.frequency.linearRampToValueAtTime(base * (up ? 1.4 : 0.76), T0 + 0.55); f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(up ? 620 : 520, T0); f.frequency.linearRampToValueAtTime(up ? 1050 : 420, T0 + 0.4); g.gain.setValueAtTime(0.0001, T0); g.gain.linearRampToValueAtTime(1, T0 + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, T0 + 0.8); o.connect(f); f.connect(g); this.out(g, vol, T0, (k - 2.5) * 0.3, false, 0.8); o.start(T0); o.stop(T0 + 0.9); } }
  tick(who: 0 | 1, x: number) { const c = this.c; if (!c || c.currentTime - this.lastStep < 0.028) return; this.lastStep = c.currentTime; this.hiss(0.018, 2600 + Math.random() * 1600 + who * 500, 2200, 0.05, c.currentTime, 3, 'bandpass', Math.max(-1, Math.min(1, x / 3))); }
  /** your own coil: a stretch that climbs until it locks */
  private stretch(on: boolean) { const c = this.c!; if (this.creak) { const { o, o2, g } = this.creak; g.gain.setTargetAtTime(0.0001, c.currentTime, 0.02); o.stop(c.currentTime + 0.12); o2.stop(c.currentTime + 0.12); this.creak = null; } if (!on) return; const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o2.type = 'square'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(330, t + 0.45); o2.frequency.setValueAtTime(26, t); o2.frequency.linearRampToValueAtTime(52, t + 0.45); const m = c.createGain(); m.gain.value = 0.5; const mg = c.createGain(); mg.gain.value = 0.4; o2.connect(mg); mg.connect(m.gain); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075, t + 0.06); o.connect(m); m.connect(g); this.out(g, 1, t, -0.1, false, 0.2); o.start(t); o2.start(t); this.creak = { o, o2, g }; }
  /** a rival's crouch: he drums on the leaf, faster and faster */
  purr(secs: number) { const c = this.c; this.hushPurr(); if (!c || secs <= 0) return; const t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), m = c.createGain(), g = c.createGain(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(74, t); o.frequency.linearRampToValueAtTime(122, t + secs); l.type = 'sine'; l.frequency.setValueAtTime(13, t); l.frequency.linearRampToValueAtTime(34, t + secs); m.gain.value = 0.5; lg.gain.value = 0.5; l.connect(lg); lg.connect(m.gain); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 760; o.connect(f); f.connect(m); m.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.08); g.gain.linearRampToValueAtTime(0.4, t + secs); this.out(g, 1, t, 0.15, false, 0.25); o.start(t); l.start(t); this.purrs = { g, o, l }; }
  hushPurr() { const c = this.c, p = this.purrs; if (!c || !p) return; p.g.gain.cancelScheduledValues(c.currentTime); p.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.025); p.o.stop(c.currentTime + 0.2); p.l.stop(c.currentTime + 0.2); this.purrs = null; }
  event(e: Ev, foeCoil: number) {
    if (!this.c) return; const t = this.c.currentTime;
    switch (e.e) {
      case 'start': this.tok(620, 0.3); this.tok(930, 0.3, t + 0.12); break;
      case 'tell': if (e.kind === 'fake') { this.tok(430, 0.12); } else if (e.kind === 'coil') { this.purr(foeCoil); this.curtain(true); } else if (e.kind === 'guard') { this.hushPurr(); this.curtain(false); this.hiss(0.16, 2400, 5200, 0.12, t, 1.2); this.pluck(69, t, 0.22, 0.8, 0.5, 0.2, false); this.pluck(76, t + 0.07, 0.24, 0.8, 0.6, 0.2, false); } else { this.tok(1250, 0.16); this.tok(1250, 0.16, t + 0.09); this.tok(1480, 0.18, t + 0.18); } break;
      case 'coil': this.stretch(true); break;
      case 'full': this.tok(1050, 0.3); this.sing(1568, 1568, 0.5, 0.09, t); this.sing(2349, 2349, 0.4, 0.05, t + 0.02); break;
      case 'legs': if (e.up && e.side === 0) this.hiss(0.09, 1800, 3400, 0.045, t, 1.4); break;
      case 'jump': if (e.side === 0) this.stretch(false); else { this.hushPurr(); this.curtain(false); } if (e.kind === 'pounce') { this.hiss(0.3, 500, 2600, 0.32, t, 1); this.sing(240, 620, 0.2, 0.12, t, 'triangle'); } else { this.hiss(0.11, 1100, 3000, 0.22, t, 1.1); this.sing(420, 640, 0.07, 0.08, t, 'triangle'); } break;
      case 'land': if (e.kind === 'pounce') { this.thud(0.4, 120); if (e.miss) this.sing(500, 210, 0.35, 0.1, t + 0.06, 'triangle'); } else this.thud(0.12, 170); break;
      case 'hit': this.hushPurr(); this.curtain(false); if (e.by === 1) this.stretch(false);
        if (e.kind === 'topple') { this.thud(0.85, 190); this.hiss(0.09, 2600, 900, 0.4, t, 0.8); [880, 740, 988].forEach((f, k) => this.tok(f, 0.24, t + 0.1 + k * 0.075)); this.sing(300, 900, 0.22, 0.1, t + 0.02, 'triangle'); this.match(t + 0.34); this.crowd(e.by === 0, 0.09); this.chirp(e.by ? 81 : 93, t + 0.46, 4, 0.22, e.by ? 0.4 : -0.4); this.chirp(e.by ? 90 : 78, t + 0.16, 3, -0.3, e.by ? -0.4 : 0.4); }
        else if (e.kind === 'bounce') { const o = this.sing(e.by ? 300 : 340, 150, 0.42, 0.3, t, 'triangle'); const l = this.c.createOscillator(), g = this.c.createGain(); l.frequency.value = 21; g.gain.value = 70; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 0.5); this.tok(520, 0.26); }
        else if (e.kind === 'saved') { this.thud(0.5, 190); this.sing(260, 1050, 0.3, 0.2, t + 0.05, 'triangle'); [72, 76, 79].forEach((n, k) => this.pluck(n, t + 0.16 + k * 0.07, 0.22, 0.7, 0.6, 0, false)); }
        else if (e.kind === 'push') { this.thud(0.35, 130); this.hiss(0.22, 700, 1700, 0.2, t, 0.9); }
        else if (e.kind === 'clash') { this.tok(700, 0.4); this.tok(940, 0.32, t + 0.03); this.thud(0.4, 140); } else { this.thud(0.45, 165); this.hiss(0.05, 2200, 1200, 0.2, t, 1); } break;
      case 'tired': this.stretch(false); for (let k = 0; k < 4; k++) this.hiss(0.14, k % 2 ? 900 : 1500, k % 2 ? 1500 : 800, 0.16, t + k * 0.2, 1.4); this.sing(420, 170, 0.5, 0.12, t, 'triangle'); break;
      case 'under': this.sing(480, 980, 0.1, 0.14, t, 'triangle'); this.hiss(0.08, 1600, 3200, 0.1, t, 1.3); break;
      case 'wriggle': this.hiss(0.05, 2600, 1800, 0.12, t, 2); this.tok(360 + Math.random() * 90, 0.07); break;
      // the tok-tok mee man: two sticks of bamboo, tok-tok, tok-tok-tok
      case 'bell': case 'time': [0, 0.17, 0.5, 0.67, 0.84].forEach((d, k) => { this.tok(k % 2 ? 860 : 780, 0.42, t + d); if (e.e === 'time') this.tok(k % 2 ? 860 : 780, 0.42, t + 1.1 + d); }); break;
      case 'over': this.sing(520, 1150, 0.26, 0.12, t, 'triangle'); break;
      case 'brink': [660, 620, 680, 610].forEach((f, k) => this.tok(f, 0.13, t + k * 0.07)); break;
      case 'out': this.stretch(false); this.hushPurr(); this.curtain(false); this.sing(1250, 260, 0.6, 0.2, t, 'sine'); { const o = this.sing(170, 260, 0.5, 0.26, t + 0.5, 'triangle'); const l = this.c.createOscillator(), g = this.c.createGain(); l.frequency.value = 9; g.gain.value = 60; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 1.1); } this.match(t + 0.55); this.match(t + 0.8); this.crowd(e.side === 1, 0.12); break;
      case 'angry': if (e.temper === 2) { this.sing(190, 88, 1.1, 0.16, t, 'triangle'); for (let k = 0; k < 4; k++) this.drum(t + k * 0.28, 'dum', 0.34 - k * 0.05, false); } else { for (let k = 0; k < 8; k++) this.drum(t + k * (0.15 - k * 0.008), k % 2 ? 'tak' : 'dum', 0.34, false); this.sing(180, 420, 0.5, 0.1, t, 'sawtooth'); } break;
      // about to get up: he rocks, creak-creak-creak. And Raja's stamp, which the whole leaf hears
      case 'stir': for (let k = 0; k < 4; k++) this.sing(k % 2 ? 300 : 230, k % 2 ? 230 : 300, 0.09, 0.13, t + k * 0.12, 'triangle'); break;
      case 'stamp': this.thud(1, 120); this.thud(0.7, 90, t + 0.06); this.hiss(0.4, 500, 180, 0.4, t, 0.6); this.crowd(false, 0.14); this.chirp(74, t + 0.3, 3, -0.3); break;
      case 'back': this.thud(0.22, 150); break;
      case 'climb': [57, 60, 64, 69].forEach((n, k) => this.pluck(n + 12, t + k * 0.06, 0.2, 0.7, 0.5, 0, false)); break;
      case 'rise': this.sing(260, 520, 0.12, 0.1, t, 'triangle'); break;
      case 'learnt': [74, 79, 83].forEach((n, k) => this.pluck(n, t + 0.5 + k * 0.08, 0.2, 0.7, 0.7, 0, false)); break;
      case 'win': this.jingle(e.side === 0); break;
      default: break;
    }
  }
  private jingle(won: boolean) { const t = this.c!.currentTime + 0.5; if (won) { [[67, 0], [71, 0.13], [74, 0.26], [79, 0.4], [76, 0.62], [79, 0.76], [83, 0.92]].forEach(([n, d]) => { this.angklung(n, t + d, 0.22, 0.17, false); this.pluck(n - 12, t + d, 0.25, 0.6, 1, 0, false); }); [55, 62, 67, 71].forEach((n, k) => this.pluck(n, t + 1.15 + k * 0.03, 0.3, 0.5, 2, 0, false)); this.crowd(true, 0.12); } else { [[69, 0], [67, 0.2], [64, 0.4], [60, 0.66]].forEach(([n, d]) => this.angklung(n, t + d, 0.24, 0.13, false)); [45, 52, 57, 60].forEach((n, k) => this.pluck(n, t + 0.95 + k * 0.05, 0.28, 0.4, 2, 0, false)); } }
  catchEvent(e: CatchEv) {
    if (!this.c) return; const t = this.c.currentTime, pan = Math.max(-1, Math.min(1, e.x / 3));
    if (e.e === 'rustle') for (let k = 0; k < 4; k++) this.hiss(0.09, 2600 + k * 300, 4200, 0.11, t + k * 0.075, 1, 'bandpass', pan);
    else if (e.e === 'peek') { this.pluck(76, t, 0.2, 0.7, 0.6, pan, false); this.pluck(81, t + 0.1, 0.2, 0.7, 0.8, pan, false); }
    else if (e.e === 'coil') { this.purr(1.3); this.curtain(true); } else if (e.e === 'hop') { this.hushPurr(); this.curtain(false); this.sing(320, 900, 0.18, 0.16, t, 'triangle', pan); this.hiss(0.2, 900, 3000, 0.14, t, 1, 'bandpass', pan); }
    else if (e.e === 'cup') this.hiss(0.1, 700, 1500, 0.16, t, 0.8); else if (e.e === 'early' || e.e === 'miss') { this.thud(0.2, 170); this.sing(330, 240, 0.18, 0.08, t + 0.05, 'triangle'); }
    else if (e.e === 'caught') { this.hushPurr(); this.curtain(false); this.thud(0.4, 160); [67, 71, 74, 79].forEach((n, k) => { this.angklung(n, t + 0.18 + k * 0.12, 0.2, 0.16, false); this.pluck(n, t + 0.18 + k * 0.12, 0.25, 0.6, 1, 0, false); }); }
  }
  ui(k: 'move' | 'go' | 'slide' | 'munch' | 'leap' | 'line') { if (!this.c) return; const t = this.c.currentTime; if (k === 'move') this.tok(760, 0.12); else if (k === 'line') this.pluck(79, t, 0.12, 0.7, 0.35, 0, false); else if (k === 'go') { this.tok(620, 0.2); this.pluck(67, t, 0.22, 0.6, 0.8, 0, false); this.pluck(74, t + 0.06, 0.22, 0.6, 0.9, 0, false); } else if (k === 'slide') { this.hiss(0.2, 700, 1300, 0.2, t, 1.2); this.tok(340, 0.24, t + 0.2); } else if (k === 'leap') { this.stretch(true); setTimeout(() => { if (this.c) { this.stretch(false); this.hiss(0.45, 400, 3200, 0.4, this.c.currentTime, 0.9); this.sing(200, 760, 0.35, 0.16, this.c.currentTime, 'triangle'); } }, 320); } else { this.thud(0.2, 200); for (let i = 0; i < 4; i++) this.hiss(0.05, 1500, 900, 0.14, t + 0.12 + i * 0.1, 1.5); this.sing(500, 900, 0.16, 0.1, t + 0.55, 'triangle'); } }
}
