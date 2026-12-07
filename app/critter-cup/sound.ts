/**
 * Critter Cup: Rodent Rumble — Procedural Storybook-Anime Web Audio SFX
 * Tactile shop coins, merge evolution fanfares, clash thuds, shield blocks,
 * velvet dodges, frost snipes, steam heals, and championship victory trumpets.
 */

export class CritterCupSound {
  private ctx: AudioContext | null = null;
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

  private tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08,
    delay = 0,
  ): void {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(35, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  playBuy(): void {
    this.tone(523.3, 784, 0.09, 'triangle', 0.08, 0);
  }

  playSell(): void {
    this.tone(659.3, 440, 0.08, 'sine', 0.07, 0);
  }

  playRoll(): void {
    this.tone(360, 540, 0.06, 'triangle', 0.06, 0);
    this.tone(480, 680, 0.06, 'triangle', 0.06, 0.05);
  }

  playMerge(leveledUp: boolean): void {
    this.tone(587.3, 880, 0.1, 'triangle', 0.09, 0);
    this.tone(880, 1174.7, 0.14, 'triangle', 0.1, 0.08);
    if (leveledUp) {
      this.tone(1174.7, 1760, 0.24, 'sine', 0.11, 0.16);
    }
  }

  playSynergy(): void {
    this.tone(523.3, 659.3, 0.11, 'triangle', 0.08, 0);
    this.tone(784, 1046.5, 0.16, 'sine', 0.09, 0.08);
  }

  playSkill(): void {
    this.tone(660, 1100, 0.12, 'sine', 0.08, 0);
  }

  playProjectile(): void {
    this.tone(840, 380, 0.11, 'triangle', 0.08, 0);
  }

  playClash(): void {
    this.tone(190, 58, 0.16, 'sawtooth', 0.11, 0);
    this.tone(460, 180, 0.09, 'triangle', 0.09, 0.02);
  }

  playShieldBlock(): void {
    this.tone(920, 1480, 0.13, 'triangle', 0.09, 0);
  }

  playDodge(): void {
    this.tone(440, 980, 0.1, 'sine', 0.08, 0);
  }

  playOutcome(winner: 'player' | 'enemy' | 'draw'): void {
    if (winner === 'player') {
      this.tone(523.3, 523.3, 0.1, 'triangle', 0.09, 0);
      this.tone(659.3, 659.3, 0.1, 'triangle', 0.09, 0.09);
      this.tone(784, 1046.5, 0.28, 'triangle', 0.11, 0.18);
    } else if (winner === 'enemy') {
      this.tone(330, 262, 0.18, 'triangle', 0.08, 0);
      this.tone(262, 196, 0.28, 'triangle', 0.08, 0.16);
    } else {
      this.tone(440, 440, 0.14, 'sine', 0.07, 0);
      this.tone(493.9, 493.9, 0.18, 'sine', 0.07, 0.12);
    }
  }
}
