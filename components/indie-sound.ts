// Independent per-cabinet controls. Effects are single, short interface or action sounds.
export class ArcadeSound {
  track?: HTMLAudioElement;
  ctx?: AudioContext;
  muted = false;
  constructor(
    public path: string,
    public gain = 0.35,
  ) {}
  play() {
    if (this.muted) return;
    if (!this.track) {
      this.track = new Audio(this.path);
      this.track.loop = true;
      this.track.volume = this.gain;
    }
    void this.track.play().catch(() => {});
  }
  mute(muted: boolean) {
    this.muted = muted;
    if (muted) this.track?.pause();
    else this.play();
  }
  effect(hz: number, to: number, seconds = 0.12, type: OscillatorType = 'sine') {
    if (this.muted || !window.AudioContext) return;
    try {
      const ctx = (this.ctx ??= new AudioContext());
      if (ctx.state === 'suspended') void ctx.resume();
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        now = ctx.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(hz, now);
      o.frequency.exponentialRampToValueAtTime(to, now + seconds);
      g.gain.setValueAtTime(0.065, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(now + seconds);
    } catch {}
  }
  dispose() {
    this.track?.pause();
    void this.ctx?.close();
  }
}
