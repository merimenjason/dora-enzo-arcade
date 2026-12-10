// Haw Par Afterhours sound: knocks on painted cement, brush dabs, temple bells and gongs, made in code with WebAudio.
// Noise bursts use their own little generator so sound never touches the game's dice.
import type { Sfx } from '@/lib/haw-par-game';

export class HawParSound {
  private AC: AudioContext | null = null;
  private seed = 77;
  constructor(public on: () => boolean) {}
  private r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** after a click or key: make or wake the audio context */
  audioOn() { if (!this.on()) return; try { if (!this.AC) this.AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); if (this.AC.state === 'suspended') this.AC.resume().catch(() => {}); } catch { this.AC = null; } }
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
  private bell(f: number, v: number, delay = 0) { this.tone(f, 1.2, 'sine', v, 0, delay); this.tone(f * 2.76, .6, 'sine', v * .35, 0, delay); }
  play(n: Sfx) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    try {
      switch (n) {
        case 'jump': this.tone(330, .1, 'sine', .1, 160); break;
        case 'double': this.tone(520, .14, 'sine', .1, 260); this.noise(.12, .08, 2600, 0, .6); break;
        case 'land': this.noise(.07, .18, 500); break;
        case 'step': this.noise(.03, .05, 900); break;
        case 'knock': this.tone(170, .09, 'square', .14, -60); this.noise(.08, .35, 1800); break;
        case 'whiff': this.noise(.14, .1, 1500, 0, .5); break;
        case 'paint': this.noise(.16, .14, 700, 0, .6); break;
        case 'freeze': this.noise(.12, .12, 600); this.tone(392, .3, 'triangle', .1, 0, .08); break;
        case 'hurt': this.tone(260, .22, 'sawtooth', .08, -140); break;
        case 'pit': this.tone(300, .5, 'triangle', .1, -220); break;
        case 'ko': this.tone(220, .7, 'triangle', .12, -150); this.tone(165, .8, 'triangle', .08, -100, .2); break;
        case 'shrine': this.bell(784, .09); break;
        case 'gate': this.tone(110, .5, 'sawtooth', .06, -30); this.noise(.4, .12, 300); break;
        case 'ability': this.bell(523, .1); this.bell(659, .08, .18); this.bell(784, .08, .36); break;
        case 'keep': this.bell(1046, .07); this.bell(1318, .06, .12); break;
        case 'door': this.noise(.5, .12, 1200, 0, .4); this.tone(440, .4, 'sine', .06, 220); break;
        case 'swap': this.tone(600, .06, 'sine', .07); this.tone(800, .06, 'sine', .07, 0, .06); break;
        case 'pounce': this.tone(140, .2, 'sawtooth', .08, 120); this.noise(.15, .12, 900); break;
        case 'vault': this.tone(260, .22, 'triangle', .1, 400); break;
        case 'judge': this.tone(98, .9, 'sine', .22, -20); this.noise(.5, .18, 220); break;
        case 'seal': this.noise(.1, .1, 2200); break;
        case 'wake': this.noise(.18, .2, 400, 0, .8); this.tone(120, .2, 'square', .05, -40); break;
      }
    } catch { /* audio is optional */ }
  }
  dispose() { this.AC?.close().catch(() => {}); this.AC = null; }
}
