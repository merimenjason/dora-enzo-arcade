// Skyline Guardians, chapter 8: Lane colours (docs/skyline-chapters.md, 'Chapter 8'). Packet C-rochor owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
import { NO_RULES, type Chapter } from './skyline-story-kit.js';

export const CHAPTER: Chapter = {
  n: 8, id: 'rochor', district: 'rochor', name: 'Lane colours', station: 'bugis-mrt', ready: false,
  kaki: { open: "Order placed! Haji Lane's walls, in SwarmCo orange. Pickup: Kampong Glam.", done: 'Order failed.', next: 'Rerouting to: Changi.' },
  stages: [],
  rules: NO_RULES,
};
