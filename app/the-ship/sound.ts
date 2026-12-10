// The Ship sound: tiny sound effects made in code with WebAudio, one per engine event. The noise bursts use their own
// little generator so sound never touches the game's dice.
export class ShipSound {
  private AC: AudioContext | null = null;
  private seed = 41;
  constructor(public on: () => boolean) {}
  private r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** after a key or click: make or wake the audio context */
  audioOn() { if (!this.on()) return; try { if (!this.AC) this.AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); if (this.AC.state === 'suspended') this.AC.resume().catch(() => {}); } catch { this.AC = null; } }
  private tone(f: number, d: number, type: OscillatorType, v: number, slide = 0, delay = 0) {
    const AC = this.AC!, t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  }
  private noise(d: number, v: number, fc: number, delay = 0, q = 1) {
    const AC = this.AC!, t = AC.currentTime + delay, n = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (this.r() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = buf; fl.type = 'bandpass'; fl.frequency.value = fc; fl.Q.value = q; g.gain.value = v;
    s.connect(fl).connect(g).connect(AC.destination); s.start(t);
  }
  play(n: string) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    try {
      switch (n) {
        case 'jump': this.tone(320, 0.12, 'sine', 0.12, 220); break;
        case 'land': this.noise(0.06, 0.18, 500); break;
        case 'swing': this.noise(0.14, 0.14, 1500, 0, 0.6); break;
        case 'hit': this.tone(160, 0.1, 'square', 0.12, -60); this.noise(0.06, 0.25, 2000); break;
        case 'break': this.noise(0.3, 0.3, 900, 0, 0.6); this.tone(110, 0.25, 'sawtooth', 0.08, -50); break;
        case 'hurt': this.tone(420, 0.2, 'square', 0.1, -220); break;
        case 'ko': this.tone(380, 0.6, 'triangle', 0.14, -300); break;
        case 'pickup': this.tone(660, 0.1, 'sine', 0.14); this.tone(990, 0.12, 'sine', 0.14, 0, 0.08); this.tone(1320, 0.18, 'sine', 0.12, 0, 0.16); break;
        case 'heal': this.tone(520, 0.12, 'sine', 0.12); this.tone(780, 0.16, 'sine', 0.12, 0, 0.09); break;
        case 'save': this.tone(1760, 0.6, 'sine', 0.12); this.tone(2640, 0.4, 'sine', 0.05); break;
        case 'open': this.noise(0.5, 0.2, 300, 0, 0.5); this.tone(90, 0.4, 'sawtooth', 0.08, 30); break;
        case 'wrench': this.tone(700, 0.05, 'square', 0.08); this.tone(600, 0.05, 'square', 0.08, 0, 0.2); this.tone(700, 0.05, 'square', 0.08, 0, 0.4); break;
        case 'peel': this.noise(2.2, 0.22, 2500, 0, 0.3); this.tone(70, 2, 'sawtooth', 0.06, 40); break;
        case 'ride': this.tone(200, 0.25, 'triangle', 0.1, 120); break;
        case 'stop': this.tone(260, 0.12, 'triangle', 0.1, -80); break;
        case 'line': this.noise(0.25, 0.2, 3000, 0, 0.8); this.tone(500, 0.2, 'sine', 0.08, 500); break;
        case 'clank': this.tone(880, 0.08, 'square', 0.08); this.noise(0.08, 0.2, 3500); break;
        case 'deny': this.tone(200, 0.14, 'square', 0.08); this.tone(150, 0.16, 'square', 0.08, 0, 0.1); break;
        case 'talk': this.tone(600, 0.04, 'sine', 0.06); break;
        case 'bosshit': this.tone(130, 0.2, 'square', 0.16, -60); this.noise(0.12, 0.35, 1500); break;
        case 'bossdown': this.noise(1, 0.3, 600, 0, 0.4); this.tone(200, 1, 'sawtooth', 0.1, -160); break;
        case 'crash': this.noise(0.35, 0.4, 400, 0, 0.5); this.tone(60, 0.3, 'sine', 0.2, -20); break;
        case 'charge': this.tone(140, 0.4, 'sawtooth', 0.08, 200); break;
        case 'beam': this.tone(900, 0.8, 'sine', 0.06, -400); break;
        case 'splash': this.noise(0.35, 0.3, 1200, 0, 0.5); break;
        case 'swap': this.tone(500, 0.07, 'sine', 0.1); this.tone(750, 0.09, 'sine', 0.1, 0, 0.06); break;
        case 'fall': this.tone(700, 0.4, 'sine', 0.08, -500); break;
        case 'return': this.tone(440, 0.12, 'sine', 0.08, 220); break;
        case 'revive': this.tone(330, 0.15, 'sine', 0.1); this.tone(495, 0.2, 'sine', 0.1, 0, 0.12); break;
        case 'done': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.1, 0, i * 0.14)); break;
      }
    } catch { /* audio is optional */ }
  }
  dispose() { this.AC?.close().catch(() => {}); this.AC = null; }
}
