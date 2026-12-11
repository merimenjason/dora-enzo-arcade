// Haw Par Afterhours in the browser, muted, with real keys at 1536×900: the title and its Settings (Assist and Sound
// toggles), New game and the intro dialog (Space and the Next button), then every player action with the real keys:
// walk both ways on the arrows and on A/D, Space and K jump, X knocks with Dora, Tab and Q swap heroes (focus stays on
// the game), J paints with Enzo, a ladder climbed with Up/W, and with each ability given: the lantern raised on Up,
// the tiger pounce on Down+Space, the staff vault on Up+Space, the crane double jump in the mural and the slither on
// Down. Then Esc pause, Resume, Map, Settings and Save and quit; Continue; New game asking before it replaces the save;
// the Knocked flat card and its button; the ending card and its button; and the save under haw-par-v1. Fails on any
// page error, sideways scroll, or overlay text under 4.5:1 contrast. Also loads the page at phone size to check it
// does not break (the game is desktop only, so there are no touch controls). Needs `npm run dev` (or BASE_URL) and
// Playwright. SHOTS=<dir> saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.cwd() + '/')('playwright')); }

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch({ args: ['--mute-audio'] });
const errors = [];
let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/haw-par-${n}.png` }); };
const snap = () => page.evaluate(() => window.__hawpar());
const tap = async (key, ms = 90) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
const lead = async () => { const s = await snap(); return s[s.lead]; };
const btn = (name) => page.getByRole('button', { name });
/** every line of text on the open overlays reads at 4.5:1 or better against the card behind it */
const readable = async (where) => {
  const bad = await page.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length === 3 || c[3] > 0.99) return c.slice(0, 3); } return [0, 0, 0]; };
    const out = [];
    for (const el of document.querySelectorAll('.hp-card, .hp-card *, .hp-dialog, .hp-dialog *, .hp-hud *, .hp-goal, .hp-cap, .hp-toast')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const a = lum(px(getComputedStyle(el).color).slice(0, 3)), b = lum(bgOf(el));
      const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable: ${bad.join('; ')}`);
};
const noSideways = async (where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on ${where}`);
/** watch the lead hero's animations for a while, so a short move is not missed between two polls */
const watch = () => page.evaluate(() => { window.__seen = new Set(); clearInterval(window.__seenT); window.__seenT = setInterval(() => { const s = window.__hawpar(); window.__seen.add(s[s.lead].anim); window.__seen.add('act:' + s[s.lead].act); }, 8); });
const seen = () => page.evaluate(() => [...window.__seen]);
const dbg = (fn, arg) => page.evaluate(fn, arg);
const T = 48;
/** put both heroes on open floor in a room, at rest, with full hearts */
const placeAt = (room, x, y) => dbg(([room, x, y]) => { window.__hawparDebug.goto(room, x, y); }, [room, x, y]);
const settle = () => wait(400);

// ── the title and its settings
await page.goto(`${base}/haw-par`, { waitUntil: 'load' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
await page.evaluate(() => localStorage.removeItem('haw-par-v1'));
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
await wait(500);
ok((await snap()).mode === 'title', 'opens on the title');
ok(await btn('New game').isVisible(), 'New game shows on the title');
ok(!(await btn('Continue').isVisible().catch(() => false)), 'no Continue without a save');
await readable('title'); await noSideways('the title'); await shot('title');
await btn('Settings').click();
const assistBtn = page.getByRole('button', { name: /Assist:/ });
ok((await assistBtn.textContent()).includes('on'), 'assist is on by default');
await readable('settings');
await assistBtn.click(); ok((await assistBtn.textContent()).includes('off'), 'Assist toggles off');
await assistBtn.click(); ok((await assistBtn.textContent()).includes('on'), 'Assist toggles back on');
const soundBtn = page.getByRole('button', { name: /Sound:/ });
const s0 = await soundBtn.textContent(); await soundBtn.click(); ok((await soundBtn.textContent()) !== s0, 'Sound toggles'); await soundBtn.click();
await btn('Back').click();
ok(await btn('New game').isVisible(), 'Back returns to the title');

// ── New game: the intro dialog, advanced with Space and with the button
await btn('New game').click();
await wait(300);
let s = await snap();
ok(s.mode === 'dialog' && s.dialog, 'New game opens the intro dialog');
await readable('intro dialog'); await shot('intro');
const i0 = s.dialog.i;
await page.keyboard.press('Space'); await wait(150);
ok((await snap()).dialog.i === i0 + 1, 'Space advances the dialog');
await page.locator('.hp-next').click(); await wait(150);
ok((await snap()).dialog.i === i0 + 2, 'the Next button advances the dialog');
for (let n = 0; n < 12 && (await snap()).mode === 'dialog'; n++) { await page.keyboard.press('Enter'); await wait(120); }
s = await snap();
ok(s.mode === 'play', 'the intro ends in play');
ok(s.lead === 'dora', 'Dora leads first');
ok((await page.getByTestId('goal').textContent()).trim().length > 5, 'the next goal is on screen');
ok(s.hearts === 8, 'assist gives 8 hearts');
await readable('play HUD'); await shot('play');
ok(await page.evaluate(() => localStorage.getItem('haw-par-v1') !== null), 'the game saved under haw-par-v1');

// ── moving: arrows and WASD, both ways; jumping on Space and K
const room0 = s.room;
await placeAt(room0, 720, (await lead()).y); await settle();
let a = await lead();
await watch(); await hold('ArrowRight', 400); let b = await lead(); const ranAnims = await seen(); ok(b.x > a.x + 40, `ArrowRight walks right (${a.x}→${b.x})`);
await hold('ArrowLeft', 400); a = await lead(); ok(a.x < b.x - 40, 'ArrowLeft walks left');
await hold('KeyD', 400); b = await lead(); ok(b.x > a.x + 40, 'D walks right');
await hold('KeyA', 400); a = await lead(); ok(a.x < b.x - 40, 'A walks left');
await settle();
for (const k of ['Space', 'KeyK']) {
  const y0 = (await lead()).y; await page.keyboard.down(k); await wait(180);
  const y1 = (await lead()).y; await page.keyboard.up(k); await wait(700);
  ok(y1 < y0 - 20, `${k} jumps (${y0}→${y1})`);
}
ok(ranAnims.includes('run'), `the run animation plays (${ranAnims})`);

// ── act and swap
await watch(); await tap('KeyX'); await wait(300);
ok((await seen()).includes('act:knock'), 'X makes Dora knock');
await page.locator('.hp-stage').focus();
await tap('Tab'); await wait(200);
s = await snap(); ok(s.lead === 'enzo', 'Tab swaps to Enzo');
ok(await page.evaluate(() => document.activeElement?.classList.contains('hp-stage')), 'focus stays on the game after Tab');
await readable('play HUD as Enzo');
await watch(); await tap('KeyJ'); await wait(300);
ok((await seen()).includes('act:paint'), 'J makes Enzo paint');
await watch(); await tap('KeyX'); await wait(300);
ok((await seen()).includes('act:paint'), 'X makes Enzo paint');
await tap('KeyQ'); await wait(200);
ok((await snap()).lead === 'dora', 'Q swaps back to Dora');
const follow = await snap(); ok(Math.abs(follow.enzo.x - follow.dora.x) < 300, 'the other hero follows');

// ── a ladder, climbed with Up and W
const ladder = await page.evaluate(() => {
  const g = window.__hawparDebug.g;
  for (const id of g.ROOM_IDS) {
    g.loadRoom(id); const gr = g.G.room.grid;
    for (let r = 1; r < gr.length - 1; r++) for (let c = 1; c < gr[r].length - 1; c++) {
      if (gr[r][c] === 'H' && gr[r - 1][c] === 'H' && gr[r + 1][c] === '#') return { id, x: (c + 0.5) * 48, y: (r + 1) * 48 };
    }
  }
  return null;
});
ok(ladder, 'some room has a ladder standing on the floor');
for (const k of ['ArrowUp', 'KeyW']) {
  await placeAt(ladder.id, ladder.x, ladder.y); await settle();
  const y0 = (await lead()).y; await watch(); await hold(k, 500);
  const l = await lead(); ok(l.y < y0 - 30 && (await seen()).includes('climb'), `${k} climbs the ladder (${y0}→${l.y})`);
  await settle();
}

// ── held keys never stick: Right held through a doorway into a room intro, let go during the dialog
await placeAt('p3', 1260, 576); await settle();
await dbg(() => { const g = window.__hawparDebug.g; g.P.seen = g.P.seen.filter((id) => id !== 'p4'); });
await page.keyboard.down('ArrowRight');
for (let i = 0; i < 40 && (await snap()).mode !== 'dialog'; i++) await wait(100);
ok((await snap()).room === 'p4' && (await snap()).mode === 'dialog', 'held Right walks into the Mural Wall and its intro');
{ // a room's dialog sits along the top, clear of the floor where the heroes and statues are
  const db = await page.locator('.hp-dialog').boundingBox(), cb = await page.locator('canvas').first().boundingBox();
  ok(db && cb && db.y + db.height < cb.y + cb.height * 0.5, 'the dialog box sits in the top half of the play area'); }
await page.keyboard.up('ArrowRight'); await wait(150);
for (let i = 0; i < 6 && (await snap()).mode === 'dialog'; i++) { await tap('Space'); await wait(250); }
const before = await lead(); await wait(800); const after = await lead();
ok(after.x === before.x, `after the dialog Dora stands still (moved ${after.x - before.x} px)`);
await placeAt('p4', 600, 816); await settle();
const lx = (await lead()).x; await hold('ArrowLeft', 300);
ok((await lead()).x < lx - 30, 'and Left walks her left at once');
// and a release while the pause menu is open is not lost either
await page.keyboard.down('ArrowRight'); await wait(100);
await page.keyboard.press('Escape'); await wait(150); await page.keyboard.up('ArrowRight'); await wait(100);
await page.keyboard.press('Escape'); await wait(200);
const p0 = await lead(); await wait(500);
ok((await lead()).x === p0.x, 'a key let go under the pause menu is let go');

// ── one hit is one heart is one icon: a fall into the Tiger Diorama gap
await placeAt('p2', 520, 816); await settle();
await dbg(() => { window.__hawparDebug.g.G.st = []; });
const fullIcons = () => page.locator('.hp-heart[data-full="1"]').count();
const h0 = (await snap()).hearts;
ok(await fullIcons() === h0, `the HUD shows one full heart per heart (${h0})`);
await hold('ArrowRight', 500); await wait(1500);
const h1 = (await snap()).hearts;
ok(h1 === h0 - 1, `a fall costs one heart (${h0}→${h1})`);
ok(await fullIcons() === h1, 'and one icon greys');
await shot('after-fall');

// ── each ability with its real keys, on open floor
const open = await page.evaluate(() => {
  const g = window.__hawparDebug.g;
  const find = (pred) => {
    for (const id of g.ROOM_IDS) {
      g.loadRoom(id); if (!pred(g.G.room)) continue;
      const gr = g.G.room.grid;
      for (let r = 6; r < gr.length - 1; r++) for (let c = 4; c < gr[r].length - 10; c++) {
        let clear = true;
        for (let dc = 0; dc < 6 && clear; dc++) { if (gr[r + 1][c + dc] !== '#') clear = false; for (let dr = 0; dr < 5; dr++) if ('#^~=LH'.includes(gr[r - dr][c + dc]) || /[1-9]/.test(gr[r - dr][c + dc])) clear = false; }
        if (clear) return { id, x: (c + 1.5) * 48, y: (r + 1) * 48 };
      }
    }
    return null;
  };
  return { world: find((rm) => !rm.mural && !rm.dark), mural: find((rm) => !!rm.mural), dark: find((rm) => !!rm.dark) };
});
ok(open.world && open.mural && open.dark, `open floor found in a court, the mural and a dark room: ${JSON.stringify(open)}`);
for (const ab of ['lantern', 'pounce', 'staff', 'crane', 'slither']) await dbg((x) => window.__hawparDebug.give(x), ab);

await placeAt(open.dark.id, open.dark.x, open.dark.y); await settle();
await watch(); await hold('ArrowUp', 600);
ok((await seen()).includes('lantern'), 'Up raises the lantern in the dark'); await shot('lantern');

await placeAt(open.world.id, open.world.x, open.world.y); await settle();
let x0 = (await lead()).x; await watch();
await page.keyboard.down('ArrowDown'); await page.keyboard.down('ArrowRight'); await tap('Space'); await page.keyboard.up('ArrowDown'); await wait(500); await page.keyboard.up('ArrowRight'); await settle();
ok((await seen()).includes('pounce') && (await lead()).x > x0 + 100, 'Down+Space pounces');

await placeAt(open.world.id, open.world.x, open.world.y); await settle();
let y0 = (await lead()).y; let minY = y0; await watch();
await page.keyboard.down('ArrowUp'); await page.keyboard.down('Space');
for (let n = 0; n < 8; n++) { await wait(60); minY = Math.min(minY, (await lead()).y); }
await page.keyboard.up('Space'); await page.keyboard.up('ArrowUp'); await settle();
ok((await seen()).includes('vault') && minY < y0 - 120, `Up+Space vaults high (${y0}→${minY})`);

await placeAt(open.mural.id, open.mural.x, open.mural.y); await settle();
await watch(); await tap('Space', 120); await wait(220); await tap('Space', 120); await wait(700);
ok((await seen()).includes('double'), 'Space in mid-air double-jumps in the mural'); await shot('mural');

await placeAt(open.world.id, open.world.x, open.world.y); await settle();
await watch(); await hold('ArrowDown', 400);
ok((await seen()).includes('slither'), 'Down slithers once the White Snake has woken');
await settle();

// ── the knock lands at its stated reach, turns her to the statue, and shows a miss when there is nothing there
for (const [off, side] of [[100, 1], [90, -1]]) {
  await placeAt('c1a', 8 * T, 17 * T); await settle();
  await dbg(([off, side]) => { const g = window.__hawparDebug.g, d = g.G.heroes.dora.b, s = g.G.st[0]; g.G.st = [s]; s.x = d.x + side * (off + 22); s.y = d.y; s.st = 'rest'; s.t = 30; s.calm = 30; d.face = 1; g.G.calm = 0; }, [off, side]);
  await page.keyboard.press('KeyX'); await wait(250);
  s = await snap();
  ok(s.statues[0].st === 'stun', `X (a real key) knocks a statue whose edge is ${off} px ${side > 0 ? 'ahead' : 'behind'}`);
  ok(s.dora.face === side, 'she turns to the statue she knocks');
}
await placeAt('c1a', 8 * T, 17 * T); await settle(); await dbg(() => { window.__hawparDebug.g.G.st = []; });
await dbg(() => { window.__miss = false; clearInterval(window.__missT); window.__missT = setInterval(() => { const w = window.__hawparDebug.g.G.swing; if (w && !w.hit) window.__miss = true; }, 8); });
await page.keyboard.press('KeyX'); await wait(400);
ok(await dbg(() => { clearInterval(window.__missT); return window.__miss; }), 'a knock at nothing shows its swing as a miss');

// ── pause, map, settings, save and quit, continue
await page.keyboard.press('Escape'); await wait(200);
ok((await snap()).panel === 'pause', 'Esc pauses');
{
  await page.keyboard.press('ArrowDown'); await wait(60); await page.keyboard.press('ArrowDown'); await wait(60);
  ok(await page.evaluate(() => document.activeElement?.textContent === 'Map'), 'Down twice in the pause menu reaches Map');
  await page.evaluate(() => document.activeElement?.blur());
}
await readable('pause'); await shot('pause');
await btn('Resume').click(); await wait(200);
ok((await snap()).panel === '' && !(await snap()).paused, 'Resume closes the pause card');
ok(await page.evaluate(() => document.activeElement?.classList.contains('hp-stage')), 'focus returns to the game after Resume');
await page.keyboard.press('Escape'); await wait(150);
await page.keyboard.press('Escape'); await wait(150);
ok((await snap()).panel === '', 'Esc again resumes');
await page.keyboard.press('Escape'); await wait(150);
await btn('Map').click(); await wait(150);
ok((await snap()).panel === 'map', 'Map opens'); await readable('map'); await shot('map');
await page.mouse.move(2, 2); await wait(80);
ok(/You are here: /.test(await page.getByTestId('map-name').textContent()), 'the map names the room you are in');
ok(await page.getByTestId('map-legend').isVisible(), 'the map has its legend inline');
ok(await page.locator('.hp-mc em').count() > 0, 'visited rooms are labelled on the map');
{
  const y0 = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('ArrowDown'); await wait(80); await page.keyboard.press('ArrowUp'); await wait(80); await page.keyboard.press('ArrowDown'); await wait(80);
  ok(await page.evaluate(() => document.activeElement?.tagName === 'BUTTON'), 'the arrows move focus between the map card\'s buttons');
  ok(await page.evaluate(() => window.scrollY) === y0, 'the arrows never scroll the page in a menu');
}
await btn('Back').click(); await wait(150);
await btn('Settings').click(); await wait(150);
ok((await snap()).panel === 'settings', 'Settings opens from pause'); await readable('settings from pause');
await btn('Back').click(); await wait(150);
ok((await snap()).panel === 'pause', 'Back returns to pause');
await btn(/Save and quit/).click(); await wait(300);
ok((await snap()).mode === 'title', 'Save and quit goes to the title');
ok(await btn('Continue').isVisible(), 'Continue shows once there is a save');
await btn('New game').click(); await wait(150);
ok(await btn(/Start over/).isVisible(), 'New game asks before replacing the save');
ok((await snap()).mode === 'title', 'and has not started yet');
await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Enter'); await wait(400);
s = await snap(); ok(s.mode === 'play' || s.mode === 'dialog', 'Enter on the title presses its main button: Continue resumes play');

// ── knocked flat, and the way back
await dbg(() => { const g = window.__hawparDebug.g; g.G.mode = 'ko'; g.G.hearts = 0; g.G.koT = 0; });
await wait(300);
ok(await page.locator('.hp-ko').isVisible(), 'the Knocked flat card shows');
await readable('knocked flat'); await shot('ko');
await btn(/Back to the shrine/).click(); await wait(300);
s = await snap(); ok(s.mode === 'play' && s.hearts === s.maxHearts, 'the button revives at the shrine with full hearts');
await dbg(() => { const g = window.__hawparDebug.g; g.G.mode = 'ko'; g.G.hearts = 0; g.G.koT = 0; });
await wait(1100); await page.keyboard.press('Space'); await wait(300);
ok((await snap()).mode === 'play', 'Space revives too');

// ── the ending card
await dbg(() => { const g = window.__hawparDebug.g; g.P.done = true; g.G.mode = 'ending'; });
await wait(300);
ok(await page.locator('.hp-end').isVisible(), 'the ending card shows');
await readable('ending'); await shot('ending');
await btn(/Back to the title/).click(); await wait(300);
ok((await snap()).mode === 'title', 'the ending returns to the title');

// ── the help text below the game and the arcade link
ok(await page.locator('.hp-help').isVisible(), 'the help section shows');
ok(await page.getByRole('link', { name: /Arcade/ }).first().isVisible(), 'the back-to-arcade link shows');
await noSideways('the game page');

// ── phone size: desktop-only, but nothing breaks
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
phone.on('pageerror', (e) => errors.push('phone: ' + String(e)));
await phone.goto(`${base}/haw-par`, { waitUntil: 'load' });
await phone.waitForSelector('main[data-ready="true"]', { timeout: 120000 });
ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll at phone size');
if (SHOTS) await phone.screenshot({ path: `${SHOTS}/haw-par-phone.png` });
await phone.close();

await browser.close();
const real = errors.filter((e) => !/favicon/i.test(e));
assert.deepEqual(real, [], 'no page errors');
console.log(`haw-par e2e: ${checks} checks passed`);
