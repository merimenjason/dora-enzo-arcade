// Hawker Heights: short Web Audio blips. Nothing plays until the player turns sound on.
type Note = [freq: number, at: number, len?: number, vol?: number];
const NOTES = {
  sale: [[880, 0, .05, .025], [1320, .05, .07, .025]], set: [[660, 0], [880, .09], [1100, .18], [1320, .27, .2]],
  star: [[523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .39, .4]], tap: [[520, 0, .04, .03]],
  wipe: [[700, 0, .05, .03], [500, .05, .05, .03]], bad: [[220, 0, .12, .04]],
} satisfies Record<string, Note[]>;
export type Sfx = keyof typeof NOTES;

export class HawkerSound {
  private ac: AudioContext | null = null;
  play(n: Sfx) {
    try {
      const ac = this.ac ??= new AudioContext(); void ac.resume();
      for (const [f, at, len = .09, vol = .05] of NOTES[n] as Note[]) {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
        o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
      }
    } catch { /* no audio here */ }
  }
  stop() { void this.ac?.close().catch(() => {}); this.ac = null; }
}
