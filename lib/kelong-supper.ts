// Supper Club is a chain of simultaneous village orders. Health, lunches,
// techniques and rescues carry across fights. Meals are drafted without replacement.
import type { Hunt, Save } from './kelong-game.js';
export const menus = [
  {
    name: 'First sitting',
    ids: [0, 8, 9],
    line: 'Two bowls of crab soup and a fishball big enough to use as a chair.',
    tip: 9,
    ending: 'Tangerine pays you in coins that smell suspiciously of fish.',
  },
  {
    name: 'Dinner for two',
    ids: [1, 10, 11, 12],
    line: 'A quiet dinner for me and the mayor. Can you keep the eel away from the fan?',
    tip: 15,
    ending: 'The mayor votes unanimously to return for dessert.',
  },
  {
    name: 'Night delivery',
    ids: [9, 10, 12, 13, 14],
    line: 'All my fastest runners have called in sick. Pack everything in one box.',
    tip: 23,
    ending: 'The letter arrives before the person who sent it. First Class gets a promotion.',
  },
  {
    name: 'Family reunion',
    ids: [16, 17, 18, 19, 20, 21, 22, 23],
    line: 'I might have told the cousins we’d do all eight. The old ones eat a surprising amount.',
    tip: 42,
    ending: 'Eighty relatives pile into the old house. As the last guest leaves, Uncle washes the wok.',
  },
];
export const recipes = [
  ['Kaya toast', 'Mend 7 HP on every fourth weapon hit.'],
  ['Sambal sting', 'Techniques burn just 30 energy.'],
  ['Lime soda', 'Vault almost twice as often. Clean vaults top up your energy.'],
  ['Thunder tea', 'Breaks send a shock through the cable for another 8% of maximum enemy HP.'],
  ['Tiger prawns', 'All critical hits deal 70% extra damage.'],
  ['Chilli oil', 'A cable tear cools down in half the time.'],
  ['Soft eggs', 'Add 55 to maximum HP. Recover 55 HP now.'],
  ['Iced kopi', 'Weapon recovery is 30% faster.'],
  ['Satay skewers', 'Take two extra packed lunches. Lunch triggers a speed burst.'],
  ['Double boil', 'When below half health, deal 70% extra damage.'],
  ['Salted plum', 'Reduce incoming damage by 35%.'],
  ['Pandan cake', 'Restore 30 HP at the start of each course.'],
] as const;
export interface Supper {
  order: number;
  index: number;
  recipes: number[];
  hp: number;
  meals: number;
  rescues: number;
  tech: number;
  frames: number;
  done: boolean;
}
export function available(s: Save, order: number) {
  const menu = menus[order];
  return !!menu && menu.ids.every((id) => !!s.best[Math.min(id, 8 + (id % 8))].stars);
}
export function reserve(s: Save, order: number): Supper | null {
  if (!available(s, order)) return null;
  return { order, index: 0, recipes: [], hp: 0, meals: 0, rescues: 0, tech: 0, frames: 0, done: false };
}
export function specials(r: Supper) {
  const choices: number[] = [];
  const seed = (r.index * 7 + r.order * 3 + r.recipes.reduce((a, b) => a + b, 0)) % recipes.length;
  for (let j = 0; choices.length < 3 && j < recipes.length; j++) {
    const slot = (seed + j * 5) % recipes.length;
    if (!r.recipes.includes(slot)) choices.push(slot);
  }
  return choices;
}
export function plate(h: Hunt, r: Supper, recipe: number) {
  if (r.done || menus[r.order].ids[r.index] !== h.id || !specials(r).includes(recipe) || h.mode !== 'coast')
    return false;
  r.recipes.push(recipe);
  h.recipes = r.recipes.slice();
  const { p, e } = h;
  if (h.recipes.includes(6)) p.max += 55;
  if (r.index > 0) {
    p.health = r.hp;
    p.meal = r.meals;
    p.tech = r.tech;
    e.rescues = r.rescues;
  }
  if (recipe === 6) p.health += 55;
  if (recipe === 8) p.meal += 2;
  if (h.recipes.includes(11)) p.health = Math.min(p.max, p.health + 30);
  return true;
}
export function serve(r: Supper, h: Hunt) {
  const m = menus[r.order];
  if (r.done || h.mode !== 'won' || h.id !== m.ids[r.index]) return false;
  r.hp = h.p.health;
  r.meals = h.p.meal;
  r.rescues = h.e.rescues;
  r.tech = h.p.tech;
  r.frames += h.frames;
  r.index++;
  h.mode = 'landed';
  if (r.index === m.ids.length) {
    const s = h.s;
    s.orders[r.order] = Math.min(s.orders[r.order] || Infinity, r.frames);
    s.coins += m.tip;
    s.parts += Math.ceil(m.tip / 2);
    r.done = true;
  }
  return true;
}
