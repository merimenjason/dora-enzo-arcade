// Same Rain's two bots, both with a person's delay. `guided` follows the shimmer (cue()). `blind` is a first-timer who
// reads nothing: hold right, press E once when a key cap shows, and when stuck try hopping, then climbing, then look back.
export const lerpDelay = (n) => { const q = []; return (v) => { q.push(v); return q.length > n ? q.shift() : {}; }; };
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** follows the cue, hopping and climbing when something is in the way */
export function guided(seed = 1, delay = 14) {
  const r = rng(seed), lag = lerpDelay(delay); let press = 0, stuck = 0, lx = 0, climb = 0, off = (r() - 0.5) * 1.6;
  return (g) => {
    const c = g.cue(), i = {}; stuck = Math.abs(g.x - lx) < 0.01 && !g.busy && g.bodies.now.state !== 'float' && g.bodies.now.state !== 'fall' ? stuck + 1 : 0; lx = g.x; if (press > 0) press--;
    if (climb > 0) { climb--; return lag({ up: true }); }
    if (c.key === 'act') { const d = c.x + off - g.x; if (Math.abs(d) > 0.5 && !(stuck > 20 && Math.abs(d) < 1.7) && !(g.onPunt() && g.hint()?.id === 'palm3')) i[d > 0 ? 'right' : 'left'] = true; else if (!press && !g.busy) { i.act = true; press = 40; off = (r() - 0.5) * 1.6; } }
    else if (c.key === 'down' && Math.abs(c.x - g.x) > 0.6) i[c.x > g.x ? 'right' : 'left'] = true;
    else if (c.key === 'down') { if (!press && !g.busy) { i.down = true; press = 40; } }
    else if (c.key === 'up') { const d = c.x - g.x; if (Math.abs(d) > 0.9) i[d > 0 ? 'right' : 'left'] = true; else i.up = true; }
    else i[c.x > g.x ? 'right' : 'left'] = true;
    if (stuck > 40) { i.up = stuck % 30 < 10; if (stuck > 150) { climb = 100; stuck = 0; } }
    return lag(i);
  };
}
/** never asks for the cue: only what a first-timer sees. It presses E when a key cap shows, tries the holes in no special
 * order, and when what it did has not got it any further, comes back down and takes it back or tries the other thing */
export function blind(seed = 1, delay = 15) {
  const r = rng(seed), lag = lerpDelay(delay); let press = 0, stuck = 0, lx = 0, dir = 1, turn = 0, plan = 0, seen = new Map(), log = [], best = 0, still = 0, skip = new Set(), down = 0;
  let turned = 0, hop = 0;
  const f = (g) => {
    const i = {}, th = g.hint(); stuck = Math.abs(g.x - lx) < 0.01 && !g.busy ? stuck + 1 : Math.max(0, stuck - 2); lx = g.x; if (press > 0) press--;
    if (g.x > best + 0.05) { best = g.x; still = 0; } else still++;
    if (still > 0 && still % 1500 === 0) { skip.clear(); seen.clear(); }
    // a key cap: usually pressed; sometimes walked past, to see what is further on
    const key = th ? `${th.id}${Math.round(th.x)}${g.kind(th)}${g.carrying()?.id ?? ''}${g.top}` : null;
    // a wheel is turned once, and then they go and see what it did
    if (turned && (Math.abs(g.x - turned) > 2.6 || stuck > 60)) turned = 0;
    if (key && !press && !g.busy && !skip.has(key) && !(th.id === 'wheel' && turned)) {
      if (th.id === 'wheel') turned = g.x;
      const n = seen.get(key) ?? 0, choice = th.id === 'fig' || (/^(sap|palm)2?$/.test(th.id) && g.kind(th) === 'pick');
      if ((choice && g.kind(th) !== 'pull' && r() < 0.5) || (g.kind(th) === 'pick' && g.carrying() && r() < 0.6) || (th.id === 'granny' && n)) skip.add(key);
      else { if (!n) log.push(key); seen.set(key, n + 1); i.act = true; press = 40 + Math.floor(r() * 40); return lag(i); }
    }
    const arrow = g.arrow(); if (arrow && !press && !plan && !down && !g.canDive()) { if (r() < 0.6) { if (arrow === 'up') { if (Object.values(g.plants).some((p) => p.state === 'planted' && Math.abs(p.mound - g.x) < 1.2)) plan = 110; else hop = 26; } else if (arrow === 'right') { dir = 1; turn = 0; } else down = 24; } press = 50; }
    if (g.canDive() && !press && (g.top === 'now' ? (g.granny.told || stuck > 60) : g.gift.on)) { i.down = true; press = 60; return lag(i); }
    if (hop > 0) { hop--; return lag({ up: hop > 16, [g.face > 0 ? 'right' : 'left']: true }); }
    if (down > 0) { down--; return lag({ down: true }); }
    if (plan > 0) { plan--; return lag({ up: true }); }
    if (turn > 0 && --turn === 0) dir = 1;
    i[dir > 0 ? 'right' : 'left'] = true;
    if (stuck > 30 && stuck % 40 < 12) i.up = true;
    if (stuck > 100) { stuck = 0; const q = r(); if (g.bodies.now.y > 2.2 && q < 0.6) down = 30; else if (q < 0.3) plan = 110; else { dir = -dir; turn = 90 + Math.floor(r() * (still > 1800 ? 900 : 300)); } }
    return lag(i);
  };
  f.log = log; return f;
}
