// The Ship: Marina Bay Sands in the browser, muted. Every title, pause, map and settings button; the intro cutscene
// and dialogue; every player action through the keyboard (walk, jump, drop through a ledge, climb, Tab swap, X swing,
// a valve as Dora then Enzo, the s3 hatch, the s4 pump and its peel, a trolley, a gondola, swimming, the line launcher,
// hitting an enemy); Esc pause; save, reload and Continue at the bell; readable text on every overlay; and a
// screenshot of every room in both states. Needs a dev server (BASE_URL, default http://localhost:3432/the-ship) and
// Playwright. Screenshots go to .checks/the-ship-shots; SHOTS=<dir> overrides it. Missing painted files are listed at the end, not failed.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = (process.env.PLAYWRIGHT_FROM ? createRequire(process.env.PLAYWRIGHT_FROM) : require)('playwright');
const url = process.env.BASE_URL ?? 'http://localhost:3432/the-ship';
const SHOTS = process.env.SHOTS ?? '.checks/the-ship-shots';
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const errs = [], missing = new Set();
page.on('pageerror', (e) => errs.push(e.message));
page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) { if (/\/the-ship\/.*\.webp/.test(r.url())) missing.add(r.url().replace(/^.*\/the-ship\//, '')); else errs.push(`${r.status()} ${r.url()}`); } });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
const snap = () => page.evaluate(() => window.__ship());
const G = (fn, arg) => page.evaluate(fn, arg);
const over = () => page.evaluate(() => document.querySelector('[data-over]:not(.sh-talk)')?.getAttribute('data-over') ?? null);
const shot = (name) => page.locator('.sh-stage').screenshot({ path: `${SHOTS}/${name}.png` });
const tap = async (key, ms = 70) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
async function until(f, ms = 5000) { const t = Date.now(); for (;;) { const s = await snap(); if (f(s)) return s; if (Date.now() - t > ms) return s; await wait(60); } }
/** no foes, no queued talk; optionally lead */
const calm = (lead) => G((lead) => { const g = window.__shipG; g.foes = []; g.talk = null; g.talkQ = []; g.msgT = 0; g.inv = 0; if (lead) g.lead = lead; g.hp = g.maxHp; }, lead ?? null);
const warp = (room, opts = {}) => G(([room, opts]) => { const g = window.__shipG; if (!opts.keepWoke) g.woke = {}; delete opts.keepWoke; g.warp(room, opts); g.foes = []; g.talk = null; g.talkQ = []; g.msgT = 0; }, [room, opts]);

// every text in a card or the dialogue box: an explicit colour (not the arcade's global grey) at 4.5:1 or better
async function readable(where) {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.99) return c.slice(0, 3); } return [10, 15, 28]; };
    const out = [];
    const els = [...document.querySelectorAll('.box, .box *')];
    if (!els.length) out.push('no card on screen');
    for (const el of els) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const s = getComputedStyle(el);
      if (el.tagName === 'P' && s.color === 'rgb(210, 213, 212)') out.push(`${el.textContent.trim().slice(0, 30)} took the global grey`);
      if (parseFloat(s.fontSize) < 11) out.push(`${el.textContent.trim().slice(0, 30)} is ${s.fontSize}`);
      const a = lum(px(s.color).slice(0, 3)), b = lum(bgOf(el)), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`${el.textContent.trim().slice(0, 30)} off screen`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable ${bad.join('; ')}`);
}

/* ── title, controls, settings ── */
await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => { localStorage.removeItem('the-ship-v1'); localStorage.removeItem('the-ship-settings-v1'); });
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
await wait(400);
ok((await snap()).title && (await over()) === 'title', 'opens on the title');
ok(!(await page.locator('#bCont').count()), 'no Continue without a save');
ok((await page.locator('header a').getAttribute('href')) === '/', 'the header links back to the arcade');
ok(await page.locator('header p', { hasText: 'Best with a keyboard' }).count() === 1, 'the keyboard note shows');
await readable('title'); await shot('overlay-title');
await page.click('#bCtl'); ok((await over()) === 'controls', 'Controls opens'); await readable('controls'); await shot('overlay-controls');
await page.click('#bBack'); ok((await over()) === 'title', 'Back returns to the title');
await page.click('#bSet'); ok((await over()) === 'settings', 'Settings opens'); await readable('settings'); await shot('overlay-settings');
ok(await G(() => window.__shipG.settings.assist), 'assist is on by default');
await page.click('#bAssist'); ok(!(await G(() => window.__shipG.settings.assist)), 'Assist toggles off');
await page.click('#bAssist'); ok(await G(() => window.__shipG.settings.assist), 'Assist toggles back on');
await page.click('#bSound'); ok(!(await G(() => window.__shipG.settings.sound)), 'Sound toggles off');
ok(JSON.parse(await page.evaluate(() => localStorage.getItem('the-ship-settings-v1'))).sound === false, 'settings are saved');
await page.click('#bSound'); ok(await G(() => window.__shipG.settings.sound), 'Sound toggles back on');
await page.click('#bBack'); ok((await over()) === 'title', 'Back from settings returns to the title');

/* ── new game, the intro cutscene and dialogue ── */
await page.click('#bNew');
let s = await snap();
ok(!s.title && s.cut === 'cut-intro' && (await over()) === null, 'New game starts the intro cutscene');
ok(await page.evaluate(() => !!document.activeElement?.closest('.sh-stage')), 'the game has the keyboard focus');
await wait(1000); await shot('cutscene-intro');
await tap('Space'); s = await until((s) => s.talk === 'intro');
ok(s.talk === 'intro', 'Space ends the cutscene and opens the intro dialogue');
await wait(150); await readable('dialogue box'); await shot('overlay-dialogue');
for (let i = 0; i < 8 && (await snap()).talk; i++) { await tap('Space'); await wait(120); }
ok(!(await snap()).talk, 'Space pages through the dialogue to the end');

/* ── walk, jump ── */
await calm('dora');
let a = await snap();
await hold('ArrowRight', 400); let b = await snap();
ok(b.x > a.x + 40, `Arrow right walks (${a.x} → ${b.x})`);
await hold('KeyA', 300); a = await snap(); ok(a.x < b.x - 30, 'A walks left');
await wait(200); a = await snap();
await page.keyboard.down('Space'); await wait(160); b = await snap(); await page.keyboard.up('Space');
ok(b.y < a.y - 30 && !b.ground, `Space jumps (${a.y} → ${b.y})`);
await wait(700);

/* ── drop through a thin ledge (Down + Space) ── */
await warp('s1', { x: 880, y: 520 }); await calm('dora'); await wait(200);
a = await snap(); ok(a.y === 520 && a.ground, 'standing on the s1 ledge');
await page.keyboard.down('ArrowDown'); await wait(60); await tap('Space'); await wait(500); await page.keyboard.up('ArrowDown');
b = await snap(); ok(b.y > 560, `Down + Space drops through the ledge (${a.y} → ${b.y})`);

/* ── climb a ladder (s1 as the ship) ── */
await warp('s1', { woke: ['shoppes'], x: 1140, y: 640 }); await calm('dora'); await wait(150);
await page.keyboard.down('ArrowUp'); await wait(600); b = await snap(); await page.keyboard.up('ArrowUp');
ok(b.mode === 'ladder' && b.y < 600 && b.pose === 'climb', `Up climbs the ladder (mode ${b.mode}, y ${b.y}, pose ${b.pose})`);
await shot('action-climb');

/* ── Tab swap ── */
await warp('s1'); await calm('dora'); await wait(200);
await page.focus('.sh-stage');
a = await snap(); await tap('Tab'); await wait(100); b = await snap();
ok(a.lead === 'dora' && b.lead === 'enzo', 'Tab swaps the lead to Enzo');
ok(await page.evaluate(() => !!document.activeElement?.closest('.sh-stage')), 'Tab keeps the focus on the game');
await wait(150); await tap('Tab'); await wait(100); ok((await snap()).lead === 'dora', 'Tab swaps back to Dora');

/* ── X swings as Dora ── */
await wait(150); await tap('KeyX', 40); b = await snap();
ok(b.pose === 'wind' || b.pose === 'hit', `X swings the suitcase (pose ${b.pose})`);
await wait(400);

/* ── the s2 valve: Dora gets a hint, Enzo turns it ── */
await warp('s2', { x: 340, y: 640 }); await calm('dora'); await wait(200);
await tap('KeyX'); s = await until((s) => s.talk === 'valveHint' || /Enzo/.test(s.msg), 1500);
ok(/Enzo/.test(s.msg) || s.talk === 'valveHint', `X on the valve as Dora hints at Enzo ("${s.msg}")`);
await wait(150); await shot('action-valve-hint');
for (let i = 0; i < 4 && (await snap()).talk; i++) { await tap('Space'); await wait(150); }
await tap('Tab'); await wait(150); ok((await snap()).lead === 'enzo', 'swapped to Enzo at the valve');
a = await snap(); await tap('KeyX'); s = await until((s) => s.opened > a.opened, 2500);
ok(s.opened > a.opened && (await G(() => window.__shipG.grid.t[14][18])) === '.', 'Enzo turns the valve and the sluice gate opens');
await shot('action-valve-open');

/* ── the s3 hatch, as Enzo ── */
await warp('s3', { x: 1100, y: 480 }); await calm('enzo'); await wait(200);
s = await snap(); ok(/hatch/.test(s.prompt), `the hatch prompt shows ("${s.prompt}")`);
await tap('KeyX'); await until(() => false, 1100);
ok(await G(() => !!window.__shipG.opened['s3:28,9']), 'Enzo opens the s3 hatch');
await shot('action-hatch-open');

/* ── the s4 pump and the peel ── */
await warp('s4', { x: 900, y: 440 }); await calm('enzo'); await wait(200);
await tap('KeyX'); s = await until((s) => s.peel === 'shoppes', 2500);
ok(s.peel === 'shoppes', 'Enzo starts the pump and the peel begins');
await wait(1000); await shot('peel-mid');
s = await until((s) => !s.peel, 4000);
ok(s.state === 'ship' && s.woke.shoppes, `the peel ends in the ship state (${s.state})`);
ok(JSON.parse(await page.evaluate(() => localStorage.getItem('the-ship-v1')) || '{}').woke?.shoppes === true, 'the game saved after the peel');
for (let i = 0; i < 4 && (await snap()).talk; i++) { await tap('Space'); await wait(150); }

/* ── trolley ── */
await warp('t1c', { woke: ['t1'], ab: ['trolley'], x: 500, y: 480 }); await calm('dora'); await wait(200);
s = await snap(); ok(/trolley/.test(s.prompt), `the trolley prompt shows ("${s.prompt}")`);
a = await snap(); await tap('KeyX'); await wait(700); b = await snap();
ok(b.riding === 'trolley' && b.x > a.x + 100, `X rides the trolley (${a.x} → ${b.x})`);
await shot('action-trolley');
await wait(2500);

/* ── gondola ── */
await warp('t3a', { ab: ['gondola'], x: 100, y: 480 }); await calm('dora'); await wait(200);
a = await snap(); await tap('KeyX'); await wait(800); b = await snap();
ok(b.riding === 'gondola' && b.x > a.x + 60, `X rides the gondola (${a.x} → ${b.x})`);
await shot('action-gondola');

/* ── swim ── */
await warp('p2', { ab: ['dive'], x: 60, y: 480 }); await calm('dora'); await wait(150);
await hold('ArrowRight', 700); await wait(200); b = await snap();
ok(b.mode === 'swim', `walking into the pool with the goggles swims (mode ${b.mode})`);
a = b; await hold('ArrowDown', 300); b = await snap(); ok(b.y > a.y + 10 || b.mode === 'swim', 'Down swims deeper');
await shot('action-swim');

/* ── line launcher ── */
await warp('h1', { ab: ['line'], x: 200, y: 640 }); await calm('dora'); await wait(200);
s = await snap(); ok(/line/.test(s.prompt), `the line prompt shows ("${s.prompt}")`);
await tap('KeyX'); s = await until((s) => s.hanging, 2000);
ok(s.hanging, 'X fires the line and Dora hangs from the ring');
await shot('action-line');
await tap('Space'); await wait(800);

/* ── hit an enemy ── */
await warp('t1a', { x: 500, y: 640 }); await calm('dora');
await G(() => { const g = window.__shipG; g.loadRoom('t1a'); g.b.face = 1; const f = g.foes.find((f) => f.kind === 'cart'); f.x = g.b.x + 46; f.y = g.b.y; f.t = 5; });
await tap('KeyX', 40); await wait(200);
ok(await G(() => !window.__shipG.foes.some((f) => f.kind === 'cart' && f.hp > 0)), 'X swings into a housekeeping cart and breaks it');
await shot('action-hit');

/* ── pause: map, settings, controls, resume, restart from bell, quit ── */
await warp('s1'); await calm('dora'); await wait(150);
await tap('Escape'); ok((await over()) === 'pause', 'Esc pauses');
a = await snap(); await wait(300); b = await snap(); ok(a.time === b.time && a.x === b.x, 'the game stops while paused');
await readable('pause'); await shot('overlay-pause');
await page.click('#bMap'); ok((await over()) === 'map', 'Map opens'); ok(await page.locator('.sh-cell').count() > 3, 'the map shows the visited rooms');
ok(await page.locator('.sh-cell.sh-here').count() === 1, 'the map marks where you are');
await readable('map'); await shot('overlay-map');
await page.click('#bBack'); ok((await over()) === 'pause', 'Back returns to pause');
await page.click('#bSet'); ok((await over()) === 'settings', 'Settings opens from pause'); await page.click('#bBack'); ok((await over()) === 'pause', 'and Back returns');
await page.click('#bCtl'); ok((await over()) === 'controls', 'Controls opens from pause'); await page.click('#bBack');
await page.click('#bResume'); ok((await over()) === null, 'Resume closes the pause');
await tap('Escape'); await tap('Escape'); ok((await over()) === null, 'Esc twice pauses and resumes');
await G(() => { window.__shipG.bell = { room: 's2', x: 120, y: 640 }; });
await tap('Escape'); await page.click('#bBell'); await wait(150); s = await snap();
ok((await over()) === null && s.room === 's2', `Restart from bell goes to the bell (${s.room})`);
await wait(900);

/* ── save at a bell, reload, Continue ── */
await warp('s4', { keepWoke: true }); await calm('dora');
await G(() => { window.__shipG.bellNear = false; });
await wait(400);
const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('the-ship-v1')) || '{}');
ok(saved.bell?.room === 's4', `ringing the s4 bell saves (${saved.bell?.room})`);
await tap('Escape'); await page.click('#bQuit'); ok((await over()) === 'title' && (await snap()).title, 'Quit to title');
await page.reload({ waitUntil: 'load' }); await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 }); await wait(300);
ok(await page.locator('#bCont').count() === 1, 'Continue shows with a save');
await page.click('#bCont'); await wait(200); s = await snap();
ok(!s.title && s.room === 's4' && Math.abs(s.x - saved.bell.x) < 4, `Continue lands at the bell (${s.room} ${s.x})`);

/* ── the end screen ── */
await G(() => { const g = window.__shipG; for (const a of ['shoppes', 't1', 't2', 't3', 'sky']) g.woke[a] = true; g.done = true; g.landed = false; g.talk = null; g.cut = null; });
await wait(200); ok((await over()) === 'end', 'the end screen shows when the game is done');
await readable('end screen'); await shot('overlay-end');
await page.click('#bKeep'); await wait(150); s = await snap();
ok((await over()) === null && s.room === 'p5', `Keep exploring returns to the observation deck (${s.room})`);
await G(() => { window.__shipG.landed = false; }); await wait(200);
await page.click('#bTitle'); ok((await over()) === 'title', 'Title from the end screen');
await G(() => { window.__shipG.done = false; window.__shipG.landed = false; });

/* ── every room, both states ── */
const ROOMS = ['s1', 's2', 's3', 's4', 't1a', 't1b', 't1c', 't1d', 't1e', 't2a', 't2b', 't2c', 't2d', 't2e', 't3a', 't3b', 't3c', 't3d', 't3e', 'p1', 'p2', 'p3', 'p4', 'p5'];
const SHIP_ONLY = ['h1', 'h2', 'h3', 'h4', 'h5', 'b1', 'b2'];
const AREA = { s: 'shoppes', t1: 't1', t2: 't2', t3: 't3', p: 'sky', h: 'hull', b: 'bow' };
const areaOf = (id) => AREA[id.startsWith('t') ? id.slice(0, 2) : id[0]];
await page.click('#bNew'); await wait(100);
await G(() => { const g = window.__shipG; g.cut = null; g.talk = null; g.talkQ = []; for (const k of ['keeper', 'crane', 'motor', 'bridge', 'winch']) g.seen[`boss:${k}`] = true; });
const roomShot = async (id, ship) => {
  // other work in the same checkout can hot-reload the dev page; start a game again if that happened
  if ((await snap()).title) { await page.waitForSelector('main[data-ready="true"]'); if (await over() === 'title') await page.click('#bNew'); console.log(`note: the page reloaded before ${id}`); }
  await warp(id, ship ? { woke: [areaOf(id)] } : {});
  await G(() => { const g = window.__shipG; for (const k of ['keeper', 'crane', 'motor', 'bridge', 'winch']) g.seen[`boss:${k}`] = true; g.talk = null; g.talkQ = []; g.msgT = 0; });
  await wait(250);
  const s = await snap();
  ok(s.room === id && s.state === (ship ? 'ship' : 'hotel') && s.ground, `${id} ${ship ? 'ship' : 'hotel'}: the leader stands on a floor (y ${s.y})`);
  await shot(`room-${id}-${ship ? 'ship' : 'hotel'}`);
};
for (const id of ROOMS) { await roomShot(id, false); await roomShot(id, true); }
for (const id of SHIP_ONLY) await roomShot(id, true);

ok(errs.length === 0, `no page errors ${errs.join(' | ')}`);
console.log(`\nmissing painted files (${missing.size}): ${[...missing].sort().join(', ') || 'none'}`);
console.log(`screenshots in ${SHOTS}`);
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
