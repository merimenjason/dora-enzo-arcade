// Same Rain's sound, all synthesised but for the old woman's one line (umbrella.mp3). One tune in D flat (eight bars, again, eight that open out, and home), played by two bands at once: tonight's (electric
// piano, sub, brushed noise) and 1965's (bamboo flute, plucked kacapi, gong, hand drum). The band in the reflection is
// heard through the water, under a low-pass filter; over dry ground it is not heard at all; a dive swaps which is clear.
// Every change in the street lands on the chord the tune is on.
import { L, type Era, type Ev, type SameRainGame } from '@/lib/same-rain-game';
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12), BPM = 74, BEAT = 60 / BPM;
const BARS: { b: number; v: number[] }[] = [{ b: 37, v: [53, 56, 60, 63] }, { b: 41, v: [51, 56, 60, 63] }, { b: 42, v: [53, 56, 58, 61] }, { b: 42, v: [51, 54, 57, 61] }, { b: 44, v: [53, 56, 61, 63] }, { b: 34, v: [53, 56, 60, 61] }, { b: 39, v: [54, 58, 61, 65] }, { b: 32, v: [54, 56, 60, 65] }];
/** the tune: bar, beat, length, note */
const TUNE: [number, number, number, number][] = [[0, 0, 1.5, 68], [0, 1.5, 0.5, 70], [0, 2, 2, 73], [1, 0, 1, 72], [1, 1, 1, 68], [1, 2, 2, 63], [2, 0, 1.5, 65], [2, 1.5, 0.5, 68], [2, 2, 1, 70], [2, 3, 1, 73], [3, 0, 2, 75], [3, 2, 1, 73], [3, 3, 1, 69], [4, 0, 2, 68], [4, 2, 1, 65], [4, 3, 1, 68], [5, 0, 1, 72], [5, 1, 1, 70], [5, 2, 2, 65], [6, 0, 1, 66], [6, 1, 1, 68], [6, 2, 1, 70], [6, 3, 1, 73], [7, 0, 2.5, 72], [7, 2.5, 0.5, 70], [7, 3, 1, 68]];

/** the middle: it lifts to the fourth and comes home by falling fifths */
const BARS_B: { b: number; v: number[] }[] = [{ b: 42, v: [53, 58, 61, 65] }, { b: 44, v: [54, 58, 60, 65] }, { b: 41, v: [51, 56, 60, 67] }, { b: 34, v: [53, 56, 61, 65] }, { b: 39, v: [54, 58, 61, 65] }, { b: 44, v: [54, 56, 61, 63] }, { b: 37, v: [53, 56, 60, 68] }, { b: 44, v: [54, 56, 60, 63] }];
const TUNE_B: [number, number, number, number][] = [[0, 0, 1, 77], [0, 1, 0.5, 75], [0, 1.5, 1.5, 73], [0, 3, 1, 70], [1, 0, 2.5, 72], [1, 3, 1, 68], [2, 0, 1, 75], [2, 1, 0.5, 73], [2, 1.5, 1.5, 72], [2, 3, 1, 68], [3, 0, 3, 70], [4, 0, 1, 66], [4, 1, 1, 70], [4, 2, 2, 73], [5, 0, 1.5, 75], [5, 1.5, 0.5, 73], [5, 2, 1, 70], [5, 3, 1, 68], [6, 0, 3, 72], [7, 1, 1, 63], [7, 2, 1, 66], [7, 3, 1, 70]];
/** the bar a step falls in, over thirty-two bars: A, A, B, A */
const barOf = (step: number) => { const q = Math.max(0, step) % 256, mid = q >> 6 === 2; return { sec: q >> 6, bar: (q >> 3) & 7, ch: (mid ? BARS_B : BARS)[(q >> 3) & 7], tune: mid ? TUNE_B : TUNE }; };

export class SameRainSound {
  private c: AudioContext | null = null; private out!: GainNode; private sfx!: GainNode; private wet!: GainNode; private bus!: Record<Era, { in: GainNode; lp: BiquadFilterNode; g: GainNode }>; private noise!: AudioBuffer; private rain!: { g: GainNode; f: BiquadFilterNode }; private roar!: { g: GainNode; f: BiquadFilterNode; o: OscillatorNode; og: GainNode }; private under!: BiquadFilterNode; private step = 0; private at = 0; private timer: ReturnType<typeof setInterval> | null = null; private foot = 0; private full = 0; private stage = 0;
  private line: AudioBuffer | null = null; private hush = 0; /** how the line stands: not here (the words on the screen do without it), ready, or said */ voice: 'none' | 'ready' | 'said' = 'none';
  constructor(private muted: boolean) {}
  /** the first key or click lets it be heard */
  unlock() { this.prepare(); if (this.c?.state === 'suspended') void this.c.resume(); }
  /** building the band takes a fifth of a second: done while the page loads, not on the first key */
  prepare() {
    if (this.c) return; const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
    const c = this.c = new AC(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.85; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.004; this.under = c.createBiquadFilter(); this.under.type = 'lowpass'; this.under.frequency.value = 18000; this.under.connect(comp); comp.connect(this.out); this.out.connect(c.destination);
    // a generated hall: long, dark, wet stone
    const len = Math.floor(c.sampleRate * 2.9), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const u = i / len, n = (Math.random() * 2 - 1) * Math.pow(1 - u, 2.7); lp += (n - lp) * (0.62 - u * 0.5); d[i] = lp * (i < c.sampleRate * 0.012 ? 0 : 1); } }
    const cv = c.createConvolver(); cv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.9; this.wet.connect(cv); cv.connect(this.under);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.56; this.sfx.connect(this.under); const sw = c.createGain(); sw.gain.value = 0.22; this.sfx.connect(sw); sw.connect(this.wet);
    const mk = (g0: number, f: number) => { const i = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(), s = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = f; g.gain.value = g0; s.gain.value = 0.5; i.connect(lp); lp.connect(g); g.connect(this.under); g.connect(s); s.connect(this.wet); return { in: i, lp, g }; }; this.bus = { now: mk(0.4, 9000), then: mk(0.0001, 900) };
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(); return { g, f: fl }; };
    this.rain = loop('highpass', 1900, 0.4); const ro = loop('lowpass', 420, 0.8), o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 43; og.gain.value = 0; const ol = c.createBiquadFilter(); ol.type = 'lowpass'; ol.frequency.value = 190; o.connect(ol); ol.connect(og); og.connect(this.sfx); o.start(); this.roar = { ...ro, o, og };
    void fetch('/same-rain/umbrella.mp3').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((a) => c.decodeAudioData(a)).then((b) => { this.line = b; this.voice = 'ready'; }).catch(() => { /* the line is on the screen anyway */ });
    this.at = c.currentTime + 0.15; this.timer = setInterval(() => this.play(), 60);
  }
  setMuted(m: boolean) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.c.currentTime, 0.03); }
  suspend() { void this.c?.suspend(); } resume() { if (this.c?.state === 'suspended') void this.c.resume(); }
  dispose() { if (this.timer) clearInterval(this.timer); void this.c?.close(); this.c = null; }

  // ---- voices
  private env(g: GainNode, t: number, a: number, v: number, d: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  private tone(f: number, d: number, v: number, o: { type?: OscillatorType; to?: number; at?: number; a?: number; out?: AudioNode; lp?: number } = {}) { const c = this.c; if (!c) return; const t = Math.max(c.currentTime, o.at ?? c.currentTime), s = c.createOscillator(), g = c.createGain(); s.type = o.type ?? 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(12, o.to), t + d); this.env(g, t, o.a ?? 0.006, v, d); if (o.lp) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; s.connect(l); l.connect(g); } else s.connect(g); g.connect(o.out ?? this.sfx); s.start(t); s.stop(t + d + (o.a ?? 0) + 0.05); }
  private hiss(f: number, d: number, v: number, o: { to?: number; q?: number; at?: number; a?: number; type?: BiquadFilterType; out?: AudioNode } = {}) { const c = this.c; if (!c) return; const t = Math.max(c.currentTime, o.at ?? c.currentTime), s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; l.type = o.type ?? 'bandpass'; l.Q.value = o.q ?? 0.9; l.frequency.setValueAtTime(f, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + d); this.env(g, t, o.a ?? 0.004, v, d); s.connect(l); l.connect(g); g.connect(o.out ?? this.sfx); s.start(t, Math.random() * 2); s.stop(t + d + (o.a ?? 0) + 0.05); }
  /** electric piano: a sine rung by another */
  private ep(m: number, t: number, d: number, v: number, out: AudioNode) { const c = this.c!; const f = hz(m), a = c.createOscillator(), b = c.createOscillator(), mg = c.createGain(), g = c.createGain(); a.frequency.value = f; b.frequency.value = f * 2.001; mg.gain.setValueAtTime(f * 0.9 * (v * 7), t); mg.gain.exponentialRampToValueAtTime(f * 0.04, t + 0.9); b.connect(mg); mg.connect(a.frequency); this.env(g, t, 0.008, v, d); a.connect(g); g.connect(out); a.start(t); b.start(t); a.stop(t + d + 0.1); b.stop(t + d + 0.1); }
  private pluck(m: number, t: number, v: number, out: AudioNode) { const f = hz(m); this.tone(f, 0.9, v, { type: 'triangle', at: t, a: 0.002, out }); this.tone(f * 2.005, 0.32, v * 0.55, { at: t, a: 0.002, out }); this.tone(f * 5.02, 0.06, v * 0.3, { at: t, a: 0.001, out }); }
  private flute(m: number, t: number, d: number, v: number, out: AudioNode) { const c = this.c!; const f = hz(m), s = c.createOscillator(), h = c.createOscillator(), hg = c.createGain(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); s.frequency.setValueAtTime(f * 0.965, t); s.frequency.exponentialRampToValueAtTime(f, t + 0.09); h.type = 'triangle'; h.frequency.value = f * 2; hg.gain.value = 0.14; l.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(d, 0.6)); l.connect(lg); lg.connect(s.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.08); g.gain.setValueAtTime(v * 0.92, t + Math.max(0.1, d * 0.8)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.14); s.connect(g); h.connect(hg); hg.connect(g); g.connect(out); for (const q of [s, h, l]) { q.start(t); q.stop(t + d + 0.2); } this.hiss(f * 2, d * 0.7, v * 0.16, { at: t, a: 0.05, q: 3, out }); }
  private gong(m: number, t: number, v: number, out: AudioNode) { const f = hz(m); for (const [r, k, d] of [[1, 1, 3.4], [2.02, 0.5, 2.2], [2.83, 0.3, 1.4], [4.17, 0.16, 0.8]]) this.tone(f * r, d, v * k, { at: t, a: 0.02, out }); }
  private pad(v: number[], t: number, d: number, g0: number, out: AudioNode) { const c = this.c!; for (const m of v) for (const q of [-5, 5]) { const s = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.value = hz(m); s.detune.value = q; l.type = 'lowpass'; l.frequency.value = 620; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(g0, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d * 1.12); s.connect(l); l.connect(g); g.connect(out); s.start(t); s.stop(t + d * 1.15); } }
  private bell(m: number, t: number, v: number) { const f = hz(m); this.tone(f, 1.7, v, { at: t, a: 0.003 }); this.tone(f * 2.76, 0.6, v * 0.3, { at: t, a: 0.002 }); this.tone(f * 5.4, 0.2, v * 0.14, { at: t, a: 0.001 }); }

  /** the old woman's line, close by; the rain and the band draw back for as long as it lasts */
  private say() { const c = this.c!; if (!this.line) return; const s = c.createBufferSource(), g = c.createGain(), w = c.createGain(); s.buffer = this.line; g.gain.value = 1.15; w.gain.value = 0.09; s.connect(g); g.connect(this.under); g.connect(w); w.connect(this.wet); s.start(c.currentTime + 0.08); this.hush = c.currentTime + this.line.duration - 0.25; this.voice = 'said'; }

  /** a chinchilla's small voice: a chirp that bends, with a little breath in it. Enzo's is lower, and heard through the water. */
  private squeak(era: Era, g: SameRainGame, notes: readonly [number, number, number][], v = 0.09) { const c = this.c; if (!c) return; const dora = g.whoIn(era) === 'dora', k = dora ? 1 : 0.74, out = this.sfx; let t = c.currentTime; const vol = v * (era === g.top ? 1 : 0.45); for (const [f, to, d] of notes) { this.tone(f * k, d, vol, { type: 'triangle', to: to * k, at: t, a: 0.014, out, lp: era === g.top ? 5200 : 1700 }); this.tone(f * k * 2.01, d * 0.8, vol * 0.32, { to: to * k * 2.01, at: t, a: 0.014, out }); this.hiss(f * k * 2.6, d * 0.7, vol * 0.3, { at: t, q: 2.5, a: 0.01, out }); t += d + 0.035; } }

  // ---- the two bands, an eighth at a time
  private play() {
    const c = this.c; if (!c || c.state !== 'running') return; if (this.at < c.currentTime - 0.3) this.at = c.currentTime + 0.05;
    while (this.at < c.currentTime + 0.22) {
      const { sec, bar, ch, tune } = barOf(this.step), e = this.step & 7, t = this.at, N = this.bus.now.in, O = this.bus.then.in, turn = sec % 2, full = this.full, mid = sec === 2;
      if (e === 0) { ch.v.forEach((m, i) => this.ep(m, t + i * 0.012, 2.6, 0.1, N)); this.tone(hz(ch.b), 2.1, 0.3, { at: t, a: 0.02, out: N }); this.pad(ch.v, t, BEAT * 4, 0.012 + full * 0.013 + (mid ? 0.005 : 0) + this.stage * 0.0008, N); if (bar % 4 === 0) this.gong(ch.b + 12, t, 0.2, O); }
      if (e === 3 || (e === 6 && bar % 2)) ch.v.slice(1).forEach((m) => this.ep(m, t, 0.9, 0.055, N)); if (e === 5) this.tone(hz(ch.b), 0.7, 0.16, { at: t, a: 0.015, out: N });
      if (e % 2 === 1) this.hiss(6800, 0.05, 0.028, { at: t, q: 0.6, out: N }); if (e === 2 || e === 6) this.hiss(1800, 0.13, 0.05, { at: t, q: 0.5, a: 0.02, out: N });
      const arp = mid ? [0, 1, 2, 3, 1, 3, 2, 1] : turn ? [0, 2, 3, 1, 2, 3, 1, 2] : [0, 2, 1, 3, 2, 1, 3, 2]; this.pluck(ch.v[arp[e]] + (e === 3 || e === 6 ? 12 : 0), t + (e % 2 ? 0.018 : 0), e === 0 ? 0.17 : 0.1, O); if (e === 0 || e === 3 || e === 6) this.tone(e === 0 ? 118 : 165, 0.16, e === 0 ? 0.3 : 0.14, { to: e === 0 ? 74 : 120, at: t, a: 0.002, out: O });
      const beat = e / 2; for (const [b, q, d, m] of tune) if (b === bar && q === beat) { this.flute(m, t, d * BEAT * 0.94, 0.13, O); if (full || mid || (turn && (bar < 2 || bar === 4 || bar === 5))) this.ep(m + 12, t, 1.6, full ? 0.1 : 0.05, N); }
      this.step++; this.at += BEAT / 2;
    }
  }
  private get chord() { return barOf(this.step - 1).ch; }

  // ---- every frame: which band is under water, how hard it rains, how loud the wreck ploughs
  update(g: SameRainGame, rain: number) {
    const c = this.c; if (!c) return; const t = c.currentTime, set = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k), other = g.top === 'now' ? 'then' : 'now', duck = g.act && g.act.t > 26 && g.act.t < 96 && g.act.id !== 'girl' ? 0.55 : 1, vis = (g.top === 'now' ? g.here : 1) * g.reveal, dive = g.dive ? 1 : 0, hush = t < this.hush ? 0.42 : 1;
    this.stage = g.stage; set(this.bus[g.top].g.gain, 0.52 * duck * hush, 0.1); set(this.bus[g.top].lp.frequency, 11000); set(this.bus[other].g.gain, Math.max(0.0001, 0.42 * vis * duck * hush), 0.09); set(this.bus[other].lp.frequency, 2100);
    set(this.under.frequency, dive && g.dive!.t > 26 && g.dive!.t < g.dive!.len - 40 ? 620 : 18000, dive ? 0.05 : 0.12); { // tonight it never quite stops; under the covered way or the canvas it drums overhead instead
      const w = g.top === 'now' ? Math.max(rain, 0.34) : rain, roof = g.top === 'now' && ((g.x > L.dryA[0] && g.x < L.dryA[1]) || (g.x > L.dryB[0] && g.x < L.dryB[1])) ? 1 : 0; set(this.rain.g.gain, (0.006 + w * 0.105 * (1 - roof * 0.45)) * hush, hush < 1 ? 0.12 : 0.4); set(this.rain.f.frequency, 1700 + w * 900 - roof * 1150, 0.3); }
    const v = g.boat.v ? 1 : 0; set(this.roar.g.gain, v * 0.5, 0.06); set(this.roar.og.gain, v * 0.34, 0.06); set(this.roar.f.frequency, 380 + v * 260 + Math.sin(t * 9) * 90, 0.05); set(this.roar.o.frequency, 41 + Math.sin(t * 5.3) * 5 + v * 7, 0.05); this.full = g.phase === 'finale' || g.phase === 'done' || g.gift.on ? 1 : 0;
  }
  event(e: Ev, g: SameRainGame) {
    const c = this.c; if (!c) return; const t = c.currentTime, V = this.chord.v;
    switch (e.type) {
      case 'step': { const k = this.foot = (this.foot + 1) % 4, low = e.era !== g.top; if (e.era === 'now') { const y = g.bodies.now.y; if (y > 0.1) { this.tone(190 + k * 14, 0.07, 0.12, { type: 'triangle', to: 120 }); this.hiss(900, 0.05, 0.08); } else if (e.wet) { this.hiss(1500 + k * 170, 0.09, low ? 0.07 : 0.16, { to: 3300, q: 1.1 }); this.tone(520 + k * 45, 0.06, 0.05, { to: 980 }); } else { this.tone(240, 0.045, 0.14, { type: 'triangle', to: 150 }); this.hiss(2600, 0.03, 0.09); } } else { this.tone(120 + k * 6, 0.08, low ? 0.1 : 0.2, { to: 66 }); this.hiss(520, 0.07, low ? 0.04 : 0.09, { q: 0.7 }); } break; }
      case 'hop': if (e.era === g.top) { this.tone(300, 0.16, 0.16, { type: 'triangle', to: 640 }); this.hiss(1800, 0.12, 0.1, { to: 4200 }); } else this.tone(200, 0.13, 0.07, { to: 390 }); break;
      case 'land': { const v = Math.min(1, e.v / 13), dry = e.on !== 'street' && e.on !== 'boat'; if (e.era !== g.top) { this.tone(130, 0.12, 0.1, { to: 56 }); break; } this.tone(dry ? 170 : 130, 0.16, 0.16 + v * 0.22, { to: 48 }); if (e.on === 'bus') { this.tone(92, 0.5, 0.36, { type: 'triangle', to: 78 }); this.tone(233, 0.4, 0.12, { type: 'square', to: 220, lp: 900 }); } else if (dry) this.hiss(2300, 0.22, 0.14, { q: 0.5 }); else { this.hiss(900, 0.26 + v * 0.2, 0.2 + v * 0.2, { to: 2800, q: 0.6 }); for (let i = 0; i < 3; i++) this.tone(900 + i * 330, 0.05, 0.05, { to: 1700, at: t + 0.05 + i * 0.045 }); } break; }
      case 'bounce': this.squeak('now', g, [[900, 1600, 0.16]], 0.07); this.tone(170, 0.32, 0.4, { to: 520, type: 'triangle' }); this.hiss(700, 0.12, 0.2); this.bell(V[e.i % 4] + 24, t, 0.13); break;
      case 'float': this.hiss(700, 0.28, 0.3, { to: 240, q: 0.8 }); this.tone(330, 0.1, 0.12, { type: 'triangle', to: 200 }); break;
      case 'bump': this.squeak(e.era, g, [[1150, 780, 0.1]], 0.06); if (e.id === 'buffalo') { this.tone(96, 0.75, 0.42, { type: 'sawtooth', to: 74, a: 0.09, lp: 480 }); this.tone(146, 0.6, 0.14, { type: 'sawtooth', to: 104, a: 0.12, lp: 700 }); } else if (e.id === 'fence' || e.id === 'fence2') { for (const f of [410, 655, 1130]) this.tone(f, 0.5, 0.1, { type: 'triangle', to: f * 0.985 }); this.hiss(1800, 0.2, 0.14); } else { this.tone(150, 0.13, 0.36, { type: 'triangle', to: 78 }); this.hiss(420, 0.1, 0.2); } break;
      case 'sink': this.hiss(420, 0.7, 0.42, { to: 140, q: 0.6 }); this.tone(150, 0.5, 0.36, { to: 44 }); for (let i = 0; i < 6; i++) this.tone(170 + Math.random() * 130, 0.12, 0.13, { to: 320 + Math.random() * 180, at: t + 0.12 + i * 0.07 }); this.squeak('now', g, [[900, 620, 0.12]]); break;
      case 'toss': this.hiss(700, 0.5, 0.45, { to: 2900, q: 0.5 }); this.tone(130, 0.5, 0.36, { type: 'triangle', to: 560 }); this.bell(V[2] + 12, t + 0.3, 0.12); this.squeak('now', g, [[760, 1500, 0.2], [1450, 1250, 0.12]]); break;
      case 'peek': this.pluck(V[1] + 12, t, 0.12, this.sfx); this.pluck(V[3] + 12, t + 0.2, 0.12, this.sfx); this.squeak('then', g, [[820, 1080, 0.14]], 0.1); break;
      case 'teeter': this.squeak(e.era, g, [[980, 1240, 0.09], [1240, 960, 0.12]], 0.07); this.tone(520, 0.16, 0.12, { type: 'triangle', to: 780 }); this.tone(780, 0.18, 0.1, { type: 'triangle', to: 480, at: t + 0.15 }); break;
      case 'climb': this.hiss(1300, 0.07, 0.13, { q: 1.6 }); this.tone(210 + g.bodies.now.y * 34, 0.07, 0.09, { type: 'triangle' }); break;
      case 'pick': [0, 2, 3].forEach((i, k) => this.pluck(V[i] + 12, t + k * 0.06, 0.2, this.sfx)); this.tone(700, 0.08, 0.1, { type: 'square', to: 640, lp: 1500 }); break;
      case 'touch': if (e.wet) { this.bell(V[2] + 12, t, 0.13); this.bell(V[3] + 12, t + 0.16, 0.11); this.pluck(V[1] + 12, t + 0.3, 0.12, this.sfx); this.hiss(1500, 0.14, 0.12, { to: 3000 }); } else { this.tone(210, 0.05, 0.13, { type: 'triangle', to: 140 }); this.hiss(2400, 0.05, 0.08); } break;
      case 'mew': this.tone(690, 0.42, 0.12, { type: 'sawtooth', to: 480, a: 0.09, lp: 1700 }); break;
      case 'nothing': this.tone(260, 0.1, 0.07, { to: 210 }); break;
      case 'gone': this.tone(420, 0.7, 0.13, { to: 96, a: 0.02 }); this.hiss(2400, 0.6, 0.1, { to: 260 }); break;
      case 'back': this.tone(140, 0.4, 0.13, { to: 560, a: 0.03 }); V.forEach((m, i) => this.pluck(m + 12, t + 0.1 + i * 0.05, 0.1, this.sfx)); break;
      case 'point': this.bell(V[3] + 12, t, 0.15); this.bell(V[1] + 12, t + 0.22, 0.13); break;
      case 'hands': { // the breath in: what is under the water starts to hum
        if (e.era === 'then' && e.id !== 'girl') { this.tone(38, 0.5, 0.5, { to: 62, a: 0.4, type: 'triangle' }); this.hiss(160, 0.46, 0.3, { to: 900, a: 0.38, q: 0.7 }); for (let i = 0; i < 3; i++) this.hiss(760, 0.07, 0.16, { at: t + 0.06 + i * 0.12, q: 1.4 }); } else if (e.id === 'cord') for (let i = 0; i < 4; i++) this.tone(300 + i * 60, 0.06, 0.1, { type: 'square', lp: 1100, at: t + i * 0.07 }); else this.tone(240, 0.12, 0.12, { to: 330 }); break; }
      case 'change': this.change(e, g); break;
      case 'sail': this.tone(66, 0.9, 0.4, { type: 'sawtooth', to: 92, a: 0.1, lp: 420 }); break;
      case 'shove': this.hiss(1300, 0.35, 0.5, { to: 300, q: 0.5 }); this.tone(88, 0.3, 0.5, { to: 40 }); for (const f of [523, 811, 1377]) this.tone(f, 0.4, 0.09, { type: 'square', lp: 2400 }); if (e.i === 1) for (let i = 0; i < 6; i++) { this.tone(622, 0.16, 0.08, { type: 'square', lp: 1800, at: t + 0.2 + i * 0.4 }); this.tone(494, 0.16, 0.08, { type: 'square', lp: 1800, at: t + 0.4 + i * 0.4 }); } break;
      case 'dock': this.tone(72, 0.6, 0.6, { to: 34 }); this.hiss(500, 0.5, 0.4, { to: 160 }); this.tone(196, 0.5, 0.14, { type: 'triangle', to: 180 }); break;
      case 'busgo': this.tone(58, 1.8, 0.34, { type: 'sawtooth', to: 112, a: 0.2, lp: 380 }); this.hiss(700, 1, 0.42, { to: 2600, a: 0.12, q: 0.5 }); break;
      case 'reveal': this.gong(49, t, 0.34, this.sfx); [61, 65, 68, 72, 75, 80].forEach((m, i) => this.pluck(m, t + 0.12 + i * 0.085, 0.2, this.sfx)); this.hiss(300, 1.6, 0.22, { to: 3800, a: 0.6, q: 0.7 }); break;
      case 'dive': this.squeak(g.top, g, [[800, 1500, 0.22]]); this.tone(260, 0.4, 0.2, { type: 'triangle', to: 720 }); break;
      case 'under': this.hiss(1500, 0.9, 0.62, { to: 160, q: 0.5 }); this.tone(130, 0.9, 0.5, { to: 32 }); for (let i = 0; i < 9; i++) this.tone(300 + Math.random() * 500, 0.1, 0.09, { to: 900 + Math.random() * 600, at: t + 0.15 + i * 0.09 }); break;
      case 'surface': this.hiss(500, 0.8, 0.5, { to: 3600, q: 0.5 }); [0, 1, 2, 3].forEach((i) => this.bell(V[i] + 12, t + i * 0.07, 0.17)); break;
      case 'years': this.gong(BARS[e.i % 8].b + 12, t, 0.3, this.sfx); this.bell(68 + [0, 5, 7, 10, 12][e.i], t, 0.2); break;
      case 'finale': if (e.beat === 2) { this.hiss(700, 0.3, 0.36, { to: 220 }); V.forEach((m, i) => this.bell(m + 12, t + 0.1 + i * 0.09, 0.17)); } else if (e.beat === 3) this.say(); else if (e.beat === 4) { this.gong(37, t, 0.4, this.sfx); this.step = 0; this.at = t + 0.05; } break;
      case 'settle': break;
    }
  }
  private change(e: Extract<Ev, { type: 'change' }>, g: SameRainGame) {
    const t = this.c!.currentTime, V = this.chord.v, on = e.on, tree = 'plants' in g && e.id in g.plants;
    const boom = (v: number) => { this.tone(108, 1.1, 0.95 * v, { to: 27 }); this.hiss(2600, 0.16, 0.85 * v, { to: 420, q: 0.4 }); this.hiss(240, 1.3, 0.6 * v, { type: 'lowpass', to: 70 }); };
    /** up the chord the tune is on, landing together when the crown opens */
    const rise = (n: number, d: number, v = 0.15) => { for (let i = 0; i < n; i++) { const m = V[i % 4] + 12 * Math.floor(i / 4); this.pluck(m, t + 0.22 + d * Math.pow(i / n, 0.8), v * (0.5 + (0.5 * i) / n), this.sfx); } for (let i = 0; i < 4; i++) this.bell(V[i] + 12, t + 0.24 + d, v * 1.15); this.tone(hz(this.chord.b), 2.2, 0.5, { at: t + 0.24 + d, a: 0.01 }); this.hiss(5200, 1.5, 0.2, { at: t + 0.2 + d, a: 0.03, q: 0.4 }); };
    if (e.id === 'fig' && !on && e.x === L.fig) { boom(0.8); this.tone(420, 1.1, 0.34, { type: 'triangle', to: 46 }); this.hiss(5200, 1.5, 0.45, { to: 240, a: 0.05, q: 0.5 }); for (let i = 0; i < 10; i++) this.tone(260 - i * 17, 0.14, 0.2, { type: 'sawtooth', to: 120 - i * 6, at: t + 0.06 + i * 0.09, lp: 900 }); [3, 2, 1, 0].forEach((q, i) => this.bell(V[q] + 12, t + 0.95 + i * 0.09, 0.15)); return; }
    if (tree) { if (on) { boom(1); if (Math.abs(e.x - g.x) < 2.2) setTimeout(() => this.squeak('now', g, [[700, 1420, 0.3], [1380, 1620, 0.12]], 0.07), 260); for (let i = 0; i < 9; i++) this.tone(95 + Math.random() * 120, 0.13, 0.2, { type: 'sawtooth', to: 70 + Math.random() * 190, at: t + 0.12 + i * 0.1 + Math.random() * 0.05, lp: 900 }); this.hiss(320, 1.1, 0.5, { to: 3000, a: 0.75, q: 0.6, at: t + 0.1 }); rise(12, 0.98); for (let i = 0; i < 7; i++) this.tone(2300 + Math.random() * 1500, 0.07, 0.05, { to: 3400 + Math.random() * 900, at: t + 1.7 + i * 0.13 + Math.random() * 0.06 }); } else { this.tone(520, 0.8, 0.3, { type: 'triangle', to: 60 }); this.hiss(2800, 0.8, 0.4, { to: 200 }); this.tone(80, 0.5, 0.6, { to: 34, at: t + 0.75 }); } return; }
    switch (e.id) {
      case 'boat': boom(on ? 1 : 0.6); if (on) { for (let i = 0; i < 5; i++) this.tone(150 - i * 14, 0.42, 0.24, { type: 'sawtooth', to: 86 + i * 12, a: 0.08, at: t + 0.15 + i * 0.22, lp: 640 }); this.hiss(400, 1.8, 0.6, { to: 1500, a: 0.3, q: 0.4 }); rise(8, 1.05); } else this.hiss(1400, 1.2, 0.5, { to: 150 }); break;
      case 'stall': boom(0.45); for (let i = 0; i < 6; i++) { const at = t + 0.5 + i * 0.1; this.tone(160 + i * 26, 0.16, 0.36, { type: 'triangle', to: 420 + i * 50, at }); this.hiss(900 + i * 200, 0.12, 0.3, { at }); } for (let i = 0; i < 16; i++) this.bell(V[i % 4] + 12 + 12 * Math.floor(i / 8), t + 0.9 + i * 0.055, 0.08); rise(4, 1.3, 0.13); break;
      case 'mural': if (on) { this.hiss(600, 1.7, 0.4, { to: 5200, a: 0.3, q: 0.8 }); rise(16, 1.25, 0.12); } else this.hiss(3000, 0.7, 0.3, { to: 300 }); break;
      case 'hens': for (let i = 0; i < 15; i++) { const at = t + 0.1 + i * 0.12 + Math.random() * 0.05, f = 620 + Math.random() * 360; this.tone(f, 0.06, 0.13, { type: 'square', to: f * 1.35, at, lp: 2200 }); if (i % 5 === 4) this.tone(f * 1.2, 0.26, 0.15, { type: 'square', to: f * 1.9, at: at + 0.07, lp: 2600 }); } break;
      case 'cat': for (let i = 0; i < 5; i++) { const f = 560 + i * 75; this.tone(f, 0.36, 0.13, { type: 'sawtooth', to: f * 0.72, a: 0.08, at: t + 0.1 + i * 0.24, lp: 1500 }); } break;
      case 'bucket': this.tone(210, 0.3, 0.3, { type: 'triangle', to: 130 }); this.hiss(1100, 1.1, 0.6, { to: 2700, q: 0.4, a: 0.02 }); this.hiss(420, 1.6, 0.3, { to: 900, at: t + 0.2, a: 0.2 }); break;
      case 'tap': for (let i = 0; i < 3; i++) this.tone(620 + i * 70, 0.1, 0.07, { type: 'square', to: 700 + i * 70, lp: 2400, at: t + i * 0.09 }); this.hiss(900, 1.6, 0.5, { to: 2600, q: 0.6, a: 0.12, at: t + 0.15 }); for (let i = 0; i < 8; i++) this.tone(200 + i * 34, 0.1, 0.12, { to: 350 + i * 40, at: t + 0.2 + i * 0.12 }); break;
      case 'cord': this.hiss(700, 2, 0.95, { to: 1800, q: 0.3, a: 0.05 }); this.tone(74, 1.2, 0.7, { to: 36 }); this.hiss(260, 2.2, 0.6, { type: 'lowpass' }); break;
      case 'wheel': for (let i = 0; i < 5; i++) this.tone(i % 2 ? 470 : 390, 0.2, 0.07, { type: 'sawtooth', to: i % 2 ? 380 : 500, a: 0.04, lp: 1700, at: t + i * 0.13 }); this.hiss(320, 2, 0.55, { to: 1500, q: 0.7, a: 0.3, at: t + 0.3 }); for (let i = 0; i < 12; i++) this.tone(on ? 180 + i * 22 : 420 - i * 20, 0.12, 0.13, { to: on ? 330 + i * 30 : 200 - i * 6, at: t + 0.4 + i * 0.11 }); break;
      case 'drainB': case 'drainC': if (on) { this.hiss(1500, 1.5, 0.4, { to: 190, q: 2.2 }); for (let i = 0; i < 11; i++) this.tone(340 - i * 17, 0.12, 0.17, { to: 170 - i * 6, at: t + 0.1 + i * 0.12 }); } else { this.hiss(260, 1.3, 0.4, { to: 1500, q: 1.2, a: 0.2 }); for (let i = 0; i < 8; i++) this.tone(180 + i * 30, 0.1, 0.12, { to: 330 + i * 40, at: t + i * 0.12 }); } break;
      case 'girl': [68, 70, 73, 75, 80].forEach((m, i) => this.bell(m, t + i * 0.19, 0.2)); this.hiss(700, 0.3, 0.3, { to: 230, at: t + 0.2 }); break;
    }
  }
}
