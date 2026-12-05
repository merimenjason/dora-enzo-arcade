// Skyline Guardians, chapter 2: Up the river (docs/skyline-chapters.md, 'Chapter 2'). Packet C-river owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 2, id: 'river', district: 'river', name: 'Up the river', station: 'clarke-quay-mrt', ready: false,
  kaki: { open: 'Order placed! 12 × bumboat. Pickup: Singapore River.', done: 'Order failed.', next: 'Rerouting to: Chinatown.' },
  stages: [],
  rules: NO_RULES,
};
