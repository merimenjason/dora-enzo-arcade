// The Road Has Teeth in a real browser with real keys: every key, every button, a race by hand, the cards after a win and a
// loss, buying and fitting, the chase, saves that make no sense, readable text, right is right in a loop and a roll, no page
// errors. BASE_URL (default http://localhost:3000), OUT for pictures.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000',
  OUT = process.env.OUT,
  KEY = 'road-has-teeth-1';
if (OUT) mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({
    channel: process.env.CHANNEL,
    args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  }),
  p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text().slice(0, 300));
});
let n = 0;
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  shot = async (k) => {
    if (OUT) await p.screenshot({ path: `${OUT}/${k}.png` });
  };
const H = (f, a) => p.evaluate(`(${f})(window.__teeth(), ${JSON.stringify(a ?? null)})`),
  screen = () => H((h) => h.screen),
  until = (f, a, ms = 30000) =>
    p.waitForFunction(`(${f})(window.__teeth(), ${JSON.stringify(a ?? null)})`, null, { timeout: ms, polling: 16 });
const open = async (save) => {
  await p.goto(`${BASE}/road-has-teeth`);
  if (save !== undefined) {
    await p.evaluate(
      ([k, s]) => (s === null ? localStorage.removeItem(k) : localStorage.setItem(k, typeof s === 'string' ? s : JSON.stringify(s))),
      [KEY, save],
    );
    await p.reload();
  }
  await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  await p.waitForTimeout(400);
};
const press = async (k, ms = 0) => {
    await p.waitForTimeout(380);
    await p.keyboard.press(k, { delay: ms });
    await p.waitForTimeout(60);
  },
  lit = () => p.evaluate(() => document.activeElement?.textContent ?? '');
/** every piece of text on show: at least 16 px, and at least 4.5 to 1 against the plain panel behind it, if there is one */
const readable = async (where) => {
  const bad = await p.evaluate(() => {
    const lum = (c) => {
        const [r, g, b] = c.map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      },
      rgb = (s) => (s.match(/[\d.]+/g) ?? [0, 0, 0, 0]).map(Number),
      out = [];
    for (const el of document.querySelectorAll('main.rt *')) {
      const own = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      if (!own || !el.getClientRects().length || el.disabled || +getComputedStyle(el).opacity < 0.5) continue;
      const cs = getComputedStyle(el);
      let e = el,
        bg = null;
      while (e && !bg) {
        const c = rgb(getComputedStyle(e).backgroundColor);
        if (c.length > 2 && (c[3] ?? 1) > 0.6) bg = c;
        e = e.parentElement;
      }
      const f = parseFloat(cs.fontSize),
        a = lum(rgb(cs.color)),
        z = lum(bg ?? [40, 50, 70]),
        r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05),
        q = el.getBoundingClientRect();
      if (f < 16 || r < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} ${f}px ${r.toFixed(1)}`);
      if (q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.left < -1 || q.top < -1)
        out.push(`${el.textContent.trim().slice(0, 30)} off the screen`);
    }
    return out;
  });
  ok(!bad.length, `${where}: hard to read: ${bad.join(' | ')}`);
};
/** onto a stretch of road, going well */
const put = (s, o = {}) =>
  H(
    (h, a) => {
      const g = h.g;
      g.state = 'play';
      g.S = typeof a.s === 'string' ? g.t.tags[a.s][0] + (a.plus ?? 0) : a.s;
      g.h = 0;
      g.vh = 0;
      g.d = 0;
      g.psi = 0;
      g.c.u = 30;
      g.c.v = 0;
      g.c.r = 0;
      g.time = Math.max(g.time, 20);
      g.b.amp = 1;
      g.rearing = true;
      g.heat = 0.6;
      g.rivals.forEach((r, i) => {
        r.s = g.S + (a.gap ?? -200) - i * 20;
        r.gap = r.s - g.S;
        r.ahead = r.gap > 0;
        r.v = 60;
      });
      h.scene.eye.reset(0);
    },
    { s, ...o },
  );
const win = async (gap = -200) => {
  await H((h, gap) => {
    const g = h.g,
      S = g.t.len - 160;
    g.state = 'play';
    g.S = S;
    g.h = 0;
    g.vh = 0;
    g.d = 0;
    g.psi = 0;
    g.time = Math.max(g.time, 60);
    g.c.u = 30;
    g.rivals.forEach((r) => {
      r.s = gap > 0 ? g.t.len - 20 : S + gap;
      r.gap = r.s - S;
      r.ahead = gap > 0;
    });
  }, gap);
  await until((h) => h.screen === 'result', null, 15000);
  await p.waitForTimeout(500);
};
try {
  // ---- the title ----
  await open(null);
  ok((await screen()) === 'title', 'opens on the title');
  await readable('title');
  await shot('title');
  {
    const l = await p.$$eval('main a', (e) => e.map((x) => x.getAttribute('href')));
    ok(l.length && l.every((x) => x === '/'), 'the way back is a plain link');
  }
  ok(await p.$eval('[data-node="1"]', (e) => e.disabled), 'the second race is shut');
  await press('ArrowUp');
  ok(/Parts|Settings|Back/.test(await lit()), 'arrows walk up to the menu');
  await press('ArrowRight');
  await press('ArrowLeft');
  await press('ArrowDown');
  ok(/^1$|Race/.test(await lit()), 'and down again');
  // ---- settings, each one ----
  await p.click('text=Settings');
  ok((await screen()) === 'settings', 'settings');
  await readable('settings');
  await shot('settings');
  await p.click('text=Sound:');
  ok(await H((h) => h.save.set.sound === false), 'sound off');
  await press('m');
  ok(await H((h) => h.save.set.sound === true), 'M turns it on again');
  await p.click('text=Camera:');
  ok(await H((h) => h.save.set.wild && h.scene.eye.wild), 'the wild camera');
  await p.click('text=Camera:');
  ok(await H((h) => !h.scene.eye.wild), 'and calm again');
  await p.click('text=Steering:');
  ok(await H((h) => h.save.set.steer === 'sharp' && h.g.c.steerMode === 'sharp'), 'sharp steering');
  await p.click('text=Steering:');
  ok(await H((h) => h.g.c.steerMode === 'smooth'), 'smooth again');
  await press('Escape');
  ok((await screen()) === 'title', 'Esc goes back');
  await p.click('.rt-menu >> text=Parts');
  ok((await screen()) === 'parts', 'the parts');
  await readable('parts');
  await shot('parts0');
  await p.click('[data-part="burner"]', { force: true });
  ok(await H((h) => !h.save.own.burner), 'no coins, no part');
  await p.click('text=Done');
  ok((await screen()) === 'title', 'Done goes back');
  // ---- into a race with one key ----
  await press('Space');
  ok((await screen()) === 'play', 'Space starts the race');
  await p.waitForTimeout(150);
  await readable('the name of the race');
  await shot('intro');
  await until((h) => h.g.state === 'play', null, 4000);
  ok(true, 'and it begins by itself');
  await until((h) => h.g.h <= 0, null, 6000);
  const flat = await H((h) => {
    let run = 0;
    for (let i = 60; i < h.g.t.n; i++) {
      run = Math.abs(h.g.t.k[i]) < 1e-4 ? run + 1 : 0;
      if (run > 26) return (i - 24) * 4;
    }
  });
  for (const [k, dir] of [
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
    ['a', -1],
    ['d', 1],
  ]) {
    await p.waitForTimeout(400);
    await put(flat);
    const q0 = await H((h) => h.g.psi);
    await p.keyboard.down(k);
    await p.waitForTimeout(260);
    const psi = await H((h) => h.g.psi - 0);
    await p.keyboard.up(k);
    ok(-(psi - q0) * dir > 0.02, `${k} turns that way: ${(psi - q0).toFixed(3)}`);
  }
  const bend = await H((h) => h.g.t.bends[1]);
  await put(bend[0] - 25);
  await p.keyboard.down(bend[2] > 0 ? 'ArrowLeft' : 'ArrowRight');
  await p.keyboard.down('Space');
  await until((h) => h.g.drift !== 0, null, 1500);
  ok((await H((h) => h.g.drift)) === Math.sign(bend[2]), 'Space slides into the bend');
  await until((h) => h.g.tier >= 1, null, 4000);
  await shot('slide');
  ok(true, 'the slide fills');
  await p.keyboard.up('Space');
  await until((h) => h.g.boost > 0, null, 1000);
  ok(true, 'letting go is a boost');
  await p.keyboard.up('ArrowLeft');
  await p.keyboard.up('ArrowRight');
  await readable('the race');
  {
    const b2 = await H((h) => [...h.g.t.bends].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]);
    await put(b2[0] + 5);
    await p.keyboard.down(b2[2] > 0 ? 'ArrowLeft' : 'ArrowRight');
    await p.keyboard.down('Space');
    await p.waitForTimeout(250);
    await p.keyboard.up('ArrowLeft');
    await p.keyboard.up('ArrowRight');
    for (let i = 0; i < 4 && !(await H((h) => h.g.spin > 0)); i++) {
      await p.waitForTimeout(700);
      await H((h) => {
        if (h.g.drift) h.g.charge = 1;
      });
    }
    await until((h) => h.g.spin > 0, null, 6000);
    await p.keyboard.up('Space');
    await p.keyboard.up('ArrowLeft');
    await p.keyboard.up('ArrowRight');
    ok(await H((h) => h.g.stats.spins === 1), 'held too long, the tail steps out');
    await p.waitForTimeout(120);
    await shot('spin');
  }
  // ---- the glowing crest, by hand, and the car stays on the picture all the way over it
  {
    await H((h) => h.race(2, 3, {}));
    await until((h) => h.g.state === 'play' && h.g.time > 0.5);
    const c = await H((h) => h.g.t.crests[0]);
    await H((h) => {
      window.__low = 0;
      const f = () => {
        if (h.g.index !== 2) return;
        if (h.g.pit <= 0) window.__low = Math.max(window.__low, h.scene.carAt(0.6).y);
        requestAnimationFrame(f);
      };
      f();
    });
    await put(c - 75);
    await until(
      (h) => /Wait/.test(document.querySelector('.rt-cue').textContent) && +document.querySelector('.rt-cue').style.opacity === 1,
      null,
      1500,
    );
    await p.keyboard.press('Space');
    await p.waitForTimeout(60);
    ok(await H((h) => h.g.stats.slides === 0 && !h.g.wind), 'Space before the gold does nothing');
    ok(/Wait for the gold/.test(await p.textContent('.rt-pop')), 'and it says to wait');
    await until((h, c) => h.g.S > c - 44, c, 4000);
    await until(() => /Space/.test(document.querySelector('.rt-cue').textContent), null, 1000);
    ok(true, 'on the gold the first crest says which key');
    await until(() => +getComputedStyle(document.querySelector('.rt-pop')).opacity < 0.1, null, 400);
    ok(true, 'and nothing says wait any more');
    await p.keyboard.down('Space');
    await until((h) => h.g.stats.springs === 1, null, 1500);
    await p.keyboard.up('Space');
    ok(await H((h) => h.g.stats.slides === 0), 'Space on the gold springs, and does not slide');
    await until((h) => h.g.h > 6, null, 2000);
    await shot('spring');
    await until((h) => h.g.stats.rings > 0, null, 2000);
    ok(true, 'and it goes through the rings');
    await until((h, c) => h.g.S > c + 130 && h.g.h < 0.2, c, 6000);
    const low = await p.evaluate(() => window.__low);
    ok(low < 0.86, `the car never drops out of the picture: ${low.toFixed(2)}`);
    await H((h) => h.race(0, 3, {}));
    await until((h) => h.g.state === 'play' && h.g.time > 0.5);
  }
  // ---- pause and everything on it ----
  await press('Escape');
  ok((await screen()) === 'pause', 'Esc pauses');
  await readable('pause');
  await shot('pause');
  const t0 = await H((h) => h.g.tick);
  await p.waitForTimeout(250);
  ok((await H((h) => h.g.tick)) === t0, 'and time stops');
  await p.click('text=Sound:');
  ok(await H((h) => !h.save.set.sound), 'sound from the pause');
  await p.click('text=Sound:');
  await p.click('text=Settings');
  await p.click('text=Done');
  ok((await screen()) === 'pause', 'settings go back to the pause');
  await p.click('text=Resume');
  ok((await screen()) === 'play', 'Resume');
  await p.waitForTimeout(200);
  ok((await H((h) => h.g.tick)) > t0, 'and time goes on');
  await press('Escape');
  await press('Escape');
  ok((await screen()) === 'play', 'Esc also resumes');
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  ok((await screen()) === 'pause', 'leaving the window pauses');
  await p.click('text=Restart');
  await until((h) => h.g.state === 'play' && h.g.S < 400, null, 4000);
  ok((await screen()) === 'play', 'Restart');
  await press('Escape');
  await p.click('text=Road map');
  ok((await screen()) === 'title', 'and the road map');
  // ---- a loss: coins kept, one key to go again; three in a row and the others ease off ----
  await press('Space');
  await until((h) => h.g.state === 'play', null, 4000);
  await H((h) => {
    h.g.coins = 30;
  });
  await win(200);
  ok(/2nd/.test(await p.textContent('.rt-result h2')), 'a loss says so');
  ok(/behind Slipper\. Only 1st place opens/.test((await p.textContent('.rt-why')).replace(/\s+/g, ' ')), 'by how much, and what it takes');
  await readable('a loss');
  await shot('loss');
  const c1 = await H((h) => h.save.coins);
  ok(c1 > 30, 'coins are kept, and a few for trying');
  ok(await H((h) => h.save.open === 0 && h.save.lost[1] === 1), 'nothing opens');
  await press('Space');
  ok((await screen()) === 'play', 'one key goes again');
  ok(await H((h) => h.g.index === 0 && h.g.ease === 1), 'the same race, a touch easier');
  // ---- a win: the next race opens, a part is bought and goes on ----
  await until((h) => h.g.state === 'play', null, 4000);
  await H((h) => {
    h.g.coins = 60;
  });
  await win();
  ok(/beat Slipper/.test(await p.textContent('.rt-result h2')), 'a win says whom');
  await readable('a win');
  await shot('win');
  ok(await H((h) => h.save.open === 1 && h.save.best[0] > 0), 'the next race is open');
  const had = await H((h) => h.save.coins);
  await p.click('[data-part="burner"]');
  ok(await H((h) => h.save.own.burner === 1 && h.save.fit.includes('burner')), 'bought, and on the car');
  ok((await H((h) => h.save.coins)) < had, 'and paid for');
  await p.click('[data-part="burner"]');
  ok(await H((h) => !h.save.fit.length), 'off again');
  await p.click('[data-part="burner"]');
  await readable('after buying');
  // the light is on the part that was clicked: Space is still the big button, and Enter is the part
  ok(await p.evaluate(() => document.activeElement?.dataset.part === 'burner'), 'the light is on the part');
  await press('Enter');
  ok(await H((h) => h.save.fit.length === 0), 'Enter takes it off');
  await press('Enter');
  ok(await H((h) => h.save.fit[0] === 'burner'), 'and puts it on again');
  await press('Space');
  ok(
    (await screen()) === 'play' && (await H((h) => h.g.index === 1 && h.g.fit.burner === 1)),
    'Space goes on to the next race with the part on',
  );
  // ---- everything written over the race keeps out of everything else's way
  await H((h) => h.drive('good', 4));
  await until((h) => h.g.state === 'play', null, 4000);
  await H(() => {
    window.__clash = {};
    const box = (e) => (e && +getComputedStyle(e).opacity > 0.3 && e.textContent ? e.getBoundingClientRect() : null),
      q = (s) => document.querySelector(s),
      f = () => {
        const h = window.__teeth();
        if (h.screen !== 'play' || h.g.index !== 1) return;
        const c = h.scene.carAt(1).y * innerHeight,
          x = h.scene.carAt(1).x * innerWidth,
          B = {
            place: box(q('.rt-place')),
            pop: box(q('.rt-pop')),
            tag: box(q('.rt-tag')),
            bubble: box(q('.rt-bubble')),
            coins: box(q('.rt-coins')),
            you: q('.rt-track .you').getBoundingClientRect(),
          };
        if (h.g.h < 2 && h.g.state === 'play') B.car = { left: x - 60, right: x + 60, top: c - 60, bottom: c + 40 };
        const k = Object.keys(B).filter((n) => B[n]);
        for (const a of k)
          for (const b of k)
            if (
              a < b &&
              B[a].left < B[b].right - 1 &&
              B[a].right > B[b].left + 1 &&
              B[a].top < B[b].bottom - 1 &&
              B[a].bottom > B[b].top + 1
            )
              window.__clash[`${a} on ${b}`] = (window.__clash[`${a} on ${b}`] ?? 0) + 1;
        window.__looks = (window.__looks ?? 0) + 1;
        requestAnimationFrame(f);
      };
    f();
  });
  await until((h) => h.g.time > 24, null, 40000);
  await H((h) => h.drive(''));
  const clash = await p.evaluate(() => [window.__looks, window.__clash]);
  ok(clash[0] > 400 && !Object.keys(clash[1]).length, `nothing written on top of anything else: ${JSON.stringify(clash)}`);
  await p.reload();
  await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
  ok(await H((h) => h.save.open === 1 && h.save.own.burner === 1 && h.save.fit[0] === 'burner'), 'a reload keeps it all');
  await p.waitForTimeout(400);
  await readable('title, second race');
  // ---- rich: every part, the bigger ones, a third pushes one off ----
  await open({
    coins: 5000,
    open: 11,
    best: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
    own: { fan: 1, keel: 1, spurs: 1 },
    fit: ['fan'],
  });
  await p.click('.rt-menu >> text=Parts');
  await p.click('[data-part="burner"]');
  await p.click('[data-part="nose"]');
  ok(await H((h) => h.save.own.nose === 1 && h.save.fit.join() === 'fan,burner'), 'two fit at once, and nothing comes off by itself');
  ok(/Which one comes off/.test(await p.textContent('.rt-slots')), 'it asks');
  await readable('asking which one comes off');
  await shot('swap');
  await p.click('[data-slot="0"]');
  ok(await H((h) => h.save.fit.join() === 'nose,burner'), 'the one that was chosen is swapped');
  await p.click('[data-part="tyres"]');
  await press('Enter');
  ok(await H((h) => h.save.fit.join() === 'tyres,burner'), 'with the keys too: the light goes to the first of the two');
  await p.click('[data-part="horns"]');
  await p.click('[data-part="horns"]');
  ok(
    (await H((h) => h.save.fit.join() === 'tyres,burner')) && !/Which one/.test(await p.textContent('.rt-slots')),
    'pressing it again leaves things as they were',
  );
  await p.click('[data-slot="1"]');
  ok(await H((h) => h.save.fit.join() === 'tyres'), 'a place is emptied by pressing it');
  for (const id of ['burner', 'nose', 'tyres', 'horns', 'fan', 'keel', 'spurs']) {
    await p.click(`[data-bigger="${id}"]`);
    ok(await H((h, id) => h.save.own[id] === 2, id), `a bigger ${id}`);
  }
  await readable('a full shelf');
  await shot('parts');
  await p.click('[data-part="bell"]', { force: true });
  ok(await H((h) => !h.save.own.bell), 'the bell has to be won');
  await H((h) => {
    h.save.fit = [];
  });
  await p.click('[data-part="burner"]');
  ok(/Good here/.test(await p.textContent('.rt-shelf')), 'the shelf points at a part that helps on this road');
  await p.click('text=Done');
  for (let i = 0; i < 12; i++) {
    await p.hover(`[data-node="${i}"]`);
    await p.waitForTimeout(120);
    await readable(`title, race ${i + 1}`);
  }
  // ---- right is right, in a loop, a roll and a dive ----
  for (const [i, tag] of [
    [2, 'loop'],
    [6, 'roll'],
    [3, 'dive'],
  ]) {
    await H((h, i) => h.race(i, 3, {}), i);
    await until((h) => h.g.state === 'play', null, 4000);
    await H((h) => h.drive('good', 2));
    await put(tag, { plus: -20 });
    let low = 1;
    for (let k = 0; k < 45; k++) {
      await p.waitForTimeout(70);
      low = Math.min(low, await H((h) => h.scene.rightIsRight()));
    }
    ok(low > 0.6, `right stays right in the ${tag}: ${low.toFixed(2)}`);
    await shot(tag);
    await H((h) => h.drive(''));
  }
  // ---- the last race: behind Thunder when she turns; swallowed; through; the ending; four by day ----
  await H((h) => h.race(11, 3, {}));
  await until((h) => h.g.state === 'play', null, 4000);
  await put('chase', { plus: -60, gap: 60 });
  await until((h) => h.screen === 'result', null, 12000);
  ok(/Thunder was ahead/.test(await p.textContent('.rt-result h2')), 'behind Thunder is a loss');
  await p.waitForTimeout(300);
  await readable('behind Thunder');
  await press('Space');
  await until((h) => h.g.state === 'play', null, 4000);
  await put('chase', { plus: -40, gap: -60 });
  await until((h) => h.g.chase?.on, null, 6000);
  await p.waitForTimeout(300);
  await readable('the chase');
  await H((h) => {
    h.g.chase.gap = 5;
    h.g.c.u = 2;
  });
  await until((h) => h.g.stats.caught === 1, null, 4000);
  await p.waitForTimeout(500);
  await shot('swallowed');
  ok(await H((h) => h.g.state === 'play' && h.g.S < h.g.t.tags.chase[0] + 200), 'swallowed, and spat out where it began');
  await H((h) => h.drive('good', 2));
  await put('mouth', { plus: -100, gap: -300 });
  await H((h) => {
    h.g.chase.gap = 90;
  });
  await until((h) => h.g.chase.done, null, 8000);
  await p.waitForTimeout(1200);
  await shot('mouth');
  await until((h) => h.screen === 'morning', null, 20000);
  ok(true, 'and then it is morning');
  await until((h) => h.scene.morningAt > 1, null, 10000);
  await p.keyboard.press('Space');
  await p.waitForTimeout(100);
  ok((await screen()) === 'morning', 'a key held over from the race does not skip it');
  await until((h) => h.scene.morningAt > 3.2, null, 10000);
  await shot('morning');
  await p.keyboard.press('Space');
  await until((h) => h.screen === 'result', null, 4000);
  await H((h) => h.drive(''));
  ok(/lets you go/.test(await p.textContent('.rt-result h2')), 'the ending');
  await p.waitForTimeout(400);
  await readable('the ending');
  await shot('ending');
  ok(await H((h) => h.save.ended && h.save.own.bell === 1 && h.save.open === 15), 'the bell is won and the day roads open');
  await p.click('text=Road map');
  ok((await p.$$('[data-node]')).length === 16, 'sixteen races on the map');
  await readable('the long map');
  await shot('map16');
  await p.click('text=That morning');
  await until((h) => h.screen === 'morning' && h.scene.morningAt > 24, null, 60000);
  await until((h) => h.screen === 'title', null, 6000);
  ok(true, 'that morning can be seen again, to its end, and leads back to the map');
  await p.click('text=That morning');
  await until((h) => h.screen === 'morning' && h.scene.morningAt > 0.5, null, 20000);
  await press('Escape');
  ok((await screen()) === 'title', 'Esc leaves it');
  await p.click('[data-node="12"]');
  ok((await screen()) === 'play' && (await H((h) => h.g.index === 12)), 'a click on a race starts it');
  await until((h) => h.g.state === 'play', null, 4000);
  await win();
  ok(await H((h) => h.save.ghost[12]?.length > 1), 'a race by day leaves a ghost');
  // ---- saves that make no sense ----
  for (const s of [
    '{{{',
    '[]',
    'null',
    '7',
    '"x"',
    { coins: 'lots', own: [], fit: 'burner', open: -4, best: { a: 1 }, ghost: [null], set: 3, lost: 'x' },
    {
      coins: -5,
      open: 9999,
      best: [null, 'x', -1],
      own: { burner: 77, wings: 2 },
      fit: ['wings', 'burner', 'burner'],
      lost: [-1, null],
      ghost: { 99: [1], 12: ['a'] },
    },
  ]) {
    await open(s);
    ok(
      (await screen()) === 'title' &&
        (await H((h) => Number.isFinite(h.save.coins) && h.save.coins >= 0 && h.save.fit.length <= 2 && h.save.open <= 16)),
      `a strange save starts: ${JSON.stringify(s).slice(0, 40)}`,
    );
  }
  await open(null);
  await press('Space');
  await until((h) => h.g.state === 'play', null, 4000);
  ok(await H((h) => h.save.coins === 0 && h.g.index === 0), 'and a fresh one plays');
  await p.setViewportSize({ width: 1920, height: 1080 });
  await open(null);
  await readable('title at 1920');
  await shot('title1920');
  await p.setViewportSize({ width: 1100, height: 640 });
  await open(null);
  await readable('title at 1100 by 640');
  await p.click('.rt-menu >> text=Parts');
  await readable('parts at 1100 by 640');
  await shot('small');
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.click('text=Done');
  await p.route('**/*', (r) =>
    new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html', body: '<h1>Arcade</h1>' }) : r.continue(),
  );
  await p.click('text=Back to the arcade');
  await p.waitForURL((u) => u.pathname === '/');
  ok(true, 'Back to the arcade goes there');
  ok(!errs.length, `page errors: ${errs.join(' | ')}`);
  console.log(`teeth e2e: ${n} checks passed`);
} catch (e) {
  await shot('failed');
  console.log('errors on the page:', errs.slice(0, 5));
  throw e;
} finally {
  await b.close();
}
