// Skyline Guardians, chapter 6: Island hop (docs/skyline-chapters.md, 'Chapter 6'). Packet C-sentosa owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 6, id: 'sentosa', district: 'sentosa', name: 'Island hop', station: 'harbourfront-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × Universal Studios globe, gift-wrapped. Pickup: Sentosa.', done: 'Order failed.', next: 'Rerouting to: Orchard Road.' },
  stages: [],
  rules: NO_RULES,
};
