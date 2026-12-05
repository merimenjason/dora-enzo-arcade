// Skyline Guardians, chapter 9: Wheels up (docs/skyline-chapters.md, 'Chapter 9'). Packet C-changi owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 9, id: 'changi', district: 'eastcoast', also: ['changi'], name: 'Wheels up', station: 'marine-parade-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × Rain Vortex, bottled. Pickup: Jewel Changi.', done: 'Order failed.', next: 'Order rescheduled. New ETA: soon lah!' },
  stages: [],
  rules: NO_RULES,
};
