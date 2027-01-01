// Pure camera control. Tests exercise the same projection, smoothing and
// replay letterbox as the browser without creating a renderer or a DOM.
import * as THREE from 'three';
import type { GasingState, TopEntity } from './gasing-game.js';

interface Shot {
  time: number;
  kick: number;
  reduced: boolean;
  replay: boolean;
  cut: boolean;
}

export class GasingCamera {
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 160);
  private camPos = new THREE.Vector3(0, 14.5, 16.5);
  private camLook = new THREE.Vector3(0, 0.8, 0);
  private width = 1280;
  private height = 720;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // Project with the same lens and shake as the last rendered frame.
  dashAnchor(foe: TopEntity, player: TopEntity) {
    const point = new THREE.Vector3();
    const project = (top: TopEntity, height: number) => {
      point.set(top.x, top.y + height * top.scale, top.z).project(this.camera);
      return { x: ((1 + point.x) * this.width) / 2, y: ((1 - point.y) * this.height) / 2 };
    };
    const above = project(foe, 2.38);
    const below = project(foe, -1.06);
    const rider = project(player, 1.45);
    const x = Math.round(Math.max(88, Math.min(this.width - 88, above.x)));
    const clear = (y: number) => Math.abs(x - rider.x) > 116 || Math.abs(y - rider.y) > 74;
    const roomAbove = above.y >= Math.max(165, this.height * 0.21);
    const roomBelow = below.y < this.height - 125;
    if (roomAbove && clear(above.y - 33)) return { x, y: Math.round(above.y), side: 'above' };
    if (roomBelow && clear(below.y + 33)) return { x, y: Math.round(below.y), side: 'below' };

    // At the rim the rider can occupy the only free vertical slot.
    const mid = project(foe, 1);
    const right = mid.x < this.width / 2;
    const offset = Math.max(48, this.height * 0.075);
    if (this.width / 2 > offset + 186) {
      return {
        x: Math.round(mid.x + (right ? offset : -offset)),
        y: Math.round(mid.y),
        side: right ? 'right' : 'left',
      };
    }
    return { x, y: Math.round(roomAbove ? above.y : below.y), side: roomAbove ? 'above' : 'below' };
  }

  frame(state: GasingState, dt: number, { time, kick: releaseKick, reduced, replay, cut }: Shot) {
    const studio = state.phase === 'forge';
    const { player, phase } = state;
    const rival = state.rivals.find((r) => !r.isDecoy && r.alive && !r.ringOut) ?? state.rivals[0];
    const desiredLook = new THREE.Vector3();
    const desiredPos = new THREE.Vector3();
    const compact = this.width < 740;
    const aspect = this.camera.aspect;
    this.camera.clearViewOffset();
    if (studio) {
      const offsetX = compact ? 0 : 0.2;
      const offsetY = compact ? 0.27 : 0.04;
      const w = this.width,
        h = this.height;
      this.camera.setViewOffset(w, h, w * offsetX, h * offsetY, w, h);
      desiredPos.set(0, compact ? 4.089 : 2.683, compact ? 12.898 : 6.46);
      desiredLook.set(0, 1.357, 0);
    } else if (!replay && (phase === 'victory' || phase === 'defeat' || phase === 'blessing')) {
      const hero = phase === 'defeat' && rival ? rival : player;
      const side = reduced ? 0 : Math.sin(time * 0.746) * 1.994;
      desiredLook.set(hero.x, hero.y + 1.12, hero.z);
      desiredPos.set(hero.x + side, hero.y + 4.964, hero.z + 6.887);
    } else if (['title', 'map', 'codex', 'career', 'school', 'reels', 'versus-setup'].includes(phase)) {
      const a = reduced ? 0 : time * 0.136;
      desiredPos.set(Math.sin(a) * 17.7, 10.449, Math.cos(a) * 17.7);
      desiredLook.set(0, 0.88, 0);
    } else if (phase === 'intro' && rival) {
      desiredLook.set(rival.x, rival.y + 0.611, rival.z);
      desiredPos.set(rival.x - 5.496, rival.y + 4.566, rival.z + 6.532);
    } else if (replay && rival) {
      const midX = (player.x + rival.x) / 2,
        midZ = (player.z + rival.z) / 2;
      const d = Math.max(5.537, Math.hypot(player.x - rival.x, player.z - rival.z) * 0.934);
      desiredLook.set(midX, (player.y + rival.y) * 0.5 + 1.212, midZ);
      desiredPos.set(midX - d * 0.55, d * 1.09, midZ + d);
    } else {
      // Keep the entire fighting surface, all exits and both combatants
      // visible. The view never orbits in live play, so input axes stay fixed.
      const r = state.arena.bowlRadius;
      const focus = phase === 'launch' && !reduced;
      const kick = reduced ? 0 : releaseKick;
      const scale = r * Math.max(1, 1.354 / aspect) * (focus ? 0.804 : 1 - kick * 0.096);
      const offset = focus ? player.x * 0.287 : 0;
      desiredPos.set(offset, scale * 2.416, scale * 1.998);
      desiredLook.set(offset, 2.12, 1.354);
    }

    const blend = cut || reduced ? 1 : 1 - Math.exp(-dt * (replay ? 11.25 : 6.92));
    this.camPos.lerp(desiredPos, blend);
    this.camLook.lerp(desiredLook, blend);
    const shake = reduced || studio ? 0 : state.cameraShake * 0.49;
    this.camera.position.copy(this.camPos);
    this.camera.position.x += Math.sin(time * 106) * shake;
    this.camera.position.y += Math.sin(time * 147) * shake;
    this.camera.lookAt(this.camLook);
    if (replay) this.fitReplay(state);
  }

  /** Fit in camera space *after* easing. A diagonal or sudden knockback can
   * otherwise move a player outside the letterbox before the dolly catches up.
   * The near edge of each bounding sphere must clear all four framing planes.
   */
  private fitReplay(state: GasingState) {
    const camera = this.camera;
    const ySlope = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 0.775;
    const xSlope = ySlope * camera.aspect * 1.13;
    const yExtent = Math.hypot(1, 1 / ySlope);
    const xExtent = Math.hypot(1, 1 / xSlope);
    camera.updateMatrixWorld();
    let retreat = 0;
    const center = new THREE.Vector3();
    for (const top of [state.player, ...state.rivals]) {
      if (top.isDecoy || top.y < -2) continue;
      const human = top.isPlayer || top.id === 'enzo-p2';
      const radius = (human ? 1.69 : 1.48) * top.scale;
      center
        .set(top.x, top.y + top.scale * (human ? 1.212 : 0.991), top.z)
        .applyMatrix4(camera.matrixWorldInverse);
      retreat = Math.max(
        retreat,
        center.z + Math.abs(center.x) / xSlope + radius * xExtent,
        center.z + Math.abs(center.y) / ySlope + radius * yExtent
      );
    }
    camera.translateZ(retreat);
  }
}
