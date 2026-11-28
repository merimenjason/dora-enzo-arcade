// Jong sounds, all synthesised with WebAudio and driven by the engine's beat: the big lion drum (a deep boom with a
// stick crack) on every beat in each stage's own pattern, the cymbals on the second and fourth, a woodblock tick in the count-in, firecracker
// bangs on the off-beats, a gong for the lettuce, a wooden knock for a stumble and bright chimes for good timing.
// Silent until the first key or click, and muted with M.
export class JongSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null;
  private muted: boolean;
  constructor(muted: boolean) { this.muted = muted; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.55;
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  get isMuted() { return this.muted; }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.55; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); }
  dispose() { void this.ctx?.close(); this.ctx = null; }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o) return;
    const t = c.currentTime + at, osc = c.createOscillator(), g = c.createGain(); osc.type = type; osc.frequency.setValueAtTime(f, t); if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); osc.connect(g); g.connect(o); osc.start(t); osc.stop(t + dur + 0.02);
  }
  private hiss(dur: number, f: number, q: number, vol: number, kind: BiquadFilterType = 'bandpass', at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return;
    const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = kind; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  /** the drum on a beat: `n` is the beat number (cymbals on the odd ones), `count` for the count-in. `drum` is the
   * stage's bar of eighth notes (2 big, 1 light, 0 rest): the beat itself always sounds, at least lightly, so there is
   * always a hit to jump on, and the eighth after it is played half a beat later, which is where the later stages
   * put their syncopated big hits. */
  beat(n: number, count: boolean, drum: number[] = [2, 0, 1, 0, 2, 0, 1, 0], beatSec = 2 / 3) {
    if (count) { this.tone(1250, 0.06, 'square', 0.12); return; }
    const i = ((n % 4) + 4) % 4 * 2, on = Math.max(1, drum[i] ?? 2), off = drum[i + 1] ?? 0;
    this.hit(on, 0);
    if (off) this.hit(off, beatSec / 2);
    if (n % 2 === 1) { this.hiss(0.5, 7000, 0.6, 0.22, 'highpass'); this.tone(830, 0.35, 'square', 0.03); this.tone(1170, 0.3, 'square', 0.025); }
  }
  private hit(v: number, at: number) {
    if (v >= 2) { this.tone(120, 0.32, 'sine', 0.9, 48, at); this.hiss(0.05, 2400, 0.8, 0.25, 'bandpass', at); }
    else { this.tone(150, 0.18, 'sine', 0.5, 70, at); this.hiss(0.04, 3200, 0.9, 0.16, 'bandpass', at); }
  }
  bang() { this.hiss(0.16, 1500, 0.5, 0.75); this.tone(160, 0.12, 'square', 0.25, 50); this.hiss(0.08, 4000, 1, 0.3, 'bandpass', 0.05); }
  good(perfect: boolean) { this.tone(perfect ? 1320 : 990, 0.18, 'triangle', 0.18); if (perfect) this.tone(1760, 0.22, 'triangle', 0.12, undefined, 0.06); }
  stumble() { this.tone(180, 0.18, 'triangle', 0.4, 90); this.hiss(0.12, 600, 1.4, 0.3); }
  flourish(move: string) { if (move === 'jaw') this.tone(300, 0.07, 'square', 0.22, 140); else if (move === 'blink') this.tone(1500, 0.07, 'sine', 0.12, 2000); else this.hiss(0.18, 3000, 2, 0.18); }
  select() { this.tone(660, 0.05, 'sine', 0.1); }
  land() { this.tone(90, 0.14, 'sine', 0.35, 60); }
  gong() { for (const [f, v] of [[110, 0.5], [164, 0.28], [221, 0.2], [293, 0.12]] as const) this.tone(f, 2.4, 'sine', v, f * 0.98); this.hiss(0.6, 900, 0.7, 0.18); }
  cheer() { this.hiss(1.4, 1200, 0.4, 0.22); for (let k = 0; k < 4; k++) this.tone(880 * (1 + k * 0.25), 0.3, 'triangle', 0.08, undefined, k * 0.08); }
}
