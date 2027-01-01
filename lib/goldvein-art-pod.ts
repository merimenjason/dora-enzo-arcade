import type { RoleId } from './goldvein-camp.js';
import { chassisById, type ChassisId } from './goldvein-data.js';
import { art, glint, glow, oval, stroke, wash, type Ink, type Paint } from './goldvein-art.js';

const ink = '#371b20';
const brass = '#f4bb55';

export interface PilotPose {
  role?: RoleId;
  skill?: number;
  heat: number;
  thrust: boolean;
  brace: boolean;
  hurt: number;
  cheer: number;
  lean: number;
  compass: number;
}

function chin(c: Ink, dora: boolean, t: number, pose: PilotPose) {
  // Each head pivots on its own neck. The ears and goggles lag behind the controls.
  const flutter = Math.sin(t * 17 + (dora ? 0 : 2));
  const breath = Math.sin(t * 4 + (dora ? 0 : 2));
  const hot = Math.max(0, pose.heat * 3 - 2);
  const fur = dora ? '#fff7de' : '#bab0b5';
  const furShade = dora ? '#daa57e' : '#716374';
  const muzzle = dora ? '#fff8e5' : '#f4dcc8';
  const tucked = pose.brace || pose.hurt > 0.75;
  c.save();
  c.translate(pose.lean * 1.5, breath + (tucked ? 3 : -pose.cheer * 3));
  c.rotate(pose.lean * 0.16 - pose.cheer * 0.26 + hot * flutter * 0.06);
  for (const side of [1, -1]) {
    c.save();
    c.translate(side * 8, -9);
    c.scale(side, 1);
    c.rotate((tucked ? 0.8 : 0.3) + breath * 0.12 + flutter * (pose.thrust ? 0.23 : 0.04));
    oval(c, 3, -3, 7, 9.2, fur, ink, 1.8);
    oval(c, 3, -3, 4.9, 7.3, wash(c, -10, 3, '#e38679', '#ffc4a2'));
    art(c, 'M2 -8 Q-1 -5 2 0 Q0 -1 4 1', null, '#b66460', 1.15);
    c.restore();
  }
  art(
    c,
    'M-14 0 C-12 -18 11 -17 14 -2 Q20 6 10 11 C-2 17 -20 11 -14 0Z',
    wash(c, -13, 12, fur, fur, furShade),
    ink,
    2
  );
  art(c, 'M-11 6 Q-8 0 3 2 Q15 -3 14 5 C12 13 -6 15 -11 6', muzzle);
  if (hot > 0) {
    c.save();
    c.translate(0, -11);
    c.scale(1, hot * (1 + flutter * 0.23));
    art(c, 'M-7 1 L-11 -6 L-4 -3 L-4 -9 L1 -4 L5 -7 L6 0', fur, ink, 1.4);
    c.restore();
  }
  oval(c, -8, 4.4, 3.4, 1.9, '#f885758c');
  oval(c, 12.3, 3.4, 2, 1.65, '#f885758c');
  for (const x of [-4, 9]) {
    if (tucked || (t + (dora ? 0.84 : 1.4)) % 3.9 < 0.12 || pose.cheer > 0.5) {
      art(c, x < 0 ? 'M-7 1 Q-4 -3 -2 1' : 'M7 0 Q9 -4 11 0', null, ink, 1.7);
    } else {
      oval(c, x, -0.45, x < 0 ? 2.55 : 2.15, 3.25, dora ? '#931d34' : '#241623', ink, 0.7);
      oval(c, x + 0.6, -1.9, 0.85, 1, '#fff');
    }
  }
  if (pose.cheer > 0 || hot > 0.3 || pose.hurt > 0) oval(c, 4.5, 6, 2.2, 2.6, '#f7837e', ink, 0.9);
  art(c, 'M1 5 Q3 7 4 4 Q6 6 7 4', null, '#702c2a', 1);
  oval(c, 4, 3, 1.7, 1.15, '#ec8370', '#a34143', 0.5);
  art(c, 'M-5 5 L-19 4 M-6 6 L-16 9 M11 5 L20 3 M11 6 L20 7', null, ink, 0.53);
  if (!dora) {
    c.save();
    c.translate(0, -8.6 + breath * 0.6 - Math.sin(pose.hurt * Math.PI) * 11);
    c.rotate(pose.hurt * 0.6);
    // Enzo's trade pin rides on the swinging goggles.
    if (pose.role === 'engineer') {
      art(c, 'M-10 -2 Q-9 -10 1 -10 Q11 -10 11 -2Z', brass, ink, 1.35);
      art(c, 'M1 -9 V-4 M-1.5 -6.5 H3.5', null, '#d8422b', 2.2);
    } else if (pose.role === 'stormcaller') {
      art(c, 'M1 -2 L-5 -8 L1 -8 L-2 -15 L9 -6 L4 -6 L5 -1Z', '#90f9ff', ink, 1.5);
    } else if (pose.role === 'naturalist') {
      art(c, 'M2 -3 Q-8 -1 -9 -11 Q1 -11 2 -3 Q1 -14 10 -15 Q13 -8 2 -3Z', '#9bd054', ink, 1.5);
    } else if (pose.role === 'gambler') {
      c.save();
      c.translate(0, -8);
      c.rotate(0.22);
      art(c, 'M-4 -6 H4 V6 H-4Z', '#fff8d9', ink, 1.5);
      art(c, 'M0 -4 L3 0 L0 4 L-3 0Z', '#db2340');
      c.restore();
    } else if (pose.role === 'demolitionist') {
      art(c, 'M-12 -1 Q-8 -11 2 -10 L11 -5 L9 -2 L-11 -1 L-18 2 L-16 -4 L-23 -6 L-16 -10Z', '#f54539', ink, 1.5);
    }
    stroke(c, ink, 3, -14, 1, 11, -0.7);
    for (const x of [-4, 7]) {
      oval(c, x, 0, 5.6, 4.3, brass, ink, 1.4);
      oval(c, x, 0, 3.9, 3.1, wash(c, -3, 3, '#05384d', '#11cdac'), ink, 0.9);
      stroke(c, '#eaffda', 1.5, x - 2, 0, x, -1.5);
    }
    if (pose.skill) {
      glow(c, 0, 0, 26, '#fff1a3', 0.43 * pose.skill);
      glint(c, 6, -3, 9 * pose.skill, '#fff5e7');
    }
    c.restore();
  }
  c.restore();
}

function crew(c: Ink, t: number, p: PilotPose) {
  const swing = Math.sin(t * 6);
  c.save();
  c.translate(-24 - p.lean * 2, -19 + Math.sin(t * 7) * 1.2);
  if (p.hurt) {
    // A crash tips the co-pilot and his whole seat, with his goggles in tow.
    c.translate(-p.hurt * 5, 7 - p.hurt * 5);
    c.rotate(-Math.PI * p.hurt);
    c.translate(0, -7);
  }
  c.scale(0.92, 0.92);
  // Enzo's curled tail, flight jacket and emergency brake
  c.save();
  c.translate(-8, 19);
  c.rotate(0.18 * swing);
  art(
    c,
    'M0 0 C-22 -3 -7 -20 -23 -13 C-19 -29 -3 -21 -2 -8 L7 -1Z',
    wash(c, -20, 2, '#c8bbc4', '#665268'),
    ink,
    2
  );
  art(c, 'M-18 -17 Q-9 -22 -7 -14', null, '#efe7d5', 1.6);
  c.restore();
  oval(c, 0, 13, 12, 11, '#d07b31', ink, 2);
  chin(c, false, t, p);
  const lever = p.heat > 0.76 || p.skill ? -19 : -25;
  stroke(c, ink, 3, -7, 22, 12 + lever, 7);
  oval(c, 12 + lever, 7, 3.3, 3.3, '#ff5441', ink, 1.2);
  stroke(c, ink, 6, -4, 17, 12 + lever, 10);
  stroke(c, '#f4e2cd', 4, -4, 17, 12 + lever, 10);
  c.restore();

  c.save();
  c.translate(4, -21);
  oval(c, 0, 15, 13, 12, '#fff3d4', ink, 2);
  c.save();
  c.translate(-10, 11);
  c.rotate(swing * 0.12 - 0.14 + (p.thrust ? 0.08 : 0) + (p.heat > 0.83 ? 0.39 : 0));
  art(c, 'M0 -1 C-9 -8 -13 1 -24 -3 L-21 1 L-25 3 Q-18 6 -10 3 L-2 5Z', '#f4543e', ink, 1.25);
  art(c, 'M-20 -1 L-14 0 L-7 -1', null, '#ffad62', 1.3);
  c.restore();
  chin(c, true, t, p);
  art(c, 'M-12 9 Q0 14 10 10 Q10 16 0 16 Q-13 15 -12 9Z', '#ef473a', ink, 1.2);
  c.save();
  c.translate(19, 13);
  c.rotate(0.35 + p.lean * 0.35 + swing * 0.1);
  oval(c, 0, 0, 3.2, 7.5, '#449787', ink, 1.8);
  stroke(c, '#fff2c3', 1.3, -1, -3, 0, -5);
  c.restore();
  const y = p.cheer > 0.3 ? 1 : 13 + p.lean * 2;
  stroke(c, ink, 7, 5, 17, 16, y);
  stroke(c, '#fff5d4', 4, 5, 17, 16, y);
  oval(c, 16, y, 3.5, 3.1, '#fff5d4', ink, 1);
  c.restore();
}

function rivet(c: Ink, x: number, y: number, r: number) {
  oval(c, x, y, r, r, brass, ink, 0.85);
  oval(c, x - 0.25 * r, y - 0.35 * r, 0.41 * r, 0.34 * r, '#fff8c9');
}

function tread(c: Ink, x: number, y: number, r: number, t: number, metal: Paint) {
  c.save();
  c.translate(x, y);
  c.rotate(t * 4);
  oval(c, 0, 0, r, r, metal, ink, 1.7);
  oval(c, 0, 0, r * 0.75, r * 0.75, '#503339', ink, 1);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    stroke(c, brass, r * 0.28, 0, 0, r * 0.65, 0);
  }
  rivet(c, 0, 0, r * 0.35);
  c.restore();
}

function auger(c: Ink, id: ChassisId, t: number, p: PilotPose, trim: string, metal: Paint) {
  c.save();
  c.translate(26, 5);
  const bell = id === 'templebell',
    dragon = id === 'dragonfang',
    eel = id === 'eel',
    shell = id === 'nautilus';
  const color = p.heat > 0.8 ? '#ff6420' : trim;
  const blade = wash(c, -15, 16, color, '#fff8cc', color, '#973c31', '#411c29');
  if (bell) {
    art(c, 'M0 -12 Q14 -9 20 -19 L24 -19 L24 19 L20 19 Q13 10 0 12Z', metal, ink, 2);
    oval(c, 24, 0, 6, 20, blade, ink, 2);
    oval(c, 25, 0, 3, 14, '#472532', ink, 1.3);
    oval(c, 27 + Math.sin(t * 9) * 2, 0, 6, 8, blade, ink, 1.5);
    art(c, 'M7 -10 Q11 -1 7 10 M12 -12 Q16 -1 12 12', null, '#573126', 1);
  } else {
    if (eel) c.scale(1.16, 0.72);
    if (shell) c.scale(0.89, 1.03);
    if (id === 'pangolin') c.scale(0.88, 1.12);
    art(
      c,
      'M-3 -15 Q3 -17 35 0 Q8 15 -3 15Z',
      wash(c, -12, 12, '#8b3930', '#f5c482', '#733525', '#371628'),
      ink,
      2.3
    );
    for (let i = 0; i < 4; i++) {
      // Helical cutting teeth scroll along the spindle, tapering to the tip.
      const k = (i + ((t * 2.8) % 1)) / 4;
      c.save();
      c.translate(k * 34, 0);
      c.scale(1 - k * 0.84, 1 - k);
      art(c, 'M0 -15 Q10 -5 5 13 L0 15 Q3 -3 -5 -15Z', blade, ink, 1.5);
      art(c, 'M-1 -12 Q3 -7 4 -3', null, '#fff3ab', 1.6);
      c.restore();
    }
    if (dragon)
      art(c, 'M-6 -16 L5 -22 L27 -9 L8 -12 L11 -5 L-4 -6 Z M-4 13 L17 14 L8 10 L22 6 L-4 6Z', blade, ink, 1.7);
    if (eel || shell) {
      art(c, 'M-2 -14 L11 -13 L25 -4 L8 -7 L0 -5Z', blade, ink, 1.5);
      art(c, 'M-1 13 L12 13 L28 4 L9 7 L-1 4Z', blade, ink, 1.5);
    }
  }
  oval(c, -3, 0, 4.3, 16, metal, ink, 1.75);
  for (let i = 0; i < 3; i++) rivet(c, -2, -10 + i * 10, 1.55);
  if (p.thrust || p.heat > 0.65) {
    glow(c, 22, 0, 24, p.heat > 0.75 ? '#ff5518' : trim, 0.58);
    glint(c, 30, -2, 4 + Math.sin(t * 24) * 2, '#fffed8');
  }
  c.restore();
}

/** Draw the live rig in local coordinates, facing right. The same rig runs in the garage. */
export function drawAuger(c: Ink, id: ChassisId, time: number, pose?: PilotPose) {
  const p = pose ?? {
    heat: 0,
    thrust: false,
    brace: false,
    hurt: 0,
    cheer: Math.max(0, Math.sin(time * 1.25) - 0.75) * 3,
    lean: Math.sin(time * 2) * 0.45,
    compass: Math.sin(time * 3),
  };
  const t = time * (p.thrust ? 1.75 : 1);
  const { hullColor: hull, accentColor: trim } = chassisById(id);
  const metal = wash(c, -14, 21, trim, '#fff0ad', hull, '#522534', trim);
  const body = wash(c, -5, 25, trim, hull, hull, '#4c202a');
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (p.thrust) {
    c.save();
    c.translate(-36, 7);
    c.scale(0.92 + Math.sin(t * 21) * 0.24, 1);
    art(c, 'M2 -8 L-23 -5 L-15 -2 L-36 0 L-16 3 L-28 6 L4 9Z', trim);
    art(c, 'M1 -5 L-26 0 L2 5Z', '#fffedd');
    c.restore();
  }
  if (id === 'badger' || id === 'templebell' || id === 'pangolin') {
    art(c, 'M-29 14 L10 14 C29 14 24 34 12 34 L-28 34 C-42 34 -41 15 -29 14Z', '#65363a', ink, 2.5);
    for (let i = 0; i < 4; i++) tread(c, -28 + 13 * i, 24, i === 0 || i === 3 ? 8 : 6.3, t, metal);
  }
  if (id === 'dragonfang' || id === 'eel') {
    c.save();
    c.translate(-30, 8);
    c.rotate(Math.sin(t * 6) * 0.19);
    art(
      c,
      id === 'dragonfang'
        ? 'M0 -8 L-27 -20 L-20 -4 L-30 9 L-10 6 L-14 16 L4 8Z'
        : 'M2 -4 Q-12 0 -28 -16 Q-28 -4 -22 1 Q-32 8 -30 18 Q-12 4 2 10Z',
      body,
      ink,
      2.4
    );
    art(c, 'M-23 -11 Q-14 2 -2 2 L-24 10', null, trim, 2);
    c.restore();
  }
  if (id === 'nautilus')
    for (const y of [-7, 8]) {
      oval(c, -36, y, 11, 8, body, ink, 2);
      oval(c, -42, y, 4, 8, metal, ink, 1.8);
      oval(c, -43, y, 2, 5, trim);
    }
  art(c, 'M-39 3 Q-32 -5 -10 -6 L17 -7 Q28 -6 27 7 L21 19 L-25 19Z', '#381d24', ink, 2);
  crew(c, time, p);
  art(c, 'M-40 0 Q-14 6 10 1 Q15 -9 24 -10 Q32 5 20 19 Q-1 27 -30 18Z', body, ink, 2.2);
  art(c, 'M-39 1 Q-5 8 10 2 Q16 -8 24 -9', null, ink, 5);
  art(c, 'M-39 0 Q-5 7 10 1 Q16 -9 24 -10', null, metal, 3);
  art(c, 'M-33 3 Q-7 8 11 4 L18 0 L14 9 Q-7 13 -31 9Z', '#fffbd631');
  art(c, 'M-28 16 Q-9 20 22 11 L19 20 Q-7 26 -28 17Z', '#270b2538');
  if (id === 'badger') {
    art(c, 'M-34 6 Q-20 12 17 5 M-29 14 Q-17 18 17 12', null, '#67302e', 1.2);
    art(c, 'M-30 8 Q-18 13 11 8 M-25 16 Q-18 19 12 15', null, '#fbd499', 0.72);
  } else if (id === 'pangolin') {
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(-27 + i * 10, 5 + Math.sin(t * 3 + i) * 1.5);
      art(c, 'M-7 -2 L8 -4 L9 11 L0 18 L-9 11 L-5 4Z', wash(c, -4, 15, '#a4abba', hull, '#33273e'), ink, 1.5);
      art(c, 'M-6 8 L1 12 L8 6', null, trim, 2.4);
      rivet(c, 0, 1, 1.4);
      c.restore();
    }
  } else if (id === 'eel' || id === 'dragonfang') {
    c.save();
    c.translate(-10, 18);
    c.rotate(Math.sin(t * 7) * 0.17);
    art(c, 'M-9 0 L-20 16 Q5 9 17 -1Z', metal, ink, 1.7);
    c.restore();
    art(c, 'M-29 7 L-6 10 L-12 6 L16 8 L-9 16 L-4 12 L-25 14Z', trim, ink, 0.9);
  } else if (id === 'nautilus') {
    oval(c, -6, 14, 14, 14, metal, ink, 1.5);
    oval(c, -6, 14, 11, 11, wash(c, 4, 26, '#1d304f', '#1c9fac'), ink, 1.3);
    art(c, 'M-17 12 C-9 -3 8 12 0 18 C-7 26 -16 15 -9 11 Q-5 8 -4 14', null, trim, 2.1);
    glow(c, -6, 13, 21, trim, 0.24);
  } else {
    oval(c, -3, 14, 13, 13, metal, ink, 2);
    oval(c, -3, 14, 9, 9, '#953936', ink, 1.3);
    art(c, 'M-3 6 L-1 12 L4 14 L-1 16 L-3 22 L-5 16 L-10 14 L-5 12Z', trim);
  }
  if (id === 'badger' || id === 'dragonfang' || id === 'eel') {
    for (let i = 0; i < 4; i++) rivet(c, -14 + 8 * i, 16.5 + Math.sin(i) * 1.6, 1.15);
  }
  // A gimballed compass mounted on Enzo's side.
  c.save();
  c.translate(-26, 9 + Math.sin(time * 6));
  oval(c, 0, 0, 8, 8, metal, ink, 1.8);
  oval(c, 0, 0, 5.9, 5.9, '#185556', ink, 1);
  c.rotate(p.compass + Math.sin(time * 5) * 0.24);
  art(c, 'M-5 0 L0 -2 L5 0 L0 2Z', '#fff8ce');
  art(c, 'M0 -2 L5 0 L0 2Z', '#fe663e');
  c.restore();
  auger(c, id, t, p, trim, metal);
  oval(c, 16, -2, 5, 5, '#f8fbac', ink, 1.6);
  glow(c, 16, -2, 11, '#fff9a4', 0.72);
  if (p.hurt > 0.01) glint(c, 4, -40, 7, '#fff272');
  c.restore();
}
