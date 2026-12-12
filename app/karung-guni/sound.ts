// Karung Guni sound, all made in code with WebAudio: a cardboard thunk for a drop, a scrape for a slide-off, a crash
// and a glass tinkle for falls, coins for a sale, a grumble for a frown, a gate clang, a bicycle-bell warning for each
// road sign, a thud for a bump, and a little jingle for a result.
export type Sfx = 'move' | 'drop' | 'slide' | 'fall' | 'break' | 'coin' | 'frown' | 'gate' | 'warn' | 'bump' | 'rain' | 'win' | 'lose' | 'click';

export class GuniSound {
  private AC: AudioContext | null = null;
  private seed = 136;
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
        case 'move': this.tone(520, .04, 'triangle', .03); break;
        case 'drop': this.tone(140, .12, 'triangle', .25, -50); this.noise(.08, .15, 500, 0, 1.5); break;
        case 'slide': this.noise(.45, .12, 900, 0, .6); this.tone(300, .4, 'sawtooth', .04, -180); break;
        case 'fall': this.noise(.3, .25, 300, 0, .8); this.tone(110, .25, 'triangle', .2, -50, .05); break;
        case 'break': this.noise(.35, .2, 4200, 0, .7); [2200, 2900, 3500].forEach((f, i) => this.tone(f, .12, 'sine', .04, 0, .04 + i * .05)); break;
        case 'coin': [988, 1319].forEach((f, i) => this.tone(f, .12, 'square', .04, 0, i * .07)); break;
        case 'frown': this.tone(180, .3, 'sawtooth', .06, -40); break;
        case 'gate': this.noise(.2, .25, 1500, 0, 3); this.tone(240, .35, 'square', .05, -120, .02); break;
        case 'warn': this.tone(1568, .08, 'sine', .08); this.tone(1568, .12, 'sine', .07, 0, .12); break;
        case 'bump': this.tone(80, .18, 'sine', .3, -30); break;
        case 'rain': this.noise(1.2, .08, 2500, 0, .3); break;
        case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .18, 'triangle', .07, 0, i * .12)); break;
        case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, .22, 'triangle', .06, 0, i * .16)); break;
        case 'click': this.tone(700, .04, 'sine', .04); break;
      }
    } catch { /* sound is optional */ }
  }
}
