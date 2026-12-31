// A Nice Quiet Hill, PART=ride of tests/e2e/hill.mjs: the last day as one sees it. The eye never comes near anybody's skin, when the four
// friends arrive and in the whole ending; and after the fourth tie the great bell is asked for wherever the hand is, until Enzo rings it.
const NEAR = 10;
export async function ride({ p, H, ok, until, open, errs, shot }) {
  await open('day=10&seed=7');
  await p.evaluate(() => {
    const S = window.__hill.S,
      V = S.cam.position.constructor,
      v = new V(),
      seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    // a thousand points of every skin, in every picture
    window.__near = [];
    const look = () => {
      const h = window.__hill, g = h.g, on = h.S.gran.X;
      if (g.state !== 'wake') {
        let d = 1e9;
        S.S.traverseVisible((o) => {
          if (!o.isSkinnedMesh || !seen(o)) return;
          const n = o.geometry.attributes.position.count;
          for (let i = 0; i < n; i += Math.max(1, (n / 1000) | 0)) d = Math.min(d, o.localToWorld(o.getVertexPosition(i, v)).distanceTo(S.cam.position));
        });
        window.__near.push([d, on.on ? 'end' : h.S.her.hail >= 0 ? 'she' : `came ${g.heads}`, on.t]);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await p.click('[data-first]');
  const least = () => p.evaluate(() => { const r = {}; for (const [d, k, t] of window.__near) if (!r[k] || d < r[k][0]) r[k] = [+d.toFixed(1), +t.toFixed(1)]; return r; });
  for (let n = 1; n <= 4; n++) {
    await H((h) => void Object.assign(h.g, { headT: 0.2, ties: [0, 1, 2, 3].slice(0, h.g.heads), joinedUp: Math.min(3, h.g.heads) }));
    await until(`(h) => h.g.heads >= ${n}`, 40000);
    if (n === 4) {
      // (on a busy machine her ride may be over before anybody has asked for it)
      await until(() => window.__near.some((q) => q[1] === 'she'), 20000);
      for (const k of [1, 2, 3]) { await p.waitForTimeout(k > 1 ? 1000 : 300); await shot(`ride-she${k}`); }
    }
    if (n === 1) {
      // the way to move houses is said over everything else, until it has been done
      await H((h) => void (h.g.nose.v = 99));
      await until((h) => h.S.visit.far[0].at.length() < 1, 20000);
      const a = await H((h) => { for (const i of [13, 14, 17, 9]) { const q = h.S.topPx(i, -0.6); if (h.g.houses[i] && h.S.under(h.g, q[0], q[1]).plot === i) return [q[0], q[1]]; } });
      await p.mouse.move(...a, { steps: 4 });
      for (let k = 0; k < 4; k++) {
        await p.waitForTimeout(700);
        const w = await H((h) => h.G.words);
        ok(w.includes('Tickle the nose, then drag houses into a row'), `the first thing to do is said: ${JSON.stringify(w)}`);
      }
      await shot('ride-first');
    }
    await p.waitForTimeout(4200);
  }
  // all four are tied: the hand rests on a house
  await until((h) => h.S.gran.ready, 60000);
  await H((h) => void Object.assign(h.g, { ties: [0, 1, 2, 3], joinedUp: 4, headT: 0.5 }));
  const on = await H((h) => { for (const i of [13, 14, 17, 9]) { const q = h.S.topPx(i, -0.6); if (h.g.houses[i] && h.S.under(h.g, q[0], q[1]).plot === i) return [q[0], q[1]]; } });
  ok(on, 'a house under the hand');
  await p.mouse.move(...on, { steps: 4 });
  await until((h) => h.g.headT <= 0);
  for (let k = 0; k < 8; k++) {
    await p.waitForTimeout(700);
    const s = await H((h) => ({ w: h.G.words, tag: h.H.tag?.lines[0]?.s, state: h.g.state }));
    ok(s.tag && s.state === 'day' && s.w.includes('Ring the bell: from head to head') && !s.w.includes(s.tag), `the bell is asked for, and the house says nothing: ${JSON.stringify(s)}`);
    if (k === 3) await shot('ride-bell');
  }
  await until((h) => h.g.state === 'end', 12000);
  const who = await H((h) => [h.S.enzo.on, h.S.enzo.doing, h.g.headT]);
  ok(who[2] < -9.9 && who[0] === 0, `Enzo has rung it: ${JSON.stringify(who)}`);
  await until((h) => h.S.gran.X.shot === 'hand' && h.S.gran.X.st > 3.9, 90000);
  await shot('ride-hand');
  await until((h) => h.S.gran.X.t > 62, 60000);
  const r = await least();
  console.log('ride: nearest skin', JSON.stringify(r));
  ok(r.she && r.end && ['came 1', 'came 2', 'came 3', 'came 4'].every((k) => r[k]), 'every arrival was seen');
  for (const [k, [d]] of Object.entries(r)) ok(d > NEAR, `${k}: nobody nearer to the eye than ${NEAR}: ${d}`);
  ok(!errs.length, errs.join('\n'));
}
