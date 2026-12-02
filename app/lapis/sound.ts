// Lapis sounds, all made with WebAudio: a wet stretch as a sheet peels (deeper for a bigger one), a pop as it snaps free, a
// munch, and a slow plucked tune underneath. Silent until the first key or click; M mutes.
export class LapisSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null; private next = 0; private step = 0; private timer = 0;
  constructor(private muted: boolean) {}
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.5;
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = l; }
      this.next = c.currentTime + 0.1; this.timer = window.setInterval(() => this.tune(), 200);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.5; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); } dispose() { window.clearInterval(this.timer); void this.ctx?.close(); this.ctx = null; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o) return; const t = c.currentTime + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur + 0.02); }
  private hiss(dur: number, f0: number, f1: number, q: number, vol: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  /** a slow keroncong-like pluck: bass, then two offbeat notes, four chords round */
  private tune() { const c = this.ctx; if (!c || c.state !== 'running') return; const CH = [[0, 4, 7, 12], [9, 12, 16, 21], [5, 9, 12, 17], [7, 11, 14, 19]]; while (this.next < c.currentTime + 0.5) { const s = this.step++, ch = CH[(s >> 3) & 3], at = Math.max(0, this.next - c.currentTime), k = s & 7; const hz = (n: number) => 196 * 2 ** (n / 12); if (k === 0) this.tone(hz(ch[0] - 12), 0.9, 'triangle', 0.13, undefined, at); else if (k % 2 === 1) this.tone(hz(ch[1 + ((s >> 1) % 3)] + 12), 0.32, 'triangle', 0.035, undefined, at); else if (k === 4) this.tone(hz(ch[2] - 12), 0.6, 'triangle', 0.08, undefined, at); if (k === 6 && (s >> 4) % 2 === 0) this.tone(hz([24, 21, 19, 16][(s >> 5) & 3]), 0.8, 'sine', 0.05, undefined, at); this.next += 0.27; } }
  hover() { this.tone(880, 0.04, 'sine', 0.03); }
  peel(n: number) { const f = 900 / (1 + n * 0.06); this.hiss(0.75, f * 0.5, f * 2.4, 4, 0.5); this.tone(120, 0.7, 'sine', 0.12, 340); for (let k = 0; k < Math.min(9, n); k++) this.tone(300 + k * 45, 0.05, 'triangle', 0.06, 180, 0.1 + k * 0.055); }
  snap(n: number) { this.tone(720 - Math.min(400, n * 24), 0.16, 'sine', 0.45, 90); this.hiss(0.08, 1800, 600, 1, 0.5); for (let k = 0; k < 4; k++) this.tone(95, 0.12, 'sine', 0.16 / (k + 1), 70, 0.1 + k * 0.17); }
  eat(n: number) { for (let k = 0; k < 3; k++) { this.hiss(0.09, 700, 260, 2, 0.4, 0.1 + k * 0.17); this.tone(170, 0.08, 'sine', 0.2, 110, 0.1 + k * 0.17); } for (let k = 0; k < Math.min(5, 1 + (n >> 1)); k++) this.tone(523 * [1, 1.25, 1.5, 2, 2.5][k], 0.2, 'triangle', 0.09, undefined, k * 0.06); }
  lift() { this.hiss(0.5, 500, 1300, 5, 0.35); this.tone(392, 0.2, 'triangle', 0.1); this.tone(523, 0.3, 'triangle', 0.1, undefined, 0.15); }
  pin() { this.tone(1300, 0.05, 'square', 0.1, 700); this.tone(220, 0.15, 'sine', 0.3, 120, 0.04); }
  double() { for (let k = 0; k < 3; k++) this.tone(523 * [1, 1.5, 2][k], 0.2, 'triangle', 0.14, undefined, k * 0.08); }
  no() { this.tone(190, 0.14, 'triangle', 0.22, 140); }
  turnPlate() { this.hiss(0.4, 300, 800, 2, 0.25); }
  mine() { this.tone(659, 0.16, 'triangle', 0.08); this.tone(784, 0.2, 'triangle', 0.08, undefined, 0.09); }
  over(won: boolean) { const n = won ? [0, 4, 7, 12, 16] : [7, 3, 0, -5]; n.forEach((x, k) => this.tone(392 * 2 ** (x / 12), 0.45, 'triangle', 0.2, undefined, k * 0.15)); }
}
