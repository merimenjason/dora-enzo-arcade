// Definitely Not Sheep: words that must be true in every tick, whoever plays. Used by the runs of sheep-road, sheep-last and sheep-words.
import assert from 'node:assert/strict';
import { ear } from '../.checks/sheep-road.js';
import { wolvesNear } from '../.checks/sheep-wolves.js';

/** one for each run: give it every tick what is on the screen */
export function claims(where) {
  let broke = -9;
  return (g, w) => {
    const bad = (what) => assert.fail(`${what} (${where}, ${g.time.toFixed(1)} s, ${g.p.x.toFixed(0)}, ${g.p.z.toFixed(0)})`);
    for (const e of g.ev) {
      if (e.type === 'break' || e.type === 'crush' || e.type === 'wreck') broke = g.time;
      if (e.type === 'bell') e.left || !g.slope || (g.slope.told || g.slope.z < 1e4 ? /Safe/.test(w.word?.text ?? '') && bad('safe, and it is on its way') : 0);
    }
    const word = w.word?.text ?? '';
    if (g.time - broke < 1.5 && /Too thick/.test(word)) bad('too thick, and it has just given way');
    if (g.time - broke < 1.5 && /wobble/.test(w.talk?.text ?? '') && g.ev.some((e) => e.type === 'clang')) bad('did not wobble, and it lies there');
    if (w.door && !(w.door.n > 0)) bad(`a door that asks for ${w.door.n}`);
    if (w.gate && w.gate.how === 'ram' && !(w.gate.need > 0) && !g.bells.length) bad('a gate that asks for nobody');
    for (const t of [w.tip, word]) {
      if (/^Stand still/.test(t) && g.b.deed) bad('stand still, in the middle of a deed');
      if (t === 'X: fly' && g.f.net?.on && Math.abs(g.p.z - g.f.net.z) < 30) bad('fly, into a net');
    }
    if (w.ring > 0 && !g.high && !wolvesNear(g) && !ear(g)) bad('baa is lit, and nobody is about');
    return w;
  };
}
