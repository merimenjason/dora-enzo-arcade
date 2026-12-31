// Lend Me Your Thunder in a real browser with real keys: the title, all four arrows with the rod down and up, hold, let go, the
// first mast, a dash, the pause menu and its settings, a stage lost and gone on with, one won, the shelf, the powers, the beast,
// the walk in the sun with its people, stall and boat, the ending, the harder storm, the save after a reload and a broken one,
// the WebGL 2 picture, readable text, no errors. BASE_URL (default http://localhost:3000), OUT for pictures.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const BASE = process.env.BASE_URL ?? 'http://localhost:3000',
  OUT = process.env.OUT,
  KEY = 'lend-me-your-thunder-1';
if (OUT) mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] }),
  ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }),
  p = await ctx.newPage(),
  errs = [];
let n = 0;
p.on('pageerror', (e) => errs.length < 9 && errs.push(`after ${n} checks: ${e.stack?.split('\n').slice(0, 3).join(' ') ?? e.message}`));
p.on('console', (m) => m.type() === 'error' && errs.length < 9 && errs.push(m.text().slice(0, 300)));
const ok = (v, m) => {
    assert.ok(v, m);
    n++;
  },
  shot = async (k) => OUT && (await p.screenshot({ path: `${OUT}/${k}.jpg`, type: 'jpeg', quality: 85 })),
  H = (f, a) => p.evaluate(`(${f})(window.__thunder, ${JSON.stringify(a ?? null)})`),
  until = (f, ms = 20000) => p.waitForFunction(`(${f})(window.__thunder)`, null, { timeout: ms, polling: 'raf' }),
  screen = () => H((h) => h.screen),
  wait = (ms) => p.waitForTimeout(ms),
  open = async (q = '') => {
    await p.goto(`${BASE}/lend-me-your-thunder${q}`);
    await p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
    await wait(500);
  },
  key = async (k, ms = 450) => {
    await wait(ms);
    await p.keyboard.press(k);
    await wait(90);
  },
  focus = () => p.evaluate(() => document.activeElement?.textContent ?? ''),
  keep = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
/** every piece of text: at least 16 px, and in a panel at least 4.5 to 1 against what is behind it */
const readable = async (where) => {
  const bad = await p.evaluate(() => {
    const lum = (c) => {
        const [r, g, k] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * k;
      },
      rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number),
      out = [];
    for (const el of document.querySelectorAll('main.ty *')) {
      if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || !el.getClientRects().length) continue;
      const s = getComputedStyle(el);
      let bg = [13, 15, 20];
      for (let q = el; q; q = q.parentElement) {
        const c = rgb(getComputedStyle(q).backgroundColor);
        if (c.length === 3 || c[3] > 0.6) {
          bg = c.slice(0, 3);
          break;
        }
      }
      const a = lum(rgb(s.color).slice(0, 3)),
        z = lum(bg),
        r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
      if (parseFloat(s.fontSize) < 16 || r < 4.5) out.push(`${el.textContent.trim().slice(0, 24)} ${s.fontSize} ${r.toFixed(1)}`);
    }
    return out;
  });
  ok(!bad.length, `${where}: hard to read: ${bad.join(' | ')}`);
};
/** she, her shadow, the camera and what is said about places are all in one place, standing and after a walk. The real keys, no jump */
const together = async (how) => {
  const look = () => H((h) => {
      const q = h.scene.dora.rig.root.position,
        c = h.scene.cam.position,
        day = h.g.state === 'day',
        o = h.g.L.fight.x;
      return { her: Math.hypot(q.x - h.g.p.x, q.z - h.g.p.z), shade: Math.hypot(h.scene.foot.x - q.x, h.scene.foot.z - q.z), eye: day ? Math.hypot(c.x - (h.g.p.x * 0.8 + o * 0.2), c.z - h.g.p.z - 16.5) : 0, x: q.x, z: q.z, near: h.g.near, day };
    }),
    same = async (when) => {
      const a = await look();
      ok(a.her < 0.6 && a.shade < 0.6 && a.eye < 1.6, `${how}, ${when}: she is ${a.her.toFixed(1)} from where she walks, her shadow ${a.shade.toFixed(1)} from her, the camera ${a.eye.toFixed(1)} off`);
      return a;
    };
  await wait(2200);
  const a = await same('standing');
  for (const k of ['ArrowRight', 'ArrowUp']) {
    await p.keyboard.down(k);
    await wait(700);
    await p.keyboard.up(k);
  }
  await wait(1500);
  const b = await same('after a walk');
  ok(b.x > a.x + 2 && b.z < a.z - 2, `${how}: she does not walk`);
  if (!a.day) return;
  // and on to the boat, until Space is offered: she stands beside it then
  await p.keyboard.down('ArrowRight');
  await until((h) => h.g.near === 'boat', 9000);
  await p.keyboard.up('ArrowRight');
  await wait(1200);
  const e = await same('at the boat');
  ok(e.near === 'boat' && Math.abs(e.x - (await H((h) => h.g.L.fight.x)) - 14.6) < 8 && (await p.isVisible('.ty-cue >> text=Space')), `${how}: the word at the boat, and she is not there`);
};
/** bring a stage to its end without waiting for it */
const finish = (kind) =>
  H((h, k) => {
    h.manual = true;
    for (let i = 0; i < 12 && h.screen === 'play'; i++) h.run(k);
    h.manual = false;
  }, kind);
try {
  // ---- the title ----
  await open();
  await p.evaluate(() => localStorage.clear());
  await open();
  ok((await screen()) === 'title' && (await focus()) === 'Start', 'opens on the title with Start lit');
  ok((await p.getAttribute('main a', 'href')) === '/', 'the way back is a plain link');
  await readable('title');
  await shot('title');
  await key('Space');
  ok((await screen()) === 'play', 'one key starts');
  // ---- the first throw, by hand ----
  await wait(1500);
  ok(await p.isVisible('.ty-cue >> text=Hold Space'), 'it says Hold Space');
  const cue = await p.locator('.ty-cue').boundingBox(),
    her = await H((h) => {
      const v = h.scene.cam.position.clone().set(h.g.p.x, 0, h.g.p.z).project(h.scene.cam);
      return (0.5 - v.y / 2) * window.innerHeight;
    });
  ok(cue && her < cue.y, `the words lie below her feet (${her.toFixed(0)} above ${cue?.y.toFixed(0)})`);
  await p.keyboard.down('Space');
  await until((h) => h.g.hit, 8000);
  ok(await p.isVisible('.ty-cue >> text=Let go!'), 'and then Let go!');
  await shot('hold');
  await p.keyboard.up('Space');
  await until((h) => h.g.stats.first > 0, 8000);
  ok((await H((h) => h.g.stats.first)) < 20, 'the first mast inside twenty seconds');
  await shot('first');
  // ---- a throw that does nothing says why, where all her words are ----
  await H((h) => {
    h.begin(1);
    h.g.biteT = h.g.b.next = 99;
  });
  await until((h) => h.g.goal && h.g.foes.length > 20, 9000);
  await wait(500);
  await p.keyboard.down('Space');
  await until((h) => h.g.p.lit && h.g.path.lit >= 1 && !h.g.hit, 5000);
  await p.keyboard.up('Space');
  const why = p.locator('.ty-word', { hasText: /^(Too short: \d+ of \d+|Did not touch .+)$/ });
  await why.waitFor({ timeout: 5000 });
  ok(await why.isVisible(), 'a throw that fails says why');
  await readable('note');
  await shot('note');
  // ---- a gap in the row, and nothing else: said there, and where it is ----
  await H((h) => {
    h.begin(1);
    h.g.biteT = h.g.b.next = 99;
  });
  await until((h) => h.g.goal && h.g.foes.length > 20, 9000);
  await wait(500);
  await p.keyboard.down('Space');
  await until((h) => h.g.p.lit && h.g.path.lit >= 3, 5000);
  const gap = await H((h) => {
    // everybody beyond the third is a long jump away
    const g = h.g,
      row = g.path.links.slice(0, 3),
      on = new Set(row.map((l) => l.e.id)),
      end = row[2].e;
    g.foes = g.foes.filter((f) => on.has(f.id));
    g.path.links = row;
    g.path.tails = [2];
    g.path.lit = 3;
    g.goal.need = 12;
    const far = { ...end, id: 9999, x: end.x + 7 };
    g.foes.push(far);
    return h.scene.place(end.x + 3.5, 2.6, end.z);
  });
  await wait(250);
  await shot('gap');
  await p.keyboard.up('Space');
  const there = p.locator('.ty-at', { hasText: 'A gap!' });
  await there.waitFor({ timeout: 5000 });
  const spot = await there.boundingBox(),
    view = p.viewportSize();
  ok(Math.abs(spot.x + spot.width / 2 - gap[0] * view.width) < 190, 'A gap! is not said at the gap');
  ok(!(await p.locator('.ty-word', { hasText: 'Too short' }).isVisible()), 'and not that it was too short as well');
  // ---- arrows, with the rod down and with it up ----
  for (const held of [false, true])
    for (const [k, x, z] of [
      ['ArrowRight', 1, 0],
      ['ArrowDown', 0, 1],
      ['ArrowLeft', -1, 0],
      ['ArrowUp', 0, -1],
      ['d', 1, 0],
      ['a', -1, 0],
    ]) {
      const at = await H((h) => {
        h.begin(0);
        h.g.foes = [];
        h.g.p.z -= 4;
        return { x: h.g.p.x, z: h.g.p.z };
      });
      if (held) await p.keyboard.down('Space');
      await wait(60);
      await p.keyboard.down(k);
      await wait(220);
      const q = await H((h) => ({ x: h.g.p.x, z: h.g.p.z }));
      await p.keyboard.up(k);
      if (held) await p.keyboard.up('Space');
      ok(x ? (q.x - at.x) * x > 0.5 && Math.abs(q.z - at.z) < 0.4 : (q.z - at.z) * z > 0.5 && Math.abs(q.x - at.x) < 0.4, `${k} moves her the same way${held ? ' with the rod up' : ''}`);
    }
  await wait(600);
  const x0 = await H((h) => h.g.p.x);
  await p.keyboard.press('Shift');
  await wait(260);
  const far = await H((h, x) => Math.hypot(h.g.p.x - x), x0);
  ok(far > 3, `Shift dashes (${far.toFixed(1)})`);
  // ---- pause and everything on it ----
  await key('Escape', 100);
  ok((await screen()) === 'pause' && (await focus()) === 'Resume', 'Esc pauses, Resume is lit');
  ok((await p.isVisible('.ty-keys >> text=Hold Space')) && (await p.isVisible('.ty-keys >> text=Shift')), 'the keys are written there');
  await readable('pause');
  await shot('pause');
  const t0 = await H((h) => h.g.time);
  await wait(250);
  ok((await H((h) => h.g.time)) === t0, 'time stops');
  await p.click('.ty-switch >> text=Sound');
  ok(!(await keep()).sound, 'sound goes off and is kept');
  await p.click('text=Settings');
  await readable('settings');
  for (const [name, k, to] of [
    ['Gentle flashes', 'gentle', true],
    ['Shaking', 'shake', false],
    ['Sound', 'sound', true],
  ]) {
    await p.click(`.ty-switch >> text=${name}`);
    ok((await keep())[k] === to, `${name} is kept`);
  }
  ok(await H((h) => h.scene.light.gentle && !h.scene.shakeOn), 'and the picture obeys');
  await p.click('text=Done');
  ok((await screen()) === 'pause', 'Done goes back to the pause');
  await key('Escape', 100);
  ok((await screen()) === 'play', 'Esc goes on');
  await key('p', 100);
  await key('ArrowDown', 100);
  ok((await focus()) === 'Restart', 'arrows walk the menu');
  await key('Enter');
  ok((await screen()) === 'play' && (await H((h) => h.g.time < 1)), 'Restart starts over');
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  ok((await screen()) === 'pause', 'leaving the window pauses');
  // ---- lost, and gone on with ----
  await H((h) => h.begin(0));
  await H((h) => {
    h.g.room = 1;
    h.g.safe = false;
    h.g.p.hp = 0;
    h.g.state = 'lose';
    h.g.st = 0;
  });
  await until((h) => h.screen === 'card', 9000);
  await wait(500);
  ok(await p.isVisible('text=Knocked down'), 'a loss says so');
  await readable('lost');
  await shot('lost');
  await key('Space');
  ok((await screen()) === 'play' && (await H((h) => h.g.room)) === 1, 'one key, and it goes on from the last mast');
  // what the card says is left is what stands open when the next try begins, on a crossing and with a beast
  for (const [stage, i] of [[0, 0], [3, 3], [7, 4]]) {
    await H((h, q) => {
      h.begin(q[0]);
      if (h.g.fight) h.g.b.i = q[1];
      else h.g.room = 1;
      h.g.p.hp = 0;
      h.g.state = 'lose';
      h.g.st = 0;
    }, [stage, i]);
    await until((h) => h.screen === 'card', 9000);
    await wait(500);
    const said = +(await p.locator('.ty-facts').innerText()).match(/(\d+) more/)?.[1];
    await key('Space');
    await until((h) => h.screen === 'play' && !!h.g.goal, 9000);
    await wait(300);
    const open = await p.evaluate(() => document.querySelectorAll('.ty-pips i:not(.on):not(.gap)').length);
    ok(said > 0 && said === open, `stage ${stage}: the card says ${said} more, and ${open} boxes are open`);
  }
  // ---- won: the card and the shelf ----
  await p.evaluate(() => localStorage.clear());
  await open();
  await key('Enter');
  await finish('good');
  if (await H((h) => h.save.stage < 1)) await H((h) => h.begin(0)), await finish('casual');
  await until((h) => h.screen === 'card', 9000);
  await wait(500);
  ok((await keep()).stage === 1 && (await p.isVisible('text=The way is clear')), 'across, and it is kept');
  await readable('card');
  await shot('card');
  // the first shelf is a real choice: two things can be paid for, not both
  const purse = (await keep()).coins;
  ok((await p.locator('.ty-wares button:has-text("Buy")').count()) >= 2 && purse < 450, `a choice at the first shelf, with ${purse}`);
  await p.click('text=Long Arm');
  ok((await keep()).wares.reach === 1 && (await keep()).coins === purse - 200, 'bought');
  ok((await p.locator('.ty-shelf h3').first().innerText()).includes(String(purse - 200)), 'and the purse says so');
  const box = await p.evaluate(() => {
    const q = document.querySelector('.ty-panel');
    return [q.scrollHeight - q.clientHeight, q.getBoundingClientRect().bottom - window.innerHeight];
  });
  ok(box[0] <= 1 && box[1] <= 0, `the whole shelf is on the screen, nothing to scroll: ${box}`);
  // after buying the light is on going on, and one key does it
  await wait(200);
  ok(await p.evaluate(() => document.activeElement?.classList.contains('main')), `after buying, on to the next: ${await focus()}`);
  await key('Space');
  ok((await screen()) === 'play' && (await H((h) => h.g.stage === 1 && h.g.fight)), 'on to the Elk');
  // ---- the powers: two are carried, a third is not taken ----
  await H((h) => {
    h.write((s) => {
      s.stage = 7;
      s.powers = ['fork', 'home'];
    });
    h.g.p.hp = 0;
    h.g.state = 'lose';
    h.g.st = 0;
  });
  await until((h) => h.screen === 'card', 9000);
  await wait(400);
  const third = p.locator('.ty-wares button[aria-pressed="false"]').first();
  ok((await third.textContent()).includes('Put one down first'), 'the third says what to do');
  await third.click();
  ok((await keep()).powers.join() === 'fork,home', 'and nothing is swapped behind her back');
  await p.locator('.ty-wares button[aria-pressed="true"]').first().click();
  ok((await keep()).powers.join() === 'home', 'put down');
  await shot('powers');
  // ---- the walk in the sun: people, stall, boat ----
  await H((h) => h.walk(0));
  await wait(1200);
  await shot('day');
  const near = async (what) => {
    const ok2 = await H((h, w) => {
      for (let x = -14; x <= 14; x += 0.5)
        for (let z = -12; z <= 12; z += 0.5) {
          const p0 = { x: h.g.p.x, z: h.g.p.z };
          h.g.p.x = x;
          h.g.p.z = z + window.__z;
          h.step(1);
          if (h.g.near === w) return true;
          Object.assign(h.g.p, p0);
        }
      return false;
    }, what);
    return ok2;
  };
  await H((h) => {
    window.__z = h.g.p.z - 6;
  });
  ok(await near('folk0'), 'somebody stands there');
  await key('Space', 100);
  ok(await p.isVisible('.ty-talk'), 'and has something to say');
  const said = await p.locator('.ty-talk').innerText();
  await key('Space', 300);
  ok((await p.locator('.ty-talk').innerText()) !== said, 'and something else the second time');
  await readable('talk');
  ok(await near('stall'), 'the stall is there');
  await key('Space', 100);
  ok((await p.locator('.ty-talk').innerText()).includes('Blue') && (await keep()).look === 'ice', 'Nib gives a colour, and it is worn');
  await readable('gift');
  await shot('gift');
  await key('Space', 400);
  ok((await p.locator('.ty-talk').innerText()).includes('nothing today') && (await keep()).looks.length === 2, 'but only once');
  // on foot, up against the boat, with the key held until she cannot go further: it still works there
  await H((h) => {
    h.g.p.x = h.g.L.fight.x + 4;
    h.g.p.z = window.__z + 1;
  });
  await p.keyboard.down('ArrowRight');
  await until((h) => h.g.near === 'boat', 6000);
  await wait(1500);
  await p.keyboard.up('ArrowRight');
  ok((await H((h) => h.g.near)) === 'boat' && (await p.isVisible('.ty-cue >> text=Space')), 'touching the boat, Space is still offered');
  await key('Space', 100);
  ok((await screen()) === 'play' && (await H((h) => h.g.stage)) === 7, 'and sails on');
  // ---- the end, the harder storm, the longest chains ----
  await H((h) => {
    h.write((s) => {
      s.stage = 9;
      s.from = 0;
    });
    h.begin(9);
    h.g.b.i = h.g.L.fight.beats.length;
    h.g.p.hp = 3;
    h.g.state = 'win';
    h.g.b.st = 'down';
    h.g.st = 0;
  });
  // the same end again, without the talk about it
  const finale = async () => {
    await H((h) => {
      h.begin(9);
      h.g.b.i = h.g.L.fight.beats.length;
      h.g.state = 'win';
      h.g.b.st = 'down';
      h.g.st = 0;
    });
    await p.waitForSelector('text=The sky is open', { timeout: 40000 });
    await wait(300);
  };
  // the two from close by and the first line; then nothing but the sky, no card, no shelf; then the other line, and only then the end
  const since = Date.now(),
    line = async (t) => {
      const q = p.locator('.ty-talk.last', { hasText: t });
      await q.waitFor({ timeout: 8000 });
      ok((await q.innerText()) === t && !(await p.isVisible('.ty-panel')), t);
    };
  // the cut is a cut: from its first frame on the camera stands where it looks at them, and is not on its way there
  await H((h) => {
    const s = h.scene,
      d = s.draw.bind(s);
    window.__cut = null;
    s.draw = (g, dt) => {
      d(g, dt);
      if (s.close && !window.__cut) window.__cut = Math.abs(s.cam.position.x - s.dora.rig.root.position.x);
    };
  });
  await line('So that is what blue is.');
  ok((await screen()) === 'play' && (await H((h) => h.scene.close)), 'said while the camera is close to the two');
  await shot('blue');
  ok((await p.evaluate(() => window.__cut)) < 1.2, `the camera comes flying: ${await p.evaluate(() => window.__cut)}`);
  const stood = Date.now();
  await p.locator('.ty-talk.last', { hasText: 'So that is what blue is.' }).waitFor({ state: 'detached', timeout: 9000 });
  ok(Date.now() - stood > 3400, `the line stood only ${Date.now() - stood} ms`);
  await until((h) => h.screen !== 'play', 25000);
  ok((await screen()) === 'ending' && Date.now() - since > 8000, `the open sky stood ${((Date.now() - since) / 1000).toFixed(1)} s, then ${await screen()}`);
  await line('And it goes all the way round!');
  await p.waitForSelector('text=The sky is open', { timeout: 8000 });
  await wait(400);
  ok(await p.isVisible('text=The sky is open'), 'the sky is open');
  await readable('ending');
  await shot('ending');
  // every way out of the end, one after the other on the same page: the walk, by boat to the title, the walk from there, the harder storm
  await p.click('text=Walk in the sun');
  await together('the walk after the end');
  await shot('after');
  await key('Space', 100);
  ok((await screen()) === 'title', 'the boat goes home');
  await wait(1500);
  ok(await H((h) => Math.hypot(h.scene.dora.rig.root.position.x - h.g.p.x, h.scene.dora.rig.root.position.z - h.g.p.z) < 0.6), 'on the title she stands somewhere else');
  await p.click('text=Walk in the sun');
  await together('the walk from the title');
  await finale();
  await p.click('text=The harder storm');
  ok(await H((h) => h.g.kit.hard === true && h.g.stage === 0), 'the harder storm begins');
  await together('the harder storm');
  await finale();
  ok((await p.locator('.ty-end').innerText()).includes('longer chains'), 'the harder storm does not say what it is');
  await p.click('.ty-end >> text=Back to the arcade');
  await p.waitForURL((u) => u.pathname === '/');
  await open();
  await p.click('text=Walk in the sun');
  await together('the walk after a reload');
  // from the title to any island that is free
  await open();
  await readable('title at the end');
  await shot('title-end');
  await p.click('.ty-isles >> text=Bell Island');
  ok((await H((h) => h.g.state)) === 'day' && (await H((h) => h.g.isle)) === 1, 'the title does not lead to Bell Island');
  await together('the walk on Bell Island');
  await open();
  ok((await focus()).includes('harder'), 'the save comes back: ' + (await focus()));
  await p.click('text=Longest chains');
  await readable('board');
  await shot('board');
  await key('Escape');
  ok((await screen()) === 'title', 'and back');
  await p.evaluate((k) => localStorage.setItem(k, '{"v":1,"coins":"x'), KEY);
  await open();
  ok((await focus()) === 'Start', 'a broken save starts fresh');
  // ---- any round, with what a casual player has by then ----
  for (const [r, name] of [[6, 'The Heron'], [9, 'The First Bolts']]) {
    await open(`?round=${r}`);
    ok((await focus()) === `Go on: ${name}`, `round ${r} is offered: ${await focus()}`);
    await key('Space');
    ok((await H((h) => h.g.stage)) === r - 1 && (await H((h) => h.g.kit.powers.length)) === 2, `round ${r} begins with two powers`);
  }
  // ---- the nights on the boat: the first begins from the title, a lost one starts again on deck, a won one goes on to the island ----
  await open('?round=3');
  ok((await focus()) === 'Go on: The Swell', `the title names the boat: ${await focus()}`);
  await p.keyboard.press('Enter');
  await until((h) => h.g.sail && h.screen === 'play');
  await wait(1200);
  ok((await p.locator('.ty-name b').innerText()) === 'The Swell', 'the boat has no name');
  const deck = await H((h) => h.g.p.x);
  await p.keyboard.down('ArrowRight');
  await wait(500);
  await p.keyboard.up('ArrowRight');
  ok((await H((h) => h.g.p.x)) > deck + 1, 'she does not run on deck');
  await H((h) => {
    h.manual = true;
    h.g.p.hp = 0;
    h.g.beat = 2;
    h.g.state = 'lose';
    h.g.st = 0;
    h.step(60 * 6);
    h.manual = false;
  });
  ok(await H((h) => h.screen === 'play' && !!h.g.sail && h.g.beat === 2 && h.save.from === 2), 'a lost night does not go on from where it was');
  await H((h) => {
    h.manual = true;
    h.g.state = 'win';
    h.g.st = 0;
    h.step(60 * 6);
    h.manual = false;
  });
  // the night closes over the boat and opens over the island
  await until((h) => !h.g.sail, 5000);
  ok(await H((h) => h.screen === 'play' && !h.g.sail && h.g.stage === 2 && (h.save.sea & 2) > 0), 'the boat does not get to the island');
  // and it does that once: after a pause nothing goes black again
  await wait(1800);
  await key('Escape');
  await key('Escape');
  await wait(200);
  ok((await screen()) === 'play' && !(await p.isVisible('.ty-pass')), 'the night closes a second time');
  for (const [r, sea] of [[5, 'town'], [7, 'backs'], [9, 'spouts']]) {
    await open(`?round=${r}`);
    await p.keyboard.press('Enter');
    await until((h) => !!h.g.sail);
    await wait(900);
    ok((await H((h) => h.g.sail.sea)) === sea, `round ${r} does not begin with its night`);
    await readable(`the boat before round ${r}`);
    await shot(`boat-${sea}`);
  }

  // ---- the Eel's head stays on its neck, whatever is done to it ----
  await open('?round=8&land&seed=9');
  await H((h) => {
    h.begin(7);
    h.bot('casual', 9);
    const s = h.scene,
      draw = s.draw.bind(s),
      far = (window.__neck = { d: 0, n: 0, st: {} });
    s.draw = (g, dt) => {
      draw(g, dt);
      const f = s.fig;
      if (f.kind !== 'eel' || !f.whole || !f.rig.j.coil0) return;
      far.d = Math.max(far.d, f.rig.at('head').distanceTo(f.rig.at('coil0')) / f.root.scale.x);
      far.n++;
      far.st[g.b.st] = 1;
    };
  });
  await p.waitForFunction(() => window.__neck.st.reel && window.__neck.n > 900, null, { timeout: 60000 });
  const neck = await p.evaluate(() => window.__neck);
  ok(neck.d < 3.3, `the head was ${neck.d.toFixed(2)} from its first ring, and a ring is 3.3 long`);

  // ---- the last stones say things in the right order: they slide first, and only then what holds them ----
  await p.evaluate(() => localStorage.clear());
  await open('?round=9&land&seed=5');
  await H((h) => {
    h.begin(8);
    h.g.safe = true;
    window.__said = [];
    new MutationObserver(() => {
      const t = document.querySelector('main.ty')?.innerText ?? '';
      for (const k of ['they slide', 'the stone keeps still']) if (t.includes(k) && !window.__said.includes(k)) window.__said.push(k);
    }).observe(document.querySelector('main.ty'), { subtree: true, childList: true, characterData: true });
  });
  await wait(4500);
  await p.keyboard.down('ArrowRight');
  await p.waitForFunction(() => window.__said.length > 1, null, { timeout: 20000 });
  await p.keyboard.up('ArrowRight');
  ok((await p.evaluate(() => window.__said.join())) === 'they slide,the stone keeps still', 'first that they slide, then that they keep still');

  // ---- the other kind of picture ----
  await p.evaluate(() => localStorage.clear());
  await open('?gl');
  ok((await H((h) => h.scene.backend)) === 'webgl2', 'this one is WebGL 2');
  // whoever is quicker than the card waits on the title, reads why, and then it starts by itself
  await p.goto(`${BASE}/lend-me-your-thunder?gl&seed=2`);
  await p.waitForFunction(() => window.__thunder, null, { timeout: 60000 });
  await wait(400);
  await p.keyboard.press('Enter');
  await until((h) => h.screen === 'play' || document.querySelector('.ty-title .main')?.textContent === 'The storm is coming', 3000);
  await until((h) => h.screen === 'play', 9000);
  ok(await H((h) => h.scene.settled), 'it begins when everything is ready');
  await open('?gl');
  await key('Space');
  await wait(1200);
  await p.keyboard.down('Space');
  await until((h) => h.g.hit, 9000);
  await p.keyboard.up('Space');
  await wait(700);
  await shot('webgl');
  ok((await H((h) => h.scene.r.info.render.drawCalls)) > 40, 'WebGL 2 has something to show');
  ok(!errs.length, `errors: ${errs.join(' | ')}`);
  console.log(`thunder in the browser: ${n} checks passed`);
} catch (e) {
  await shot('failed');
  console.error(e.message, '\nerrors seen:', errs.slice(0, 4), '\nafter', n, 'checks, on', await screen().catch(() => '?'));
  process.exitCode = 1;
} finally {
  await b.close();
}
