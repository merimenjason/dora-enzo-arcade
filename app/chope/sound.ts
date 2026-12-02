// Chope! sounds, all made with WebAudio: a plucked kopitiam tune over wok hiss and cup clinks, the slap of a tissue packet,
// footsteps, a huff, the robot's beeps, and a cheer. Silent until the first key or click; M mutes.
const TUNE = [0, 4, 7, 9, 7, 4, 2, -1, 4, 7, 12, 9, 7, 4, 0, -1, 5, 9, 12, 9, 5, 9, 7, -1, 2, 5, 7, 11, 9, 7, 4, 2], BASS = [0, 0, -5, -5, 5, 5, -5, 2];
export class ChopeSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null; private timer = 0; private beat = 0; private at = 0;
  constructor(private muted: boolean) {}
  get on() { return !!this.ctx; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.5;
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.at = c.currentTime + 0.1; this.timer = window.setInterval(() => this.music(), 120);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.5; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); } dispose() { clearInterval(this.timer); void this.ctx?.close(); this.ctx = null; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o) return; const t = Math.max(c.currentTime, 0) + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02); }
  private hiss(dur: number, f: number, vol: number, at = 0) { const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  private music() { const c = this.ctx; if (!c || c.state !== 'running') return; if (this.at < c.currentTime - 1) this.at = c.currentTime; while (this.at < c.currentTime + 0.3) { const d = Math.max(0, this.at - c.currentTime), n = TUNE[this.beat % 32]; if (n >= 0) { this.tone(392 * 2 ** (n / 12), 0.32, 'triangle', 0.055, undefined, d); this.tone(784 * 2 ** (n / 12), 0.12, 'sine', 0.02, undefined, d); } if (this.beat % 4 === 0) this.tone(98 * 2 ** (BASS[(this.beat >> 2) % 8] / 12), 0.4, 'triangle', 0.12, undefined, d); if (this.beat % 4 === 2) this.hiss(0.05, 5200, 0.025, d); if (this.beat % 16 === 11) { this.tone(2300, 0.1, 'sine', 0.018, undefined, d); this.tone(3100, 0.12, 'sine', 0.012, undefined, d + 0.05); } if (this.beat % 24 === 6) this.hiss(1.4, 2600, 0.02, d); this.beat++; this.at += 0.2; } }
  play(k: string) {
    if (k === 'drop') { this.hiss(0.07, 1500, 0.5); this.tone(190, 0.1, 'sine', 0.4, 90); } else if (k === 'step') for (let i = 0; i < 4; i++) this.tone(150, 0.05, 'triangle', 0.14, 90, i * 0.13);
    else if (k === 'sit') { this.tone(120, 0.12, 'sine', 0.3, 70); this.tone(2100, 0.06, 'sine', 0.04, undefined, 0.1); } else if (k === 'huff') { this.hiss(0.3, 700, 0.3); this.tone(330, 0.25, 'triangle', 0.12, 220); }
    else if (k === 'robot') { this.tone(1200, 0.07, 'square', 0.06); this.tone(900, 0.07, 'square', 0.06, undefined, 0.1); this.hiss(0.2, 900, 0.25, 0.1); } else if (k === 'leave') this.tone(520, 0.25, 'triangle', 0.14, 780);
    else if (k === 'undo') { this.hiss(0.09, 900, 0.3); this.tone(300, 0.12, 'triangle', 0.14, 420); } else if (k === 'no') this.tone(200, 0.14, 'triangle', 0.2, 150); else if (k === 'hint') { this.tone(1046, 0.5, 'triangle', 0.14); this.tone(1568, 0.5, 'triangle', 0.08, undefined, 0.08); }
    else if (k === 'click') this.hiss(0.05, 2400, 0.25); else if (k === 'won') for (let i = 0; i < 4; i++) this.tone(523 * [1, 1.26, 1.5, 2][i], 0.3, 'triangle', 0.16, undefined, i * 0.12); else if (k === 'cheer') for (let i = 0; i < 6; i++) this.tone(784 * (1 + i * 0.125), 0.3, 'triangle', 0.1, undefined, i * 0.07); else if (k === 'lost') for (let i = 0; i < 3; i++) this.tone(392 / (1 + i * 0.19), 0.45, 'triangle', 0.16, undefined, i * 0.24);
  }
}
