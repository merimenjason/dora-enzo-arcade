// Definitely Not Sheep: the small pictures. One drawing for the cards on the screen and for the signs in the meadow. All of them in
// a box of 100 x 64; w = drawn as a line so thick, otherwise filled.
export interface Stroke {
  d: string;
  w?: number;
}
/** bull, snake, crane */
export const BEASTS: Stroke[][] = [
  [
    { d: 'M13 31 C15 21 28 20 41 21 C49 11 63 11 70 21 C75 26 81 28 85 33 C91 36 95 41 92 46 C88 49 82 48 78 46 C74 46 70 45 67 43 L66 60 L58 60 L57 46 L33 46 L32 60 L24 60 L22 43 C15 41 12 37 13 31 Z' },
    { d: 'M73 27 C63 22 62 11 69 5', w: 5 },
    { d: 'M82 29 C92 25 97 14 91 6', w: 5 },
    { d: 'M14 30 C6 33 6 42 8 49', w: 3 },
  ],
  [
    { d: 'M6 52 C 16 38 26 38 33 48 S 50 60 58 48 S 60 22 70 17', w: 11 },
    { d: 'M62 12 C 68 5 84 7 90 17 C 84 24 70 26 63 21 Z' },
    { d: 'M89 17 L 96 18 M 95 18 L 99 14 M 95 18 L 99 22', w: 2 },
  ],
  [
    { d: 'M55 36 C 66 34 70 27 78 21', w: 5 },
    { d: 'M76 16 C80 13 85 15 86 18 L99 22 L84 24 C80 25 76 22 76 16 Z' },
    { d: 'M26 40 C36 32 50 30 58 35 C58 44 42 48 30 44 L12 49 Z' },
    { d: 'M50 35 C46 22 34 10 10 3 C12 9 16 12 20 14 C17 15 19 18 25 21 C23 23 25 26 31 28 C30 31 36 35 43 37 Z' },
    { d: 'M46 34 C48 20 58 9 76 3 C75 8 71 12 67 15 C70 16 67 20 62 23 C63 26 58 32 54 36 Z' },
    { d: 'M42 45 L 40 60 L 47 61 M 36 45 L 30 58 L 36 60', w: 2.6 },
  ],
  [
    // a sheep, upside down, and in a hurry
    { d: 'M22 34 C18 26 26 18 34 20 C40 12 56 12 62 20 C72 18 80 26 76 34 C80 42 72 48 62 46 C54 52 42 52 36 46 C26 48 18 42 22 34 Z' },
    { d: 'M34 20 L30 6 M44 16 L42 2 M56 16 L60 2 M66 20 L72 8', w: 4.5 },
    { d: 'M72 36 C82 34 90 42 88 50 C86 58 76 60 72 52 Z' },
  ],
];
/** everybody in one, with wings */
export const EVERYBODY: Stroke[] = [
  { d: 'M22 34 C30 27 48 27 60 31 C63 24 70 20 77 22 C86 23 92 28 97 33 C95 39 87 41 79 40 C74 43 69 46 65 46 L66 61 L58 61 L56 48 L36 48 L34 61 L26 61 L26 46 C22 43 20 38 22 34 Z' },
  { d: 'M47 31 C42 17 27 6 6 4 C9 9 14 12 18 13 C15 15 18 19 23 20 C22 23 26 26 31 26 C31 29 37 32 42 33 Z' },
  { d: 'M50 31 C50 18 54 8 64 2 C68 8 66 14 63 18 C63 24 59 29 55 32 Z' },
  { d: 'M70 22 C62 14 66 5 74 7 C81 9 80 17 78 22 Z' },
  { d: 'M24 38 C14 38 10 46 4 42', w: 4 },
];
/** the same drawing, smaller and somewhere else (all its numbers are pairs) */
const moved = (L: Stroke[], k: number, x: number, y: number): Stroke[] =>
  L.map((q) => {
    let i = 0;
    return { d: q.d.replace(/-?\d+(\.\d+)?/g, (n) => String(Math.round((Number(n) * k + (i++ % 2 ? y : x)) * 10) / 10)), w: q.w && q.w * k * 1.2 };
  });
// a bull that comes in through the roof
BEASTS.push([...moved(BEASTS[0], 0.62, 18, -7), { d: 'M12 63 V46 L30 36 M88 63 V46 L70 36', w: 6 }, { d: 'M38 44 L41 53 M50 42 V52 M62 44 L59 53', w: 4 }]);
// one that stands on thin ice
BEASTS.push([...moved(BEASTS[0], 0.62, 18, -2), { d: 'M4 50 H34 L42 42 L48 58 L56 44 L64 60 L70 50 H96', w: 5 }]);
/** what X does */
export const ACTS: Record<string, Stroke[]> = {
  charge: [
    { d: 'M6 32 H52 M14 17 H44 M14 47 H44', w: 8 },
    { d: 'M58 32 L70 26 L68 10 L79 22 L94 14 L87 29 L97 38 L83 40 L80 55 L71 42 L56 46 Z' },
  ],
  strike: [
    { d: 'M8 34 C20 8 60 4 90 14 L54 32 L88 50 C60 62 22 60 8 34 Z' },
    { d: 'M58 32 L84 32 M82 32 L95 25 M82 32 L95 39', w: 4 },
  ],
  fly: [
    { d: 'M50 58 C42 40 26 34 4 34 C20 30 40 30 50 42 C60 30 80 30 96 34 C74 34 58 40 50 58 Z' },
    { d: 'M50 28 V8 M38 18 L50 6 L62 18', w: 7 },
  ],
  baa: [
    { d: 'M8 30 C6 14 24 6 34 12 C46 6 54 18 48 26 L60 22 L46 34 L60 46 C48 54 36 56 28 50 C14 52 8 42 8 30 Z' },
    { d: 'M68 22 C73 28 73 38 68 44 M78 14 C88 25 88 41 78 52 M89 7 C102 22 102 44 89 59', w: 5 },
  ],
};
