// Takraw sound: kicks and whistles made in code with WebAudio; the crowd (`public/takraw/crowd/`, real CC0 recordings) and
// the announcer are recorded clips. Ported from the prototype unchanged; the
// noise bursts use their own little generator so sound never touches the game's dice.
import type { Sfx } from '@/lib/takraw-game';

const C = (n: string) => `/takraw/crowd/${n}.mp3`;
const CROWD = { cheer: ['cheer-0', 'cheer-1', 'cheer-2'].map(C), roar: [C('roar')], groan: ['groan-0', 'groan-1'].map(C), murmur: [C('murmur')] };
const CROWD_FILES = Object.values(CROWD).flat();

export class TakrawSound {
  private AC: AudioContext | null = null;
  private seed = 99;
  private held = false;
  /** `voices`: the announcer's clips, loaded as soon as there is sound so a line in the middle of a rally is never late */
  constructor(public on: () => boolean, private voices: string[] = []) {}
  private r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** after a click: make or wake the audio context */
  audioOn() {
    if (!this.on() || this.held) return;
    try {
      if (!this.AC) { this.AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); for (const v of [...this.voices, ...CROWD_FILES]) this.load(v); }
      if (this.AC.state !== 'running' && this.AC.state !== 'closed') this.AC.resume().catch(() => {});   // suspended, or interrupted by the browser while the tab was hidden
    } catch { this.AC = null; }
  }
  /** the pause screen: everything stops where it is, the announcer mid-word, and carries on from there on Resume */
  hold(on: boolean) { this.held = on; if (on) this.AC?.suspend().catch(() => {}); else this.audioOn(); }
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
  play(n: Sfx, q?: number) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    try {
      switch (n) {
        case 'kick': this.tone(q === 2 ? 190 : 150, .12, 'sine', .35, -70); this.noise(.05, .25, 2200); break;
        case 'spike': this.tone(120, .18, 'triangle', .45, -70); this.noise(.09, .4, 3500); break;
        case 'block': this.tone(90, .2, 'square', .18, -40); this.noise(.1, .4, 900); break;
        case 'bounce': this.tone(220, .08, 'sine', .25, -120); break;
        case 'net': this.noise(.25, .3, 600, 0, .7); break;
        case 'whiff': this.noise(.18, .15, 1400, 0, .5); break;
        case 'jump': this.tone(300, .12, 'sine', .12, 200); break;
        case 'perfect': this.tone(880, .12, 'sine', .14); this.tone(1320, .16, 'sine', .12, 0, .06); break;
        case 'cheer': if (!this.crowd(q === 2 ? CROWD.roar : CROWD.cheer, .7)) { this.noise(1.1, .22, 1100, 0, .4); this.noise(.8, .12, 2400, .15, .6); } break;
        case 'groan': if (!this.crowd(CROWD.groan, .7)) this.tone(240, .5, 'sawtooth', .05, -120); break;
        case 'whistle': this.tone(2600, .12, 'sine', .12); this.tone(2600, .3, 'sine', .12, 0, .16); break;
        case 'coin': this.tone(990, .08, 'square', .06); this.tone(1480, .14, 'square', .06, 0, .08); break;
      }
    } catch { /* audio is optional */ }
  }
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private voiceSrc: AudioBufferSourceNode | null = null;
  private ready = new Map<string, AudioBuffer>();
  private load(src: string) {
    const AC = this.AC!;
    let p = this.clips.get(src);
    if (!p) { p = fetch(src).then((r) => r.ok ? r.arrayBuffer() : Promise.reject()).then((b) => AC.decodeAudioData(b)).then((b) => { this.ready.set(src, b); return b; }).catch(() => null); this.clips.set(src, p); }
    return p;
  }
  /** one of the crowd's recorded reactions, if it has loaded (the synth stands in until then) */
  private crowd(files: string[], v: number) {
    const ok = files.filter((f) => this.ready.has(f)); if (!ok.length) return false;
    const AC = this.AC!, s = AC.createBufferSource(), g = AC.createGain();
    s.buffer = this.ready.get(ok[Math.floor(this.r() * ok.length)])!; g.gain.value = v; s.connect(g).connect(AC.destination); s.start();
    return true;
  }
  private bedSrc: { s: AudioBufferSourceNode; g: GainNode } | null = null;
  /** the murmur of the stands under a match, looped; faded in and out so it never clicks */
  bed(on: boolean) {
    const AC = this.AC; if (!AC || AC.state !== 'running') return;   // paused or asleep: the loop freezes where it is
    on = on && this.on();
    if (on && !this.bedSrc) {
      const buf = this.ready.get(CROWD.murmur[0]); if (!buf) return;
      const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = buf; s.loop = true;
      g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(.55, AC.currentTime + 1.5);
      s.connect(g).connect(AC.destination); s.start(0, this.r() * buf.duration); this.bedSrc = { s, g };
    } else if (!on && this.bedSrc) {
      const { s, g } = this.bedSrc; this.bedSrc = null;
      try { g.gain.setTargetAtTime(0, AC.currentTime, .25); s.stop(AC.currentTime + 1.2); } catch { /* closed */ }
    }
  }
  /** the announcer: a recorded clip, loaded once. A point's call cuts off the line still playing; a `low` line (mid-rally)
   *  is dropped instead if he is still talking, or if its clip is not loaded yet, since by then the moment has passed */
  say(src: string, low = false) {
    if (!this.on() || !this.AC || this.AC.state !== 'running') return;
    if (low && this.voiceSrc) return;
    const AC = this.AC, t0 = AC.currentTime;
    this.load(src).then((buf) => {
      if (!buf || this.AC !== AC || !this.on()) return;
      if (low && (this.voiceSrc || AC.currentTime - t0 > .3)) return;
      try { this.voiceSrc?.stop(); } catch { /* already ended */ }
      const s = AC.createBufferSource(), g = AC.createGain();
      s.buffer = buf; g.gain.value = .9; s.connect(g).connect(AC.destination);
      s.onended = () => { if (this.voiceSrc === s) this.voiceSrc = null; };
      s.start(); this.voiceSrc = s;
    });
  }
  dispose() { this.bedSrc = null; this.AC?.close().catch(() => {}); this.AC = null; }
}
