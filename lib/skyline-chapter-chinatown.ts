// Skyline Guardians, chapter 3: Lantern night (docs/skyline-chapters.md, 'Chapter 3'). Packet C-chinatown owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 3, id: 'chinatown', district: 'chinatown', name: 'Lantern night', station: 'chinatown-mrt', ready: false,
  kaki: { open: 'Order placed! Every lantern on Pagoda Street. Pickup: Chinatown.', done: 'Order failed.', next: 'Rerouting to: Gardens by the Bay.' },
  stages: [],
  rules: NO_RULES,
};
