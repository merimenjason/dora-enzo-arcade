// A Nice Quiet Hill, PART=ties of tests/e2e/hill.mjs: the last day by somebody who does not know the rules. The hand presses the gold
// nose, takes a house with a face over it, and lets it go where a sign says the most; it knows nothing but what is drawn. The first friend is
// tied within twenty seconds, all four without a guess, and what the signs say is what happens.
export async function ties({ p, H, ok, open, errs, shot }) {
  const seeds = (process.env.SEEDS ?? '7,11,23,42').split(',').map(Number);
  // the last time two houses stand at the first bridge that fit nothing: then a sign says that one more move is needed
  for (const [seed, short] of [...seeds.map((s) => [s, false]), [seeds[0], true]]) {
    await open(`day=10&seed=${seed}`);
    await p.click('[data-first]');
    const t0 = Date.now(),
      sec = () => (Date.now() - t0) / 1000,
      tied = [],
      moves = [];
    let here = null,
      idle = 0,
      gold = 0,
      shots = 0;
    while (tied.length < (short ? 1 : 4) && sec() < 150) {
      if (short && !moves.length) await H((h) => {
        const g = h.g, r = h.S.posts(g).find((q) => q.n === 0);
        if (r && !g.nose.phase) for (const i of [10, 11]) g.houses[i].kind = g.houses[19].kind;
      });
      const s = await H((h) => {
        const g = h.g, n = g.nose, on = h.S.nosePx();
        return { ties: g.ties.length, posts: h.S.posts(g).map((q) => q.n), line: document.querySelector('.line')?.innerText ?? '', phase: n.phase, nose: [on[0], on[1]], glow: h.G.faces.map((i) => h.S.topPx(i, -0.6).slice(0, 2)), state: g.state };
      });
      here ??= s.posts.length ? sec() : null;
      while (tied.length < s.ties) tied.push(+(sec() - here).toFixed(1));
      if (s.posts.length && s.state === 'day') ok(/up to the bridge/.test(s.line), `seed ${seed}: the line says who is open: ${s.line}`);
      if (!s.posts.length) { await p.waitForTimeout(200); continue; }
      if (s.phase === 'hang' && s.glow.length) {
        const [a] = s.glow;
        await p.mouse.move(a[0], a[1], { steps: 4 });
        await p.waitForTimeout(350); // one looks before one presses
        if (seed === seeds[0] && !shots) await shot('ties-hover');
        await p.mouse.down();
        await p.mouse.move(a[0] + 30, a[1] - 20, { steps: 3 });
        await p.waitForTimeout(200);
        const l = await H((h) => [...h.H.labels].sort((a, b) => b.best - a.best).map((o) => ({ i: o.i, s: o.s, best: o.best, to: [o.to[0], o.to[1]] })));
        if (!l.length) { await p.mouse.up(); idle++; await p.waitForTimeout(250); continue; }
        await p.mouse.move(l[0].to[0], l[0].to[1], { steps: 6 });
        await p.waitForTimeout(300);
        const under = await H((h) => ({ to: h.g.held?.to, first: h.H.tag?.lines[0]?.s, tone: h.H.hand.tone }));
        ok(under.to === l[0].i, `seed ${seed}: it comes down where the sign stands: ${JSON.stringify([l[0], under])}`);
        ok(l[0].best ? /^Ties /.test(under.first) : /One plot/.test(under.first), `seed ${seed}: sign and box say one thing: ${JSON.stringify([l[0], under])}`);
        if (seed === seeds[0] && shots < 9) await shot(`ties-${short ? "short" : "hand"}${shots++}`);
        await p.mouse.up();
        moves.push(l[0].s);
        if (l[0].best) gold++;
        // whoever sees more faces goes on; else he is tied when the houses are down again
        await p.waitForTimeout(300);
        // the hand lies still: nothing is said about whatever hangs under it now
        const after = await H((h) => ({ phase: h.g.nose.phase, tag: h.H.tag?.lines[0]?.s, words: h.G.words }));
        ok(after.phase !== 'hang' || (!after.tag && !after.words.some((w) => /ties nobody/i.test(w))), `seed ${seed}: no word against a good move: ${JSON.stringify(after)}`);
        if (await H((h) => h.g.nose.phase === 'hang' && h.G.faces.length > 0)) continue;
        for (let k = 0; k < 80 && (await H((h, n) => !!h.g.nose.phase || h.g.ties.length < n, gold)); k++) await p.waitForTimeout(150);
        ok(await H((h, n) => h.g.ties.length >= n, gold), `seed ${seed}: gold ties: ${JSON.stringify(moves)}`);
        if (l[0].best && seed === seeds[0]) await p.waitForTimeout(500).then(() => shot(`ties-${short ? "short-" : ""}tied${tied.length}`));
      } else if (!s.phase) await p.mouse.click(s.nose[0], s.nose[1]);
      await p.waitForTimeout(250);
    }
    if (short) ok(moves.length === 2 && /One plot short/.test(moves[0]) && /^Ties/.test(moves[1]), `seed ${seed}: one plot short, then tied: ${JSON.stringify(moves)}`);
    ok(tied.length === (short ? 1 : 4), `seed ${seed}: all four are tied: ${JSON.stringify({ tied, moves, idle })}`);
    ok(tied[0] < 20, `seed ${seed}: the first within 20 s: ${tied[0]}`);
    ok(!idle, `seed ${seed}: every house with a face over it can be taken, and has a sign to go to: ${idle}`);
    ok(moves.length <= 8, `seed ${seed}: no move for nothing: ${JSON.stringify(moves)}`);
    console.log(`ties seed ${seed}: ${tied.join(', ')} s after the first stood here, ${moves.length} moves, ${idle} for nothing`);
  }
  // the day before says the same in small
  await open('day=9&seed=7');
  await p.click('[data-first]');
  await p.waitForTimeout(7000);
  await H((h) => { h.calm = setInterval(() => Object.assign(h.g, { itch: null, stone: null, drops: [], thump: 0 }), 30); h.g.nose.v = 99; });
  for (let k = 0; k < 12 && !(await H((h) => h.g.nose.phase)); k++) { await p.mouse.click(...(await H((h) => h.S.nosePx().slice(0, 2)))); await p.waitForTimeout(250); }
  await p.waitForFunction(() => window.__hill.g.nose.phase === 'hang');
  await p.waitForTimeout(300);
  const w = await H((h) => {
    for (const [k, t] of h.H.ties) {
      const i = k >> 6, q = h.S.topPx(i, -0.6);
      if (!t.left && h.S.under(h.g, q[0], q[1]).plot === i) return { from: [q[0], q[1]], to: h.S.plotPx(k & 63).slice(0, 2), j: k & 63, n: t.n };
    }
    return null;
  });
  ok(w, 'day 9: a move that ties somebody');
  await p.mouse.move(...w.from, { steps: 3 });
  await p.mouse.down();
  await p.mouse.move(...w.to, { steps: 8 });
  await p.waitForTimeout(400);
  const said = await H((h) => ({ to: h.g.held?.to, lines: h.H.tag?.lines.map((l) => l.s), face: h.H.labels.find((l) => l.i === h.g.held?.to)?.face, posts: h.S.posts(h.g).length }));
  ok(said.to === w.j && said.lines?.some((l) => /^Ties .*: 20 more beds/.test(l)) && said.face === w.n && said.posts > 0, `day 9 says it in small: ${JSON.stringify([w, said])}`);
  await shot('ties-day9');
  await p.mouse.up();
  ok(!errs.length, errs.join('\n'));
}
/** no click spends coins by mistake, and the card in the hand can be put away */
export async function cards({ p, H, ok, open, errs }) {
  await open('day=5&seed=7');
  await p.click('[data-first]');
  await p.waitForTimeout(2500);
  await H((h) => {
    const g = h.g;
    h.calm = setInterval(() => Object.assign(g, { itch: null, stone: null, drops: [], thump: 0, enzoT: 99, dayT: 5 }), 30);
    g.coins = 99999;
  });
  const card = p.locator('[data-card]').first(),
    hand = () => H((h) => h.H.armed),
    take = async () => { await card.click(); await p.waitForTimeout(120); ok(await hand(), 'a click takes the card'); };
  await take();
  await card.click();
  await p.waitForTimeout(120);
  ok(!(await hand()), 'a second click on it puts it back');
  await take();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  ok(!(await hand()) && !(await p.$('text=From the start')), 'Escape puts the card back, and does not stop the day');
  await take();
  await p.mouse.click(700, 760, { button: 'right' });
  await p.waitForTimeout(120);
  ok(!(await hand()), 'the other button puts it back');
  await take();
  const purse = await H((h) => h.g.stats.builds);
  await p.mouse.click(1180, 420);
  await p.waitForTimeout(120);
  ok(!(await hand()) && (await H((h) => h.g.stats.builds)) === purse, 'a click on an empty place puts it back');
  // one that cannot be paid for yet
  await H((h) => void (h.g.coins = 0));
  await take();
  await card.click();
  await p.waitForTimeout(120);
  ok(!(await hand()), 'and so does a second click on one that is too dear');
  await H((h) => void (h.g.coins = 0));
  await take();
  await H((h) => void (h.g.coins = 99999));
  await p.waitForTimeout(150);
  ok(!(await hand()), 'when the coins come it does not buy by itself');
  // every house with every card: where it brings nothing a lit street rings, and else it takes two clicks
  const seen = { ring: 0, ask: 0, build: 0 };
  for (let k = 0; k < 9; k++) {
    const all = await H((h, k) => {
      const g = h.g, C = h.H, out = [];
      if (![...document.querySelectorAll('[data-card]')].some((e) => +e.dataset.card === k)) return [];
      for (const lit of [false, true]) {
        for (const o of g.houses) if (o) Object.assign(o, { fill: lit ? 1 : 0, shut: 0, down: 0 });
        C.armed = false;
        C.take(g, k);
        C.look(g);
        for (let i = 1; i < 19; i++) {
          if (!g.houses[i] || C.nums[i] === undefined) continue;
          const q = h.S.topPx(i, -0.6), a = C.what(g, q[0], q[1]);
          if (a.i !== i || !['ring', 'dark', 'ask', 'build', 'full', 'shut'].includes(a.do)) continue;
          out.push([lit, i, C.nums[i] ?? 0, a.do, h.H.risk(g, i, k)]);
        }
      }
      C.armed = false;
      return out;
    }, k);
    for (const [lit, i, n, what, why] of all) {
      seen[what] = (seen[what] ?? 0) + 1;
      ok(what !== 'build' || (n > 0 && !why), `card ${k} on ${i}: one click buys only what is better: ${JSON.stringify([lit, i, n, what, why])}`);
      ok(what !== 'ask' || !!why, `card ${k} on ${i}: and says why it asks`);
    }
  }
  ok(seen.ring > 5 && seen.ask > 5 && seen.build > 5, `all three happen: ${JSON.stringify(seen)}`);
  // and with the mouse: the first click asks, the second does it
  const q = await H((h) => {
    const g = h.g, C = h.H;
    for (const o of g.houses) if (o) Object.assign(o, { fill: 0, shut: 0, down: 0 });
    for (const e of document.querySelectorAll('[data-card]')) {
      const k = +e.dataset.card;
      C.armed = false; C.take(g, k); C.look(g);
      for (let i = 1; i < 19; i++) {
        if (!g.houses[i] || !(C.nums[i] < 0)) continue;
        const a = h.S.topPx(i, -0.6);
        if (C.what(g, a[0], a[1]).do === 'ask' && C.what(g, a[0], a[1]).i === i) return [a[0], a[1], i, k, g.stats.builds];
      }
    }
    return null;
  });
  ok(q, 'a house to spoil');
  await p.mouse.move(q[0], q[1], { steps: 3 });
  await p.waitForTimeout(100);
  await p.mouse.click(q[0], q[1]);
  await p.waitForTimeout(150);
  ok(await H((h, b) => h.g.stats.builds === b && h.H.tag.lines.some((l) => /Click again/.test(l.s)), q[4]), 'the first click only asks');
  await H((h) => void h.g.houses.forEach((o) => o && (o.fill = 0)));
  await p.mouse.click(q[0], q[1]);
  await p.waitForTimeout(150);
  ok(await H((h, [, , i, k, b]) => h.g.stats.builds === b + 1 && h.g.houses[i].kind === k, q), 'the second does it');
  await H((h) => clearInterval(h.calm));
  ok(!errs.length, errs.join('\n'));
}
