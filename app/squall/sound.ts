// Squall sounds, all synthesised with WebAudio: a bed of rain (filtered noise, louder as the front comes closer and a
// roar once it is overhead), wind that swells with each gust, thunder when the front arrives and on a gust, and small
// cues for every action: a bright pluck for a grab, a rising pair for a catch, a basket thump and chime for washing
// banked, a hollow bamboo knock for a pole pushed or pulled, a whoosh for a jump, a caw for a crow and a soft buzz
// when something can't be done. Silent until the first key or click; M mutes everything.
export class SquallSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null;
  private rain: GainNode | null = null; private rainF: BiquadFilterNode | null = null; private wind: GainNode | null = null;
  muted = false;
  constructor(muted: boolean) { this.muted = muted; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new C(); this.ctx = ctx;
      this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.55; this.out.connect(ctx.destination);
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
      let s = 11; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
      this.noise = b;
      // the rain bed and the wind: two looping noises through filters
      const loop = (freq: number, type: BiquadFilterType, q: number) => {
        const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.out!); src.start();
        return { g, f };
      };
      const r = loop(2400, 'lowpass', 0.4); this.rain = r.g; this.rainF = r.f;
      this.wind = loop(500, 'bandpass', 0.8).g;
    } catch { this.ctx = null; }
  }
  setMuted(m: boolean) { this.muted = m; if (this.out && this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.03); }
  suspend() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
  dispose() { void this.ctx?.close(); this.ctx = null; }

  /** the weather bed: `near` 0 (sunny) to 1 (in the downpour), `gust` 0-1 */
  weather(near: number, gust: number, on: boolean) {
    if (!this.ctx || !this.rain || !this.wind || !this.rainF) return;
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(on ? 0.04 + near * 0.32 : 0, t, 0.3);
    this.rainF.frequency.setTargetAtTime(1400 + near * 3600, t, 0.3);
    this.wind.gain.setTargetAtTime(on ? 0.03 + gust * 0.22 + near * 0.05 : 0, t, 0.25);
  }

  private tone(f: number, t: number, dur: number, type: OscillatorType, vol: number, to?: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out!); o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(t: number, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', to?: number) {
    const c = this.ctx!, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.out!); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private ok() { return !!this.ctx && !this.muted; }
  cue(k: string) {
    if (!this.ok()) return;
    const t = this.ctx!.currentTime;
    switch (k) {
      case 'grab': this.tone(784, t, 0.12, 'triangle', 0.18); this.tone(1175, t + 0.05, 0.1, 'sine', 0.08); break;
      case 'catch': this.tone(659, t, 0.1, 'triangle', 0.18); this.tone(988, t + 0.07, 0.16, 'triangle', 0.18); break;
      case 'bank': this.hiss(t, 0.12, 0.2, 300, 1, 'lowpass'); for (const [i, m] of [523, 659, 784, 1047].entries()) this.tone(m, t + 0.06 + i * 0.06, 0.2, 'sine', 0.12); break;
      case 'pole': this.tone(330, t, 0.09, 'square', 0.06, 220); this.hiss(t, 0.08, 0.12, 900, 4); this.tone(196, t + 0.12, 0.12, 'triangle', 0.12); break;
      case 'jump': this.hiss(t, 0.22, 0.09, 600, 1.2, 'bandpass', 2400); break;
      case 'land': this.tone(150, t, 0.07, 'sine', 0.12, 90); break;
      case 'miss': this.tone(520, t, 0.35, 'triangle', 0.12, 180); break;
      case 'caught': this.tone(196, t, 0.08, 'square', 0.06); this.tone(294, t + 0.08, 0.14, 'triangle', 0.12); break;
      case 'crow': this.tone(780, t, 0.18, 'sawtooth', 0.06, 520); this.tone(760, t + 0.24, 0.2, 'sawtooth', 0.06, 480); break;
      case 'shoo': this.hiss(t, 0.25, 0.1, 1800, 2, 'bandpass', 3800); this.tone(700, t, 0.12, 'sawtooth', 0.04, 1100); break;
      case 'peg': this.tone(1500, t, 0.05, 'square', 0.05); break;
      case 'soaked': this.hiss(t, 0.3, 0.06, 500, 1, 'lowpass'); break;
      case 'refuse': this.tone(140, t, 0.16, 'square', 0.05); break;
      case 'step': this.hiss(t, 0.04, 0.04, 2500, 3); break;
      case 'gust': this.hiss(t, 1.6, 0.22, 300, 0.7, 'bandpass', 1400); break;
      case 'thunder': this.hiss(t, 2.6, 0.5, 120, 0.6, 'lowpass', 60); this.hiss(t + 0.05, 0.4, 0.25, 900, 0.5, 'lowpass', 200); break;
      case 'over': for (const [i, m] of [523, 659, 784, 1047, 1319].entries()) this.tone(m, t + i * 0.1, 0.35, 'triangle', 0.14); break;
      case 'tick': this.tone(1760, t, 0.05, 'square', 0.07); this.tone(2640, t + 0.02, 0.06, 'sine', 0.06); break;
      case 'button': this.tone(880, t, 0.06, 'sine', 0.08); break;
    }
  }
}
