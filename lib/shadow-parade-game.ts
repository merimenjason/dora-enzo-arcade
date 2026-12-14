// World coordinates are the 1586 × 992 stage. The renderer uses the same curve as the collision test.
type Floor = [string, number, number, number, number];
type State = ReturnType<typeof newGame>;
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(v, max));
const mix = (a: number, b: number, r: number) => a + (b - a) * r;
export function newGame(act: number) {
  const g = {
    act,
    x: 915,
    y: 0,
    h: 360,
    v: 0,
    dir: 1,
    walk: 0,
    grace: 0.13,
    jump: 0,
    surface: 'koi' as string | null,
    count: 0,
    won: false,
    land: 0,
    moving: false,
    bugs: [
      { x: 710, y: 540 },
      { x: 1110, y: 115 },
      { x: 1457, y: 468 },
    ].map((b) => ({ ...b, got: false })),
  };
  if (act === 1)
    Object.assign(g, {
      x: 900,
      h: 340,
      bugs: [
        { x: 1100, y: 550 },
        { x: 740, y: 235 },
        { x: 1390, y: 113 },
      ],
    });
  if (act === 2)
    Object.assign(g, {
      x: 665,
      h: 340,
      bugs: [
        { x: 740, y: 300 },
        { x: 1110, y: 560 },
        { x: 1320, y: 267 },
      ],
    });

  g.bugs = g.bugs.map((b) => ({ ...b, got: false }));
  g.y = heightAt(act, g.x, g.h);
  return g;
}
const ridge = [
  [590, 0],
  [636, 9],
  [702, 50],
  [763, 72],
  [829, 48],
  [908, 15],
  [1000, 0],
  [1080, 3],
  [1160, 19],
  [1220, 48],
  [1286, 99],
];
export function heightAt(act: number, x: number, h: number) {
  if (act === 1) return mix(510, h, (x - 630) / 590);
  if (act === 2) {
    const u = (x - 535) / 370;
    return 548 - 118 * u + 60 * u * u;
  }
  let i = 1;
  while (i < ridge.length - 1 && ridge[i][0] < x) i++;
  const [a, y0] = ridge[i - 1],
    [b, y1] = ridge[i],
    prev = ridge[Math.max(0, i - 2)],
    next = ridge[Math.min(ridge.length - 1, i + 1)];
  const u = clamp((x - a) / (b - a), 0, 1);
  return (
    h +
    mix(y0, y1, u * u * (3 - 2 * u)) +
    u *
      (u - 1) *
      (b - a) *
      (((u - 1) * (y1 - prev[1])) / (b - prev[0]) +
        (u * (next[1] - y0)) / (next[0] - a))
  );
}
function stageFloor(
  g: State,
  px: number,
  ph: number,
  act: number,
  topAt: (x: number, h?: number) => number,
): Floor[] {
  if (act === 1)
    return [
      ['koi', 630, 1220, topAt(g.x), topAt(px, ph)],
      ['right', 1340, 1586, 204, 204],
    ];
  return [
    ['koi', 535, 905, topAt(g.x), topAt(px, ph)],
    ['head', 1000, 1200, g.h, ph],
    ['mouth', 1230, 1410, 362, 362],
  ];
}

// Sweep both the old and current platform heights so a moving puppet catches Dora mid-jump.
export function tick(g: State, has: (key: string) => boolean, dt: number) {
  const act = g.act;
  const events: (number | 'jump' | 'land' | 'fall')[] = [];
  const topAt = (x: number, h = g.h) => heightAt(act, x, h);
  const px = g.x,
    py = g.y,
    ph = g.h,
    dir =
      g.won && act
        ? g.x < (act === 1 ? 1380 : 1310)
          ? 1
          : 0
        : Number(has('right')) - Number(has('left'));
  g.land = Math.max(0, g.land - dt);
  g.h = clamp(
    ph + (Number(has('down')) - Number(has('up'))) * 380 * dt,
    act === 1 ? 232 : 300,
    act ? 680 : 595,
  );
  g.moving = !!dir;
  if (dir) {
    g.dir = dir;
    g.walk += dt;
  }
  g.grace = g.surface ? 0.12 : g.grace - dt;
  if (g.jump > 0 && g.grace > 0) {
    g.v = -870;
    g.surface = null;
    g.grace = g.jump = 0;
    events.push('jump');
  }
  g.jump -= dt;
  g.x = clamp(px + dir * 380 * dt, 458, 1505);
  g.v += 1980 * dt;
  g.y += g.v * dt;
  if (g.y < 180) {
    g.y = 180;
    if (!act) g.v = Math.max(g.v, 0);
  }
  const old = g.surface;
  g.surface = null;
  const floors: Floor[] = act
    ? stageFloor(g, px, ph, act, topAt)
    : [
        ['left', 0, 558, 710, 710],
        ['koi', 585, 1294, topAt(g.x), topAt(px, ph)],
        ['right', 1296, 1586, 552, 552],
        ['step', 1242, 1380, 722, 722],
      ];
  for (const [name, l, r, y, prev] of floors) {
    if (
      g.x >= l &&
      g.x <= r &&
      (old === name || (py <= prev + 1 && g.y >= y))
    ) {
      if (!old && g.v > 160) {
        g.land = 0.14;
        events.push('land');
      }
      g.surface = name;
      g.v = 0;
      g.y = y;
      break;
    }
  }
  if (g.y > 1100) {
    g.x = act === 2 ? 665 : 915;
    g.surface = 'koi';
    g.y = topAt(g.x);
    g.v = 0;
    events.push('fall');
  }
  for (let i = 0; i < 3; i++) {
    const b = g.bugs[i];
    if (
      !b.got &&
      (i !== 2 || g.count >= 2) &&
      Math.abs(g.x - b.x) < 74 &&
      Math.abs(g.y - 91 - b.y) < 81
    ) {
      b.got = true;
      g.count++;
      g.won = g.count === 3;
      if (g.won) g.moving = false;
      events.push(i);
    }
  }
  return events;
}
