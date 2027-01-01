import { art, glint, glow, oval, stroke, TAU, wash, type Ink } from './goldvein-art.js';

const ink = '#321d2b',
  bark = '#824136',
  gold = '#f6b953',
  light = '#ffe6a1';
const greenery = ['#216655', '#458d50', '#a2c749'];
const paleBlue = '#d7fdff';

function panes(c: Ink, x: number, y: number, lit: boolean, t: number) {
  c.save();
  c.translate(x, y);
  art(
    c,
    'M-9 10 V-5 Q-9 -17 0 -17 Q9 -17 9 -5 V10Z',
    lit ? wash(c, -17, 10, '#ff8636', '#fff49f') : '#342536',
    ink,
    3
  );
  art(c, 'M0 -16 V10 M-9 -3 H9', null, bark, 2.3);
  stroke(c, ink, 5, -11, 11, 11, 11);
  stroke(c, gold, 2, -11, 10, 11, 10);
  if (lit) glow(c, 0, -3, 22, '#ffb225', 0.35 + Math.sin(t * 4 + x) * 0.09);
  c.restore();
}

function chimney(c: Ink, x: number, y: number, t: number, lit: boolean) {
  c.save();
  c.translate(x, y);
  art(c, 'M-9 53 L-7 0 H7 L9 53Z', wash(c, 0, 53, '#e9945e', bark), ink, 3);
  for (let i = 1; i <= 4; i++) stroke(c, '#a1553e', 1.6, -7, i * 8, 7, i * 8);
  art(c, 'M-11 -6 H11 V4 H-11Z', '#a95842', ink, 3);
  stroke(c, gold, 2, -9, -3, 7, -3);
  if (lit)
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.61 + i / 3) % 1;
      c.save();
      c.globalAlpha = 0.55 * (1 - f);
      oval(c, Math.sin(f * 5) * 5, -9 - f * 22, 4 + f * 4, 5 + f * 3, '#fff4cb');
      c.restore();
    }
  c.restore();
}

function flag(c: Ink, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y);
  stroke(c, ink, 4, 0, 57, 0, -9);
  stroke(c, gold, 1.5, 0, 55, 0, -9);
  c.rotate(0.09 * Math.sin(t * 4));
  art(c, 'M1 -9 Q10 -13 22 -9 L17 -3 L22 5 Q11 1 1 5Z', '#f04731', ink, 2.2);
  glint(c, 9, -2, 5, light);
  oval(c, 0, -11, 3, 3, gold, ink, 1.5);
  c.restore();
}

function leaves(c: Ink, x: number, y: number, size: number, flower: boolean, t: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  for (let i = 0; i < 5; i++) {
    c.save();
    c.rotate(i * 0.57 - 1.14 + Math.sin(t * 2 + x) * 0.05);
    oval(c, 0, -8, 6, 12 + (i % 2) * 6, greenery[i % 3], ink, 1.7);
    stroke(c, '#aad569', 1.3, 0, -1, 0, -14);
    c.restore();
  }
  if (flower) {
    c.translate(2, -24);
    for (let j = 0; j < 5; j++) {
      c.rotate(TAU / 5);
      oval(c, 0, -7, 5, 8, '#f788a4', '#862f57', 1.3);
    }
    oval(c, 0, 0, 4.8, 5, gold, ink, 1.4);
    glint(c, 0, -1, 4, light);
  }
  c.restore();
}

function facade(c: Ink, n: number, t: number, paint: string) {
  art(c, 'M-55 -6 H55 V56 H-55Z', wash(c, -6, 57, bark, paint, paint), ink, 4);
  for (let y = 8; y < 56; y += 9) stroke(c, '#47202d4a', 1.3, -52, y, 52, y);
  for (const x of [-50, -18, 18, 50]) {
    stroke(c, ink, 8, x, 0, x, 55);
    stroke(c, bark, 5, x, 0, x, 55);
    stroke(c, '#e89d67', 1.4, x - 1, 0, x - 1, 55);
  }
  for (const x of [-34, 34]) panes(c, x, 29, n > 0, t);
}

function door(c: Ink, n: number) {
  art(c, 'M-15 56 V29 C-15 8 15 8 15 29 V56Z', wash(c, 15, 56, '#382334', '#8e4336'), ink, 3);
  art(c, 'M-12 56 V30 Q-12 18 0 18 Q12 18 12 30 V56 M0 18 V56', null, '#d89453', 1.7);
  oval(c, -4, 39, 2, 2, gold, ink, 1);
  oval(c, 4, 39, 2, 2, gold, ink, 1);
  if (n === 0) {
    art(c, 'M-21 26 L18 39 M-16 47 L22 24', null, ink, 11);
    art(c, 'M-21 26 L18 39 M-16 47 L22 24', null, '#c98b50', 7);
  }
}

function shed(c: Ink, n: number, t: number) {
  chimney(c, 35, -49, t, n > 0);
  if (n >= 2) chimney(c, 49, -36, t + 0.62, true);
  facade(c, n, t, '#da8a4e');
  art(c, 'M-63 -5 L-49 -40 H37 L63 -6 V2 H-63Z', wash(c, -39, -1, '#ff995d', '#c04633', '#81252d'), ink, 3.5);
  for (let i = 0; i < 4; i++) stroke(c, '#842e26', 1.6, -49 - i * 3, -37 + 9 * i, 37 + i * 7, -37 + 9 * i);
  art(c, 'M-55 3 L-8 -38 L41 3Z', '#854139', ink, 3);
  art(
    c,
    'M-65 0 L-9 -51 L52 3 L44 11 L-9 -34 L-58 10Z',
    wash(c, -51, 11, '#ff9f51', '#e15837', '#a33432'),
    ink,
    3
  );
  c.save();
  c.translate(-8, -8);
  c.rotate(t * 0.74);
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    art(c, 'M-4 -12 V-19 H4 V-12Z', gold, ink, 2);
  }
  oval(c, 0, 0, 14, 14, gold, ink, 2.5);
  oval(c, 0, 0, 7, 7, bark, ink, 2);
  glint(c, -6, -7, 4, light);
  c.restore();
  door(c, n);
  if (n >= 2) {
    art(c, 'M34 57 L39 45 H51 L57 57Z', bark, ink, 2.5);
    art(c, 'M24 33 H59 V40 L51 42 V47 H38 V43 Q28 42 24 33Z', '#888599', ink, 2.5);
    stroke(c, '#d1d4df', 2, 29, 35, 57, 35);
  }
}

function lab(c: Ink, n: number, t: number) {
  for (const x of n >= 2 ? [-40, 40] : [-40]) {
    c.save();
    c.translate(x, -29);
    stroke(c, ink, 7, 0, -11, 0, 40);
    stroke(c, gold, 3, 0, -11, 0, 40);
    for (let j = 0; j < 3; j++) oval(c, 0, -3 + 7 * j, 8, 4, '#59c2ce', ink, 1.9);
    oval(c, 0, -14, 6, 6, gold, ink, 2);
    if (n) {
      stroke(c, '#8cffff', 2, 0, -14, -x * 0.3, -24 + Math.sin(t * 13) * 4, -x * 0.53, -18, -x, -35);
      glow(c, 0, -14, 19, '#45edff', 0.63);
    }
    c.restore();
  }
  art(c, 'M-47 47 L-30 -18 H30 L47 47 Q0 67 -47 47Z', wash(c, -17, 58, '#204065', '#447d91', '#275271'), ink, 3);
  for (const x of [-28, 28]) panes(c, x, 33, n > 0, t);
  art(c, 'M-47 6 Q-49 -37 0 -43 Q49 -38 47 6Z', wash(c, -43, 6, '#7de4ea', '#3276a0', '#153963'), ink, 3);
  art(c, 'M-32 6 Q-31 -32 0 -43 Q31 -32 32 6 M-14 4 Q-12 -32 0 -43 Q12 -32 14 4', null, '#98dee2', 2);
  art(c, 'M-50 3 H50 V11 H-50Z M-17 -37 V-45 H17 V-37Z', gold, ink, 3);
  stroke(c, ink, 9, 0, -43, 0, -59);
  stroke(c, gold, 4, 0, -43, 0, -59);
  oval(c, 0, -63, 12, 12, n ? '#5ce2ff' : '#785475', ink, 3);
  if (n) glow(c, 0, -63, 26, '#7cfffa', 0.65);
  glint(c, -2, -65, 8, paleBlue);
  door(c, n);
  oval(c, 0, -1, 16, 16, '#24425e', gold, 3);
  art(c, 'M2 -14 L-10 1 H-2 L-4 11 L10 -4 H2Z', '#ffea71');
}

function museum(c: Ink, n: number, t: number) {
  const limestone = wash(c, -33, 57, '#ffedbd', '#f0cc89', '#b2694f');
  art(c, 'M-54 -1 H54 V55 H-54Z', bark, ink, 3);
  for (const x of [-32, 32]) panes(c, x, 26, n > 0, t);
  for (const x of [-49, -17, 17, 49]) {
    c.save();
    c.translate(x, 0);
    art(c, 'M-5 4 H5 L7 53 H-7Z M-9 -2 H9 V8 H-9Z M-9 47 H9 V56 H-9Z', limestone, ink, 2.5);
    stroke(c, light, 2, -2, 12, -2, 45);
    c.restore();
  }
  art(c, 'M-66 -6 L0 -56 L66 -6Z', limestone, ink, 3.5);
  art(c, 'M-50 -9 L0 -46 L50 -9Z', '#30726f', ink, 2);
  art(c, 'M-63 -8 H63 V2 H-63Z', gold, ink, 2.5);
  oval(c, 0, -20, 18, 18, '#99583b', ink, 2.5);
  c.save();
  c.translate(0, -20);
  art(c, 'M0 0 Q-1 -6 -6 -3 C-13 4 1 11 7 5 C18 -7 1 -20 -9 -10 Q-15 -6 -13 5', null, '#fff4c7', 3.5);
  c.restore();
  if (n >= 2)
    for (const x of [-60, 60]) {
      c.save();
      c.translate(x, 4);
      art(c, 'M-8 0 H8 V39 L0 32 L-8 39Z', '#a9283b', ink, 2.5);
      glint(c, 0, 14, 9, gold);
      c.restore();
    }
  door(c, n);
  art(c, 'M-22 51 H22 V56 H31 V61 H-31 V56 H-22Z', limestone, ink, 2.4);
}

function lodge(c: Ink, n: number, t: number) {
  chimney(c, -34, -40, t, n > 0);
  art(c, 'M-55 53 V19 L0 -58 L55 19 V53Z', wash(c, -40, 54, '#d78442', '#9f4b32', '#692e2a'), ink, 3);
  for (let j = 0; j < 6; j++) {
    const r = 29 + Math.min(25, j * 7);
    stroke(c, ink, 2, -r, -6 + j * 10, r, -6 + j * 10);
  }
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, 14 - 16 * i);
    const k = 1 - i * 0.12;
    c.scale(k, k);
    art(
      c,
      'M-68 10 Q-39 -5 0 -60 Q39 -5 68 10 L52 16 Q22 -6 0 -39 Q-22 -6 -52 16Z',
      wash(c, -47, 11, '#84b958', '#3d8149', '#1d4d3c'),
      ink,
      3
    );
    art(c, 'M-55 9 Q-19 -19 0 -54 Q19 -19 55 9', null, '#9acd63', 2.1);
    c.restore();
  }
  for (const x of [-31, 31]) panes(c, x, 35, n > 0, t);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const antler = 'M0 6 Q-22 6 -26 -22 M-18 0 Q-28 0 -35 -8 M-11 4 L-14 -9';
    art(c, antler, null, ink, 7.5);
    art(c, antler, null, light, 4);
    c.restore();
  }
  oval(c, 0, 5, 8, 9, '#e09d4b', ink, 2);
  door(c, n);
  if (n >= 2) for (const x of [-53, 53]) leaves(c, x, 60, 0.82, false, t);
}

function orchid(c: Ink, n: number, t: number) {
  const glass = wash(c, -48, 54, '#b1f4cc', '#3baf99', '#145046');
  for (const x of [-47, 47]) {
    c.save();
    c.translate(x, 0);
    art(c, 'M-19 54 V10 Q-19 -14 0 -18 Q19 -14 19 10 V54Z', glass, ink, 3);
    art(c, 'M0 -16 V51 M-18 6 H18 M-18 27 H18', null, gold, 2.6);
    c.restore();
  }
  art(c, 'M-39 55 V-4 Q-39 -39 0 -48 Q39 -39 39 -4 V55Z', glass, ink, 3.4);
  art(c, 'M-22 55 V-6 Q-22 -37 0 -48 Q22 -37 22 -6 V55 M0 -46 V29 M-38 -2 H38 M-37 24 H37', null, '#ffce7a', 3);
  art(c, 'M-32 -12 L-24 -30 L-29 -10Z M8 -28 L15 -18 L8 -12Z M25 22 L34 8 V14Z', '#ffffffa8');
  if (n) glow(c, 0, -4, 51, '#c7ff7f', 0.52);
  leaves(c, 0, -29, 1.33, n > 0, t);
  door(c, n);
  for (const x of [-44, 44]) leaves(c, x, 55, 1.36, n >= 2, t);
  if (n >= 3) for (const x of [-56, 56]) leaves(c, x, 10, 0.88, true, t);
}

function office(c: Ink, n: number, t: number) {
  facade(c, n, t, '#f3ac5a');
  art(c, 'M-32 -3 V-39 H32 V-3Z', '#bd4736', ink, 3);
  for (const x of [-17, 17]) panes(c, x, -20, n > 0, t);
  for (let j = 0; j < 2; j++) {
    c.save();
    c.translate(0, -j * 40);
    c.scale(1 - j * 0.25, 1 - j * 0.25);
    art(
      c,
      'M-69 -16 Q-50 -7 -27 -19 H27 Q50 -7 69 -16 Q64 8 0 4 Q-64 8 -69 -16Z',
      wash(c, -19, 6, '#ff993d', '#ba3030', '#651f36'),
      ink,
      3.5
    );
    art(c, 'M-66 -13 Q-50 0 -27 -12 H27 Q50 0 66 -13', null, gold, 2.9);
    c.restore();
  }
  art(c, 'M-25 -53 L0 -74 L25 -53Z', gold, ink, 2.8);
  door(c, n);
  oval(c, 0, -8, 18, 18, ink, gold, 3);
  art(c, 'M-12 -10 L-6 -17 L6 -17 L12 -10 L0 2Z', '#43edc3');
  art(c, 'M-6 -16 L-1 -11 L6 -16Z M-10 -10 H-2 L0 1Z', paleBlue);
  if (n >= 2)
    for (const x of [-55, 55]) {
      stroke(c, ink, 3, x, 0, x, 26);
      oval(c, x, 19, 9, 13, '#f44f31', ink, 1.9);
      glow(c, x, 19, 20, '#ffb644', 0.56 + 0.13 * Math.cos(t * 4));
      oval(c, x, 12, 7, 2, gold);
    }
}

const sites = [shed, lab, museum, lodge, orchid, office];

/** Settlement miniature at (0,0), inside a 180-unit square. */
export function drawBuilding(c: Ink, index: number, level: number, tSeconds: number) {
  const draw = sites[index];
  if (!draw) return;
  const t = level > 0 ? tSeconds : 0;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  oval(c, 0, 65, 83, 16, '#19122494');
  art(c, 'M-73 49 Q0 30 73 49 V64 Q2 88 -73 64Z', wash(c, 46, 76, '#9a683c', '#783732', '#412333'), ink, 3);
  oval(c, 0, 53, 74, 14, wash(c, 43, 67, '#a1bb4d', '#53824c'), ink, 2.8);
  if (level >= 3) flag(c, [-41, -27, 36, 35, 49, 37][index], index === 5 ? -66 : -52, t);
  const scale = 0.85 + Math.max(0, level - 1) * 0.075;
  c.save();
  c.translate(0, 56 * (1 - scale));
  c.scale(scale, scale);
  if (!level) c.globalAlpha *= 0.57;
  draw(c, level, t);
  c.restore();
  if (!level) {
    for (const x of [-48, 48]) {
      stroke(c, ink, 8, x, 15, x, 60);
      stroke(c, '#bb7844', 5, x, 15, x, 60);
    }
    stroke(c, ink, 14, -57, 37, 57, 32);
    stroke(c, '#d39856', 10, -57, 37, 57, 32);
    for (let i = 0; i < 8; i++) stroke(c, '#673933', 4, -53 + i * 14, 41 - i * 0.6, -45 + i * 14, 33 - i * 0.6);
  } else {
    for (const x of [-60, 62]) leaves(c, x, 58, 0.79, level >= 3, t);
    if (level >= 3)
      for (let i = 0; i < 3; i++) glint(c, -58 + 54 * i, -26 - i * 14, 4 + 3 * Math.sin(i + t * 3), light);
  }
  for (let j = 0; j < 3; j++) oval(c, -11 + j * 11, 69, 3.7, 3.7, j < level ? gold : '#48262d', ink, 1.3);
  c.restore();
}
