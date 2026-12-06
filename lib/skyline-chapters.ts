// Skyline Guardians: every chapter, in order (docs/skyline-chapters.md, "Chapter order"). Chapter 1 is SkylineGame's own
// story (Marina Bay), listed here only as a card; chapters 2 to 9 are Chapter records run by ChapterGame
// (lib/skyline-story.ts). The start card's chapter list reads CARDS; a chapter shows "Coming soon" until `ready`.
// Pure data, no DOM.
import type { DistrictId } from './skyline-districts.js';
import type { Chapter } from './skyline-story-kit.js';
import { CHAPTER as river } from './skyline-chapter-river.js';
import { CHAPTER as chinatown } from './skyline-chapter-chinatown.js';
import { CHAPTER as gardens } from './skyline-chapter-gardens.js';
import { CHAPTER as kallang } from './skyline-chapter-kallang.js';
import { CHAPTER as sentosa } from './skyline-chapter-sentosa.js';
import { CHAPTER as orchard } from './skyline-chapter-orchard.js';
import { CHAPTER as rochor } from './skyline-chapter-rochor.js';
import { CHAPTER as changi } from './skyline-chapter-changi.js';

/** the chapters turned on (packet I adds an id here once its chapter, district and art are in; a chapter file leaves its
 *  own `ready` false, and this list decides) */
const LIVE: string[] = ['river', 'chinatown', 'gardens', 'kallang', 'sentosa', 'orchard', 'rochor', 'changi'];
/** chapters 2 to 9, in order */
export const CHAPTERS: Chapter[] = [river, chinatown, gardens, kallang, sentosa, orchard, rochor, changi].map((c) => ({ ...c, ready: LIVE.includes(c.id) }));
export const chapterByN = (n: number): Chapter | null => CHAPTERS.find((c) => c.n === n) ?? null;
/** what the chapter list shows for each chapter, 1 to 9 */
export interface ChapterCard { n: number; id: string; name: string; district: DistrictId; station: string; stages: number; ready: boolean }
/** chapter 1's card, and Kaki's toast after its crane-mech (the page shows it on the win card; the engine is untouched) */
export const CHAPTER_ONE: ChapterCard = { n: 1, id: 'bay', name: 'Marina Bay', district: 'bay', station: 'bayfront-mrt', stages: 5, ready: true };
export const KAKI_ONE = { done: 'Order failed.', next: 'Rerouting to: Singapore River.' };
export const CARDS: ChapterCard[] = [CHAPTER_ONE, ...CHAPTERS.map(({ n, id, name, district, station, stages, ready }) => ({ n, id, name, district, station, stages: stages.length, ready }))];
