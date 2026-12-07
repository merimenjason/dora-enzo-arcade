/**
 * Andes Wings — Generative Web Audio Alpine Soundscape
 * Speed-coupled bandpass wind rush, rising pentatonic harp chimes for Sky Rings & Rosehips,
 * Whisker Graze shimmer chord, Thermal updraft swell, Barrel Roll whoosh, & Summit fanfare.
 */

import type { FlightEvent } from '@/lib/andes-wings-game';

const PENTATONIC = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5,
];

export class AndesWingsSound {
  private ctx: AudioContext | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.setupWindBed(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private setupWindBed(ctx: AudioContext): void {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.windFilter = filter;
    this.windGain = gain;
  }

  updateWind(
    speed: number,
    active: boolean,
    inThermal: boolean,
    grazing: boolean,
  ): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.windGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const norm = Math.max(0, Math.min(1, (speed - 18) / 55));
    const targetFreq =
      260 + norm * 780 + (inThermal ? 240 : 0) + (grazing ? 320 : 0);
    const targetVol = 0.015 + norm * 0.045 + (grazing ? 0.025 : 0);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.windGain.gain.setTargetAtTime(targetVol, now, 0.08);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    freqEnd?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        t0 + dur,
      );
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playUiTick(): void {
    this.tone(660, 0.07, 'triangle', 0.06, 0, 820);
  }

  playEvents(events: FlightEvent[]): void {
    if (this.muted || events.length === 0) return;
    for (const ev of events) {
      switch (ev.k) {
        case 'ring': {
          const base = PENTATONIC[ev.combo % PENTATONIC.length];
          this.tone(base, 0.28, 'triangle', 0.12, 0);
          this.tone(base * 1.25, 0.32, 'sine', 0.1, 0.055);
          this.tone(base * 1.5, 0.42, 'triangle', 0.09, 0.11);
          break;
        }
        case 'rosehip': {
          const f = PENTATONIC[ev.total % PENTATONIC.length] * 1.5;
          this.tone(f, 0.16, 'sine', 0.075, 0, f * 1.12);
          break;
        }
        case 'graze': {
          const f = 440 + ev.multiplier * 110;
          this.tone(f, 0.22, 'sine', 0.085, 0, f * 1.2);
          this.tone(f * 1.5, 0.25, 'triangle', 0.06, 0.04);
          break;
        }
        case 'thermal-enter': {
          this.tone(240, 0.48, 'sine', 0.09, 0, 560);
          this.tone(360, 0.42, 'triangle', 0.06, 0.06, 720);
          break;
        }
        case 'boost-start': {
          this.tone(190, 0.26, 'sawtooth', 0.05, 0, 440);
          this.tone(523.25, 0.22, 'triangle', 0.08, 0.03, 784);
          break;
        }
        case 'barrel-roll': {
          this.tone(340, 0.24, 'triangle', 0.08, 0, 680);
          this.tone(680, 0.24, 'sine', 0.07, 0.12, 520);
          break;
        }
        case 'pilot-swap': {
          const f1 = ev.pilot === 'dora' ? 587 : 440;
          const f2 = ev.pilot === 'dora' ? 880 : 660;
          this.tone(f1, 0.12, 'triangle', 0.09, 0);
          this.tone(f2, 0.18, 'triangle', 0.09, 0.07);
          break;
        }
        case 'dust-poof': {
          this.tone(280, 0.22, 'sine', 0.09, 0, 140);
          this.tone(420, 0.18, 'triangle', 0.07, 0.1, 620);
          break;
        }
        case 'landed': {
          const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
          chord.forEach((f, idx) => {
            this.tone(f, 0.65, 'triangle', 0.11, idx * 0.075);
          });
          break;
        }
      }
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
