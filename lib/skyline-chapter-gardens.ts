// Skyline Guardians, chapter 4: Grove lights (docs/skyline-chapters.md, 'Chapter 4'). Packet C-gardens owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 4, id: 'gardens', district: 'gardens', name: 'Grove lights', station: 'gardens-mrt', ready: false,
  kaki: { open: 'Order placed! The Supertree lights. Pickup: Gardens by the Bay.', done: 'Order failed.', next: 'Rerouting to: Kallang.' },
  stages: [],
  rules: NO_RULES,
};
