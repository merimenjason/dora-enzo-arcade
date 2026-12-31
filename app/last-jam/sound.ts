import type { EventKind } from '@/lib/last-jam-game';
export class Broadcast {
  private audio?: AudioContext;
  private theme?: HTMLAudioElement;
  private noise?: AudioBuffer;
  music = true;
  effects = true;
  private volume = 0.22;
  open() {
    if (typeof window === 'undefined') return;
    if (this.effects && window.AudioContext)
      try {
        if (!this.audio) this.audio = new AudioContext();
        if (this.audio.state === 'suspended') void this.audio.resume();
      } catch {}
    if (!this.theme) {
      this.theme = new Audio('/last-jam/music.mp3');
      this.theme.loop = true;
      this.theme.volume = this.volume;
      this.theme.addEventListener('error', () => {
        this.theme?.pause();
      });
    }
    if (!this.music) this.theme.pause();
    else if (this.theme.paused) void this.theme.play().catch(() => {});
  }
  duck(on: boolean) {
    this.volume = on ? 0.075 : 0.22;
    if (this.theme) this.theme.volume = this.volume;
  }
  suspend() {
    this.theme?.pause();
    if (this.audio) void this.audio.suspend().catch(() => {});
  }
  close() {
    this.theme?.pause();
    this.theme = undefined;
    void this.audio?.close();
    this.audio = undefined;
    this.noise = undefined;
  }
  private tone(
    hz: number,
    to: number,
    duration: number,
    gain: number,
    delay = 0,
    type: OscillatorType = 'triangle',
  ) {
    const a = this.audio;
    if (!a || !this.effects) return;
    const time = a.currentTime + delay;
    const source = a.createOscillator(),
      v = a.createGain();
    source.type = type;
    source.frequency.setValueAtTime(hz, time);
    source.frequency.exponentialRampToValueAtTime(to, time + duration);
    v.gain.setValueAtTime(0.0001, time);
    v.gain.linearRampToValueAtTime(gain, time + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(v);
    v.connect(a.destination);
    source.start(time);
    source.stop(time + duration + 0.02);
  }
  private rush(duration: number, volume: number, low: number, high: number) {
    const a = this.audio;
    if (!a || !this.effects) return;
    if (!this.noise) {
      const b = (this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate));
      const raw = b.getChannelData(0);
      for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource(),
      v = a.createGain(),
      f = a.createBiquadFilter(),
      now = a.currentTime;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(low, now);
    f.frequency.exponentialRampToValueAtTime(high, now + duration);
    s.buffer = this.noise;
    v.gain.setValueAtTime(0.001, now);
    v.gain.linearRampToValueAtTime(volume, now + duration * 0.17);
    v.gain.exponentialRampToValueAtTime(0.001, now + duration);
    s.connect(f);
    f.connect(v);
    v.connect(a.destination);
    s.start();
    s.stop(now + duration);
  }
  fx(kind: EventKind | 'nav' | 'ready' | 'wheel') {
    if (kind === 'wheel') this.rush(0.16, 0.045, 900, 3100);
    if (kind === 'nav') this.tone(710, 980, 0.08, 0.048);
    if (kind === 'hit' || kind === 'check') {
      this.rush(0.25, 0.28, 1550, 170);
      this.tone(214, 36, 0.36, 0.23);
      if (kind === 'check') this.tone(660, 930, 0.13, 0.086, 0.15);
    }
    if (kind === 'cut' || kind === 'whip' || kind === 'pass') {
      this.rush(0.47, 0.18, 390, 4300);
      this.tone(390, 990, 0.23, 0.068);
    }
    if (kind === 'point' || kind === 'stop' || kind === 'cut') {
      this.tone(780, 1040, 0.21, 0.07);
      this.tone(1460, 1750, 0.18, 0.032, 0.085);
      this.rush(1.3, 0.12, 920, 1470);
    }
    if (kind === 'ready' || kind === 'buzzer') {
      this.tone(1470, 1398, 0.47, 0.048, 0, 'sine');
      this.tone(1720, 1820, 0.47, 0.048, 0.06, 'sine');
    }
    if (kind === 'fail' || kind === 'warning') this.tone(214, 120, 0.22, 0.089);
  }
}
