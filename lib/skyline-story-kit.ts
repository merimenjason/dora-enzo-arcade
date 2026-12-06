// Skyline Guardians: the chapter kit (docs/skyline-chapters.md, "How chapters run" and "P0 contracts"). A chapter file
// (lib/skyline-chapter-<id>.ts) exports one Chapter: its stages as data (StageSpec) and its rules as a handful of
// functions (ChapterRules) that ChapterGame (lib/skyline-story.ts) calls. A chapter never edits lib/skyline-game.ts or
// lib/skyline-ai.ts: everything it needs is on the ChapterGame it is handed. Types only here, and NO_RULES, so a chapter
// file imports nothing that runs. Pure numbers, no DOM.
import type { Ev, Goal, Input, Pad, Shape } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';
import type { DistrictId } from './skyline-districts.js';
import type { VerbId } from './skyline-suits.js';
import type { ChapterGame } from './skyline-story.js';

/** the sky a stage is flown under (the page sets it on the stage card; Free Flight's sky is the player's own) */
export type StorySky = 'day' | 'golden' | 'dusk' | 'night';
export interface StageSpec {
  /** '<chapter id>-<n>', from 1: 'river-1' */
  id: string;
  /** the stage card's title, and its one new idea in a few words (the gold "New:" line) */
  name: string; idea: string;
  /** the stage card's sentence and key line, as STAGES has them */
  news: string; keys: string;
  /** where the golden beacon that starts the stage floats (x, y, z); where a retry puts the hero (x, y, z, yaw) */
  beacon: [number, number, number]; start: [number, number, number, number];
  /** seconds, with help on and off (at least 120 and 90); leave it out for an untimed stage. Running out is "Try again" */
  timer?: { assist: number; strict: number };
  /** a suit power lent from this stage on, in the story only (worn on top of the owned suit) */
  lends?: VerbId;
  sky?: StorySky;
}
/** a bot for one chapter: made once per run with the mind and a seed, then asked for keys every tick (as makeBot) */
export type ChapterBot = (g: ChapterGame) => Input;
export interface ChapterRules {
  /** set up stage n (0 is the first): spawn drones, put out meters, place props. The common reset has already run */
  begin(g: ChapterGame, n: number): void;
  /** every tick of stage n, after the hero has moved and fired (and moving pads have carried them): clear with g.clear(ev) */
  tick(g: ChapterGame, n: number, ev: Ev[]): void;
  /** the one thing to do next in stage n: the marker and the goal line */
  goal(g: ChapterGame, n: number): Goal;
  /** the hero has landed on a pad during stage n */
  landed?(g: ChapterGame, n: number, p: Pad, ev: Ev[]): void;
  /** extra pads for stage n (moving ones too: move them with g.mover); called often, so return a kept array */
  pads?(g: ChapterGame, n: number): Pad[];
  /** extra solids for stage n (the boss rig, set pieces); called often, so return a kept array */
  solids?(g: ChapterGame, n: number): Shape[];
  /** a knock-out in stage n: leave it out for "Knocked out." */
  knockedOut?(g: ChapterGame, n: number): string;
  /** a human-delay bot that clears the chapter (goalBot in lib/skyline-story.ts when left out: it flies to goal(), holds C
   *  over a pad goal and taps fire at a drone goal) */
  bot?(mind: Mind, seed: number): ChapterBot;
  /** an MRT hop the chapter runs itself (chapter 9's 9.2), for the page to draw Free Flight's ride card: the ride now
   *  (null when not on a platform), the stations on its card, and boarding one (false if it can't) */
  ride?: { now(g: ChapterGame): ChapterRide | null; list(g: ChapterGame): string[]; to(g: ChapterGame, id: string): boolean };
}
/** a chapter's MRT hop as the page reads it (the same shape as Free Flight's Ride) */
export interface ChapterRide { phase: 'card' | 'ride'; at: string; to: string | null; t: number }
export interface Chapter {
  /** 2 to 9 (chapter 1 is SkylineGame's own story) */
  n: number; id: string;
  /** the district it is set in, and any other it reaches into (chapter 9: East Coast, then Jewel Changi) */
  district: DistrictId; also?: DistrictId[];
  name: string;
  /** the MRT station the chapter starts on: the hero stands on its pad, the first beacon close by */
  station: string;
  /** Kaki's toasts: on the first stage card, after the boss, and the "Rerouting to" line under it */
  kaki: { open: string; done: string; next: string };
  stages: StageSpec[]; rules: ChapterRules;
  /** false until its district and its art are in: the chapter list shows "Coming soon" */
  ready: boolean;
}
/** rules that do nothing (a stub chapter's) */
export const NO_RULES: ChapterRules = {
  begin: () => {},
  tick: () => {},
  goal: (g) => ({ x: g.hero.x, y: g.hero.y, z: g.hero.z, label: 'Coming soon', kind: 'none' }),
};
/** the suit save's key for a story stage: chapter 1's are 0 to 4, chapter c's stage s (from 0) is c * 100 + s */
export const stageKey = (c: number, s: number) => (c === 1 ? s : c * 100 + s);
/** drone tags a chapter's drawer draws itself (a crate, a pin, a cabin, a bulb, a valve, a rig's cab): the scene draws no
 *  stock SwarmCo drone for them, and the page puts no edge pip on them */
export const DRAWN_BY_CHAPTER: ReadonlySet<string> = new Set(['crate', 'pin', 'core', 'cabin', 'globe', 'bulb', 'valve', 'cab']);
/** drone tags with no edge pip: those, and chapter 9's real deliveries (the stage says to leave them alone) */
export const NO_PIP: ReadonlySet<string> = new Set([...DRAWN_BY_CHAPTER, 'friend']);
