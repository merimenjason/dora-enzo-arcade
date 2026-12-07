/**
 * Velvet Drift — Procedural Touge Web Audio Engine Synth & Drift SFX.
 * Continuous RPM-coupled twin-oscillator Kei-Turbo engine hum, bandpass-filtered
 * tire drift hiss, blue-flame Nitro Surge jet whoosh, guardrail sparks,
 * Apex Clip chimes, countdown beeps, checkpoint splits, and finish fanfares.
 */

import type { DriftEvent, VelvetDriftState } from '@/lib/velvet-drift-game';

export class VelvetDriftSound {
  private ctx: AudioContext | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private nitroNoise: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  private continuousStarted = false;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureContinuous(): void {
    const c = this.ensure();
    if (!c || this.continuousStarted) return;
    this.continuousStarted = true;

    // 1. RPM-coupled Kei-Turbo Engine (sawtooth + sub triangle through warm lowpass)
    const oscA = c.createOscillator();
    const oscB = c.createOscillator();
    const eFilter = c.createBiquadFilter();
    const eGain = c.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.value = 68;
    oscB.frequency.value = 34;

    eFilter.type = 'lowpass';
    eFilter.frequency.value = 320;
    eFilter.Q.value = 2.4;

    eGain.gain.value = 0.0001;

    oscA.connect(eFilter);
    oscB.connect(eFilter);
    eFilter.connect(eGain).connect(c.destination);
    oscA.start();
    oscB.start();

    this.engineOscA = oscA;
    this.engineOscB = oscB;
    this.engineFilter = eFilter;
    this.engineGain = eGain;

    // Shared 2-second looping white noise buffer for tire drift hiss & nitro whoosh
    const sampleRate = c.sampleRate;
    const bufLen = sampleRate * 2;
    const noiseBuf = c.createBuffer(1, bufLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 2. Tire Drift Hiss (bandpass noise)
    const dNoise = c.createBufferSource();
    dNoise.buffer = noiseBuf;
    dNoise.loop = true;
    const dFilter = c.createBiquadFilter();
    dFilter.type = 'bandpass';
    dFilter.frequency.value = 1850;
    dFilter.Q.value = 2.8;
    const dGain = c.createGain();
    dGain.gain.value = 0.0001;
    dNoise.connect(dFilter).connect(dGain).connect(c.destination);
    dNoise.start();

    this.driftNoise = dNoise;
    this.driftFilter = dFilter;
    this.driftGain = dGain;

    // 3. Nitro Surge Whoosh (sweeping bandpass jet roar)
    const nNoise = c.createBufferSource();
    nNoise.buffer = noiseBuf;
    nNoise.loop = true;
    const nFilter = c.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 680;
    nFilter.Q.value = 1.4;
    const nGain = c.createGain();
    nGain.gain.value = 0.0001;
    nNoise.connect(nFilter).connect(nGain).connect(c.destination);
    nNoise.start();

    this.nitroNoise = nNoise;
    this.nitroFilter = nFilter;
    this.nitroGain = nGain;
  }

  /** Call once per frame during active gameplay to modulate engine, tire screech, and nitro. */
  updateContinuous(state: VelvetDriftState): void {
    if (this.muted || !this.ctx || !this.continuousStarted) {
      if (this.muted && this.ctx && this.continuousStarted) {
        const now = this.ctx.currentTime;
        this.engineGain?.gain.setTargetAtTime(0.0001, now, 0.04);
        this.driftGain?.gain.setTargetAtTime(0.0001, now, 0.04);
        this.nitroGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      }
      return;
    }

    const now = this.ctx.currentTime;
    const active = state.phase === 'racing' || state.phase === 'countdown';

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      this.driftGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.nitroGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    // RPM-coupled pitch + harmonic shimmer
    const baseFreq =
      58 +
      state.rpm * 155 +
      (state.gear - 1) * 14 +
      (state.nitroActive ? 28 : 0);
    this.engineOscA?.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this.engineOscB?.frequency.setTargetAtTime(baseFreq * 0.502, now, 0.035);
    this.engineFilter?.frequency.setTargetAtTime(
      260 + state.rpm * 1150 + (state.nitroActive ? 550 : 0),
      now,
      0.04,
    );
    const engVol =
      state.phase === 'countdown' ? 0.028 : 0.038 + state.rpm * 0.022;
    this.engineGain?.gain.setTargetAtTime(engVol, now, 0.04);

    // Tire drift hiss
    const driftStrength =
      state.phase === 'racing' && state.isDrifting && state.speed > 14
        ? Math.min(1, Math.abs(state.driftAngle) / 0.52)
        : 0;
    this.driftFilter?.frequency.setTargetAtTime(
      1450 + driftStrength * 1100 + (state.apexClipActive ? 500 : 0),
      now,
      0.04,
    );
    this.driftGain?.gain.setTargetAtTime(
      driftStrength > 0.05 ? 0.015 + driftStrength * 0.048 : 0.0001,
      now,
      0.04,
    );

    // Nitro jet whoosh
    this.nitroFilter?.frequency.setTargetAtTime(
      state.nitroActive ? 920 + state.rpm * 450 : 500,
      now,
      0.06,
    );
    this.nitroGain?.gain.setTargetAtTime(
      state.nitroActive ? 0.065 : 0.0001,
      now,
      0.05,
    );
  }

  unlock(): void {
    this.ensureContinuous();
  }

  private tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.09,
    delay = 0,
  ): void {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  playGaragePurchase(): void {
    this.tone(523.3, 784, 0.09, 'triangle', 0.09, 0);
    this.tone(784, 1046.5, 0.14, 'sine', 0.1, 0.07);
  }

  playUiClick(): void {
    this.tone(620, 880, 0.05, 'triangle', 0.06, 0);
  }

  playEvents(events: DriftEvent[]): void {
    if (this.muted || events.length === 0) return;
    this.ensureContinuous();
    for (const ev of events) {
      switch (ev.k) {
        case 'countdown':
          if (ev.value === 'GO') {
            this.tone(880, 1318.5, 0.28, 'sawtooth', 0.1, 0);
            this.tone(1318.5, 1760, 0.24, 'triangle', 0.08, 0.04);
          } else {
            this.tone(440, 440, 0.14, 'triangle', 0.09, 0);
          }
          break;
        case 'checkpoint':
          this.tone(587.3, 880, 0.1, 'triangle', 0.085, 0);
          this.tone(880, 1174.7, 0.16, 'sine', 0.085, 0.08);
          break;
        case 'apex':
          this.tone(987.8, 1480, 0.11, 'sine', 0.095, 0);
          this.tone(1480, 1975.5, 0.15, 'triangle', 0.08, 0.05);
          break;
        case 'combo-up':
          this.tone(
            480 + ev.combo * 90,
            720 + ev.combo * 110,
            0.12,
            'triangle',
            0.08,
            0,
          );
          break;
        case 'nitro-start':
          this.tone(220, 920, 0.24, 'sawtooth', 0.095, 0);
          this.tone(440, 1320, 0.22, 'sine', 0.075, 0.04);
          break;
        case 'wall-hit':
          this.tone(190, 62, 0.18, 'sawtooth', 0.08 + ev.intensity * 0.05, 0);
          this.tone(1100, 420, 0.1, 'square', 0.045, 0.01);
          break;
        case 'finish':
          this.tone(523.3, 523.3, 0.11, 'triangle', 0.1, 0);
          this.tone(659.3, 659.3, 0.11, 'triangle', 0.1, 0.1);
          this.tone(784.0, 784.0, 0.12, 'triangle', 0.1, 0.2);
          this.tone(1046.5, 1318.5, 0.36, 'sine', 0.12, 0.31);
          break;
      }
    }
  }

  dispose(): void {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      this.driftNoise?.stop();
      this.nitroNoise?.stop();
    } catch {
      // ignore if already stopped
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.continuousStarted = false;
  }
}
