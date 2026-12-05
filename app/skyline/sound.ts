// Skyline Guardians sounds, all made with WebAudio: a fan-pack hum that rises with speed, a chime per ring that climbs the
// scale, a zap per blast, a deep thrum while a beam charges, buzzing drones and the crane-mech's clanks and warning horn.
// Marina Bay Lights (the night sky): a night ambience (crickets over a low city hush), each firework's boom and crackle,
// the crowd cheering the saved barges and the finale, and a camera shutter for the photo.
// The chapters: Kaki's delivery-app ding (a plain line gets a soft tick), a rising sparkle when a power is lent, a double
// beep when a meter turns red, and the MRT (the door chime on a station, the doors' beeps and a 3 s whoosh, the chime again
// on arriving). Silent until the first key or click; M mutes.
import { type Ev } from '@/lib/skyline-game';
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
export class SkylineSound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private noise: AudioBuffer | null = null; private hum: OscillatorNode | null = null; private humG: GainNode | null = null;
  constructor(private muted: boolean) {}
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); this.out = c.createGain(); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 0.45;
      const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.hum = c.createOscillator(); this.hum.type = 'sawtooth'; this.hum.frequency.value = 70; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
      this.humG = c.createGain(); this.humG.gain.value = 0; this.hum.connect(f); f.connect(this.humG); this.humG.connect(this.out); this.hum.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  private amb: { src: AudioBufferSourceNode; osc: OscillatorNode; lfo: OscillatorNode; g: GainNode } | null = null;
  /** the night's ambience: a low hush of the city and the bay (filtered noise) and crickets (a high tone pulsed in chirps) */
  night(on: boolean) {
    const c = this.ctx, o = this.out; if (!c || !o || !this.noise || on === !!this.amb) return;
    if (!on) { const a = this.amb!; this.amb = null; a.g.gain.setTargetAtTime(0, c.currentTime, 0.3); setTimeout(() => { try { a.src.stop(); a.osc.stop(); a.lfo.stop(); } catch { /* stopped */ } }, 1500); return; }
    const g = c.createGain(); g.gain.value = 0; g.connect(o); g.gain.setTargetAtTime(1, c.currentTime, 0.8);
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const hg = c.createGain(); hg.gain.value = 0.05; src.connect(lp); lp.connect(hg); hg.connect(g); src.start();
    const osc = c.createOscillator(); osc.frequency.value = 4400; const cg = c.createGain(); cg.gain.value = 0; const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 14; const lg = c.createGain(); lg.gain.value = 0.006;
    lfo.connect(lg); lg.connect(cg.gain); osc.connect(cg); cg.connect(g); osc.start(); lfo.start();
    this.amb = { src, osc, lfo, g };
  }
  /** the crowd on the promenade: a swell of voices (noise through a voice band, wobbling) */
  private cheer(dur: number, vol: number, at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at;
    for (const f of [700, 1200, 2100]) {
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), w = c.createOscillator(), wg = c.createGain(); s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.4;
      w.frequency.value = 5 + f / 600; wg.gain.value = vol * 0.25; w.connect(wg); wg.connect(g.gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(bp); bp.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.05); w.start(t); w.stop(t + dur + 0.05);
    }
  }
  setMuted(m: boolean) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.45; }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); } dispose() { void this.ctx?.close(); this.ctx = null; }
  /** the fan pack: quiet on a pad, a hum in the air, louder and higher with boost */
  fan(air: boolean, speed: number) { if (!this.ctx || !this.hum || !this.humG) return; const t = this.ctx.currentTime; this.humG.gain.setTargetAtTime(air ? 0.04 + speed * 0.05 : 0, t, 0.08); this.hum.frequency.setTargetAtTime(70 + speed * 60, t, 0.1); }
  private tone(f: number, dur: number, type: OscillatorType, vol: number, to?: number, at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o) return; const t = c.currentTime + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02);
  }
  private hiss(dur: number, f: number, vol: number, at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = 'bandpass'; fl.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02);
  }
  /** a train's run: filtered noise swelling and falling over `dur` seconds, its pitch rising then settling */
  private whoosh(dur: number, vol: number, at = 0) {
    const c = this.ctx, o = this.out; if (!c || !o || !this.noise) return; const t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = 'lowpass'; fl.Q.value = 2;
    fl.frequency.setValueAtTime(200, t); fl.frequency.exponentialRampToValueAtTime(1400, t + dur * 0.45); fl.frequency.exponentialRampToValueAtTime(300, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.05);
  }
  /** the MRT's door chime: three bright notes */
  private chime() { [784, 988, 1319].forEach((f, k) => this.tone(f, 0.45, 'sine', 0.12, undefined, k * 0.16)); }
  /** the meters already red, so the warning beeps once as each turns, not every tick */
  private red = new Set<string>();
  private note(n: number) { return 523 * 2 ** (SCALE[Math.min(n, SCALE.length - 1)] / 12); }
  event(e: Ev) {
    switch (e.k) {
      case 'ring': this.tone(this.note(e.n), 0.4, 'triangle', 0.22); this.tone(this.note(e.n + 2), 0.4, 'sine', 0.12, undefined, 0.06); break;
      case 'takeoff': this.hiss(0.4, 900, 0.25); this.tone(200, 0.3, 'sine', 0.15, 420); break;
      case 'land': this.tone(120, 0.18, 'sine', 0.35, 60); this.hiss(0.2, 500, 0.2); break;
      case 'bump': this.tone(140, 0.08, 'square', 0.08, 90); break;
      case 'blast': this.tone(1300, 0.16, 'square', 0.07, 400); this.hiss(0.12, 3000, 0.12); break;
      case 'miss': this.tone(520, 0.1, 'triangle', 0.06, 340); break; // a soft low tick: the blast ended on nothing
      case 'charged': this.tone(300, 0.3, 'sawtooth', 0.08, 900); break;
      case 'beam': this.tone(160, 0.5, 'sawtooth', 0.16, 60); this.hiss(0.5, 1800, 0.3); break;
      case 'hit': if (e.kill) { this.hiss(0.4, 700, 0.4); this.tone(220, 0.3, 'square', 0.12, 50); } else this.tone(e.boss ? 260 : 900, 0.12, 'square', 0.1, e.boss ? 180 : 600); break;
      // the drone storm: a blast glancing off a charged shell, a bolt bounced home, a shell shattering
      case 'deflect': this.tone(2400, 0.06, 'triangle', 0.06, 1900); break;
      case 'bounce': this.tone(500, 0.2, 'sine', 0.14, 1400); break;
      case 'shellbreak': this.hiss(0.35, 2500, 0.3); for (let k = 0; k < 3; k++) this.tone(1600 - k * 300, 0.12, 'triangle', 0.1, undefined, k * 0.05); break;
      case 'armor': this.tone(1800, 0.08, 'triangle', 0.1, 1500); this.tone(2200, 0.08, 'triangle', 0.06, undefined, 0.04); break;
      case 'drone': for (let k = 0; k < 3; k++) this.tone(600, 0.15, 'sawtooth', 0.04, 640, k * 0.1); break;
      case 'stolen': for (let k = 0; k < 3; k++) this.tone(700 - k * 120, 0.14, 'square', 0.08, undefined, k * 0.1); break;
      case 'slip': for (let k = 0; k < 2; k++) this.tone(900, 0.12, 'triangle', 0.12, 700, k * 0.18); break;
      case 'catch': case 'deliver': for (let k = 0; k < 4; k++) this.tone(this.note(k * 2), 0.25, 'triangle', 0.14, undefined, k * 0.07); break;
      case 'splash': this.hiss(0.6, 400, 0.4); break;
      case 'hurt': this.tone(300, 0.3, 'square', 0.2, 80); this.hiss(0.3, 600, 0.3); break;
      case 'ko': for (let k = 0; k < 4; k++) this.tone(400 - k * 70, 0.22, 'triangle', 0.16, undefined, k * 0.14); break;
      case 'switch': this.tone(700, 0.12, 'sine', 0.14, 1100); this.tone(1100, 0.15, 'sine', 0.1, 1500, 0.08); break;
      case 'stage': for (let k = 0; k < 3; k++) this.tone(this.note(k * 2), 0.3, 'triangle', 0.14, undefined, k * 0.1); break;
      case 'clear': for (let k = 0; k < 5; k++) this.tone(this.note(k + 2), 0.35, 'triangle', 0.15, undefined, k * 0.09); break;
      case 'windup': if (e.a === 'launch') this.tone(500, 0.6, 'sawtooth', 0.08, 900); else for (let k = 0; k < 3; k++) this.tone(440, 0.25, 'square', 0.1, 330, k * 0.35); break;
      case 'strike': if (e.a === 'slam') { this.tone(70, 0.6, 'sine', 0.5, 35); this.hiss(0.7, 300, 0.5); } else if (e.a === 'sweep') this.hiss(0.6, 1200, 0.4); break;
      case 'phase': this.tone(90, 0.8, 'sawtooth', 0.25, 45); break;
      case 'win': for (let k = 0; k < 6; k++) this.tone(this.note(k + 1), 0.5, 'triangle', 0.16, undefined, k * 0.12); break;
      // Free Flight: a two-note call for an event, a bright chime per token and hoop (climbing the scale), a soft ping when a token is near
      case 'call': this.tone(660, 0.18, 'triangle', 0.14); this.tone(990, 0.25, 'triangle', 0.12, undefined, 0.14); break;
      case 'done': case 'finish': for (let k = 0; k < 5; k++) this.tone(this.note(k + 2), 0.35, 'triangle', 0.14, undefined, k * 0.08); break;
      case 'missed': case 'escaped': case 'quit': this.tone(440, 0.25, 'triangle', 0.1, 330); break;
      case 'pickup': this.tone(this.note(3), 0.2, 'triangle', 0.14); this.tone(this.note(5), 0.25, 'triangle', 0.1, undefined, 0.08); break;
      case 'token': this.tone(this.note(5), 0.18, 'sine', 0.16); this.tone(this.note(7), 0.3, 'sine', 0.12, undefined, 0.07); break;
      case 'near': this.tone(1760, 0.12, 'sine', 0.035); break;
      case 'hoop': this.tone(this.note(e.n), 0.35, 'triangle', 0.2); break;
      case 'course': this.tone(this.note(0), 0.2, 'square', 0.08); this.tone(this.note(4), 0.3, 'square', 0.08, undefined, 0.12); break;
      case 'roof': case 'unlock': for (let k = 0; k < 3; k++) this.tone(this.note(k * 2 + 1), 0.25, 'sine', 0.13, undefined, k * 0.08); break;
      case 'respawn': this.tone(300, 0.4, 'sine', 0.12, 600); break;
      // the night show: a shell's whistle, then the boom (bigger for a bigger burst) and its crackle, as the sprites bloom
      case 'burst': { const big = Math.min(1, e.size / 30); this.tone(1800, 0.5, 'sine', 0.025, 900); this.tone(70 + 30 * (1 - big), 0.9, 'sine', 0.25 + big * 0.3, 32, 0.55); this.hiss(0.5, 380, 0.25 + big * 0.25, 0.55);
        for (let k = 0; k < 6; k++) this.hiss(0.05, 4200 + k * 300, 0.08, 0.8 + k * 0.09 + (k % 2) * 0.03); break; }
      case 'show': if (e.phase === 'call') { for (let k = 0; k < 4; k++) this.tone(this.note([0, 2, 4, 7][k]), 0.3, 'triangle', 0.14, undefined, k * 0.12); this.cheer(1.8, 0.05, 0.3); }
        else if (e.phase === 'barges') { for (let k = 0; k < 3; k++) this.tone(620, 0.14, 'square', 0.07, 560, k * 0.16); }
        else if (e.phase === 'trail') this.cheer(2.2, 0.08);
        else if (e.phase === 'finale') { this.cheer(4, 0.11); this.tone(this.note(0), 0.6, 'triangle', 0.1); this.tone(this.note(4), 0.6, 'triangle', 0.08, undefined, 0.1); }
        else if (e.phase === 'photo') { this.hiss(0.04, 3000, 0.4); this.hiss(0.06, 1800, 0.3, 0.09); this.cheer(3, 0.12); }
        break;
      case 'barge': if (e.saved) { for (let k = 0; k < 3; k++) this.tone(this.note(k * 2 + 2), 0.25, 'triangle', 0.14, undefined, k * 0.07); this.cheer(1.4, 0.06); } else for (let k = 0; k < 3; k++) this.tone(400 - k * 70, 0.25, 'square', 0.08, undefined, k * 0.12); break;
      case 'showdone': for (let k = 0; k < 6; k++) this.tone(this.note(k + 1), 0.5, 'triangle', 0.14, undefined, k * 0.1); break;
      // the chapters: Kaki's ding, a plain toast's tick, a power lent, a meter turning red
      case 'toast': if (e.from === 'kaki') { this.tone(1319, 0.14, 'sine', 0.13); this.tone(1760, 0.3, 'sine', 0.11, undefined, 0.11); } else this.tone(880, 0.1, 'triangle', 0.07); break;
      case 'lend': for (let k = 0; k < 5; k++) this.tone(this.note(k + 1), 0.3, 'sine', 0.12, undefined, k * 0.07); this.hiss(0.5, 5000, 0.08, 0.3); break;
      case 'meter': if (e.v === null || !e.warn) this.red.delete(e.id); else if (!this.red.has(e.id)) { this.red.add(e.id); for (let k = 0; k < 2; k++) this.tone(740, 0.12, 'square', 0.07, 620, k * 0.16); } break;
      // the MRT: the door chime on a station, the doors closing and the train's run, the chime and doors again on arriving
      case 'ride': if (e.phase === 'open') this.chime(); else if (e.phase === 'go') { for (let k = 0; k < 4; k++) this.tone(1046, 0.08, 'square', 0.05, undefined, k * 0.14); this.whoosh(3, 0.22, 0.4); } else if (e.phase === 'arrive') { this.chime(); this.hiss(0.5, 700, 0.15, 0.2); } break;
      case 'fail': for (let k = 0; k < 3; k++) this.tone(330 - k * 60, 0.4, 'triangle', 0.16, undefined, k * 0.2); break;
    }
  }
}
