// Court Clerk sound: a seal-stamp thump, gate creaks, a gong for a right send, a comic boing for a wrong one, Enzo's
// whoosh, page flips and one little comic jingle per court, all made in code with WebAudio.
export type Sfx = 'stamp' | 'gate' | 'right' | 'wrong' | 'adjourn' | 'enzo' | 'page' | 'pick' | 'ask' | 'day';

export class ClerkSound {
  private AC: AudioContext | null = null;
  private seed = 133;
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
        case 'stamp': this.tone(90, .18, 'sine', .4, -40); this.noise(.08, .3, 400); break;
        case 'gate': this.tone(140, .5, 'sawtooth', .05, 60); this.noise(.4, .06, 900, .05, 3); break;
        case 'right': this.tone(196, 1.4, 'sine', .22); this.tone(392, 1, 'sine', .08); this.tone(587, .8, 'sine', .05, 0, .02); break;
        case 'wrong': this.tone(300, .35, 'square', .06, -180); this.tone(150, .3, 'triangle', .1, 120, .18); break;
        case 'adjourn': for (let i = 0; i < 3; i++) this.tone(110, .5, 'sine', .3, -30, i * .28); break;
        case 'enzo': this.noise(.35, .12, 2400, 0, .8); this.tone(600, .2, 'sine', .05, 500); break;
        case 'page': this.noise(.14, .1, 3000, 0, .5); break;
        case 'pick': this.tone(660, .08, 'triangle', .07); break;
        case 'ask': this.tone(520, .07, 'sine', .08, 120); this.tone(700, .07, 'sine', .06, 80, .08); break;
        case 'day': [523, 659, 784].forEach((f, i) => this.tone(f, .3, 'triangle', .08, 0, i * .12)); break;
      }
    } catch { /* sound is optional */ }
  }
  /** the comic sentence: each court gets its own little tune */
  sentence(gate: number) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    const tunes: number[][] = [[523, 523, 392], [392, 440, 494, 523], [659, 587, 523], [330, 392, 330, 262], [262, 330, 392, 330, 262], [523, 659, 784, 1046], [880, 0, 880, 0, 880], [587, 659, 587, 659], [392, 370, 349, 330], [440, 392, 349, 392]];
    try { (tunes[gate - 1] ?? tunes[0]).forEach((f, i) => { if (f) this.tone(f, .16, 'square', .045, 0, .15 + i * .13); }); } catch { /* optional */ }
  }
}
