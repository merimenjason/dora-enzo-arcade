// Skyline Guardians, chapter 5: Match day (docs/skyline-chapters.md, 'Chapter 5'). Packet C-kallang owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 5, id: 'kallang', district: 'kallang', name: 'Match day', station: 'stadium-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × match ball. Pickup: National Stadium.', done: 'Order failed.', next: 'Rerouting to: Sentosa.' },
  stages: [],
  rules: NO_RULES,
};
