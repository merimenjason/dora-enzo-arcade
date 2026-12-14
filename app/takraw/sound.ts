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
  /** `voices`: core announcer clips, preloaded gently in small batches so first click never floods the network;
   *  `voiceOn`: toggles announcer & crowd audio separately from kick/whistle SFX */
  constructor(public on: () => boolean, private voices: string[] = [], public voiceOn: () => boolean = () => true) {}
  private r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** after a click: make or wake the audio context */
  audioOn() {
    if (!this.on() || this.held) return;
    try {
      if (!this.AC) {
        this.AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        this.enqueue([...CROWD_FILES, ...this.voices]);
      }
      if (this.AC.state !== 'running' && this.AC.state !== 'closed') this.AC.resume().catch(() => {});   // suspended, or interrupted by the browser while the tab was hidden
    } catch { this.AC = null; }
  }
  /** preload a match's own club & venue clips ahead of the background queue */
  preload(files: string[]) {
    for (const f of files) if (!this.voices.includes(f)) this.voices.push(f);
    if (this.AC) this.enqueue(files, true);
  }
  /** the pause screen: everything stops where it is, the announcer mid-word, and carries on from there on Resume */
  hold(on: boolean) { this.held = on; if (on) this.AC?.suspend().catch(() => {}); else this.audioOn(); }
  /** stop any active announcer line (called when sound or announcer is turned off) */
  stopVoice() { for (const v of this.voiceSrcs) { try { v.stop(); } catch { /* already ended */ } } this.voiceSrcs = []; }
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
        case 'cheer': if (this.voiceOn() && !this.crowd(q === 2 ? CROWD.roar : CROWD.cheer, .7)) { this.noise(1.1, .22, 1100, 0, .4); this.noise(.8, .12, 2400, .15, .6); } break;
        case 'groan': if (this.voiceOn() && !this.crowd(CROWD.groan, .7)) this.tone(240, .5, 'sawtooth', .05, -120); break;
        case 'whistle': this.tone(2600, .12, 'sine', .12); this.tone(2600, .3, 'sine', .12, 0, .16); break;
        case 'coin': this.tone(990, .08, 'square', .06); this.tone(1480, .14, 'square', .06, 0, .08); break;
      }
    } catch { /* audio is optional */ }
  }
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private ready = new Map<string, AudioBuffer>();
  private queue: string[] = [];
  private queued = new Set<string>();
  private inflight = 0;
  private enqueue(files: string[], front = false) {
    const add: string[] = [];
    for (const f of files) { if (this.clips.has(f) || this.queued.has(f)) continue; this.queued.add(f); add.push(f); }
    if (!add.length) return;
    if (front) this.queue.unshift(...add); else this.queue.push(...add);
    this.pump();
  }
  private pump() {
    if (!this.AC) return;
    while (this.inflight < 4 && this.queue.length) {
      const f = this.queue.shift()!;
      if (this.clips.has(f)) continue;
      this.inflight++;
      void this.load(f).finally(() => { this.inflight--; this.pump(); });
    }
  }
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
  private rainSrc: { s: AudioBufferSourceNode; g: GainNode } | null = null;
  private rainBuf: AudioBuffer | null = null;
  /** the murmur of the stands under a match (and soft rain on the void deck), looped and faded so it never clicks */
  private tension = false;
  bed(on: boolean, rain = false, matchPoint = false) {
    const AC = this.AC; if (!AC || AC.state !== 'running') return;   // paused or asleep: the loop freezes where it is
    if (matchPoint !== this.tension) {
      this.tension = matchPoint;
      const gain = this.bedSrc?.g.gain;
      gain?.cancelScheduledValues(AC.currentTime);
      gain?.setTargetAtTime(matchPoint ? .13 : .55, AC.currentTime, .2);
      if (matchPoint && this.on()) {
        [110, 165, 220, 330].forEach((hz, i) => this.tone(hz, .42, 'sine', .12, 0, i * .23));
      }
    }
    const crowdOn = on && this.on() && this.voiceOn();
    if (crowdOn && !this.bedSrc) {
      const buf = this.ready.get(CROWD.murmur[0]);
      if (buf) {
        const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = buf; s.loop = true;
        g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(matchPoint ? .13 : .55, AC.currentTime + 1.5);
        s.connect(g).connect(AC.destination); s.start(0, this.r() * buf.duration); this.bedSrc = { s, g };
      }
    } else if (!crowdOn && this.bedSrc) {
      const { s, g } = this.bedSrc; this.bedSrc = null;
      try { g.gain.setTargetAtTime(0, AC.currentTime, .25); s.stop(AC.currentTime + 1.2); } catch { /* closed */ }
    }
    const rainOn = on && rain && this.on();
    if (rainOn && !this.rainSrc) {
      if (!this.rainBuf) {
        const n = Math.floor(AC.sampleRate * 2), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < n; i++) ch[i] = this.r() * 2 - 1;
        this.rainBuf = buf;
      }
      const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
      s.buffer = this.rainBuf; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = 1800; fl.Q.value = .6;
      g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(.055, AC.currentTime + 1.2);
      s.connect(fl).connect(g).connect(AC.destination); s.start(); this.rainSrc = { s, g };
    } else if (!rainOn && this.rainSrc) {
      const { s, g } = this.rainSrc; this.rainSrc = null;
      try { g.gain.setTargetAtTime(0, AC.currentTime, .2); s.stop(AC.currentTime + 1.0); } catch { /* closed */ }
    }
  }
  /** the announcer: recorded clips, loaded once and played back to back (a score is two numbers; banter is Uncle Lim
   *  then Auntie Rosnah, after a short beat). A point's call cuts off whatever is still playing; a `low` line is dropped
   *  instead if he is still talking, or if its clips are not loaded yet, since by then the moment has passed */
  private voiceSrcs: AudioBufferSourceNode[] = [];
  say(src: string | string[], low = false) {
    const srcs = typeof src === 'string' ? [src] : src;
    if (!srcs.length || !this.on() || !this.voiceOn() || !this.AC || this.AC.state !== 'running') return;
    if (low && this.voiceSrcs.length) return;
    const AC = this.AC, t0 = AC.currentTime;
    Promise.all(srcs.map((f) => this.load(f))).then((bufs) => {
      if (bufs.some((b) => !b) || this.AC !== AC || !this.on() || !this.voiceOn()) return;
      if (low && (this.voiceSrcs.length || AC.currentTime - t0 > .3)) return;
      this.stopVoice();
      const g = AC.createGain(); g.gain.value = .9; g.connect(AC.destination);
      let t = AC.currentTime;
      bufs.forEach((buf, k) => {
        const s = AC.createBufferSource(); s.buffer = buf; s.connect(g);
        s.onended = () => { this.voiceSrcs = this.voiceSrcs.filter((x) => x !== s); };
        s.start(t); this.voiceSrcs.push(s);
        t += buf!.duration + (/-ros\.mp3$/.test(srcs[k + 1] ?? '') ? .35 : .06);   // a beat before Auntie Rosnah answers; a score's numbers run together
      });
    });
  }
  dispose() { this.bedSrc = null; this.rainSrc = null; this.rainBuf = null; this.voiceSrcs = []; this.queue = []; this.queued.clear(); this.AC?.close().catch(() => {}); this.AC = null; }
}
