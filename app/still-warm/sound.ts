// Still Warm sounds, all made with WebAudio: a night forest (crickets, a far frog, a low pad that brightens with the dawn), a
// sensor tick that quickens over warm ground, soft steps, and a chirp for each animal. Silent until the first input; M mutes.
import type { Ev } from '@/lib/still-warm-game';
const PAD = [[110, 164.8, 220], [98, 146.8, 220], [87.3, 130.8, 196], [98, 146.8, 185]];
export class StillWarmSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null; private n = 0; private geiger = 0;
  constructor(private muted: boolean) {}
  unlock() {
    if (!this.ctx) { const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return; const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.5; const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.5; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); } dispose() { void this.ctx?.close(); this.ctx = null; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0, soft = 0.008) { const c = this.ctx, o = this.out; if (!c || !o) return; const t = c.currentTime + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02); }
  private hiss(dur: number, f: number, vol: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  /** once per tick of play: the forest, the pad, and the sensor's tick over whatever the crosshair reads */
  tick(warm: number, dawn: number, rain: boolean) {
    const n = this.n++; if (n % 480 === 0) PAD[(n / 480) % 4].forEach((f, i) => { this.tone(f, 8.4, 'sine', 0.05, undefined, i * 0.1, 2.4); this.tone(f * 2, 8.4, 'triangle', 0.008 + dawn * 0.02, undefined, 0.5, 3); });
    if (n % 96 === 0 && !rain) for (let k = 0; k < 3; k++) this.tone(4300 + (n % 5) * 60, 0.05, 'sine', 0.008, undefined, k * 0.07); if (n % 700 === 350) { this.tone(180, 0.18, 'triangle', 0.04, 140); this.tone(190, 0.2, 'triangle', 0.03, 150, 0.28); } if (rain && n % 12 === 0) this.hiss(0.3, 2600, 0.02);
    this.geiger += Math.max(0, warm) ** 2 * 0.14; if (this.geiger > 1) { this.geiger = 0; this.tone(700 + warm * 900, 0.03, 'sine', 0.03 + warm * 0.03); }
  }
  ui() { this.tone(880, 0.06, 'sine', 0.06); }
  event(e: Ev, n = 0) {
    switch (e.k) {
      case 'step': this.hiss(0.05, 500 + (this.n % 3) * 120, 0.05); break;
      case 'found': this.tone(520, 0.14, 'sine', 0.12, 780); this.tone(780, 0.2, 'sine', 0.12, 1180, 0.14); break;
      case 'follow': [0, 4, 7, 12].forEach((k, i) => this.tone(392 * 2 ** (k / 12), 0.35, 'triangle', 0.11, undefined, i * 0.09)); break;
      case 'slip': [12, 9, 5, 2].forEach((k, i) => this.tone(520 * 2 ** (k / 12), 0.09, 'triangle', 0.1, undefined, i * 0.06)); break;
      case 'empty': this.hiss(0.4, 1800, 0.12); this.tone(170, 0.3, 'sine', 0.14, 110); break;
      case 'nospot': case 'nohint': this.tone(220, 0.1, 'triangle', 0.1, 180); break;
      case 'move': this.hiss(0.25, 2400, 0.12); this.tone(640, 0.08, 'sine', 0.07, 500); break;
      case 'hid': this.hiss(0.2, 900, 0.08); break;
      case 'hint': this.tone(1200, 0.08, 'square', 0.03); this.tone(1600, 0.25, 'sine', 0.08, undefined, 0.1); break;
      case 'drive': this.tone(70, 0.9, 'sawtooth', 0.05, 110); break;
      case 'home': [0, 7, 12].forEach((k, i) => this.tone(330 * 2 ** ((k + n * 2) / 12), 0.4, 'triangle', 0.13, undefined, i * 0.1)); break;
      case 'win': [0, 4, 7, 11, 12, 16].forEach((k, i) => this.tone(262 * 2 ** (k / 12), 0.7, 'triangle', 0.12, undefined, 0.2 + i * 0.13)); break;
      case 'dawn': [7, 4, 2, 0].forEach((k, i) => this.tone(220 * 2 ** (k / 12), 0.8, 'sine', 0.14, undefined, i * 0.3)); break;
    }
  }
}
