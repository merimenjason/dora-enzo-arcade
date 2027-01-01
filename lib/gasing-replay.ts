import { FIXED_DT, type GasingState } from './gasing-game.js';

// Four seconds of simulation ticks, independent of render cadence. Avoid copying
// the complete daily leaderboard on every tick. Recorded frames are read-only.
export class FinishReel {
  frames: GasingState[] = [];
  cursor = 0;
  playing = false;
  private lastEventFrame = -1;
  record(s: GasingState) {
    const copy = structuredClone({ ...s, save: undefined, arena: undefined });
    this.frames.push({ ...copy, arena: s.arena, save: s.save });
    if (this.frames.length > Math.round(4 / FIXED_DT)) this.frames.shift();
  }
  start() {
    this.cursor = 0;
    this.lastEventFrame = -1;
    this.playing = true;
  }
  renderFrame(dt: number) {
    const i = Math.min(Math.floor(this.cursor), this.frames.length - 1);
    const f = this.frames[i];
    // Omit repeated spark and camera impulses during slow motion.
    const events =
      i === this.lastEventFrame
        ? []
        : this.frames.slice(Math.max(0, this.lastEventFrame + 1), i + 1).flatMap((t) => t.events);
    this.lastEventFrame = i;
    if (this.playing) this.cursor += (dt / FIXED_DT) * (this.frames.length - i < 65 ? 0.36 : 0.88);
    return { ...f, events };
  }
  seek(t: number) {
    this.playing = false;
    this.cursor = Math.max(0, Math.min(t, this.frames.length - 1));
    this.lastEventFrame = Math.floor(this.cursor) - 1;
  }
}
