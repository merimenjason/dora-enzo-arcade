// Per-hit envelopes. The separate recorded score can be muted without losing combat cues.
import type { Save } from './kelong-game';
const cues: Record<string, [number, number, number, OscillatorType]> = {
  bell: [870, 590, 0.68, 'sine'],
  coin: [740, 1340, 0.25, 'sine'],
  line: [161, 610, 0.24, 'sawtooth'],
  swing: [237, 62, 0.18, 'triangle'],
  cut: [212, 49, 0.14, 'triangle'],
  chop: [192, 32, 0.27, 'sawtooth'],
  trip: [147, 34, 0.54, 'triangle'],
  wind: [295, 872, 0.19, 'sine'],
  snap: [570, 146, 0.2, 'square'],
  vault: [216, 625, 0.12, 'triangle'],
  warning: [306, 199, 0.35, 'triangle'],
  clean: [552, 926, 0.28, 'sine'],
  won: [420, 1250, 0.95, 'triangle'],
  lost: [165, 49, 1, 'triangle'],
  ouch: [137, 48, 0.23, 'square'],
  roar: [130, 41, 0.85, 'sawtooth'],
  skill: [461, 97, 0.42, 'sawtooth'],
  ui: [392, 626, 0.089, 'sine'],
};
export class KelongSound {
  private context?: AudioContext;
  private score?: HTMLAudioElement;
  constructor(private s: Save) {}
  unlock() {
    try {
      if (!this.context && window.AudioContext) this.context = new AudioContext();
      if (this.context?.state === 'suspended') void this.context.resume();
      if (!this.score) {
        this.score = new Audio('/kelong/music.mp3');
        this.score.loop = true;
        this.score.volume = 0.24;
      }
      this.refresh();
    } catch {}
  }
  refresh() {
    if (!this.score) return;
    if (this.s.music && !this.s.muted && !document.hidden) {
      if (this.score.paused) void this.score.play().catch(() => {});
    } else this.score.pause();
  }
  fx(name: string) {
    const a = this.context,
      cue = cues[name];
    if (!a || !cue || this.s.muted) return;
    const [start, end, duration, wave] = cue;
    const o = a.createOscillator(),
      amp = a.createGain(),
      n = a.currentTime;
    o.type = wave;
    o.frequency.setValueAtTime(start, n);
    o.frequency.exponentialRampToValueAtTime(end, n + duration);
    amp.gain.setValueAtTime(0.0001, n);
    amp.gain.linearRampToValueAtTime(wave === 'sawtooth' || wave === 'square' ? 0.034 : 0.12, n + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, n + duration);
    o.connect(amp);
    amp.connect(a.destination);
    o.start(n);
    o.stop(n + duration);
  }
  stop() {
    this.score?.pause();
    void this.context?.close();
  }
}
