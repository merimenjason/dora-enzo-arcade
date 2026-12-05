// Skyline Guardians, chapter 7: Light-up (docs/skyline-chapters.md, 'Chapter 7'). Packet C-orchard owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 7, id: 'orchard', district: 'orchard', name: 'Light-up', station: 'orchard-mrt', ready: false,
  kaki: { open: 'Order placed! The Christmas light-up, all of it. Pickup: Orchard Road.', done: 'Order failed.', next: 'Rerouting to: Kampong Glam.' },
  stages: [],
  rules: NO_RULES,
};
