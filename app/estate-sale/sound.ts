// Music is optional. The mechanical clunks still work with a missing media file.
export type Cue = 'switch' | 'gavel' | 'repair' | 'sale' | 'ward' | 'curtain' | 'alert';
export class EstateSound {
  private context?: AudioContext;
  private track?: HTMLAudioElement;
  private unavailable = false;
  effects = true;
  music = true;
  start() {
    try {
      if (this.effects) {
        this.context ??= new AudioContext();
        if (this.context.state === 'suspended') void this.context.resume();
      }
      if (!this.music || this.unavailable) return;
      if (!this.track) {
        this.track = new Audio('/estate-sale/music.mp3');
        this.track.loop = true;
        this.track.volume = 0.26;
        this.track.onerror = () => {
          this.unavailable = true;
        };
      }
      if (this.track.paused) void this.track.play().catch(() => {});
    } catch {}
  }
  pause() {
    this.track?.pause();
  }
  stop() {
    this.pause();
    void this.context?.close();
  }
  play(cue: Cue) {
    this.start();
    const c = this.context;
    if (!c || !this.effects) return;
    function ring(
      pitch: number,
      to: number,
      duration: number,
      volume: number,
      delay = 0,
      wave: OscillatorType = 'sine',
    ) {
      if (!c) return;
      const o = c.createOscillator(),
        g = c.createGain(),
        at = c.currentTime + delay;
      o.type = wave;
      o.frequency.setValueAtTime(pitch, at);
      o.frequency.exponentialRampToValueAtTime(to, at + duration);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(volume, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      o.connect(g);
      g.connect(c.destination);
      o.start(at);
      o.stop(at + duration);
    }
    if (cue === 'gavel' || cue === 'switch') {
      ring(280, 80, 0.13, 0.15, 0, 'triangle');
      if (cue === 'gavel') ring(128, 50, 0.3, 0.17, 0.023);
    } else if (cue === 'repair') {
      for (let k = 0; k < 3; k++) ring(1720 + k * 400, 1200, 0.13, 0.07, k * 0.1, 'triangle');
    } else if (cue === 'sale') {
      ring(2060, 2025, 0.42, 0.048);
      ring(3110, 3070, 0.55, 0.021);
      ring(105, 55, 0.33, 0.11, 0.06, 'triangle');
    } else if (cue === 'curtain') {
      for (let k = 0; k < 8; k++) ring(80 + 25 * k, 70, 0.12, 0.06, k * 0.04, 'triangle');
    } else if (cue === 'ward') {
      ring(540, 78, 0.85, 0.08);
      ring(542, 78, 0.82, 0.07, 0.03);
    } else ring(132, 66, 0.34, 0.11, 0, 'sawtooth');
  }
}
