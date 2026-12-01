// Durian Runtuh sounds, all made with WebAudio: crickets under everything, a thud per catch that climbs the scale with the
// pile (you can hear how tall it is), a run of notes as it is paid out, a chatter for macaques and a snort for boars.
// Silent until the first key or click; M mutes.
import { type Ev } from '@/lib/durian-game';
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
export class DurianSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null; private cricket = 0;
  constructor(private muted: boolean) {}
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.5;
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.5; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); } dispose() { void this.ctx?.close(); this.ctx = null; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o) return; const t = c.currentTime + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02); }
  private hiss(dur: number, f: number, vol: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  private note(n: number) { return 330 * 2 ** (SCALE[Math.min(n, SCALE.length - 1)] / 12); }
  tick() { if (++this.cricket % 50 === 0) for (let k = 0; k < 3; k++) this.tone(4200 + Math.random() * 300, 0.04, 'sine', 0.012, undefined, k * 0.06); }
  event(e: Ev) {
    switch (e.k) {
      case 'shadow': this.tone(e.kind === 'coconut' ? 240 : e.kind === 'gold' ? 1200 : 620, 0.18, 'sine', 0.06, e.kind === 'coconut' ? 150 : e.kind === 'gold' ? 1800 : 420); break;
      case 'catch': this.tone(110, 0.12, 'sine', 0.5, 60); this.tone(this.note(e.n - 1), 0.28, 'triangle', 0.24); if (e.gold) this.tone(this.note(e.n + 3), 0.5, 'triangle', 0.2, undefined, 0.08); break;
      case 'splat': this.hiss(0.14, 500, 0.4); this.tone(100, 0.12, 'sine', 0.25, 50); break;
      case 'throw': this.hiss(0.2, 1400, 0.3); break;
      case 'hit': this.tone(180, 0.2, 'square', 0.18, 70); this.tone(900, 0.2, 'triangle', 0.15, 1400, 0.05); break;
      case 'macaque': for (let k = 0; k < 4; k++) this.tone(900 + k * 90, 0.06, 'square', 0.05, 1300, k * 0.09); break;
      case 'steal': for (let k = 0; k < 5; k++) this.tone(1200 - k * 90, 0.07, 'square', 0.07, 700, k * 0.07); break;
      case 'boar': this.tone(90, 0.4, 'sawtooth', 0.22, 60); this.hiss(0.3, 300, 0.4, 0.1); break;
      case 'bonk': this.tone(220, 0.35, 'triangle', 0.45, 60); this.hiss(0.2, 900, 0.5); break;
      case 'hand': this.tone(this.note(e.n - 1), 0.2, 'triangle', 0.22); break;
      case 'paid': for (let k = 0; k < Math.min(6, 2 + e.n); k++) this.tone(1320 * (1 + k * 0.125), 0.25, 'triangle', 0.1, undefined, k * 0.05); break;
      case 'full': case 'empty': case 'notarget': this.tone(200, 0.12, 'triangle', 0.18, 150); break;
      case 'hurry': for (let k = 0; k < 3; k++) this.tone(880, 0.1, 'square', 0.1, undefined, k * 0.18); break;
      case 'over': for (let k = 0; k < 4; k++) this.tone(440 * [1, 1.25, 1.5, 2][k], 0.4, 'triangle', 0.2, undefined, k * 0.14); break;
    }
  }
}
