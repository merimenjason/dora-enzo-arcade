// Definitely Not Sheep: how the bird flies. One step of it, used by the game and by the ring on the ground: so the ring is where it
// really comes down, whatever stands in the way.
import { CRANE, clamp } from './sheep-beast.js';
import { keep, noLand, top, type Field } from './sheep-field.js';

const { sin, cos, atan2, max, min, abs, exp, hypot, PI } = Math;
export interface Air {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  alt: number;
  altv: number;
  /** seconds since the beat of the wings */ dt: number;
  /** seconds the wind outside the fence still has it; below 0 it is setting the bird down */ gust: number;
  /** longer wings: so many times as far */ far: number;
  /** which way that blows */ wx: number;
  wz: number;
}
const wrap = (d: number) => {
  d = (d + PI) % (2 * PI);
  return d < 0 ? d + PI : d - PI;
};
/** how much higher than all that is below */
const OVER = 1.4;
/** the highest thing under the bird, from its tail (or its middle) to so far ahead */
function ahead(f: Field, x: number, z: number, c: number, s: number, far: number, from = -2) {
  let h = 0;
  for (let r = from; r <= far; r += 2) h = max(h, top(f, x + c * r, z + s * r));
  return h;
}
/** the way the wind blows from here: to the nearest firm ground inside the fence */
function ashore(f: Field, m: Air) {
  for (let r = 4; r < 90; r += 4)
    for (let k = 0; k < 16; k++) {
      // (where it blows already comes first)
      const a = atan2(m.wz, m.wx) + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.3927,
        x = m.x + cos(a) * r,
        z = m.z + sin(a) * r;
      if (abs(x) > f.hx - 5 || abs(z) > f.hz - 5 || noLand(f, x, z) || noLand(f, x + cos(a) * 5, z + sin(a) * 5)) continue;
      m.wx = cos(a);
      m.wz = sin(a);
      return;
    }
}
/** What happened: 0 it flies on; -1 it has landed; -4 a net throws it back; -2 the wind takes it; -3 the great wind, for whoever is too light. Nothing in the air ever stops it: it climbs over whatever lies
 *  ahead, and only while it is still lower than that it waits for its wings */
export function soar(f: Field, m: Air, s: number, ix: number, iz: number, dt: number): number {
  let ax = ix,
    az = iz,
    what = 0;
  if (!ix && !iz) {
    ax = cos(m.yaw);
    az = sin(m.yaw);
  }
  m.dt += dt;
  const over = noLand(f, m.x, m.z);
  // (let go of a little too soon, and now there are thorns below: it takes hold once more)
  if (m.gust < 0 && over) {
    ashore(f, m);
    m.gust = 0.2;
  }
  if (m.gust > 0) {
    // the wind sets it down, and only where one can stand
    m.gust -= dt;
    if (m.gust <= 0) {
      m.gust = over || noLand(f, m.x + m.wx * 5, m.z + m.wz * 5) ? 0.001 : -1;
      // (straight on may be a moat from one end of the world to the other: then to where the next ground is)
      if (m.gust > 0) ashore(f, m);
    }
    ax = m.wx;
    az = m.wz;
  } else if (!m.gust && max(abs(m.x) - f.hx, abs(m.z) - f.hz) > 5) {
    // out there the wind blows, and always inwards
    m.gust = 0.8;
    m.wx = m.x > f.hx - 6 ? -1 : m.x < 6 - f.hx ? 1 : 0;
    m.wz = m.z > f.hz - 6 ? -1 : m.z < 6 - f.hz ? 1 : 0;
    what = -2;
  }
  else if (!m.gust && f.gale?.on && m.x > f.gale.x) {
    Object.assign(m, { gust: 0.8, wx: -1, wz: 0 });
    what = -3;
  }
  if (m.gust <= 0 && f.net?.on && m.z - 2.5 * s < f.net.z && m.z > f.net.z - 6 && az < 0.2) {
    Object.assign(m, { gust: 0.55, wx: 0, wz: 1, vz: 40, altv: 14 });
    what = -4;
  }
  // over a shut roof it takes its time: somebody may want to fall through it
  const roof = f.barns.some((b) => b.roof && !f.doors[b.door].open && hypot(m.x - b.x, m.z - b.z) < max(b.hx, b.hz)),
    want = m.gust > 0 ? 34 : m.gust < 0 ? 0 : roof ? 13 : 23,
    d = wrap(atan2(az, ax) - m.yaw),
    rate = 11 / (0.75 + 0.25 * s),
    k = 1 - exp(-dt * 11);
  m.yaw = wrap(m.yaw + clamp(d * 14, -rate, rate) * dt);
  const l = Math.hypot(ax, az) || 1,
    ux = ax / l,
    uz = az / l,
    high = ahead(f, m.x, m.z, ux, uz, 15 + 2.5 * s),
    down = m.dt > 0.95 * m.far && !over && m.gust <= 0,
    to = max(4 + 4.2 * s, high ? high + OVER : 0);
  // a barn ahead: steeper up
  m.altv += ((down ? -11 - 5 * s : clamp((to - m.alt) * (high ? 5 : 3.4), -20, 40)) - m.altv) * min(1, dt * (down ? 5 : high ? 11 : 7));
  m.alt += m.altv * dt;
  if (m.alt <= 0 && m.dt > 0.3) {
    m.alt = m.altv = 0;
    return -1;
  }
  const sp = want * (m.gust > 0 ? 1 : 0.4 + 0.6 * max(0, cos(wrap(atan2(az, ax) - m.yaw))));
  m.vx += (ux * sp - m.vx) * k;
  m.vz += (uz * sp - m.vz) * k;
  const v = Math.hypot(m.vx, m.vz) || 1,
    // as long as something ahead is higher than the bird it goes no nearer
    wall = ahead(f, m.x + m.vx * dt, m.z + m.vz * dt, m.vx / v, m.vz / v, 2 + 2.5 * s, 0);
  if (wall > m.alt && wall >= top(f, m.x, m.z)) {
    m.vx *= 0.6;
    m.vz *= 0.6;
    if (ahead(f, m.x + m.vx * dt, m.z + m.vz * dt, m.vx / v, m.vz / v, 1, 0) > m.alt) m.vx = m.vz = 0;
  }
  m.x += m.vx * dt;
  m.z += m.vz * dt;
  if (m.alt <= 0.6) keep(f, m, min(3.4, 1.1 + 1.5 * s), CRANE, false, 0);
  return what;
}
