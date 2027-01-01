// Each named rival carries a moving centrepiece above the common lathed body.
// The guard plates turn more slowly than the body so each break is countable.
import * as THREE from 'three';
import { Sculpture, TURN, type Point } from './gasing-sculpt.js';
import type { BossPatternKind } from './gasing-data.js';
import type { TopEntity } from './gasing-game.js';

const gold = 0xffc456,
  dark = 0x311726,
  ruby = 0xfc3923,
  cream = 0xfff6ce;

export function buildInsignia(
  parent: THREE.Group,
  pattern: BossPatternKind,
  paint: number,
  trim: number,
  accent: number
) {
  const ornament = new Sculpture();
  const lantern = new Sculpture();
  const socket = new THREE.Group();
  parent.add(socket);
  const pole: Point = [0, 1.02, 0];
  const polar = (a: number, r: number, y: number): Point => [Math.cos(a) * r, y, Math.sin(a) * r];
  ornament.drum(trim, pole, 0.38, 0.14, 0.53, 28);
  if (pattern === 'mortar') {
    // Espresso-dark mortar and broad brass pestle.
    ornament.turn(0x43221e, pole, [
      [0.54, -0.031],
      [0.59, 0.135],
      [0.56, 0.19],
      [0.44, 0.19],
      [0.36, 0.025],
      [0, 0.019],
    ]);
    ornament.ring(gold, [0, 1.202, 0], 0.518, 0.055);
    ornament.turn(0x854233, pole, [
      [0.215, 0],
      [0.166, 0.368],
      [0.27, 0.52],
      [0.188, 0.59],
      [0, 0.61],
    ]);
    ornament.ring(trim, [0, 1.506, 0], 0.218, 0.046);
    lantern.drum(cream, [0, 1.625, 0], 0.157, 0.041, 0.18);
  } else if (pattern === 'decoy') {
    // Layered blue willow lotus. The mirage blooms share its silhouette.
    for (let i = 0; i < 16; i++) {
      const a = (i * TURN) / 16;
      ornament.add(
        new THREE.SphereGeometry(1, 12, 8).scale(0.463, 0.114, 0.169).rotateZ(i % 2 ? 0.46 : 0.98),
        i % 2 ? trim : cream,
        polar(a, i % 2 ? 0.515 : 0.297, i % 2 ? 1.12 : 1.299),
        [0, -a, 0]
      );
    }
    lantern.oval(accent, [0, 1.526, 0], [0.195, 0.259, 0.195]);
  } else if (pattern === 'squall') {
    ornament.drum(trim, [0, 1.235, 0], 0.231, 0.513, 0.31);
    ornament.ring(trim, [0, 1.184, 0], 0.924, 0.045);
    for (let i = 0; i < 5; i++) {
      const a = (i * TURN) / 5;
      ornament.box(0x5ca295, polar(a, 0.619, 1.209), [0.797, 0.091, 0.32], [0.46, -a + 0.26, 0]);
      lantern.box(accent, polar(a, 0.619, 1.302), [0.792, 0.046, 0.063], [0.46, -a + 0.26, 0]);
    }
    ornament.drum(gold, [0, 1.502, 0], 0, 0.26, 0.29, 8);
  } else if (pattern === 'magnet') {
    ornament.ring(gold, [0, 1.359, 0], 0.551, 0.045, [0.54, 0, 0], 32);
    ornament.ring(trim, [0, 1.359, 0], 0.551, 0.045, [0.54, Math.PI / 2, 0], 32);
    ornament.drum(ruby, [0.435, 1.394, 0], 0, 0.938, 0.149, 4, [0, 0, -Math.PI / 2]);
    ornament.drum(cream, [-0.435, 1.394, 0], 0, 0.938, 0.149, 4, [0, 0, Math.PI / 2]);
    lantern.add(new THREE.OctahedronGeometry(0.343), accent, [0, 1.456, 0]);
  } else if (pattern === 'kilnwave') {
    ornament.turn(0x651e21, pole, [
      [0.38, 0],
      [0.49, 0.258],
      [0.384, 0.369],
      [0.36, 0.49],
      [0.31, 0.49],
      [0.31, 0.173],
      [0, 0.166],
    ]);
    ornament.ring(gold, [0, 1.49, 0], 0.378, 0.05);
    lantern.drum(ruby, [0, 1.483, 0], 0.296, 0.153);
    for (let i = 0; i < 5; i++) {
      const a = (i * TURN) / 5;
      lantern.oval(
        i % 2 ? 0xff8c12 : 0xff4820,
        polar(a, 0.145, 1.563),
        [0.12, i % 2 ? 0.253 : 0.408, 0.12],
        [0.34, -a, 0]
      );
      ornament.cord(
        trim,
        [polar(a, 0.42, 1.041), polar(a + 0.39, 0.751, 1.188), polar(a + 0.72, 0.857, 1.426)],
        0.071
      );
    }
  } else if (pattern === 'twins') {
    for (const s of [-1, 1]) {
      ornament.ring(paint, [s * 0.212, 1.319, 0], 0.233, 0.089, [0, 0, 0]);
      ornament.drum(cream, [s * 0.497, 1.106, 0], 0, 1.13, 0.176, 4, [0, 0, -s * 1.36]);
    }
    ornament.ring(gold, [0, 1.116, 0], 0.713, 0.04);
    lantern.oval(paint, [0, 1.262, 0], [0.135, 0.135, 0.135]);
  } else {
    // Imperial Crown: the spires unfurl and the flame lifts in the final movement.
    ornament.turn(dark, pole, [
      [0.447, 0],
      [0.588, 0.291],
      [0.534, 0.413],
      [0.27, 0.49],
      [0, 0.49],
    ]);
    ornament.ring(gold, [0, 1.378, 0], 0.552, 0.048);
    for (let i = 0; i < 8; i++) {
      const a = (i * TURN) / 8,
        y = i % 2 === 0 ? 1.886 : 1.651;
      ornament.cord(gold, [polar(a, 0.365, 1.009), polar(a, 0.573, 1.29), polar(a, 0.695, y)], 0.056);
      lantern.oval(ruby, polar(a, 0.687, y), [0.077, 0.109, 0.077]);
    }
    lantern.add(new THREE.OctahedronGeometry(0.317).scale(1, 1.68, 1), 0xff6e13, [0, 1.796, 0]);
  }
  ornament.mount(socket, 0.41, 0.31, true);
  const gem = lantern.mount(socket, 0.12, 0.19);
  gem.material.emissive.copy(new THREE.Color(pattern === 'kilnwave' || pattern === 'imperial' ? ruby : accent));
  const plates: THREE.Mesh[] = [];
  if (pattern === 'decoy' || pattern === 'imperial') {
    for (let i = 0; i < 3; i++) {
      const piece = new Sculpture();
      // Three curved, bevelled shields with gold edging. Radial brackets
      // join the skirt to the crown and keep each break individually visible.
      const arc = 1.78;
      const profile = [
        [0.926, 0.717],
        [1.037, 0.717],
        [1.076, 0.768],
        [1.076, 0.918],
        [1.027, 0.96],
        [0.926, 0.96],
        [0.926, 0.717],
      ];
      const shield = new THREE.LatheGeometry(
        profile.map(([x, y]) => new THREE.Vector2(x, y)),
        32,
        Math.PI / 2 - arc,
        arc
      );
      piece.add(shield, pattern === 'decoy' ? 0x194c80 : dark, [0, 0, 0]);
      for (const y of [0.739, 0.94]) piece.ring(gold, [0, y, 0], 1.056, 0.024, [Math.PI / 2, 0, 0], 32, arc);
      for (const a of [0.07, arc / 2, arc - 0.07]) {
        piece.box(gold, polar(a, 0.958, 0.842), [0.26, 0.217, 0.048], [0, -a, 0]);
        piece.oval(cream, polar(a, 1.09, 0.844), [0.047, 0.055, 0.047]);
      }
      for (const a of [0.46, arc - 0.46]) {
        piece.box(gold, polar(a, 1.081, 0.84), [0.015, 0.105, 0.105], [Math.PI / 4, -a, 0]);
      }
      const plate = piece.mount(parent, 0.35, 0.32);
      plates.push(plate);
    }
  }
  return (top: TopEntity, t: number) => {
    const rage = top.aiPhase === 3;
    const wind = top.telegraphTimer > 0;
    const bloom = wind ? 1 - top.telegraphTimer / top.telegraphMax : 0;
    socket.rotation.y = (pattern === 'squall' ? -1.69 : 0.164) * top.spinAngle;
    socket.scale.y = 1 + 0.16 * bloom + (rage ? 0.19 : 0);
    gem.material.emissiveIntensity = 0.39 + 0.39 * Math.sin(t * 4) + bloom * 2 + top.heat * 2.5 + (rage ? 1 : 0);
    // Scale around the spindle seat so the ornament stays attached during wind-up.
    socket.position.y = (1 - socket.scale.y) * pole[1];
    gem.position.y = rage ? 0.1 : 0;
    plates.forEach((plate, i) => {
      plate.rotation.y = t * 0.8 + (i * TURN) / 3;
      plate.visible = top.armor > i;
    });
  };
}
