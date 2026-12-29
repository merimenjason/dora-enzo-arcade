// Black Ice: every sound, made with Web Audio. The score is a slow D minor air for bowed glass over a dark pad, with a
// plucked gusli figure and, when there is danger, clockwork and low strings. Cutting is part of the score: as the line
// grows it plucks its way up the chord that is sounding, and when the loop closes the piece falling plays that chord's
// root in the bass, so a loop is a phrase that resolves. The descending chirps are what real lake ice sounds like:
// high frequencies travel through a thin sheet faster than low ones, so a crack far away arrives as a falling whistle.
import type { BlackIce, Ev } from '@/lib/black-ice-game';

const mid = (n: number) => 440 * 2 ** ((n - 69) / 12), BPM = 76, BEAT = 60 / BPM;
/** eight bars of 3/4: Dm Bb F C | Gm Dm A7 Dm. Root, then the chord from the middle up */
const CHORDS = [[38, 62, 65, 69], [34, 58, 62, 65], [41, 60, 65, 69], [36, 60, 64, 67], [31, 58, 62, 67], [38, 57, 62, 65], [33, 57, 61, 67], [38, 57, 62, 65]];
/** the air, as [beat in the 24, note, beats] */
const AIR: [number, number, number][] = [[0, 74, 2], [2, 77, 1], [3, 74, 1.5], [4.5, 72, 0.5], [5, 70, 1], [6, 69, 2], [8, 72, 1], [9, 67, 3], [12, 70, 1.5], [13.5, 74, 0.5], [14, 79, 1], [15, 77, 2], [17, 74, 1], [18, 73, 1.5], [19.5, 76, 0.5], [20, 79, 1], [21, 74, 3]];

/** what the Baron says aloud (and one word of Dora's): the caption's own text, and the file in public/black-ice that speaks it */
export const VOICES: Record<string, string> = {'Dig, my darlings! Dig!': 'dig', 'All of you! After that rabbit!': 'rabbit', 'FIVE! From every side! Let us see you hop now!': 'five', 'My lake! My ice! My caviar! After her!': 'caviar', 'MORE of them! Over there! No, there! Why do you not SWIM?': 'swim', 'I did not even WANT tea!': 'tea', 'Who has been SCRATCHING my ice?': 'scratch', 'Faster! Shinier! You are all useless!': 'useless', 'Both polishers! I want to see my FACE in it!': 'face', 'Out of my way, rabbit! I do not brake for anyone!': 'brake', 'I shall count to ten! One! Three! Seven!': 'ten', 'My hat is WET! A hole! I see them now, rabbit! I go ROUND them!': 'hat', 'Twice! Fetch me the SAW! Nothing stops me now!': 'saw', '...It carried me. I came for its eggs, and it carried me.': 'carried', 'I shall sell... pickles.': 'pickles', 'CHINCHILLA!': 'chinchilla'};

export class BlackIceSound {
  private spoken = new Map<string, AudioBuffer>(); private talk: { s: AudioBufferSourceNode; g: GainNode; end: number } | null = null; private before: { s: AudioBufferSourceNode; g: GainNode; end: number } | null = null; /** the last line said aloud, for the tests */ lastVoice = ''; private quiet = false;
  private c: AudioContext | null = null; private out!: GainNode; private wet!: GainNode; private music!: GainNode; private noise!: AudioBuffer; private blade!: { g: GainNode; f: BiquadFilterNode; ring: OscillatorNode; rg: GainNode }; private glide!: GainNode; private fan!: GainNode; private wind!: GainNode;
  private timer = 0; private at = 0; private step = 0; private chord = CHORDS[0]; private mood = 0; private noteAt = 0; private notes = 0; private on = true;
  /** call from a key press or click: browsers only let sound start there */
  start(on = true) {
    this.on = on; if (this.c) { void this.c.resume(); this.setOn(on); return; } const c = (this.c = new AudioContext()), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; this.out = c.createGain(); this.out.gain.value = on ? 0.8 : 0; this.out.connect(comp).connect(c.destination);
    const len = c.sampleRate * 3.4, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * t); d[i] = lp * (1 - t) ** 2.6 * (i < 900 ? i / 900 : 1); } } const rv = c.createConvolver(); rv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.9; this.wet.connect(rv).connect(this.out);
    this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.out); const ms = c.createGain(); ms.gain.value = 0.5; this.music.connect(ms).connect(this.wet);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const loop = (type: BiquadFilterType, f: number, q: number, to: AudioNode = this.out) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(to); s.start(); return { g, f: fl }; };
    const b = loop('bandpass', 2600, 1.1), ring = c.createOscillator(), rg = c.createGain(); ring.type = 'triangle'; ring.frequency.value = 420; rg.gain.value = 0; ring.connect(rg).connect(this.out); rg.connect(this.wet); ring.start(); b.g.connect(this.wet); this.blade = { ...b, ring, rg }; this.glide = loop('bandpass', 900, 0.8).g; this.fan = loop('lowpass', 210, 2).g; this.wind = loop('bandpass', 380, 0.7).g; this.wind.gain.value = 0.035;
    void this.learn(c); this.at = c.currentTime + 0.15; this.timer = window.setInterval(() => this.schedule(), 40);
  }
  setOn(on: boolean) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.c.currentTime, 0.05); }
  hush(q: boolean, still = q) { this.quiet = q; if (still) this.shush(); if (this.c) { this.music.gain.cancelScheduledValues(this.c.currentTime); this.music.gain.setTargetAtTime(q ? 0.2 : 0.55, this.c.currentTime, 0.2); if (q) for (const g of [this.blade.g, this.blade.rg, this.glide, this.fan]) g.gain.setTargetAtTime(0, this.c.currentTime, 0.05); } }
  stop() { window.clearInterval(this.timer); void this.c?.close(); this.c = null; }

  /** the recordings, fetched one after another and decoded by the browser away from the drawing */
  private async learn(c: AudioContext) { for (const [text, n] of Object.entries(VOICES)) try { const b = await (await fetch(`/black-ice/voice-${n}.mp3`)).arrayBuffer(); if (this.c !== c) return; this.spoken.set(text, await c.decodeAudioData(b)); } catch { /* the caption says it all the same */ } }
  /** says a caption aloud if there is a recording of it, one at a time, with the music lower underneath; gives the time until it ends.
   *  A line that is nearly over is let finish, so that an answer never cuts off the word it answers */
  speak(text: string) {
    const c = this.c, b = this.spoken.get(text); if (!c || !b) return 0; const now = c.currentTime, left = this.talk ? Math.max(0, this.talk.end - now) : 0; if (left > 1.6) this.shush(); const t = now + (left > 1.6 ? 0.1 : left + (left ? 0.08 : 0)), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 1.15; s.connect(g).connect(this.out); const echo = c.createGain(); echo.gain.value = 0.1; g.connect(echo).connect(this.wet); s.start(t + 0.05); this.before = this.talk;
    this.music.gain.cancelScheduledValues(now); this.music.gain.setTargetAtTime(0.24, now, 0.08); this.music.gain.setTargetAtTime(this.quiet ? 0.2 : 0.55, t + b.duration + 0.1, 0.35); const me = (this.talk = { s, g, end: t + 0.05 + b.duration }); s.onended = () => { if (this.talk === me) this.talk = null; }; this.lastVoice = text; return t + 0.05 + b.duration - now;
  }
  private shush() { if (!this.c) return; const t = this.c.currentTime; for (const v of [this.before, this.talk]) if (v && v.end > t) { v.g.gain.setTargetAtTime(0, t, 0.03); v.s.stop(t + 0.15); } this.talk = this.before = null; }

  // ---- voices ----
  private env(t: number, a: number, peak: number, d: number, to: AudioNode, wet = 0) { const c = this.c!, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.wet); } return g; }
  private tone(type: OscillatorType, f0: number, f1: number, t: number, d: number, v: number, wet = 0.3, a = 0.004, to: AudioNode = this.out) { const c = this.c!, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(15, f1), t + d); o.connect(this.env(t, a, v, d, to, wet)); o.start(t); o.stop(t + a + d + 0.05); return o; }
  private hiss(t: number, d: number, v: number, f0: number, f1: number, q = 0.8, wet = 0.3, type: BiquadFilterType = 'bandpass', a = 0.003) { const c = this.c!, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); s.connect(f).connect(this.env(t, a, v, d, this.out, wet)); s.start(t, Math.random()); s.stop(t + a + d + 0.05); }
  /** struck glass: a sine with its inharmonic partials */
  private glass(n: number, t: number, v: number, d = 1.6, to: AudioNode = this.out, wet = 0.6) { const f = mid(n); this.tone('sine', f, f, t, d, v, wet, 0.004, to); this.tone('sine', f * 2.756, f * 2.756, t, d * 0.4, v * 0.32, wet, 0.002, to); this.tone('sine', f * 5.4, f * 5.4, t, d * 0.14, v * 0.16, wet, 0.001, to); }
  /** a plucked string: a bright saw closing down fast */
  private pluck(n: number, t: number, v: number, to: AudioNode, d = 0.9) { const c = this.c!, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), hz = mid(n); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = hz; o2.frequency.value = hz * 1.003; f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(Math.min(9000, hz * 9), t); f.frequency.exponentialRampToValueAtTime(hz * 1.4, t + d * 0.5); o.connect(f); o2.connect(f); f.connect(this.env(t, 0.003, v, d, to, 0.35)); o.start(t); o2.start(t); o.stop(t + d + 0.1); o2.stop(t + d + 0.1); }
  private bowed(n: number, t: number, len: number, v: number, type: OscillatorType = 'sine') { const c = this.c!, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = type === 'sine' ? 4000 : 620; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.28, len * 0.35)); g.gain.setValueAtTime(v, t + len * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.15); f.connect(g).connect(this.music); const hz = mid(n), lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(hz * 0.006, t + len * 0.6); lfo.connect(lg); for (const [m, a] of type === 'sine' ? [[1, 1], [2, 0.25], [3, 0.12]] : [[0.997, 0.6], [1.003, 0.6]]) { const o = c.createOscillator(), q = c.createGain(); o.type = type; o.frequency.value = hz * m; q.gain.value = a; lg.connect(o.frequency); o.connect(q).connect(f); o.start(t); o.stop(t + len * 1.2); } lfo.start(t); lfo.stop(t + len * 1.2); }
  /** the falling whistle of a crack running through the sheet */
  private chirp(t: number, v: number, top = 5200, d = 0.32) { this.tone('sine', top, 170, t, d, v, 0.9, 0.001); this.tone('triangle', top * 0.62, 120, t + 0.012, d * 1.2, v * 0.5, 0.9, 0.001); }

  // ---- the score ----
  private schedule() {
    const c = this.c; if (!c || c.state !== 'running') return; if (this.at < c.currentTime - 0.5) this.at = c.currentTime + 0.05;
    while (this.at < c.currentTime + 0.18) { // half beats
      const k = this.step % 48, beat = k / 2, bar = Math.floor(beat / 3), ch = CHORDS[bar], t = this.at, pass2 = Math.floor(this.step / 48) % 2; this.chord = ch;
      if (k % 6 === 0) { for (const n of ch.slice(1)) this.bowed(n - 12, t, BEAT * 3, 0.032, 'sawtooth'); this.bowed(ch[0], t, BEAT * 3, 0.05, 'sawtooth'); }
      if (pass2 || this.mood > 0) for (const [b, n, l] of AIR) if (b === beat) this.bowed(n, t, l * BEAT, 0.075); // the glass takes every other round to itself when it is quiet
      const fig = [0, 2, 3, 1, 3, 2][k % 6], up = ch[1 + ((fig + 2) % 3)] + (fig === 3 ? 12 : 0); this.pluck(up, t, this.mood > 0 ? 0.1 : 0.055, this.music, 1.1);
      if (this.mood > 0) { this.hiss(t, 0.03, k % 2 ? 0.05 : 0.09, k % 2 ? 5200 : 3400, 2500, 6, 0.1); if (k % 2 === 0) this.pluck(ch[0] + (k % 6 === 4 ? 7 : 0), t, 0.2, this.music, 0.34); if (k % 6 === 0) this.tone('sine', 88, 40, t, 0.24, 0.22, 0.1, 0.003, this.music); }
      if (this.mood > 1) { const u = ch[1 + (k % 3)] + 12; this.pluck(u, t, 0.06, this.music, 0.22); this.pluck(u, t + BEAT / 4, 0.045, this.music, 0.2); if (k % 6 === 3) this.hiss(t, 0.12, 0.13, 1800, 700, 1, 0.3); }
      this.at += BEAT / 2; this.step++;
    }
  }

  // ---- the game ----
  frame(g: BlackIce) {
    const c = this.c; if (!c) return; const t = c.currentTime, d = g.dora, v = Math.hypot(d.vx, d.vz) / 0.12, cut = d.cutting && v > 0.2 ? 1 : 0, skate = d.state === 'skate' ? v : 0; this.mood = g.yacht ? (g.beat >= 10 ? 0 : 2) : g.drills.length ? 1 : 0;
    this.blade.g.gain.setTargetAtTime(cut * 0.17, t, 0.02); this.blade.f.frequency.setTargetAtTime(2300 + Math.min(2600, g.strokeD * 130) + Math.sin(t * 40) * 250, t, 0.04); this.blade.rg.gain.setTargetAtTime(cut * 0.012, t, 0.03); this.blade.ring.frequency.setTargetAtTime(mid(this.chord[1]) * (1 + Math.min(1, g.strokeD / 16)), t, 0.08); this.glide.gain.setTargetAtTime(cut ? 0.02 : skate * 0.05 * (0.7 + 0.3 * Math.sin(t * 17)), t, 0.03); this.fan.gain.setTargetAtTime(0.03, t, 0.2);
    if (d.cutting) { if (g.strokeD > this.noteAt) { const up = [...this.chord.slice(1), ...this.chord.slice(1).map((n) => n + 12), ...this.chord.slice(1).map((n) => n + 24)]; this.glass(up[Math.min(up.length - 1, this.notes)], t, 0.085, 0.9); this.notes++; this.noteAt = g.strokeD + 1.15; } } else { this.noteAt = 0.5; this.notes = 0; }
  }
  play(evs: Ev[], g: BlackIce) {
    const c = this.c; if (!c || !this.on) return; const t = c.currentTime + 0.005;
    for (const e of evs) switch (e.k) {
      case 'blade': if (e.on) { this.hiss(t, 0.09, 0.3, 5200, 2200, 1.5); this.tone('triangle', 2100, 1500, t, 0.07, 0.08); } else this.hiss(t, 0.12, 0.1, 2400, 5200, 1.2); break;
      case 'join': this.chirp(t, 0.17); for (let k = 0; k < 9; k++) this.hiss(t + k * 0.013 + Math.random() * 0.008, 0.02, 0.3, 3000 + Math.random() * 4000, 1500, 3, 0.4); break;
      // a line that has come to an edge: a small knock, and a crunch where the edge is snow. The notes are for a piece that comes loose
      case 'rim': this.tone('triangle', 210, 130, t, 0.06, 0.2, 0.2); if (e.shore) for (let k = 0; k < 3; k++) this.hiss(t + k * 0.045, 0.07, 0.26 - k * 0.05, 900, 500, 1.1, 0.2); break;
      case 'dive': this.hiss(t, 0.32, e.big ? 0.3 : 0.2, 500, 1500, 0.8, 0.4); break;
      case 'open': this.tone('sine', 330, 247, t, 0.16, 0.09, 0.4); break;
      case 'chew': this.hiss(t, 0.5, 0.2, 700, 1700, 1.6, 0.3); this.tone('sawtooth', 82, 98, t, 0.45, 0.12, 0.4, 0.06); break;
      case 'veer': this.hiss(t, 0.5, 0.24, 500, 1600, 0.8); this.tone('sawtooth', 146, 110, t, 0.3, 0.1, 0.6, 0.05); break;
      case 'crumbs': for (let k = 0; k < 6; k++) this.hiss(t + k * 0.02 + Math.random() * 0.02, 0.03, 0.18, 2400 + Math.random() * 3000, 1200, 3, 0.3); break;
      case 'float': { const L = Math.sqrt(e.area), big = Math.min(1, L / 7); this.tone('sine', 96 - big * 30, 44, t, 0.34 + big * 0.4, 0.62, 0.3); this.hiss(t + 0.03, 0.4, 0.26, 1500, 240, 0.5, 0.5, 'lowpass'); this.chord.slice(1).forEach((n, k) => this.glass(n + 12, t + 0.03 + k * 0.06, 0.1, 1.8)); for (let k = 0; k < 3; k++) this.tone('sine', 190 + k * 60, 330 + k * 60, t + 0.2 + k * 0.11, 0.08, 0.09, 0.4); break; }
      case 'tip': for (let k = 0; k < 3; k++) this.tone('sawtooth', 88 - k * 9, 60, t + k * 0.05, 0.2, 0.2, 0.5, 0.02); this.chirp(t, 0.12, 2600, 0.35); break;
      case 'leap': for (let k = 0; k < 4; k++) this.tone('square', 210 + k * 120, 260 + k * 120, t + k * 0.04, 0.035, 0.07, 0.2); this.hiss(t, 0.14, 0.18, 700, 2200, 1); break;
      case 'trail': this.tone('triangle', 880, 880, t, 0.09, 0.12, 0.6); this.tone('triangle', 660, 660, t + 0.14, 0.09, 0.12, 0.6); this.tone('triangle', 880, 880, t + 0.28, 0.16, 0.12, 0.6); break;
      case 'grab': for (let k = 0; k < 8; k++) this.tone('triangle', 1900 + (k % 2) * 420, 1800, t + k * 0.075, 0.05, 0.07, 0.4); break;
      case 'theft': this.tone('square', 520, 260, t, 0.16, 0.1, 0.3); this.tone('square', 390, 195, t + 0.17, 0.24, 0.1, 0.3); break;
      case 'away': [69, 65, 62, 57].forEach((n, k) => this.pluck(n, t + k * 0.12, 0.2, this.out, 0.6)); break;
      case 'back': [0, 1, 2].forEach((k) => this.glass(this.chord[1 + k] + 24, t + k * 0.07, 0.15, 1)); break;
      case 'tea': this.tone('sine', 520, 700, t, 0.12, 0.1); [62, 66, 69, 74].forEach((n, k) => this.glass(n, t + 0.08 + k * 0.08, 0.16, 1.6)); break;
      case 'rub': this.hiss(t, 0.4, 0.26, 2600, 700, 1.2, 0.3); this.tone('sine', 620, 310, t, 0.26, 0.12, 0.4); break;
      case 'balk': this.tone('sawtooth', 110, 70, t, 0.5, 0.26, 0.4, 0.03); for (let k = 0; k < 5; k++) this.tone('square', 260 - k * 24, 200, t + 0.1 + k * 0.07, 0.05, 0.09, 0.3); break;
      case 'lock': this.tone('square', 1244, 1244, t, 0.07, 0.16, 0.4); this.tone('square', 1244, 1244, t + 0.11, 0.16, 0.16, 0.4); break;
      case 'close': { const L = Math.sqrt(e.area); for (let k = 0; k < 16; k++) this.hiss(t + (k / 16) * 0.24, 0.028, 0.24, 1800 + k * 260 + Math.random() * 900, 1300, 4, 0.35); this.tone('triangle', 190 - L * 8, 90, t, 0.12, 0.5, 0.3); this.chirp(t + 0.2, 0.12, 3600, 0.4); break; }
      case 'go': { const s = g.slabs.find((q) => q.id === e.slab), L = s?.L ?? 3, big = Math.min(1, L / 7), root = mid(this.chord[0]); this.tone('sine', 120 - big * 40, 30, t, 0.5 + big * 0.9, 0.95, 0.25, 0.004); this.tone('sawtooth', root * 2, root, t, 0.35 + big * 0.5, 0.16, 0.5); this.hiss(t, 0.28 + big * 0.5, 0.5, 900 - big * 400, 110, 0.6, 0.5, 'lowpass'); this.tone('sawtooth', 74 - big * 24, 52 - big * 18, t + 0.04, 0.6 + big * 0.7, 0.13, 0.7, 0.05); this.chord.slice(1).forEach((n, k) => this.glass(n + 12, t + 0.02 + k * 0.045, 0.13 + big * 0.05, 2.2)); this.glass(this.chord[1] + 24, t + 0.17, 0.09, 2.6); break; }
      case 'slap': { const b = Math.min(1, e.size / 6); this.hiss(t, 0.35 + b * 0.5, 0.42 + b * 0.25, 2600 - b * 900, 260, 0.5, 0.45, 'lowpass'); this.tone('sine', 150 - b * 60, 45, t, 0.16 + b * 0.15, 0.5); break; }
      case 'under': for (let k = 0; k < 5; k++) { const f = 150 + Math.random() * 190; this.tone('sine', f, f * 2.1, t + 0.06 + k * 0.1 + Math.random() * 0.05, 0.075, 0.17, 0.5); } break;
      case 'splash': { const b = e.size; this.hiss(t, 0.55 * b, 0.42, 3400, 400, 0.5, 0.5, 'lowpass'); this.tone('sine', 260 / b, 70 / b, t, 0.18, 0.5); for (let k = 0; k < 7; k++) { const f = 220 + Math.random() * 420; this.tone('sine', f, f * 1.9, t + 0.2 + k * 0.08, 0.06, 0.09, 0.5); } if (e.kind === 'drill') for (let k = 0; k < 7; k++) this.tone('square', 900 * 0.86 ** k, 700 * 0.86 ** k, t + 0.04 + k * 0.045, 0.04, 0.05, 0.4); break; }
      case 'drop': if (e.big) { this.tone('sine', 62, 26, t, 1.1, 0.8, 0.5); this.chirp(t, 0.12, 3000, 0.5); } for (let k = 0; k < 2 + e.n * 2; k++) this.glass(this.chord[1 + (k % 3)] + 12 + 12 * Math.floor(k / 3), t + 0.1 + k * 0.075, 0.12, 1.2); break;
      case 'big': this.tone('sawtooth', 62, 44, t, 1.2, 0.3, 0.8, 0.1); this.chirp(t, 0.1, 1800, 0.7); break;
      case 'hop': this.hiss(t, 0.16, 0.15, 700, 2600, 1.2); if (e.kick) this.tone('triangle', 330, 660, t, 0.12, 0.08); break;
      case 'land': this.hiss(t, 0.07, 0.24, 3800, 1500, 1.5); this.tone('triangle', 240, 120, t, 0.05, 0.16); break;
      case 'hurt': this.tone('square', 420, 130, t, 0.2, 0.16); this.hiss(t, 0.16, 0.4, 1500, 300, 0.7); this.tone('sine', 130, 50, t, 0.2, 0.6); break;
      case 'ko': [62, 58, 53, 50].forEach((n, k) => this.pluck(n, t + 0.15 + k * 0.2, 0.3, this.out, 1.1)); break;
      case 'wind': for (let k = 0; k < 9; k++) this.tone('square', 320 + k * 65, 300 + k * 65, t + k * 0.055, 0.02, 0.07, 0.15); break;
      case 'slam': this.tone('sine', 150, 42, t, 0.24, 0.75); this.hiss(t, 0.14, 0.45, 2300, 500, 0.7); if (e.id >= 0) { this.tone('triangle', 740, 700, t, 0.35, 0.1, 0.6); this.tone('triangle', 1187, 1160, t, 0.22, 0.06, 0.6); } break;
      case 'enter': this.hiss(t, 0.4, 0.2, 400, 1800, 0.9); for (let k = 0; k < 6; k++) this.tone('square', 540, 500, t + k * 0.09, 0.018, 0.06); break;
      case 'pop': this.hiss(t, 0.5, 0.4, 2800, 500, 0.5, 0.5, 'lowpass'); for (const [q, f] of [[0.12, 520], [0.34, 610]]) { this.tone('sawtooth', f, f * 0.72, t + q, 0.15, 0.1, 0.5, 0.02); this.tone('sine', f * 2, f * 1.5, t + q, 0.13, 0.1, 0.5, 0.02); } break;
      case 'fetch': [0, 1, 2, 3].forEach((k) => this.glass(this.chord[1 + (k % 3)] + (k === 3 ? 24 : 12), t + k * 0.09, 0.15)); break;
      case 'hup': this.tone('sawtooth', 70, 190, t, 0.45, 0.09, 0.3); this.hiss(t, 0.4, 0.12, 500, 1600, 0.8); break;
      case 'thud': this.tone('triangle', 130, 60, t, 0.14, 0.3); this.hiss(t + 0.02, 0.32, 0.16, 2600, 700, 0.8); break;
      case 'plank': for (let k = 0; k < 3; k++) this.tone('triangle', 210 - k * 30, 100, t + k * 0.09, 0.09, 0.4, 0.3); break;
      case 'tow': this.tone('triangle', 900, 1300, t, 0.1, 0.12); this.tone('triangle', 1300, 1300, t + 0.12, 0.2, 0.1); break;
      case 'dock': this.tone('sine', 110, 40, t, 0.5, 0.8); this.hiss(t, 0.3, 0.35, 700, 200, 0.6, 0.5, 'lowpass'); [0, 1, 2].forEach((k) => this.glass(this.chord[1 + k] + 12, t + 0.1 + k * 0.08, 0.14, 2)); break;
      case 'horn': for (const n of [45, 52, 57]) { this.tone('sawtooth', mid(n), mid(n), t, 0.55, 0.1, 0.8, 0.04); } break;
      case 'charge': this.hiss(t, 1.4, 0.35, 260, 1500, 0.8, 0.4, 'bandpass', 0.4); break;
      case 'crunch': this.tone('sine', 100, 28, t, 0.7, 1); for (let k = 0; k < 14; k++) this.hiss(t + k * 0.022, 0.04, 0.42, 900 + Math.random() * 3000, 600, 2, 0.4); this.chirp(t + 0.05, 0.2, 4200, 0.6); break;
      case 'dunk': [50, 57, 62, 65, 69, 74].forEach((n, k) => this.glass(n, t + 0.25 + k * 0.09, 0.17, 2.4)); break;
      case 'claw': this.hiss(t, 0.6, 0.5, 600, 2600, 0.6, 0.5, 'lowpass'); this.tone('sawtooth', 70, 130, t, 0.4, 0.2); break;
      case 'giant': { this.tone('sine', 58, 41, t, 4.2, 0.55, 1, 1.2); this.tone('triangle', 116, 82, t + 0.3, 3.6, 0.12, 1, 1.4); this.tone('sine', 233, 146, t + 1.4, 2.4, 0.07, 1, 0.8); break; }
      case 'breach': this.tone('sine', 85, 22, t, 1.8, 1, 0.5); this.hiss(t, 2, 0.7, 1800, 160, 0.4, 0.8, 'lowpass'); this.chirp(t, 0.25, 6000, 0.7); [38, 50, 57, 62, 66, 69, 74, 78].forEach((n, k) => this.glass(n, t + 0.4 + k * 0.1, 0.16, 3.4)); break;
      case 'win': [62, 66, 69, 74, 78, 81].forEach((n, k) => { this.glass(n, t + 0.2 + k * 0.13, 0.18, 2.8); this.pluck(n - 12, t + 0.2 + k * 0.13, 0.16, this.out, 1.4); }); break;
      default:
    }
  }
}
