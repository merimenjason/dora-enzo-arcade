// Attack lanes are projected on the bowl itself. The stripe points down
// the locked vector even as the player dodges behind the rival.
import * as THREE from 'three';
import { bowlHeightAt, counterWindow, type GasingState, type TopEntity } from './gasing-game.js';
import { Sculpture, TURN } from './gasing-sculpt.js';

export function createLane() {
  const geo = new THREE.PlaneGeometry(1, 1, 32, 1);
  const stamp = document.createElement('canvas');
  stamp.width = 1024;
  stamp.height = 96;
  const ctx = stamp.getContext('2d')!;
  ctx.fillStyle = '#ffffff58';
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 4);
  ctx.fillRect(0, 92, 1024, 4);
  for (let i = 0; i < 10; i++) {
    const x = i * 102 + 21;
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 32, 48);
    ctx.lineTo(x, 80);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.stroke();
  }
  const mat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(stamp),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv');

  function update(state: GasingState, top: TopEntity, t: number) {
    const launch = top.isPlayer && state.phase === 'launch';
    const lunge = top.telegraphTimer > 0 && (top.telegraphKind === 'lunge' || top.telegraphKind === 'scissor');
    mesh.visible = top.alive && !top.ringOut && (launch || lunge);
    if (!mesh.visible) return;
    const angle = launch
      ? state.launchAimAngle
      : top.aiState === 'lunge'
        ? Math.atan2(top.dashZ, top.dashX)
        : Math.atan2(top.aiTargetZ - top.z, top.aiTargetX - top.x);
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const bias = top.x * dx + top.z * dz;
    const dist =
      Math.sqrt(Math.max(0, bias * bias + state.arena.bowlRadius ** 2 - top.x ** 2 - top.z ** 2)) - bias;
    const len = Math.min(dist, launch ? 6 + state.launchCharge * 3.06 : 9.604);
    if (len <= 1) {
      mesh.visible = false;
      return;
    }
    const ready = counterWindow(top);
    const sweet = state.launchCharge >= state.launchSweetMin && state.launchCharge <= state.launchSweetMax;
    mat.color.setHex(launch ? (sweet ? 0xffe17d : 0x6cffff) : ready ? 0xfff499 : 0xff333e);
    mat.opacity = ready ? 1 : launch ? 0.76 : 0.762 + 0.137 * Math.sin(t * 19);
    const width = launch ? 0.654 : ready ? 1.366 : 0.952;
    for (let i = 0; i < pos.count; i++) {
      const along = 1 + uv.getX(i) * (len - 1);
      const across = (uv.getY(i) - 0.5) * width;
      const x = top.x + along * dx - across * dz;
      const z = top.z + along * dz + across * dx;
      pos.setXYZ(i, x, bowlHeightAt(state.arena, x, z) + 0.106, z);
    }
    pos.needsUpdate = true;
  }
  return { mesh, update };
}

export function makeTurntable() {
  const studio = new THREE.Group();
  const parts = new Sculpture();
  parts.turn(
    0x351b20,
    [0, 0, 0],
    [
      [2.351, -1.203],
      [1.779, -0.661],
      [1.498, -0.391],
      [1.732, -0.096],
      [1.686, -0.056],
      [0, -0.056],
    ],
    64
  );
  parts.drum(0x125453, [0, -0.054, 0], 1.526, 0.073, 1.568, 64);
  for (const r of [1.252, 1.485, 1.69]) parts.ring(0xffbd51, [0, -0.026, 0], r, 0.025, undefined, 64);
  parts.ring(0xd7842f, [0, -0.316, 0], 1.572, 0.073, undefined, 64);
  for (let i = 0; i < 48; i++) {
    const a = (i * TURN) / 48;
    parts.box(
      0xe2a140,
      [1.366 * Math.cos(a), -0.019, 1.366 * Math.sin(a)],
      [i % 4 ? 0.061 : 0.169, 0.023, 0.025],
      [0, -a, 0]
    );
  }
  parts.mount(studio, 0.33, 0.37, true);
  return studio;
}

export function makeMagnet() {
  const field = new THREE.Group();
  const waves: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[] = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x856eff,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.017, 5, 72), mat);
    wave.rotation.x = -Math.PI / 2;
    field.add(wave);
    waves.push(wave);
  }
  const update = (state: GasingState, t: number) => {
    const anchor = state.rivals[0];
    field.visible = state.magnetActive && !!anchor;
    if (!field.visible) return;
    field.position.set(anchor.x, anchor.y + 0.473, anchor.z);
    for (let i = 0; i < waves.length; i++) {
      const wave = waves[i],
        u = (t * 1.054 + i * 0.25) % 1;
      const r = 1.162 + (state.polarity === 1 ? 1 - u : u) * 4.442;
      wave.scale.set(r, r, 2.5);
      wave.material.color.setHex(state.polarity === 1 ? 0x62e6ff : 0xff6cda);
      wave.material.opacity = Math.sin(u * Math.PI) * 0.91;
      wave.position.y = (r * r * state.arena.bowlDepth) / state.arena.bowlRadius ** 2;
    }
  };
  return { field, update };
}
