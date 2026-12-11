// Lost and Found sound: zips, a soft airport chime, a gavel knock, a glassy crack, a gentle "hmm" for a wrong present
// and a little tea slurp for the recess, all made in code with WebAudio. Its own sounds, nothing borrowed.
export type Sfx = 'zip' | 'chime' | 'press' | 'pick' | 'present' | 'wrong' | 'crack' | 'break' | 'gavel' | 'recess' | 'win' | 'page';

export class FoundSound {
  private AC: AudioContext | null = null;
  private seed = 135;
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
  private noise(d: number, v: number, fc: number, delay = 0, q = 1, type: BiquadFilterType = 'bandpass') {
    const AC = this.AC!, t = AC.currentTime + delay, n = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (this.r() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = buf; fl.type = type; fl.frequency.value = fc; fl.Q.value = q; g.gain.value = v;
    s.connect(fl).connect(g).connect(AC.destination); s.start(t);
  }
  play(n: Sfx) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    try {
      switch (n) {
        case 'zip': for (let i = 0; i < 9; i++) this.noise(.025, .12, 3200 + i * 220, i * .03, 4); break;
        case 'chime': [659, 523, 784].forEach((f, i) => this.tone(f, .7, 'sine', .07, 0, i * .22)); break;
        case 'press': this.tone(440, .1, 'triangle', .07, 180); this.tone(620, .12, 'triangle', .05, 120, .1); break;
        case 'pick': this.tone(880, .06, 'sine', .06); break;
        case 'present': this.noise(.12, .15, 1400, 0, .7); this.tone(523, .18, 'triangle', .09, 260, .05); break;
        case 'wrong': this.tone(330, .22, 'sine', .09, -60); this.tone(262, .3, 'sine', .08, -40, .18); break;
        case 'crack': this.noise(.18, .3, 5200, 0, 2, 'highpass'); this.tone(1800, .08, 'square', .03, -900); break;
        case 'break': this.noise(.35, .35, 4200, 0, 1.5, 'highpass'); this.noise(.25, .2, 900, .12, 1); this.tone(200, .4, 'sine', .15, -120); break;
        case 'gavel': this.tone(140, .12, 'sine', .35, -60); this.noise(.05, .3, 700, 0, 1); this.tone(140, .12, 'sine', .3, -60, .25); this.noise(.05, .25, 700, .25, 1); break;
        case 'recess': this.noise(.5, .07, 600, 0, .5, 'lowpass'); this.tone(392, .5, 'sine', .05, -100, .3); break;
        case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .35, 'triangle', .08, 0, i * .13)); break;
        case 'page': this.noise(.12, .08, 2600, 0, .5); break;
      }
    } catch { /* sound is optional */ }
  }
}
