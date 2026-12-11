// Otter Defence sound, all made in code with WebAudio: a wooden seed-pod gavel knock, a paper crack when a statement
// breaks, a soft leaf rustle for a lost leaf, Enzo's footsteps and magnifier ping, a bird-call jingle for a won case.
export type Sfx = 'gavel' | 'crack' | 'leaf' | 'nudge' | 'press' | 'pick' | 'step' | 'find' | 'won' | 'adjourn' | 'page' | 'compare';

export class OtterSound {
  private AC: AudioContext | null = null;
  private seed = 134;
  constructor(public on: () => boolean) {}
  private r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** after a click or key: make or wake the audio context */
  wake() {
    if (!this.on()) return;
    try {
      if (!this.AC) this.AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (this.AC.state === 'suspended') this.AC.resume().catch(() => {});
    } catch { this.AC = null; }
  }
  private tone(f: number, d: number, type: OscillatorType, v: number, slide = 0, delay = 0) {
    const AC = this.AC!, t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .02);
  }
  private noise(d: number, v: number, fc: number, delay = 0, q = 1) {
    const AC = this.AC!, t = AC.currentTime + delay, n = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (this.r() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = buf; fl.type = 'bandpass'; fl.frequency.value = fc; fl.Q.value = q; g.gain.value = v;
    s.connect(fl).connect(g).connect(AC.destination); s.start(t);
  }
  play(n: Sfx) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    try {
      switch (n) {
        case 'gavel': this.tone(220, .09, 'triangle', .3, -60); this.noise(.05, .2, 1200, 0, 2); break;
        case 'crack': this.noise(.25, .3, 2600, 0, .7); this.tone(160, .3, 'sawtooth', .06, -90, .02); break;
        case 'leaf': this.noise(.5, .08, 4200, 0, .4); this.tone(500, .4, 'sine', .05, -260); break;
        case 'nudge': this.tone(440, .12, 'sine', .06, 60); this.tone(520, .14, 'sine', .05, -40, .12); break;
        case 'press': this.tone(600, .07, 'sine', .07, 160); break;
        case 'pick': this.tone(880, .05, 'triangle', .05); break;
        case 'step': this.noise(.05, .06, 700, 0, 2); break;
        case 'find': [784, 988, 1175].forEach((f, i) => this.tone(f, .14, 'sine', .07, 0, i * .07)); break;
        case 'compare': this.tone(392, .12, 'triangle', .07); this.tone(587, .16, 'triangle', .07, 0, .1); break;
        case 'page': this.noise(.12, .08, 3200, 0, .5); break;
        case 'adjourn': for (let i = 0; i < 4; i++) this.noise(.08, .1, 1800, i * .09, 2); this.tone(300, .5, 'sine', .06, -150, .2); break;
        case 'won': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, .16, 'triangle', .07, 0, i * .11)); break;
      }
    } catch { /* sound is optional */ }
  }
}
