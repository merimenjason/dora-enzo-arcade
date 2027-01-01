import { GasingAudio } from '@/lib/gasing-sound';
import { GasingScene } from '@/lib/gasing-scene';
import {
  parseSave,
  serializeSave,
  SAVE_KEY,
  FIXED_DT,
  createGameState,
  stepGame,
  startArenaMatch,
  restartMatch,
  startEndlessRun,
  applyBlessingAndAdvanceWave,
  startVersusMatch,
  beginLaunchFromIntro,
  buyOrEquipPart,
  type InputState,
  type GamePhase,
  type DashAim,
  type GameEvent,
} from '@/lib/gasing-game';
import {
  beginBout,
  finishBout,
  readCareer,
  writeCareer,
  nextBout,
  type CareerBout,
  type CareerSave,
} from '@/lib/gasing-career';
import { assemble, readSlots, preview } from '@/lib/gasing-workshop';
import { FinishReel } from '@/lib/gasing-replay';
import type { Loadout } from '@/lib/gasing-data';

const preferences = SAVE_KEY + '-bench';
const blank: InputState = {
  dash: false,
  whip: false,
  launchHold: false,
  launchRelease: false,
  steerX: 0,
  steerZ: 0,
};
const active = (p: GamePhase) => p === 'launch' || p === 'duel';
const results = (p: GamePhase) => p === 'victory' || p === 'defeat' || p === 'blessing';
const utc = () => new Date().toISOString().slice(0, 10);
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function options() {
  try {
    return JSON.parse(read(preferences) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export class Room {
  s = createGameState(160160, parseSave(read(SAVE_KEY)));
  career = readCareer();
  bout: CareerBout | null = null;
  prefs = options();
  kits = readSlots(this.prefs.kits);
  reduced =
    typeof this.prefs.reduced === 'boolean'
      ? this.prefs.reduced
      : matchMedia('(prefers-reduced-motion: reduce)').matches;
  settings = false;
  unsaved = false;
  date = utc();
  audio = new GasingAudio();
  scene: GasingScene | null = null;
  reel = new FinishReel();
  watching = false;
  draft = { ...this.s.save.loadout };
  forgeBack: GamePhase = 'title';
  practiceBack: GamePhase = 'school';
  halfSpeed = false;
  drills = Array.from({ length: 4 }, (_, i) => this.prefs.drills?.[i] === true);
  toggleSpeed = () => {
    this.halfSpeed = !this.halfSpeed;
    this.sync();
  };
  say = '';
  keys = new Set<string>();
  taps = new Set<string>();
  stick = { x: 0, z: 0 };
  released = false;
  private pending: GameEvent[] = [];
  private accumulated = 0;
  private overrun = 0;
  // Let the winning rider react before the scorecard covers the table.
  finishUntil = 0;
  showScore = () => {
    this.finishUntil = 0;
    this.sync();
  };
  private raf = 0;
  private last = 0;
  private hudTime = 0;
  private warning = false;
  private publish: () => void;
  constructor(canvas: HTMLCanvasElement, publish: () => void) {
    this.publish = publish;
    // Existing saves used a boolean for close-range assist.
    const aim = this.prefs.dashAim ?? this.prefs.assist;
    this.s.dashAim = aim === 'classic' ? 'classic' : aim === true || aim === 'nearby' ? 'nearby' : 'off';
    this.s.autoSteer = this.prefs.autoSteer === true;
    this.audio.music = this.prefs.music !== false;
    this.audio.setMuted(this.s.save.muted);
    try {
      this.scene = new GasingScene(canvas);
    } catch (e) {
      console.warn('Bowl renderer unavailable', e);
    }
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.blur);
    window.addEventListener('pointerdown', this.unlock, true);
    (window as unknown as Record<string, unknown>).__gasing = this.hook;
    this.raf = requestAnimationFrame(this.frame);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
    window.removeEventListener('pointerdown', this.unlock, true);
    delete (window as unknown as Record<string, unknown>).__gasing;
    this.scene?.dispose();
    this.audio.dispose();
  }
  resize = () => this.scene?.resize();
  unlock = () => this.audio.unlock();
  sync = () => {
    this.publish();
  };
  toggleSettings = () => {
    this.settings = !this.settings;
    this.sync();
  };
  toggleReplay = () => {
    this.reel.playing = !this.reel.playing;
    this.sync();
  };
  toggleMusic = () => {
    this.audio.music = !this.audio.music;
    this.save();
  };
  toggleMotion = () => {
    this.reduced = !this.reduced;
    this.save();
  };
  toggleAutoSteer = () => {
    this.s.autoSteer = !this.s.autoSteer;
    this.save();
  };
  setDashAim = (mode: DashAim) => {
    this.s.dashAim = mode;
    this.save();
  };
  steer = (x: number, z: number) => {
    this.stick = { x, z };
  };
  storeKit = (i: number) => {
    this.kits[i] = { ...this.draft };
    this.save();
  };
  save = () => {
    try {
      localStorage.setItem(SAVE_KEY, serializeSave(this.s.save));
      localStorage.setItem(
        preferences,
        JSON.stringify({
          kits: this.kits,
          drills: this.drills,
          reduced: this.reduced,
          dashAim: this.s.dashAim,
          autoSteer: this.s.autoSteer,
          music: this.audio.music,
        }),
      );
    } catch {
      this.unsaved = true;
    }
    this.sync();
  };
  changeCareer = (c: CareerSave) => {
    this.career = c;
    writeCareer(c);
    this.sync();
  };
  clear = () => {
    this.keys.clear();
    this.taps.clear();
    this.released = false;
    this.stick = { x: 0, z: 0 };
  };
  private transition() {
    this.s.paused = false;
    this.watching = false;
    this.settings = false;
    this.warning = false;
    this.clear();
    this.pending = [];
    this.s.events = [];
    this.overrun = 0;
    this.finishUntil = 0;
    this.accumulated = 0;
    this.audio.update(this.s, 0);
    this.sync();
  }
  go = (phase: GamePhase) => {
    this.s.phase = phase;
    if (phase === 'title') this.date = utc();
    this.transition();
  };
  title = () => this.go('title');
  openForge = (back: GamePhase = 'title', kit = this.s.save.loadout) => {
    this.forgeBack = back;
    this.say = '';
    startArenaMatch(this.s, 0, { mode: 'practice', skipIntro: true });
    this.go('forge');
    this.inspect(kit);
  };
  inspect = (kit: Loadout) => {
    this.draft = { ...kit };
    this.say = '';
    preview(this.s, kit);
    this.sync();
  };
  equip = () => {
    if (!assemble(this.s, this.draft)) return;
    this.audio.playUiClick(790);
    this.say =
      this.draft.crown === 'ironwood'
        ? 'Excellent. We’ve invented a manhole cover.'
        : this.draft.core === 'ember'
          ? 'We should probably tell the fire brigade.'
          : 'Perfect fit. I only have three screws left.';
    this.save();
  };
  start = () => {
    this.reel = new FinishReel();
    this.transition();
    (document.activeElement as HTMLElement | null)?.blur();
  };
  arena = (i: number, skipIntro = false) => {
    startArenaMatch(this.s, i, { skipIntro });
    this.start();
  };
  daily = (dateKey = utc()) => {
    startArenaMatch(this.s, 0, { mode: 'daily', dateKey });
    this.start();
  };
  endless = () => {
    startEndlessRun(this.s);
    this.start();
  };
  nextWave = (id: string) => {
    applyBlessingAndAdvanceWave(this.s, id);
    this.start();
  };
  versus = (i = 0, p2Loadout?: Loadout) => {
    startVersusMatch(this.s, i, { resetSeries: true, p2Loadout });
    this.start();
  };
  practice = (i: number, back: GamePhase = 'school') => {
    this.halfSpeed = back === 'school';
    this.practiceBack = back;
    startArenaMatch(this.s, i, {
      mode: 'practice',
      loadout: back === 'forge' ? this.draft : this.s.save.loadout,
      skipIntro: true,
    });
    this.start();
  };
  fight = (b: CareerBout) => {
    this.bout = b;
    beginBout(this.s, b);
    this.start();
  };
  wind = () => {
    beginLaunchFromIntro(this.s);
    this.start();
  };
  retry = () => {
    const { s, bout: b } = this;
    if (s.mode === 'career' && b && results(s.phase)) {
      if (this.career.wins[b.id] > b.clears || b.contract) {
        this.go('career');
        return;
      }
      this.fight(nextBout(this.career, b.id, b.contract, s.save.loadout));
      return;
    }
    if (s.mode === 'endless' && results(s.phase)) {
      this.endless();
      return;
    }
    restartMatch(s);
    this.start();
  };
  exit = () => {
    const { phase, mode } = this.s;
    if (this.watching) {
      this.closeReplay();
      return;
    }
    if (phase === 'forge') {
      this.go(this.forgeBack);
      return;
    }
    if (active(phase) || phase === 'intro' || results(phase)) {
      if (mode === 'practice' && this.practiceBack === 'forge') {
        this.openForge(this.forgeBack, this.draft);
        return;
      }
      this.go(
        mode === 'career'
          ? 'career'
          : mode === 'practice'
            ? this.practiceBack
            : mode === 'campaign'
              ? 'map'
              : mode === 'versus'
                ? 'versus-setup'
                : 'title',
      );
    } else this.title();
  };
  pause = () => {
    if (!active(this.s.phase)) return;
    this.clear();
    this.s.paused = !this.s.paused;
    this.s.events = [];
    this.s.launchCharging = false;
    this.audio.update(this.s, 0);
    this.sync();
  };
  mute = () => {
    this.s.save.muted = !this.s.save.muted;
    this.audio.setMuted(this.s.save.muted);
    this.save();
  };
  blur = () => {
    this.clear();
    if (this.watching) {
      this.reel.playing = false;
      this.sync();
    } else if (active(this.s.phase) && !this.s.paused) this.pause();
  };
  replay = () => {
    if (this.reel.frames.length === 0) return;
    this.watching = true;
    this.reel.start();
    this.sync();
  };
  closeReplay = () => {
    this.watching = false;
    this.reel.playing = false;
    this.scene?.render({ ...this.s, events: [] }, 0, { reducedMotion: this.reduced });
    this.sync();
  };
  press = (key: string) => {
    this.keys.add(key);
    this.taps.add(key);
  };
  release = (key: string) => {
    this.keys.delete(key);
    if (key === 'Space' && this.s.phase === 'launch') this.released = true;
  };
  down = (e: KeyboardEvent) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const k = e.code,
      { s } = this;
    this.unlock();
    if (this.finishUntil && (k === 'Space' || k === 'Enter' || k === 'Escape')) {
      e.preventDefault();
      if (!e.repeat) this.showScore();
      return;
    }
    if (k === 'Escape') {
      if (!e.repeat) {
        if (this.settings) {
          this.settings = false;
          this.sync();
        } else if (this.watching) this.closeReplay();
        else if (active(s.phase)) this.pause();
        else if (s.phase !== 'career') this.exit();
      }
      return;
    }
    if (k === 'KeyM' && !e.repeat) this.mute();
    if (this.settings) return;
    if (this.watching) {
      if (k === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.reel.playing = !this.reel.playing;
          this.sync();
        }
      }
      return;
    }
    if (k === 'KeyT' && s.mode === 'practice' && active(s.phase) && !e.repeat) this.toggleSpeed();
    if (k === 'KeyP' && !e.repeat) {
      this.pause();
      return;
    }
    if (k === 'KeyR' && !e.repeat && (active(s.phase) || (results(s.phase) && s.phase !== 'blessing'))) {
      this.retry();
      return;
    }
    if (!active(s.phase) || s.paused) return;
    if (['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(k))
      e.preventDefault();
    if (!e.repeat) this.press(k);
  };
  up = (e: KeyboardEvent) => this.release(e.code);
  input(): InputState {
    const solo = this.s.mode !== 'versus',
      held = (k: string) => this.keys.has(k),
      tap = (k: string) => this.taps.has(k);
    const axis = (p: string, n: string) => Number(held(p)) - Number(held(n));
    const ax = axis('ArrowRight', 'ArrowLeft'),
      az = axis('ArrowDown', 'ArrowUp');
    const inp = {
      steerX: axis('KeyD', 'KeyA') || (solo ? ax : 0) || this.stick.x,
      steerZ: axis('KeyS', 'KeyW') || (solo ? az : 0) || this.stick.z,
      dash: tap('Space') && this.s.phase === 'duel',
      launchHold: held('Space'),
      launchRelease: this.released,
      whip: tap('KeyE'),
      lean: held('KeyQ') || held('ShiftLeft') || (solo && held('ShiftRight')),
      p2SteerX: ax,
      p2SteerZ: az,
      p2Dash: tap('Enter'),
      p2Lean: held('ShiftRight') || held('Period'),
      p2Whip: tap('Slash'),
    };
    this.released = false;
    this.taps.clear();
    return inp;
  }
  private tick(inp: InputState) {
    const { s } = this,
      prev = s.phase,
      miss = s.matchWhiffs;
    stepGame(s, inp, FIXED_DT);
    if (prev === 'duel' && miss < 3 && s.matchWhiffs >= 3 && s.mode !== 'versus') {
      s.enzoLine = 'Dora, the opponent is the other spinning thing.';
      s.enzoLineTimer = 3;
    }
    if (s.mode === 'practice' && s.phase === 'duel') {
      const goals = [s.perfectLaunch, s.matchCarves > 0, s.matchCarveHits > 0, s.matchCounters > 0];
      const earned = goals.findIndex((done, i) => done && !this.drills[i]);
      if (earned !== -1) {
        this.drills[earned] = true;
        s.enzoLine = [
          'Gold! The spool sends its regards.',
          'You banked a carve! Point at them and tap Space.',
          'A charged hit! I felt that through the string.',
          'A counter! We’re going to need a bigger trophy shelf.',
        ][earned];
        s.enzoLineTimer = 2.6;
        this.save();
      }
    }
    const tell = s.phase === 'duel' && s.rivals.some((t) => t.alive && !t.isDecoy && t.telegraphTimer > 0);
    if (tell && !this.warning) this.audio.playUiClick(321);
    this.warning = tell;
    this.audio.update(s, FIXED_DT);
    this.pending.push(...s.events);
    if (prev === 'duel' || this.overrun > 0) this.reel.record(s);
    if (this.overrun > 0) this.overrun--;
    if (!results(prev) && results(s.phase)) {
      this.overrun = 20;
      if (!this.reduced) this.finishUntil = performance.now() + 1450;
      if (s.mode === 'career' && this.bout) this.changeCareer(finishBout(s, this.career, this.bout));
      this.clear();
      this.save();
    }
  }
  frame = (now: number) => {
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const { s, scene, reel } = this;
    if (this.finishUntil && now >= this.finishUntil) this.showScore();
    if (this.watching) {
      const replayFrame = Math.floor(reel.cursor);
      const f = reel.renderFrame(dt);
      scene?.render(f, dt, {
        replay: true,
        replayPlaying: reel.playing,
        replayFrame,
        reducedMotion: this.reduced,
      });
      if (reel.cursor >= reel.frames.length) this.closeReplay();
    } else if (
      !s.paused &&
      (active(s.phase) || s.phase === 'forge' || s.phase === 'intro' || this.overrun > 0 || this.finishUntil > 0)
    ) {
      this.accumulated += s.mode === 'practice' && active(s.phase) && this.halfSpeed ? dt * 0.5 : dt;
      while (this.accumulated >= FIXED_DT) {
        this.tick(this.input());
        this.accumulated -= FIXED_DT;
      }
      scene?.render({ ...s, events: this.pending }, dt, { reducedMotion: this.reduced });
      this.pending = [];
    }
    if ((this.watching || (active(s.phase) && !s.paused)) && now - this.hudTime >= 32) {
      this.hudTime = now;
      this.sync();
    }
    this.raf = requestAnimationFrame(this.frame);
  };
  hook = () => ({
    state: this.s,
    startArena: this.arena,
    startDaily: this.daily,
    startEndless: this.endless,
    startVersus: this.versus,
    openForge: () => this.openForge(),
    openCodex: () => this.go('codex'),
    buyPart: (slot: keyof Loadout, id: string) => {
      const r = buyOrEquipPart(this.s, slot, id);
      this.save();
      return r;
    },
    launchNow: () => {
      if (this.s.phase === 'intro') this.wind();
      if (this.s.phase !== 'launch') return;
      this.s.launchCharging = true;
      this.s.launchCharge = (this.s.launchSweetMin + this.s.launchSweetMax) / 2;
      this.tick({ ...blank, steerX: 1, launchRelease: true });
      this.sync();
    },
    step: (n = 1, i?: Partial<InputState>) => {
      for (let j = 0; j < n; j++) this.tick({ ...blank, ...i });
      this.sync();
    },
  });
}
export type View = { r: Room; s: Room['s'] };
