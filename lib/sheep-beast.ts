// Definitely Not Sheep: the beasts. A beast is never drawn. It is a handful of tapered tubes on moving bones, and a list of
// seats on them, one for every sheep there is. Seats are laid like the scales of a pine cone (golden angle), so any number from
// 24 to 1,200 covers the whole body, and the size of the body follows from the number. No picture, no page.
export const BULL = 0,
  SNAKE = 1,
  CRANE = 2;
export const KINDS = 3;
/** two that nobody gets to choose, see lib/sheep-high.ts */
export const WOLF = 3,
  FRIEND = 4;
const { sin, cos, sqrt, max, min, abs, PI, atan2, hypot, floor } = Math;
const GOLD = PI * (3 - sqrt(5));
export const clamp = (a: number, l: number, h: number) =>
  a < l ? l : a > h ? h : a;
export const smooth = (u: number) => {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
};
type V = [number, number, number];
/** a tapered tube from a to b */
interface Part {
  a: V;
  b: V;
  /** radius at a and at b */ r: [number, number];
  bone: number;
  /** the bone it hangs on: seats near a follow that one */ from?: number;
  /** 0 = stands first, 1 = last */ when: number;
  /** smaller animals, closer together */ fine?: number;
  /** who stands here: PALE = white ones only, 1..5 = black ones, the higher the sooner */ hue?: number;
  /** one layer of sheep, flat[0] = which way it faces, r = half as wide */ sheet?: boolean;
  /** exactly one sheep */ one?: boolean;
  /** in a beast of two sizes: the small ones stand here */ kin?: boolean;
  /** how much it wobbles, at a and at b */ flex: [number, number];
  /** flattened: how thick across this direction, as a share of r */ flat?: [
    V,
    number,
  ];
}
interface Bone {
  up: number;
  at: V;
}
interface Shape {
  bones: Bone[];
  parts: Part[];
  /** patches in the coat: x, y, z, radius */ spots?: [number, number, number, number][];
}
export const PALE = 9;
/** left and right of the same thing */
const both = (f: (s: number, i: number) => Part[]) => [...f(-1, 0), ...f(1, 1)];

// ---- the bull: a hump, a low head on a neck, white horns wide to both sides and up, a pale square nose. Forward is +x, up +y ----
// bones: 0 body, 1 chest, 2 neck, 3 head, 4 jaw, 5-12 legs (upper, lower), 13-14 tail
const LEG: [number, number][] = [
  [1.9, -1.3],
  [1.9, 1.3],
  [-3.3, -1.2],
  [-3.3, 1.2],
];
const four = (L: [number, number][], hip: number, knee: number, fat: number, b0 = 5): Part[] =>
  L.flatMap(([x, z], i): Part[] => {
    const k = x + (i < 2 ? 0.1 : -0.35);
    return [
      {
        a: [x + 0.05, 0.75, z],
        b: [x + 0.12, 0.4, z],
        r: [0.54, 0.56],
        bone: b0 + 1 + i * 2,
        when: 0,
        fine: 0.92,
        flex: [0.02, 0],
        hue: 2,
      },
      {
        a: [k, knee, z],
        b: [x + 0.03, 1.1, z],
        r: [0.52, 0.48],
        bone: b0 + 1 + i * 2,
        from: b0 + i * 2,
        when: 0.04,
        fine: 0.94,
        flex: [0.12, 0.03],
      },
      {
        a: [x, hip, z],
        b: [k, knee, z],
        r: [fat * (i < 2 ? 0.8 : 1), 0.56],
        bone: b0 + i * 2,
        from: i < 2 ? 1 : 0,
        when: 0.16,
        flex: [0.3, 0.14],
      },
    ];
  });
const legBones = (L: [number, number][], hip: number, knee: number, b0 = 5): Bone[] =>
  L.flatMap(([x, z], i) => [
    { up: i < 2 ? 1 : 0, at: [x, hip, z] as V },
    { up: b0 + i * 2, at: [x + (i < 2 ? 0.1 : -0.35), knee, z] as V },
  ]);
const HIP = 5.3,
  KNEE = 2.9;
const bull: Shape = {
  bones: [
    { up: -1, at: [-0.5, 5.8, 0] },
    { up: 0, at: [0, 6.2, 0] },
    { up: 1, at: [2.5, 6.7, 0] },
    { up: 2, at: [5.1, 6, 0] },
    { up: 3, at: [6.1, 5.1, 0] },
    ...legBones(LEG, HIP, KNEE),
    { up: 0, at: [-4.2, 6.9, 0] },
    { up: 13, at: [-5.6, 8, 0] },
  ],
  spots: [
    [-2.6, 7, 1.3, 1.25],
    [-1.2, 7.3, -1.3, 1.35],
    [-3.6, 6, -1.2, 1],
    [0.2, 5.4, 1.6, 0.95],
  ],
  parts: [
    // the feet are first: they stand before anybody climbs
    ...four(LEG, HIP, KNEE, 0.82),
    {
      // behind it is narrow
      a: [-3.3, 6.2, 0],
      b: [-0.6, 6.1, 0],
      r: [1.12, 1.35],
      bone: 0,
      when: 0.42,
      flex: [0.55, 0.45],
      flat: [[0, 0, 1], 0.9],
    },
    {
      // the hump
      a: [-0.1, 6.4, 0],
      b: [1.5, 7.2, 0],
      r: [1.6, 2],
      bone: 1,
      from: 0,
      when: 0.52,
      flex: [0.45, 0.6],
      flat: [[0, 0, 1], 0.82],
    },
    {
      // the neck is white: the dark face stands alone on it
      a: [2.7, 6.7, 0],
      b: [4.4, 6, 0],
      r: [1.45, 1],
      bone: 2,
      from: 1,
      when: 0.72,
      flex: [0.6, 0.75],
      hue: PALE,
    },
    {
      a: [5.4, 6, 0],
      b: [6.9, 4.8, 0],
      r: [1.3, 0.98],
      bone: 3,
      from: 2,
      when: 0.84,
      fine: 0.88,
      flex: [0.75, 0.85],
      hue: 6,
    },
    {
      a: [7.6, 4.2, 0],
      b: [8.1, 3.75, 0],
      r: [1.02, 0.95],
      bone: 3,
      when: 0.86,
      fine: 0.84,
      flex: [0.85, 0.95],
      hue: PALE,
    },
    {
      a: [6.8, 3.5, 0],
      b: [7.6, 2.8, 0],
      r: [0.45, 0.45],
      bone: 4,
      when: 0.86,
      fine: 0.78,
      flex: [0.8, 0.95],
      hue: PALE,
    },
    ...both((s) => [
      {
        // the ears, dark, out to the sides under the horns
        a: [5.2, 6, s * 1.5],
        b: [4.9, 5.7, s * 2.6],
        r: [0.42, 0.24],
        bone: 3,
        when: 0.92,
        fine: 0.72,
        flex: [0.85, 1],
        hue: 5,
      },
    ]),
    {
      // the tail, up over the back with a tuft on it: from everywhere one sees where it ends
      a: [-4.3, 7, 0],
      b: [-5.6, 8, 0],
      r: [0.16, 0.12],
      bone: 13,
      from: 0,
      when: 0.8,
      fine: 0.6,
      flex: [0.7, 0.9],
      hue: PALE,
    },
    {
      a: [-5.7, 8.2, 0],
      b: [-5.6, 9.5, 0],
      r: [0.12, 0.12],
      bone: 14,
      from: 13,
      when: 0.88,
      fine: 0.58,
      flex: [0.9, 1],
      hue: PALE,
    },
    {
      a: [-5.4, 10, 0],
      b: [-5, 10.6, 0],
      r: [0.5, 0.4],
      bone: 14,
      when: 0.92,
      fine: 0.76,
      flex: [1, 1],
      hue: 4,
    },
  ],
};

// ---- the crane: two thin legs apart, a round body, a neck like a question mark, a long bill, and wings: broad, up and out to both
// sides, with black fingers at the ends ----
// bones: 0 body, 1-4 neck, 5 head, 6 lower bill, 7-10 legs, 11-14 wings (inner, outer), 15 tail
const crane: Shape = {
  bones: [
    { up: -1, at: [0, 6.2, 0] },
    { up: 0, at: [1.5, 6.6, 0] },
    { up: 1, at: [3.1, 7.6, 0] },
    { up: 2, at: [3.4, 10, 0] },
    { up: 3, at: [3.7, 12.4, 0] },
    { up: 4, at: [4.2, 13.1, 0] },
    { up: 5, at: [4.8, 12.9, 0] },
    ...[-1, 1].flatMap((s) => [
      { up: 0, at: [0.1, 5.4, s * 0.75] as V },
      { up: s < 0 ? 7 : 9, at: [-0.3, 2.9, s * 0.8] as V },
    ]),
    ...[-1, 1].flatMap((s) => [
      { up: 0, at: [-0.3, 7, s * 0.9] as V },
      { up: s < 0 ? 11 : 13, at: [-0.6, 7, s * 4.6] as V },
    ]),
    { up: 0, at: [-1.7, 6.2, 0] },
  ],
  parts: [
    ...both((s, i) => [
      {
        a: [0.1, 0.4, s * 0.8],
        b: [1.35, 0.34, s * 0.95],
        r: [0.24, 0.16],
        hue: 2,
        bone: 8 + i * 2,
        when: 0,
        fine: 0.72,
        flex: [0, 0],
      },
      {
        a: [-0.3, 2.9, s * 0.8],
        b: [0.1, 0.45, s * 0.8],
        r: [0.26, 0.22],
        bone: 8 + i * 2,
        from: 7 + i * 2,
        when: 0.04,
        fine: 0.76,
        flex: [0.14, 0],
      },
      {
        a: [0.1, 5.5, s * 0.75],
        b: [-0.3, 2.9, s * 0.8],
        r: [0.42, 0.28],
        bone: 7 + i * 2,
        from: 0,
        when: 0.2,
        fine: 0.8,
        flex: [0.3, 0.14],
      },
    ]),
    {
      a: [-1.5, 6.1, 0],
      b: [1.2, 6.4, 0],
      r: [1.05, 1.15],
      bone: 0,
      when: 0.42,
      hue: PALE,
      flex: [0.4, 0.45],
    },
    {
      a: [-1.9, 6.1, 0],
      b: [-4, 5.4, 0],
      r: [0.7, 1.15],
      bone: 15,
      from: 0,
      when: 0.6,
      fine: 0.9,
      flex: [0.5, 0.9],
      flat: [[0.3, 1, 0], 0.3],
      sheet: true,
      hue: 3,
    },
    {
      a: [1.6, 6.7, 0],
      b: [3.1, 7.8, 0],
      r: [0.74, 0.44],
      hue: PALE,
      bone: 1,
      from: 0,
      when: 0.66,
      fine: 0.9,
      flex: [0.5, 0.6],
    },
    {
      a: [3.15, 7.9, 0],
      b: [3.4, 10, 0],
      r: [0.38, 0.32],
      bone: 2,
      from: 1,
      when: 0.74,
      fine: 0.82,
      flex: [0.6, 0.72],
      hue: PALE,
    },
    {
      a: [3.4, 10, 0],
      b: [3.7, 12.4, 0],
      r: [0.32, 0.3],
      bone: 3,
      from: 2,
      when: 0.82,
      fine: 0.8,
      flex: [0.72, 0.85],
      hue: PALE,
    },
    {
      a: [3.9, 12.8, 0],
      b: [4.5, 13, 0],
      r: [0.5, 0.6],
      bone: 5,
      from: 4,
      when: 0.92,
      fine: 0.8,
      flex: [0.85, 0.9],
      hue: PALE,
    },
    ...both((s, i) => [
      {
        a: [-0.5, 7, s * 1],
        b: [-0.9, 7, s * 4.8],
        r: [1.25, 1.75],
        bone: 11 + i * 2,
        from: 0,
        when: 0.62,
        flex: [0.4, 0.7],
        flat: [[0, 1, 0], 0.2],
        sheet: true,
        hue: PALE,
      },
      {
        a: [-0.95, 7, s * 4.85],
        b: [-1.3, 7, s * 7.4],
        r: [1.85, 1.75],
        hue: 1,
        bone: 12 + i * 2,
        from: 11 + i * 2,
        when: 0.82,
        flex: [0.7, 0.9],
        flat: [[0, 1, 0], 0.2],
        sheet: true,
      },
      {
        // black at the end, swept back to a point: a wing and no hand
        a: [-1.35, 7, s * 7.45],
        b: [-3.1, 7, s * 11.2],
        r: [1.7, 0.3],
        hue: 4,
        bone: 12 + i * 2,
        when: 0.92,
        fine: 0.9,
        flex: [0.9, 1],
        flat: [[0, 1, 0], 0.2],
        sheet: true,
      },
    ]),
  ],
};

// ---- a wolf as large as a hill: high in front, low behind, a long snout. Its bones are those of the bull ----
const LEGW: [number, number][] = [
  [2.1, -1.15],
  [2.1, 1.15],
  [-3.5, -1.1],
  [-3.5, 1.1],
];
const wolf: Shape = {
  bones: [
    { up: -1, at: [-0.8, 6.2, 0] },
    { up: 0, at: [0.4, 6.6, 0] },
    { up: 1, at: [2.6, 7.6, 0] },
    { up: 2, at: [4.4, 9.4, 0] },
    { up: 3, at: [5.6, 8.4, 0] },
    ...legBones(LEGW, 5.6, 3),
    { up: 0, at: [-4.2, 6.6, 0] },
    { up: 13, at: [-6.6, 5.8, 0] },
  ],
  parts: [
    ...four(LEGW, 5.6, 3, 0.95),
    { a: [-3.4, 6.4, 0], b: [-0.4, 6.3, 0], r: [1.15, 1.25], bone: 0, when: 0.4, flex: [0.4, 0.4], flat: [[0, 0, 1], 0.86] },
    { a: [0, 6.5, 0], b: [1.9, 6.9, 0], r: [1.6, 1.75], bone: 1, from: 0, when: 0.5, flex: [0.4, 0.5], flat: [[0, 0, 1], 0.86] },
    { a: [2.4, 7.2, 0], b: [3.9, 8.6, 0], r: [1.75, 1.35], bone: 2, from: 1, when: 0.65, flex: [0.5, 0.6] },
    { a: [4.7, 9.8, 0], b: [5.6, 9.6, 0], r: [1.35, 1.1], bone: 3, from: 2, when: 0.8, fine: 0.9, flex: [0.7, 0.8] },
    { a: [6.4, 9.1, 0], b: [8.3, 8.5, 0], r: [0.72, 0.45], bone: 3, when: 0.85, fine: 0.8, flex: [0.8, 0.9], hue: PALE },
    { a: [6.2, 8.2, 0], b: [7.9, 7.6, 0], r: [0.42, 0.32], bone: 4, when: 0.85, fine: 0.76, flex: [0.8, 0.9], hue: PALE },
    ...both((s) => [{ a: [4.4, 11.15, s * 1], b: [4.3, 11.5, s * 1.15], r: [0.66, 0.6], bone: 3, when: 0.92, fine: 0.74, flex: [0.9, 1], flat: [[1, 0, 0], 0.4] }]),
    { a: [-4.4, 6.4, 0], b: [-6.6, 5.6, 0], r: [0.6, 1.02], bone: 13, from: 0, when: 0.6, flex: [0.6, 0.8] },
    { a: [-6.9, 5.5, 0], b: [-8.9, 5, 0], r: [1, 0.35], bone: 14, from: 13, when: 0.7, fine: 0.9, flex: [0.8, 1], hue: PALE },
  ],
};

// ---- one nobody has seen before: a head to lean on, a ram's curls, round ears, four wings and a tail that does not end. What is wool is
// sheep, and what is not is not ----
// bones: 0 body, 1 chest, 2 neck, 3 head, 4 jaw, 5-12 legs, 13-15 tail, 16-19 wings (inner, outer; left, right), 20/21 hind wings, 22/23 ears
const LEGF: [number, number][] = [
  [2, -1.35],
  [2, 1.35],
  [-2.7, -1.4],
  [-2.7, 1.4],
];
const friend: Shape = {
  bones: [
    { up: -1, at: [-0.4, 6, 0] },
    { up: 0, at: [1.2, 6.3, 0] },
    { up: 1, at: [3, 7.2, 0] },
    { up: 2, at: [5, 8.8, 0] },
    { up: 3, at: [6.7, 8, 0] },
    ...legBones(LEGF, 4.4, 2.4),
    { up: 0, at: [-4.2, 6.4, 0] },
    { up: 13, at: [-7.4, 6.6, 0] },
    { up: 14, at: [-10.6, 7.4, 0] },
    ...[-1, 1].flatMap((s, i) => [
      { up: 1, at: [0.6, 7.6, s * 1.4] as V },
      { up: 16 + i * 2, at: [0.1, 7.8, s * 6] as V },
    ]),
    ...[-1, 1].map((s) => ({ up: 0, at: [-2.2, 7.2, s * 1.2] as V })),
    ...[-1, 1].map((s) => ({ up: 3, at: [5.3, 10.2, s * 1.2] as V })),
  ],
  parts: [
    ...four(LEGF, 4.4, 2.4, 0.95).map((q) => ({ ...q, kin: true })),
    { a: [-3.3, 6, 0], b: [-0.2, 6.1, 0], r: [1.55, 2.1], bone: 0, when: 0.3, flex: [0.4, 0.4] },
    { a: [0.2, 6.2, 0], b: [2.5, 6.8, 0], r: [2.1, 1.8], bone: 1, from: 0, when: 0.4, flex: [0.4, 0.5] },
    { a: [-3.7, 7.7, 0], b: [1.9, 8.75, 0], r: [0.55, 0.62], bone: 0, from: 1, when: 0.5, fine: 0.9, flex: [0.4, 0.5], kin: true },
    { a: [3, 7.3, 0], b: [4.7, 8.5, 0], r: [1.75, 1.4], bone: 2, from: 1, when: 0.55, flex: [0.5, 0.6], kin: true },
    { a: [5.8, 9.2, 0], b: [7.1, 8.9, 0], r: [1.7, 1.4], bone: 3, from: 2, when: 0.75, fine: 0.86, flex: [0.6, 0.7], hue: PALE },
    { a: [8, 8.3, 0], b: [8.7, 8.1, 0], r: [0.9, 0.8], bone: 3, when: 0.8, fine: 0.82, flex: [0.7, 0.8], hue: PALE },
    { a: [7.5, 7.4, 0], b: [8.4, 7.2, 0], r: [0.52, 0.46], bone: 4, when: 0.8, fine: 0.78, flex: [0.7, 0.8], hue: PALE },
    ...both((s, i): Part[] => [
      // curls
      { a: [5.5, 10.1, s * 1.5], b: [4.5, 10.1, s * 2.4], r: [0.55, 0.55], bone: 3, when: 0.86, fine: 0.8, flex: [0.7, 0.7], hue: 5 },
      { a: [4.2, 9.8, s * 2.6], b: [4.2, 8.6, s * 2.9], r: [0.54, 0.5], bone: 3, when: 0.88, fine: 0.8, flex: [0.7, 0.8], hue: 5 },
      { a: [4.5, 8.2, s * 2.9], b: [5.5, 7.9, s * 2.8], r: [0.46, 0.34], bone: 3, when: 0.9, fine: 0.78, flex: [0.8, 0.9], hue: 5 },
      // ears one could sleep in
      { a: [5.3, 11.9, s * 2.1], b: [5.25, 12.5, s * 2.5], r: [1.55, 1.5], bone: 22 + i, from: 3, when: 0.95, fine: 0.9, flex: [0.8, 1], flat: [[1, 0, 0], 0.22], kin: true },
      // white wings with black fingers
      { a: [0.8, 7.6, s * 1.5], b: [0.2, 7.8, s * 5.9], r: [1.9, 2.3], bone: 16 + i * 2, from: 1, when: 0.55, flex: [0.4, 0.7], flat: [[0, 1, 0], 0.2], sheet: true, hue: PALE },
      { a: [0.1, 7.8, s * 6], b: [-1, 7.8, s * 9.6], r: [2.3, 1.9], bone: 17 + i * 2, from: 16 + i * 2, when: 0.75, flex: [0.7, 0.9], flat: [[0, 1, 0], 0.2], sheet: true, hue: 1 },
      { a: [-1.1, 7.8, s * 9.7], b: [-3.4, 7.8, s * 13.6], r: [1.8, 0.35], bone: 17 + i * 2, when: 0.9, fine: 0.9, flex: [0.9, 1], flat: [[0, 1, 0], 0.2], sheet: true, hue: 4 },
      { a: [-2.2, 7.2, s * 1.3], b: [-3.3, 7.3, s * 5.4], r: [1.4, 1.75], bone: 20 + i, from: 0, when: 0.6, flex: [0.4, 0.8], flat: [[0, 1, 0], 0.2], sheet: true, kin: true },
      { a: [-3.4, 7.3, s * 5.5], b: [-5.4, 7.3, s * 8.2], r: [1.65, 0.4], bone: 20 + i, when: 0.8, fine: 0.94, flex: [0.8, 1], flat: [[0, 1, 0], 0.2], sheet: true, kin: true },
    ]),
    { a: [-4.2, 6.4, 0], b: [-7.4, 6.6, 0], r: [1, 0.66], bone: 13, from: 0, when: 0.5, flex: [0.5, 0.7], kin: true },
    { a: [-7.5, 6.6, 0], b: [-10.6, 7.4, 0], r: [0.64, 0.52], bone: 14, from: 13, when: 0.65, flex: [0.7, 0.8], kin: true },
    { a: [-10.7, 7.4, 0], b: [-12.4, 8.3, 0], r: [0.5, 0.46], bone: 15, from: 14, when: 0.75, flex: [0.8, 0.9], kin: true },
    { a: [-13, 8.7, 0], b: [-14, 9.3, 0], r: [0.95, 0.5], bone: 15, when: 0.85, flex: [0.9, 1], hue: 4 },
  ],
};

// ---- the snake: frames along its own track. Bones 0..FR-1 lie behind the head, FR is the head, FR+1 the jaw ----
export const FR = 34;
const snakeParts = (len: number, r: number): Part[] => [
  {
    a: [-len, 0, 0],
    b: [-len * 0.6, 0, 0],
    r: [r * 0.1, r * 0.86],
    bone: -1,
    when: 0.05,
    fine: 0.95,
    flex: [0.55, 0.3],
  },
  {
    a: [-len * 0.6, 0, 0],
    b: [-r * 5.5, 0, 0],
    r: [r * 0.9, r * 0.86],
    bone: -1,
    when: 0.3,
    flex: [0.25, 0.5],
  },
  {
    // a thin neck, so that the head is one
    a: [-r * 5.5, 0, 0],
    b: [-r * 1.4, 0, 0],
    r: [r * 0.84, r * 0.5],
    bone: -1,
    when: 0.6,
    fine: 0.92,
    flex: [0.5, 0.6],
  },
  {
    // broad behind, flat, blunt in front
    a: [-r * 0.35, r * 0.2, 0],
    b: [r * 2.3, r * 0.05, 0],
    r: [r * 1.85, r * 1.1],
    bone: FR,
    when: 0.9,
    fine: 0.86,
    flex: [0.6, 0.8],
    flat: [[0, 1, 0], 0.5],
    hue: PALE,
  },
  {
    a: [r * 0.1, -r * 0.85, 0],
    b: [r * 2.1, -r * 0.8, 0],
    r: [r * 1.3, r * 0.85],
    bone: FR + 1,
    when: 0.94,
    fine: 0.82,
    flex: [0.6, 0.85],
    flat: [[0, 1, 0], 0.3],
    hue: PALE,
  },
];

const SHAPES = [bull, bull, crane, wolf, friend];
/** the parts of a shape, for the little pictures on the screen: seen from the side */
export const partsOf = (k: number): Part[] =>
  k === SNAKE ? snakeParts(20, 1) : SHAPES[k].parts;

export interface Seats {
  kind: number;
  n: number;
  /** of them small ones */ few?: number;
  /** how large: world units for one unit of the drawing */ s: number;
  /** snake only: its length and thickness */ len: number;
  r: number;
  /** the place on the resting body */ p: Float32Array;
  /** which way is out */ nr: Float32Array;
  b1: Uint8Array;
  b2: Uint8Array;
  w: Float32Array;
  /** who wants to stand here, see Part.hue */ hue: Uint8Array;
  size: Float32Array;
  /** 1 = a place for a small one; only in a beast of two sizes */ kin?: Uint8Array;
  flex: Float32Array;
  /** 0..1: when it stands */ when: Float32Array;
  /** height when standing at rest, for the falling apart */ high: Float32Array;
  tall: number;
}
/** room one sheep takes on the skin */
const ROOM = 1.36;
const CAP = 6400;
const T = {
  n: 0,
  p: new Float32Array(CAP * 3),
  nr: new Float32Array(CAP * 3),
  t: new Float32Array(CAP),
  part: new Uint8Array(CAP),
  deep: new Float32Array(CAP),
};
const SL = 24,
  cum = new Float32Array(SL + 1);
/** how deep a point lies inside another part (negative = outside), in world units */
function depth(q: Part, s: number, x: number, y: number, z: number) {
  const [ax, ay, az] = q.a,
    dx = (q.b[0] - ax) * s,
    dy = (q.b[1] - ay) * s,
    dz = (q.b[2] - az) * s,
    px = x - ax * s,
    py = y - ay * s,
    pz = z - az * s,
    t = clamp(
      (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1),
      0,
      1,
    ),
    r = (q.r[0] + (q.r[1] - q.r[0]) * t) * s;
  let ex = px - dx * t,
    ey = py - dy * t,
    ez = pz - dz * t;
  if (q.flat) {
    const [f, k] = q.flat,
      l = hypot(...f),
      d = (ex * f[0] + ey * f[1] + ez * f[2]) / l,
      m = d / k - d;
    ex += (f[0] / l) * m;
    ey += (f[1] / l) * m;
    ez += (f[2] / l) * m;
  }
  return r - hypot(ex, ey, ez);
}
/** lays the skin of all parts at this size; how many sheep that takes. It pauses after every bite of work: who has no time to lose takes
 *  one in each tick, but must not begin another in between */
function* lay(parts: Part[], s: number, dense: number, only?: (k: number) => boolean): Generator<void, number> {
  let n = 0,
    did = 0;
  for (let k = 0; k < parts.length; k++) {
    if (only && !only(k)) continue;
    if (did > 14000) {
      did = 0;
      yield;
    }
    const q = parts[k],
      fine = (q.fine ?? 1) * dense,
      dx = (q.b[0] - q.a[0]) * s,
      dy = (q.b[1] - q.a[1]) * s,
      dz = (q.b[2] - q.a[2]) * s,
      L = hypot(dx, dy, dz),
      ax = dx / L,
      ay = dy / L,
      az = dz / L,
      ra = q.r[0] * s,
      rb = q.r[1] * s,
      thin = q.one || max(ra, rb) < 0.62 * fine;
    // two directions across the tube
    let [vx, vy, vz] = q.flat ? q.flat[0] : abs(ay) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const d = vx * ax + vy * ay + vz * az;
    vx -= ax * d;
    vy -= ay * d;
    vz -= az * d;
    const vl = hypot(vx, vy, vz);
    vx /= vl;
    vy /= vl;
    vz /= vl;
    const ux = ay * vz - az * vy,
      uy = az * vx - ax * vz,
      uz = ax * vy - ay * vx,
      fl = q.flat ? q.flat[1] : 1;
    if (q.sheet) {
      // one layer, row after row, every second row half a place further
      const rows = max(2, Math.round((L + 0.3 * fine) / (1.02 * fine)));
      for (let i = 0; i < rows; i++) {
        const u = (i + 0.5) / rows,
          p = u * L,
          half = ra + (rb - ra) * u,
          c = max(1, Math.round((2 * half) / (1.1 * fine) + (i % 2) * 0.5));
        for (let j = 0; j < c && n < CAP; j++) {
          const w = c < 2 ? 0 : ((j + 0.5) / c - 0.5) * 2 * half,
            x = q.a[0] * s + ax * p + ux * w,
            y = q.a[1] * s + ay * p + uy * w,
            z = q.a[2] * s + az * p + uz * w;
          let out = false;
          for (let o = 0; o < parts.length && !out; o++) out = o !== k && !parts[o].sheet && depth(parts[o], s, x, y, z) > 0.5 * dense;
          if (out) continue;
          T.p.set([x, y, z], n * 3);
          T.nr.set([vx, vy, vz], n * 3);
          T.t[n] = u;
          T.part[n] = k;
          T.deep[n] = 0.01 * abs(w);
          n++;
        }
      }
      continue;
    }
    let m = 0;
    if (q.one) m = 1;
    else if (thin) m = Math.round((L + 0.12) / (0.98 * fine));
    else {
      const all = L + ra + rb;
      cum[0] = 0;
      for (let i = 0; i < SL; i++) {
        const p = ((i + 0.5) / SL) * all - ra,
          r =
            p < 0
              ? sqrt(max(0, ra * ra - p * p))
              : p > L
                ? sqrt(max(0, rb * rb - (p - L) ** 2))
                : ra + ((rb - ra) * p) / L,
          // the skin of a round end is as large as that of a tube of the same length
          skin = p < 0 ? ra : p > L ? rb : r;
        cum[i + 1] = cum[i] + skin * 2 * PI * (0.5 + 0.5 * fl) * (all / SL);
      }
      m = max(1, Math.round(cum[SL] / (ROOM * fine * fine)));
    }
    let j = 0;
    did += m * parts.length;
    for (let i = 0; i < m && n < CAP; i++) {
      let p,
        r = 0,
        cap = 0;
      if (thin) p = ((i + 0.5) / m) * L;
      else {
        const want = ((i + 0.5) / m) * cum[SL];
        while (j < SL - 1 && cum[j + 1] < want) j++;
        p =
          ((j + (want - cum[j]) / (cum[j + 1] - cum[j] || 1)) / SL) *
            (L + ra + rb) -
          ra;
        if (p < 0) {
          r = sqrt(max(0, ra * ra - p * p));
          cap = p / ra;
        } else if (p > L) {
          r = sqrt(max(0, rb * rb - (p - L) ** 2));
          cap = (p - L) / rb;
        } else r = ra + ((rb - ra) * p) / L;
      }
      const g = i * GOLD + k,
        cu = cos(g),
        cv = sin(g),
        x = q.a[0] * s + ax * p + (ux * cu + vx * cv * fl) * r,
        y = q.a[1] * s + ay * p + (uy * cu + vy * cv * fl) * r,
        z = q.a[2] * s + az * p + (uz * cu + vz * cv * fl) * r;
      // inside another part nobody would see it
      let deep = 0,
        out = false;
      for (let o = 0; o < parts.length; o++) {
          if (o === k || parts[o].sheet) continue;
          const e = depth(parts[o], s, x, y, z);
          if (e > (q.one ? 9 : thin ? 0.2 : 0.4) * dense) {
            out = true;
            break;
          }
          if (e > deep - 0.4) deep = max(deep, e + 0.4);
        }
      if (out) continue;
      T.p[n * 3] = x;
      T.p[n * 3 + 1] = y;
      T.p[n * 3 + 2] = z;
      const c = sqrt(max(0, 1 - cap * cap)),
        // across a flat thing "out" points up or down sooner
        nu = cu * c * (thin ? 0.3 : 1),
        nv = ((cv * c) / fl) * (thin ? 0.3 : 1);
      let nx = ax * cap + ux * nu + vx * nv,
        ny = ay * cap + uy * nu + vy * nv,
        nz = az * cap + uz * nu + vz * nv;
      const nl = hypot(nx, ny, nz) || 1;
      T.nr[n * 3] = nx / nl;
      T.nr[n * 3 + 1] = ny / nl;
      T.nr[n * 3 + 2] = nz / nl;
      T.t[n] = clamp(p / L, 0, 1);
      T.part[n] = k;
      T.deep[n] = deep;
      n++;
    }
  }
  T.n = n;
  return n;
}
/** seats for exactly n animals. The last few are kept: a flock changes its mind more often than its number */
/** A small flock makes itself small: more of them to a leg, or a calf of sixty would be a lump */
export const crouch = (n: number) => 0.78 + 0.22 * smooth((n - 60) / 200);
export function seatsFor(kind: number, n: number, dense = kind === SNAKE ? 1 : crouch(n)): Seats {
  const old = kept.find((q) => q.kind === kind && q.n === n && q.dense === dense);
  if (old) return old;
  const q = { ...build(kind, n, dense), dense };
  kept.unshift(q);
  if (kept.length > 9) kept.pop();
  return q;
}
const kept: (Seats & { dense: number })[] = [];
const mixed: Seats[] = [];
export const readyOf = (kind: number, n: number, m: number) => mixed.find((q) => q.kind === kind && q.n === n + m && q.few === m);
/** One beast of two sizes: n sheep and m small ones. The body and the legs are sheep; hump, neck, head and tail are the small ones,
 *  who come as small as they must to cover it exactly */
export function seatsOf(kind: number, n: number, m: number): Seats {
  const old = readyOf(kind, n, m);
  if (old) return old;
  const it = seatsIn(kind, n, m);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
/** the same, one piece of work at a time: made ready while the flock runs about */
export function* seatsIn(kind: number, n: number, m: number): Generator<void, Seats> {
  const { parts } = SHAPES[kind] === undefined || kind === SNAKE ? bull : SHAPES[kind],
    area = parts.map((q) => (q.r[0] + q.r[1]) * hypot(q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]) + q.r[0] ** 2 + q.r[1] ** 2),
    whole = area.reduce((x, y) => x + y, 0),
    want = (whole * m * 0.38) / (n + m * 0.38),
    small = new Uint8Array(parts.length);
  // from the head backwards, as many parts as the small ones can cover; unless the drawing says who stands where
  let sum = 0;
  if (kind === FRIEND) parts.forEach((q, k) => (small[k] = q.kin ? 1 : 0));
  else for (const k of parts.map((_, i) => i).sort((u, v) => parts[v].when - parts[u].when)) {
    if (sum + area[k] * 0.6 > want) continue;
    small[k] = 1;
    sum += area[k];
  }
  const A = yield* solve(kind, n, 1, (k) => !small[k]);
  yield;
  const B = yield* solve(kind, m, 1, (k) => small[k] === 1, A.s);
  yield;
  const all = n + m,
    q: Seats = { ...A, n: all, kin: new Uint8Array(all).fill(1, n), few: m };
  for (const k of ['p', 'nr', 'b1', 'b2', 'w', 'hue', 'size', 'flex', 'when', 'high'] as const) {
    const u = A[k],
      v = B[k],
      o = new (u.constructor as { new (n: number): typeof u })(u.length + v.length);
    o.set(u);
    o.set(v, u.length);
    (q as unknown as Record<string, unknown>)[k] = o;
  }
  // heights as a share of the whole again
  q.tall = max(A.tall, B.tall);
  for (let i = 0; i < all; i++) q.high[i] = q.p[i * 3 + 1] / q.tall;
  mixed.unshift(q);
  if (mixed.length > 4) mixed.pop();
  return q;
}
/** thousands of them in one shape, one bite at a time, long before they are needed; what is ready is kept */
export function* seatsBit(kind: number, n: number, few = 0): Generator<void, Seats> {
  const old = big.find((q) => q.kind === kind && q.n === n + few && (q.few ?? 0) === few);
  if (old) return old;
  const q = few ? yield* seatsIn(kind, n, few) : yield* solve(kind, n, 1);
  big.unshift(q);
  if (big.length > 6) big.pop();
  return q;
}
const big: Seats[] = [];
/** n = all of them, few of them small ones */
export function seatsReady(kind: number, n: number, few = 0): Seats {
  const it = seatsBit(kind, n - few, few);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
/** at = the body has this size already, and those who come make themselves as small as it takes */
function build(kind: number, n: number, dense: number): Seats {
  const it = solve(kind, n, dense);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
function* solve(kind: number, n: number, dense: number, only?: (k: number) => boolean, at = 0): Generator<void, Seats> {
  n = max(4, n);
  const snake = kind === SNAKE,
    r = n > 2600 ? 3 : min(2.15, 0.46 * (n / 24) ** 0.44),
    shape = SHAPES[kind],
    get = (k: number) => (snake ? snakeParts(k, r) : shape.parts),
    count = (k: number) => (snake ? lay(get(k), 1, dense) : at ? lay(get(k), at, 1 / k, only) : lay(get(k), k, dense, only));
  // the smallest body that has room for everybody
  let k = snake ? n / (2 * PI * r * 0.8) + 3 : at ? 1.6 : sqrt(n * dense * dense) / 11.5,
    lo = 0,
    hi = 0;
  for (let i = 0; i < 12; i++) {
    yield;
    const c = yield* count(k);
    if (c >= n) hi = k;
    else lo = k;
    if (c >= n && c <= n * 1.012 + 1) break;
    k =
      hi && lo && i > 2
        ? (lo + hi) / 2
        : snake
          ? k * clamp((n * 1.004 + 0.5) / c, 0.5, 2)
          : k * sqrt(clamp((n * 1.004 + 0.5) / c, 0.4, 2.5));
    if (hi && lo && (k <= lo || k >= hi)) k = (lo + hi) / 2;
  }
  if (T.n < n) {
    k = hi || k * 1.05;
    while ((yield* count(k)) < n) k *= 1.03;
  }
  if (at) {
    dense = 1 / k;
    k = at;
  }
  const parts = get(k),
    s = snake ? 1 : k;
  // too many: those most buried go home
  const keep = Array.from({ length: T.n }, (_, i) => i);
  if (T.n > n) {
    keep.sort((a, b) => T.deep[a] - T.deep[b] || a - b);
    keep.length = n;
    keep.sort((a, b) => a - b);
  }
  const q: Seats = {
    kind,
    n,
    s,
    len: snake ? k : 0,
    r,
    p: new Float32Array(n * 3),
    nr: new Float32Array(n * 3),
    b1: new Uint8Array(n),
    b2: new Uint8Array(n),
    w: new Float32Array(n),
    hue: new Uint8Array(n),
    size: new Float32Array(n),
    flex: new Float32Array(n),
    when: new Float32Array(n),
    high: new Float32Array(n),
    tall: 0,
  };
  for (let i = 0; i < n; i++) {
    const c = keep[i],
      P = parts[T.part[c]],
      t = T.t[c],
      size = (P.fine ?? 1) * dense;
    for (let d = 0; d < 3; d++) {
      q.p[i * 3 + d] = T.p[c * 3 + d];
      q.nr[i * 3 + d] = T.nr[c * 3 + d];
    }
    q.hue[i] = P.hue ?? 0;
    if (!q.hue[i] && shape.spots && !snake)
      for (const [x, y, z, r0] of shape.spots)
        if (hypot(q.p[i * 3] / k - x, q.p[i * 3 + 1] / k - y, q.p[i * 3 + 2] / k - z) < r0) q.hue[i] = 1;
    q.size[i] = size;
    q.flex[i] = P.flex[0] + (P.flex[1] - P.flex[0]) * t;
    if (snake) {
      if (P.bone < 0) {
        const f = clamp((-q.p[i * 3] / k) * (FR - 1), 0, FR - 1.001),
          b = floor(f);
        q.b1[i] = b;
        q.b2[i] = b + 1;
        // black rings, as even as its bends. Their middle is filled first, so that few black sheep make thin rings and many broad ones, and
        // none is left over that would be a patch
        const u = -q.p[i * 3] / (r * 3.2) + 0.1,
          e = abs(u - floor(u) - 0.5) + abs((((i * 37) % 11) / 11 - 0.5) * 0.02);
        q.hue[i] = e < 0.32 ? max(1, 8 - floor(e * 25)) : PALE;
        q.w[i] = f - b;
        q.when[i] = 0.05 + 0.75 * (1 - -q.p[i * 3] / k);
        q.high[i] = 0;
      } else {
        q.b1[i] = q.b2[i] = P.bone;
        q.when[i] = P.when;
        q.high[i] = 1;
      }
    } else {
      // nobody stands in the ground
      q.p[i * 3 + 1] = max(q.p[i * 3 + 1], 0.74 * size);
      q.b1[i] = P.bone;
      q.b2[i] = P.from ?? P.bone;
      q.w[i] = P.from === undefined ? 0 : 0.5 * (1 - smooth(t * 2.4));
      const y = q.p[i * 3 + 1];
      q.high[i] = y;
      q.when[i] = P.when;
      q.tall = max(q.tall, y);
    }
  }
  if (snake) q.tall = r * 3.4;
  else
    for (let i = 0; i < n; i++) {
      q.high[i] /= q.tall;
      // legs, body, head; and in each of them from the bottom to the top
      q.when[i] = q.when[i] * 0.62 + q.high[i] * 0.38;
    }
  return q;
}

/** how a beast holds itself this moment */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** where in the step */ ph: number;
  /** 0 standing, 1 running */ go: number;
  t: number;
  /** leans into the turn */ roll: number;
  pitch: number;
  /** head down (-) or up (+) */ head: number;
  /** to the side */ look: number;
  /** the head on one side, so that the far horn does not stand above the near one */ cant: number;
  jaw: number;
  /** squash: 1 = as it is */ sq: number;
  /** crane: 1 = flying; the beat of the wings, -1 down to 1 up */ fly: number;
  beat: number;
  /** snake: how far the head shoots out; its raised neck, 0..1 */ out: number;
  /** how far the snake has crawled: its bends stay where they are on the ground */ way: number;
  up: number;
}
export const pose = (): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  ph: 0,
  go: 0,
  t: 0,
  roll: 0,
  pitch: 0,
  head: 0,
  look: 0,
  cant: 0,
  jaw: 0,
  sq: 1,
  fly: 0,
  beat: 0,
  out: 0,
  way: 0,
  up: 1,
});
/** twelve numbers a bone: three rows of (x, y, z, place) */
export const BONES = 40;
export const frames = () => new Float32Array(BONES * 12);
const J = new Float32Array(BONES * 3); // roll, yaw, pitch of every joint
/** bone = parent, then turned round its own joint */
function bend(M: Float32Array, sh: Shape, s: number, root: Pose) {
  const B = sh.bones,
    cy = cos(root.yaw),
    sy = sin(root.yaw),
    wide = 1 / sqrt(root.sq);
  for (let i = 0; i < B.length; i++) {
    const [px, py, pz] = B[i].at,
      cx = cos(J[i * 3]),
      sx = sin(J[i * 3]),
      cw = cos(J[i * 3 + 1]),
      sw = sin(J[i * 3 + 1]),
      cz = cos(J[i * 3 + 2]),
      sz = sin(J[i * 3 + 2]),
      // yaw * pitch * roll
      a = cw * cz,
      b = -cw * sz * cx - sw * sx,
      c = cw * sz * sx - sw * cx,
      d = sz,
      e = cz * cx,
      f = -cz * sx,
      g = sw * cz,
      h = -sw * sz * cx + cw * sx,
      k = sw * sz * sx + cw * cx,
      X = px * s,
      Y = py * s,
      Z = pz * s,
      o = i * 12,
      R = [a, b, c, X - (a * X + b * Y + c * Z), d, e, f, Y - (d * X + e * Y + f * Z), g, h, k, Z - (g * X + h * Y + k * Z)],
      u = B[i].up * 12;
    let U: ArrayLike<number>, v: number;
    if (u < 0) {
      U = [cy * wide, 0, -sy * wide, root.x, 0, root.sq, 0, root.y, sy * wide, 0, cy * wide, root.z];
      v = 0;
    } else {
      U = M;
      v = u;
    }
    for (let r = 0; r < 3; r++)
      for (let q = 0; q < 4; q++)
        M[o + r * 4 + q] =
          U[v + r * 4] * R[q] +
          U[v + r * 4 + 1] * R[4 + q] +
          U[v + r * 4 + 2] * R[8 + q] +
          (q === 3 ? U[v + r * 4 + 3] : 0);
  }
}
const set = (i: number, r: number, y: number, p: number) => {
  J[i * 3] = r;
  J[i * 3 + 1] = y;
  J[i * 3 + 2] = p;
};
/** length of a leg in the drawing: how far one step carries */
export const STRIDE = [4.9 * 0.6, 0, 5.4 * 0.46];
export function bones(M: Float32Array, q: Seats, P: Pose, track?: Track) {
  const { ph, go, t } = P;
  if (q.kind === SNAKE) {
    if (track) slither(M, q, P, track);
    return;
  }
  const idle = 1 - go;
  if (q.kind === CRANE) {
    const f = P.fly,
      w = 1 - f;
    set(
      0,
      P.roll,
      0,
      P.pitch * 0.6 + sin(ph * 2) * 0.03 * go * w + f * 0.02,
    );
    const nod = sin(ph * 2 + 0.6) * 0.09 * go * w + sin(t * 1.7) * 0.05 * idle;
    // in the air the neck goes forward
    set(1, 0, P.look * 0.2, nod + P.head * 0.25 - f * 0.35);
    set(2, 0, P.look * 0.3, nod - f * 0.75 + P.head * 0.35);
    set(3, 0, P.look * 0.3, -nod - f * 0.15 + P.head * 0.35);
    set(4, 0, P.look * 0.3, -nod * 0.6);
    set(5, 0, 0, -nod * 0.6 - P.head * 0.8 + f * 1.15 + P.jaw * 0.35);
    set(6, 0, 0, -P.jaw * 0.6);
    for (let i = 0; i < 2; i++) {
      const a = ph + i * PI,
        up = max(0, cos(a));
      // standing, one leg a little before the other
      set(7 + i * 2, 0, 0, sin(a) * 0.46 * go * w + up * 0.5 * go * w - f * 1.35 + (i ? 0.2 : -0.2) * idle * w);
      set(8 + i * 2, 0, 0, -up * 1.15 * go * w - f * 0.12);
      const s = i ? -1 : 1,
        // held high when it stands: that is what makes it a bird from afar
        rest = 0.66 + sin(t * 2.2) * 0.05 + sin(ph * 2) * 0.1 * go,
        r = rest * w + (P.beat * 0.75 + 0.12) * f;
      set(11 + i * 2, s * r, s * (-0.22 - 0.45 * max(0, sin(P.yaw)) * min(1, abs(cos(P.yaw)) * 1.6)) * w, 0);
      set(
        12 + i * 2,
        s * (-0.12 * w + (P.beat * 0.55 - 0.1) * f + sin(t * 2.2 + 0.7) * 0.06),
        s * 0.12 * w,
        0,
      );
    }
    set(15, 0, 0, -0.1 * w + f * 0.35 + sin(ph * 2 + 1) * 0.06 * go);
    bend(M, crane, q.s, P);
    return;
  }
  if (q.kind === FRIEND) {
    const f = P.fly,
      w = 1 - f,
      lazy = sin(t * 1.3);
    set(0, P.roll, 0, P.pitch + 0.03 * sin(t * 1.9) * f);
    set(1, 0, P.look * 0.1, 0.02 * lazy);
    set(2, 0, P.look * 0.4, P.head * 0.4 - 0.12 * f + 0.04 * sin(t * 1.7));
    set(3, 0.06 * sin(t * 0.9), P.look * 0.5, P.head * 0.6 + 0.1 * f + P.jaw * 0.25);
    set(4, 0, 0, -P.jaw * 0.7);
    for (let i = 0; i < 4; i++) {
      // in the air they hang down and paddle a little
      set(5 + i * 2, 0, 0, -f * (i < 2 ? 0.35 : 0.8) + 0.16 * f * sin(t * 2.3 + i * 1.7));
      set(6 + i * 2, 0, 0, -f * (i < 2 ? 0.7 : 0.3) + 0.12 * f * sin(t * 2.3 + i * 1.7 - 0.8));
    }
    set(13, 0, 0.12 * lazy, 0.06 * sin(t * 1.1) + 0.18 * w);
    set(14, 0, 0.2 * sin(t * 1.3 - 0.8), 0.1 * sin(t * 1.1 - 0.7) + 0.2 * w);
    set(15, 0, 0.26 * sin(t * 1.3 - 1.6), 0.12 * sin(t * 1.1 - 1.4) + 0.2 * w);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        rest = 0.75 + 0.05 * sin(t * 2.2);
      set(16 + i * 2, s * (rest * w + (P.beat * 0.55 + 0.14) * f), s * -0.2 * w, 0);
      set(17 + i * 2, s * (-0.35 * w + (P.beat * 0.42 - 0.12) * f), s * 0.1 * w, 0);
      set(20 + i, s * (0.45 * w + (0.3 - P.beat * 0.4) * f), 0, 0);
      set(22 + i, s * 0.1 * sin(t * 2.6 + i), s * 0.16 * f, -0.2 * f + 0.08 * sin(t * 3.1 + i * 2));
    }
    bend(M, friend, q.s, P);
    return;
  }
  // four legs: a rolling canter, the hind pair after the front pair
  const fast = P.head < -0.6 && go > 0.5,
    rock = sin(fast ? ph + 0.9 : ph * 2) * (fast ? 0.1 : 0.035) * go;
  set(0, P.roll, 0, P.pitch + rock);
  set(1, 0, P.look * 0.12, -rock * 0.7 + sin(t * 1.9) * 0.012 * idle);
  set(2, 0, P.look * 0.45, P.head * 0.55 - rock * 1.2 + sin(t * 1.9 + 0.5) * 0.03 * idle);
  set(3, P.cant, P.look * 0.5, P.head * 0.45 + P.jaw * 0.3 + sin(ph + 2) * 0.06 * go);
  set(4, 0, 0, -P.jaw * 0.75);
  for (let i = 0; i < 4; i++) {
    // a trot: two legs across from each other always stand, so that one sees four. Only a charge is a gallop
    const a = ph + (fast ? [0, 0.75, PI + 0.2, PI + 0.95] : [0, PI, PI + 0.35, 0.35])[i],
      up = max(0, cos(a)),
      w = fast ? 0.7 : 0.46;
    set(5 + i * 2, 0, 0, sin(a) * w * go + (i < 2 ? up * 0.3 : up * 0.1) * go);
    set(6 + i * 2, 0, 0, (i < 2 ? -1 : -0.6) * up * 1.05 * go);
  }
  set(13, sin(t * 3.1) * 0.22, 0, 0.12 * go + sin(ph) * 0.1 * go);
  set(14, sin(t * 3.1 - 0.8) * 0.4, 0, 0.15 * go);
  bend(M, SHAPES[q.kind], q.s, P);
}

/** so many times larger, about a point */
export function grow(M: Float32Array, k: number, x: number, y: number, z: number) {
  for (let i = 0; i < BONES; i++)
    for (let r = 0; r < 3; r++) {
      const o = i * 12 + r * 4,
        c = r === 0 ? x : r === 1 ? y : z;
      M[o] *= k;
      M[o + 1] *= k;
      M[o + 2] *= k;
      M[o + 3] = c + (M[o + 3] - c) * k;
    }
}
/** the way the snake's head has gone, newest first; a point every half unit */
export const STEP = 0.5,
  TRACK = 440;
export interface Track {
  x: Float32Array;
  z: Float32Array;
  /** the newest */ i: number;
  /** how far the head has gone since the last point */ rest: number;
}
export const track = (): Track => ({
  x: new Float32Array(TRACK),
  z: new Float32Array(TRACK),
  i: 0,
  rest: 0,
});
const spine = new Float32Array((FR + 1) * 3);
function slither(M: Float32Array, q: Seats, P: Pose, tr: Track) {
  const L = q.len,
    // the front of it stands up
    neck = min(L * 0.36, q.r * 5.2),
    H = q.r * 3.1 * P.up,
    fold = 0.36,
    turns = 6.283 / (7 + 7.5 * q.r),
    wide = q.r * 1.7 * clamp((P.up - 0.5) * 2, 0, 1),
    at = (d: number, o: number, y: number) => {
      let ax, az, bx, bz, u;
      if (d < tr.rest) {
        // before the first point lies the head itself
        ax = P.x;
        az = P.z;
        bx = tr.x[tr.i];
        bz = tr.z[tr.i];
        u = d / tr.rest;
      } else {
        const f = min(TRACK - 2.01, (d - tr.rest) / STEP),
          a = floor(f),
          i = (tr.i - a + TRACK) % TRACK,
          j = (i - 1 + TRACK) % TRACK;
        u = f - a;
        ax = tr.x[i];
        az = tr.z[i];
        bx = tr.x[j];
        bz = tr.z[j];
      }
      // bend after bend, the head draws them and the rest goes through them; in the crack it lies straight
      const s = P.way - d,
        wave = s > 0 ? sin(s * turns) * wide * clamp(s / 5, 0, 1) * smooth((d - q.r * 1.5) / (q.r * 5)) : 0,
        lx = ax - bx,
        lz = az - bz,
        l = hypot(lx, lz) || 1;
      spine[o] = ax + (bx - ax) * u - (lz / l) * wave;
      spine[o + 1] = y;
      spine[o + 2] = az + (bz - az) * u + (lx / l) * wave;
    };
  const c = cos(P.yaw),
    s = sin(P.yaw),
    lift = q.r + 0.3;
  for (let k = 0; k <= FR; k++) {
    const d = (min(k, FR - 1) / (FR - 1)) * L + (k === FR ? 0.4 : 0),
      u = clamp(d / neck, 0, 1),
      e = u * u * (3 - 2 * u),
      g = max(0, d - neck * (1 - fold)) * 1,
      dd = d < neck ? neck * fold * u * u : g;
    // breathing runs down the back
    const y =
      (lift + H * (1 - e)) * P.sq +
      sin(P.t * 2.4 - d * 0.35) * 0.1 * q.r * (1 - P.go);
    at(dd, k * 3, y + P.y);
    const o = P.out * (1 - u) + sin(P.t * 1.6) * 0.25 * q.r * (1 - u) * (1 - P.go);
    spine[k * 3] += c * o - s * P.look * q.r * (1 - u);
    spine[k * 3 + 2] += s * o + c * P.look * q.r * (1 - u);
    spine[k * 3 + 1] -= min(P.out * 0.16, H * 0.75) * (1 - u);
  }
  let hx = c,
    hz = s;
  for (let k = 0; k <= FR + 1; k++) {
    let x, y, z, tx, ty, tz;
    if (k >= FR) {
      x = spine[0];
      y = spine[1] + q.r * 0.25;
      z = spine[2];
      const p = P.head * 0.5 + P.jaw * (k === FR ? 0.45 : -0.4) - 0.12;
      // it may look to the side
      const w = P.yaw + P.look * 0.62;
      tx = cos(w) * cos(p);
      ty = sin(p);
      tz = sin(w) * cos(p);
    } else {
      const a = max(0, k - 1) * 3,
        b = (k + 1) * 3;
      x = spine[k * 3];
      y = spine[k * 3 + 1];
      z = spine[k * 3 + 2];
      tx = spine[a] - spine[b];
      ty = spine[a + 1] - spine[b + 1];
      tz = spine[a + 2] - spine[b + 2];
      const l = hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
    }
    // sideways: level with the ground
    const h = hypot(tx, tz);
    if (h > 0.05) {
      hx = tx / h;
      hz = tz / h;
    }
    const sx = -hz,
      sz = hx,
      ux = sz * -ty,
      uz = sx * ty,
      uy = tx * sz - tz * sx,
      o = k * 12,
      // the drawing lies straight behind the head: take that length out again
      X = k >= FR ? 0 : -(k / (FR - 1)) * L,
      w = 1 / sqrt(P.sq);
    M[o] = tx;
    M[o + 1] = ux * P.sq;
    M[o + 2] = sx * w;
    M[o + 3] = x - tx * X;
    M[o + 4] = ty;
    M[o + 5] = uy * P.sq;
    M[o + 6] = 0;
    M[o + 7] = y - ty * X;
    M[o + 8] = tz;
    M[o + 9] = uz * P.sq;
    M[o + 10] = sz * w;
    M[o + 11] = z - tz * X;
  }
}
/** Lays a wavy track behind a snake that has only just come to be. Where a wall or its own body is in the way it feels for the next
 *  free direction, so it never lies in a heap */
export function coil(tr: Track, x: number, z: number, yaw: number, fit?: (p: { x: number; z: number }) => void, r = 1) {
  const p = { x, z },
    w = { x, z },
    near = 2.6 * r;
  tr.rest = 0;
  tr.i = 0;
  tr.x[0] = x;
  tr.z[0] = z;
  let bent = 0;
  for (let k = 1; k < TRACK; k++) {
    const d = k * STEP,
      a = yaw + PI + bent + smooth(d / 5) * 1.25 * sin((d - 2) * 0.36);
    let best = -1e9,
      bx = p.x,
      bz = p.z,
      bo = 0;
    for (const o of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.1, -2.1]) {
      w.x = p.x + cos(a + o) * STEP * 3;
      w.z = p.z + sin(a + o) * STEP * 3;
      const ox = w.x,
        oz = w.z;
      fit?.(w);
      let v = -hypot(w.x - ox, w.z - oz) * 6 - abs(o);
      // not over itself
      for (let j = k - floor((near * 2) / STEP); j > 0; j -= 3) {
        const e = hypot(w.x - tr.x[TRACK - j], w.z - tr.z[TRACK - j]);
        if (e < near) v -= (near - e) * 3;
      }
      if (v > best) {
        best = v;
        bo = o;
        const l = hypot(w.x - p.x, w.z - p.z) || 1;
        bx = p.x + ((w.x - p.x) / l) * STEP;
        bz = p.z + ((w.z - p.z) / l) * STEP;
      }
      if (!o && v > -0.02) break;
    }
    bent += bo * 0.35;
    p.x = bx;
    p.z = bz;
    tr.x[TRACK - k] = p.x;
    tr.z[TRACK - k] = p.z;
  }
}
/** a body that lies on itself or in too tight a bend moves apart, a little in every tick */
export function loosen(tr: Track, len: number, r: number, fit: (p: { x: number; z: number }) => void, stay: (p: { x: number; z: number }) => boolean) {
  const n = min(TRACK - 2, Math.ceil(len / STEP) + 2),
    J = 4,
    near = 2.3 * r,
    at = (k: number) => (tr.i - k + TRACK * 2) % TRACK,
    gap = Math.ceil((near * 1.5) / STEP);
  for (let k = 8; k < n; k += J) {
    const i = at(k);
    let mx = 0,
      mz = 0;
    for (let o = 0; o < n; o += J) {
      if (abs(o - k) < gap) continue;
      const q = at(o),
        dx = tr.x[i] - tr.x[q],
        dz = tr.z[i] - tr.z[q],
        d = hypot(dx, dz) || 0.1;
      if (d < near) {
        mx += (dx / d) * (near - d) * 0.1;
        mz += (dz / d) * (near - d) * 0.1;
      }
    }
    if (!mx && !mz) continue;
    const l = hypot(mx, mz),
      c = min(1, 0.22 / l);
    // the neighbours come along, less the further off
    for (let o = -7; o <= 7; o++) {
      const u = k + o;
      if (u < 6 || u >= n) continue;
      const q = at(u),
        w = { x: tr.x[q], z: tr.z[q] };
      if (stay(w)) continue;
      w.x += mx * c * (1 - abs(o) / 8);
      w.z += mz * c * (1 - abs(o) / 8);
      fit(w);
      tr.x[q] = w.x;
      tr.z[q] = w.z;
    }
  }
}
/** the head has gone on to here */
export function crawl(tr: Track, x: number, z: number) {
  for (let g = 0; g < 8; g++) {
    const dx = x - tr.x[tr.i],
      dz = z - tr.z[tr.i],
      d = hypot(dx, dz);
    if (d < STEP) {
      tr.rest = d;
      return;
    }
    const i = (tr.i + 1) % TRACK;
    tr.x[i] = tr.x[tr.i] + (dx / d) * STEP;
    tr.z[i] = tr.z[tr.i] + (dz / d) * STEP;
    tr.i = i;
  }
  tr.x[tr.i] = x;
  tr.z[tr.i] = z;
  tr.rest = 0;
}

/** where every seat is now: place and the direction of "up" (o: x, y, z, ux, uy, uz, yaw) */
export function sit(o: Float32Array, q: Seats, M: Float32Array) {
  const { n, p, nr, b1, b2, w } = q;
  for (let i = 0; i < n; i++) {
    const k = i * 3,
      a = b1[i] * 12,
      x = p[k],
      y = p[k + 1],
      z = p[k + 2],
      j = i * 7,
      nx = nr[k],
      ny = nr[k + 1],
      nz = nr[k + 2];
    let X = M[a] * x + M[a + 1] * y + M[a + 2] * z + M[a + 3],
      Y = M[a + 4] * x + M[a + 5] * y + M[a + 6] * z + M[a + 7],
      Z = M[a + 8] * x + M[a + 9] * y + M[a + 10] * z + M[a + 11];
    const v = w[i];
    if (v > 0.002) {
      const b = b2[i] * 12,
        u = 1 - v;
      X = X * u + (M[b] * x + M[b + 1] * y + M[b + 2] * z + M[b + 3]) * v;
      Y = Y * u + (M[b + 4] * x + M[b + 5] * y + M[b + 6] * z + M[b + 7]) * v;
      Z = Z * u + (M[b + 8] * x + M[b + 9] * y + M[b + 10] * z + M[b + 11]) * v;
    }
    o[j] = X;
    // nobody stands in the ground: the belly of the snake is flat, and so are the soles
    o[j + 1] = max(Y, 0.8 * q.size[i]);
    o[j + 2] = Z;
    // they stand on each other, so mostly upright, and lean out with the skin
    const ux = (M[a] * nx + M[a + 1] * ny + M[a + 2] * nz) * 0.95,
      uy = (M[a + 4] * nx + M[a + 5] * ny + M[a + 6] * nz) * 0.95 + 1.05,
      uz = (M[a + 8] * nx + M[a + 9] * ny + M[a + 10] * nz) * 0.95,
      l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1);
    o[j + 3] = ux * l;
    o[j + 4] = uy * l;
    o[j + 5] = uz * l;
    o[j + 6] = atan2(M[a + 8], M[a]);
  }
}
