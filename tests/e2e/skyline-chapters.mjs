// Skyline Guardians, the chapters in the browser, muted (packet U): the chapter list, Continue, the MRT card, Kaki's toasts,
// the "New:" line, lent-power tiles, meters, the timer, the soft-edge cue and the "coming soon" end, every action clicked
// or keyed. Rather than lean on the live chapters, this test brings its own: two fixture chapters
// (2 and 3, over the ready river and Chinatown) handed to the page with window.__skyline().chapters([...]), and Free
// Flight with `?mrt=1`. Without them the start card must be exactly as before. Fails on any page error or hard-to-read
// text. Needs `npm run dev` (or BASE_URL) and Playwright; SHOTS=<dir> saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? process.cwd() + '/')('playwright')); }
const base = process.env.BASE_URL ?? 'http://localhost:3000', SHOTS = process.env.SHOTS, gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = []; let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }, wait = (ms) => p.waitForTimeout(ms), shot = (f) => (SHOTS ? p.screenshot({ path: `${SHOTS}/chapters-${f}.png` }) : null);
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const G = (js) => p.evaluate(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`);
const until = (js, m, timeout = 8000) => p.waitForFunction(`(() => { const d = window.__skyline(), g = d.game; ${js} })()`, null, { timeout, polling: 30 }).then(() => ok(true, m), () => { throw new Error(`timed out: ${m}`); });
const text = async (sel) => (await p.textContent(sel)) ?? '';
const has = (sel) => p.locator(sel).count().then((c) => c > 0);
const ready = () => p.waitForSelector('main[data-ready="true"]', { timeout: 90000 });
const place = (x, y, z, yaw = 0) => G(`Object.assign(g.hero, { x: ${x}, y: ${y}, z: ${z}, yaw: ${yaw}, vx: 0, vy: 0, vz: 0, state: 'fly', t: 0, pad: null, left: null }); g.invuln = 0`);
const readable = async (where) => {
  const bad = await p.evaluate(() => {
    const px = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => { for (let q = el; q; q = q.parentElement) { const c = px(getComputedStyle(q).backgroundColor); if (c.length === 3 || c[3] > 0.8) return c.slice(0, 3); } return [13, 40, 56]; };
    const out = [];
    for (const el of document.querySelectorAll('.sg-shell *')) {
      if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') continue;
      const a = lum(px(getComputedStyle(el).color).slice(0, 3)), c = lum(bgOf(el)), cr = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
      if (cr < 4.5) out.push(`${el.textContent.trim().slice(0, 30)} (${cr.toFixed(2)}:1)`);
    }
    return out;
  });
  ok(bad.length === 0, `the ${where} text is readable: ${bad.join('; ')}`);
};
/** the fixture chapters, built in the page (their rules are functions): chapter 2 has three stages over the river (fly to a
 *  point; a timed stage lending the shield, with a meter and two drones; a third with a fill meter), chapter 3 one stage
 *  over Chinatown. Kaki speaks at the start, mid-stage and at the end */
const fixtures = () => p.evaluate(() => {
  const near = (g, [x, y, z], r) => Math.hypot(g.hero.x - x, g.hero.y + 1 - y, g.hero.z - z) < r;
  const at = ([x, y, z], label, kind) => ({ x, y, z, label, kind });
  const P1 = [-205, 34, -95], P3 = [-180, 40, -60], Q = [-190, 40, 40];
  const two = {
    begin(g, n) {
      if (n === 1) { for (const i of [0, 1]) g.addDrone(-215 + i * 12, 34, -80, { tag: 'fx', hp: 2 }); g.meter('fx', 'Drones left', 2, 2); g.pop('Your delivery is running late. Sorry lah!', 'kaki'); }
      if (n === 2) g.meter('fill', 'Bumboats home', 0, 1);
    },
    tick(g, n, ev) {
      if (n === 0 && near(g, P1, 6)) g.clear(ev);
      if (n === 1) { const left = g.drones.filter((d) => d.tag === 'fx' && d.state !== 'defeat').length; g.meter('fx', 'Drones left', left, 2, left === 1, ev); if (!left) g.clear(ev); }
      if (n === 2) { const k = Math.max(0, 1 - Math.hypot(g.hero.x - P3[0], g.hero.z - P3[2]) / 60); g.meter('fill', 'Bumboats home', Math.round(k * 20) / 20, 1, false, ev); if (near(g, P3, 6)) g.clear(ev); }
    },
    goal(g, n) {
      if (n === 0) return at(P1, 'Fly to the gold point over the river', 'ring');
      if (n === 1) { const d = g.drones.find((q) => q.tag === 'fx' && q.state !== 'defeat'); return d ? at([d.x, d.y, d.z], 'Blast the delivery drones', 'drone') : at(P1, 'Wait', 'none'); }
      return at(P3, 'Fly the bumboats home', 'ring');
    },
  };
  const three = { begin() {}, tick(g, n, ev) { if (near(g, Q, 6)) g.clear(ev); }, goal: () => at(Q, 'Fly to the lantern', 'ring') };
  const S = (o) => ({ news: 'Kaki has its eye on the river.', keys: 'WASD fly · Space up · C down', ...o });
  window.__skyline().chapters([
    { n: 2, id: 'river', district: 'river', name: 'Up the river', station: 'clarke-quay-mrt', ready: true, rules: two,
      kaki: { open: 'Order placed! 12 × bumboat. Pickup: Singapore River.', done: 'Order failed.', next: 'Rerouting to: Chinatown.' },
      stages: [S({ id: 'river-1', name: 'Boat check', idea: 'Follow the marker', beacon: [-226, 26, -104], start: [-226, 26, -104, 0] }),
        S({ id: 'river-2', name: 'Late delivery', idea: 'The shield (K): hold it as a drone lunges', beacon: [-215, 34, -122], start: [-215, 34, -122, 0], timer: { assist: 120, strict: 90 }, lends: 'shield' }),
        S({ id: 'river-3', name: 'Home they go', idea: 'A meter that fills', beacon: [-200, 40, -80], start: [-200, 40, -80, 0], sky: 'golden' })] },
    { n: 3, id: 'chinatown', district: 'chinatown', name: 'Lantern night', station: 'chinatown-mrt', ready: true, rules: three,
      kaki: { open: 'Order placed! Every lantern on Pagoda Street.', done: 'Order failed.', next: 'Rerouting to: Gardens by the Bay.' },
      stages: [S({ id: 'chinatown-1', name: 'One lantern', idea: 'Lanterns', beacon: [-205, 34, 30], start: [-205, 34, 30, 0] })] },
    // chapters 4 to 9 are live since packet I: the fixtures hold them back (not ready) so chapter 3 is the last one built here
    ...[[4, 'gardens'], [5, 'kallang'], [6, 'sentosa'], [7, 'orchard'], [8, 'rochor'], [9, 'eastcoast']].map(([n, d]) => ({ n, id: `held-${n}`, district: d, name: `Held ${n}`, station: 'bayfront-mrt', ready: false, rules: three, stages: [] })),
  ]);
});

// ---- with the chapters live (packet I), the start card has the chapter list and plays chapter 1 (and the soft edge shows in it) ----
await p.goto(`${base}/skyline?seed=7&mrt=1`); await ready();
await p.evaluate(() => { for (const k of ['skyline-run-v1', 'skyline-run-v2', 'skyline-free-v3', 'skyline-suit-v1']) localStorage.removeItem(k); }); await p.reload(); await ready();
ok((await G('return d.chapterOn')) && (await has('.sg-chbtn')) && (await text('.sg-panel-start')).includes('Play Chapter 1 (Space)'), 'with the chapters live: the chapter list and Play Chapter 1');
await p.keyboard.press('Space'); await until("return d.screen === 'play' && d.intro === 0 && !d.list", 'Space starts chapter 1');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'the stage card closes');
await place(-700, 20, -300, Math.PI / 2); await until("return document.querySelector('.sg-goal .sg-edge')?.textContent === 'Haze ahead: turn back'", 'near the west edge (past Orchard Road) the goal box warns of haze');
ok((await text('.sg-goal p')).length > 0, 'and the goal line is still there under the warning'); await readable('edge warning'); await shot('01-edge-haze');
await place(0, 20, 0); await until("return !document.querySelector('.sg-edge')", 'back in the bay the warning goes');
await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'back to the start card');

// ---- the MRT in Free Flight (?mrt=1): the card, picking by keys and by click, the ride, the empty card, cancelling ----
await p.evaluate(() => localStorage.setItem('skyline-free-v3', JSON.stringify({ v: 3, stars: 0, events: {}, bests: {}, finished: [], par: [], tokens: [], roofs: [], jet: 'teal', sky: 'day', stations: ['bayfront-mrt', 'clarke-quay-mrt', 'chinatown-mrt'] })));
await p.reload(); await ready(); await p.keyboard.press('f'); await until("return d.mode === 'free' && g.mrt", 'Free Flight starts with the MRT on');
await G('g.cancelEvent?.(); g.drones = []');
const landOn = async (x, z, id) => { await place(x, 7, z); await p.keyboard.down('c'); await until(`return g.hero.state === 'stand' && g.hero.pad === '${id}'`, `landing on ${id}`); await p.keyboard.up('c'); };
await landOn(88, 84, 'bayfront-mrt'); await until("return g.ride?.phase === 'card' && !!document.querySelector('.sg-mrt')", 'landing on Bayfront opens the MRT card');
ok((await text('.sg-mrthead')).includes('Bayfront station') && (await text('.sg-mrthead')).includes('Downtown line'), 'it names the station and its line');
ok((await p.locator('.sg-mrt li button').count()) === 2 && (await text('.sg-mrt')).includes('Clarke Quay station') && (await text('.sg-mrt')).includes('Chinatown station'), 'it lists the two other stations visited');
ok((await text('.sg-mrtkeys')).includes('pick') && (await text('.sg-mrtkeys')).includes('take off'), 'and says how to pick, ride and take off'); await readable('MRT card'); await shot('02-mrt-card');
await p.keyboard.press('ArrowDown'); await until("return d.rideSel === 1 && document.querySelector('.sg-mrt li button.on')?.dataset.station === g.rides[1]", 'ArrowDown picks the second station');
ok((await G("return g.hero.state")) === 'stand' && (await G('return !!g.ride')), 'and the hero stays on the pad (the arrow is not a move key here)');
await p.keyboard.press('ArrowUp'); await until('return d.rideSel === 0', 'ArrowUp goes back');
const to0 = await G('return g.rides[0]'); await p.keyboard.press('Enter'); await until("return g.ride?.phase === 'ride' && !!document.querySelector('.sg-train')", 'Enter rides: the carriage window shows');
ok((await text('.sg-trainbar')).includes('Next station'), 'with the next station named'); await wait(900); await readable('ride card'); await shot('03-mrt-ride');
await until(`return !g.ride && g.hero.pad === '${to0}' && g.hero.state === 'stand'`, 'three seconds later the hero stands on the far station', 6000);
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.startsWith('Doors opening'))", 'and the doors open'); ok(await G("return d.log.filter((k) => k === 'ride').length >= 2"), 'the ride events came through');
// the card again here, and a click on a station
await G(`g.ride = null; g.hero.state = 'fly'`); await wait(100); await landOn((await G(`return d.game.pads.find((q) => q.id === '${to0}').x`)), (await G(`return d.game.pads.find((q) => q.id === '${to0}').z`)), to0);
await until("return g.ride?.phase === 'card'", 'landing again opens the card again');
await p.click('.sg-mrt li:nth-child(2) button'); await until("return g.ride?.phase === 'ride'", 'clicking a station rides there too'); await until('return !g.ride', 'and arrives', 6000);
// take off from the card: it closes
await G(`g.ride = null; g.hero.state = 'fly'`); await landOn(88, 84, 'bayfront-mrt'); await until("return g.ride?.phase === 'card'", 'the card on Bayfront');
await p.keyboard.down('Space'); await until("return !g.ride && !document.querySelector('.sg-mrt')", 'Space takes off and the card goes'); await p.keyboard.up('Space');
// the empty card: no other stations visited
await G("g.save.stations = ['bayfront-mrt']; g.hero.state = 'fly'"); await landOn(88, 84, 'bayfront-mrt');
await until("return document.querySelector('.sg-mrtnone')?.textContent.includes('No other stations yet')", 'with nothing else visited the card says how to add a station'); await readable('empty MRT card'); await shot('04-mrt-empty');
await p.keyboard.press('Enter'); ok(await G("return g.ride?.phase === 'card'"), 'and Enter does nothing there');
// the edge warning in Free Flight
await G("g.ride = null"); await place(0, 20, 186); await until("return /Open sea ahead|Haze ahead/.test(document.querySelector('.sg-edge')?.textContent ?? '')", 'Free Flight warns at the soft edge too'); await shot('05-edge-free');
await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'menu');

// ---- the chapters on (the fixtures), chapter 2 open: the start card and the chapter list ----
await p.evaluate(() => localStorage.setItem('skyline-run-v2', JSON.stringify({ v: 2, assist: true, who: 'dora', muted: false, chapter: 1, stage: 0, run: null, open: 2, best: { 1: 400 }, clears: { 1: 1 } })));
await p.reload(); await ready(); await fixtures(); await until("return d.chapterOn && !!document.querySelector('.sg-chbtn')", 'with chapters on, the start card has Chapters (C)');
ok((await text('.sg-panel-start')).includes('Play Chapter 1 (Space)'), 'and nothing to continue yet'); await readable('start card with chapters'); await shot('06-start');
await p.keyboard.press('c'); await until("return d.list && !!document.querySelector('.sg-chlist')", 'C opens the chapter list');
ok((await p.locator('.sg-chcard').count()) === 10, 'ten cards: chapters 1 to 9 and Chapter 10');
const card = (k) => text(`.sg-chcard[data-chapter="${k}"]`);
ok((await card(1)).includes('Marina Bay') && (await card(1)).includes('Cleared 1×'), 'chapter 1: Marina Bay, cleared once');
ok((await card(2)).includes('Up the river') && (await card(2)).includes('Singapore River') && (await card(2)).includes('Open'), 'chapter 2 is open, with its district');
ok((await card(2)).includes('0/14'), 'and its stars, 0 of 14');
ok((await card(3)).includes('Locked: beat Chapter 2 first'), 'chapter 3 is locked until chapter 2 is beaten');
ok((await card(4)).includes('Coming soon'), 'chapter 4 is coming soon');
ok((await card(10)).includes('Chapter 10: coming soon') && (await card(10)).includes('soon lah'), 'and the last card is "Chapter 10: coming soon"');
await readable('chapter list'); await shot('07-list');
await p.click('.sg-chcard[data-chapter="3"]', { force: true }); ok((await G("return d.screen")) === 'start' && (await G('return d.listSel')) === 2, 'clicking a locked chapter only selects it');
ok(await p.isDisabled('.sg-chlist button.sg-go'), 'and Play is greyed out for it');
await p.keyboard.press('Escape'); await until('return !d.list', 'Esc closes the list'); await p.click('.sg-chbtn'); await until('return d.list', 'the Chapters button opens it again');
await p.keyboard.press('ArrowRight'); await until('return d.listSel === 1', 'ArrowRight moves to chapter 2'); await p.keyboard.press('ArrowDown'); await until('return d.listSel === 3', 'ArrowDown moves a row'); await p.keyboard.press('ArrowUp');
await p.keyboard.press('Enter'); await until(`return d.screen === 'play' && g.chapter?.n === 2 && d.intro === 99`, 'Enter plays chapter 2: its opening card');

// ---- chapter 2: the opening card, Kaki's order, the stage card's "New:" line ----
ok((await text('.sg-intro')).includes('Up the river') && (await text('.sg-intro .sg-kaki')).includes('12 × bumboat'), 'the opening card has Kaki\'s order');
ok((await text('.sg-intro')).includes('Clarke Quay station') && (await text('.sg-intro')).includes('golden beacon'), 'and says where you start and what to do');
await readable('chapter opening card'); await shot('08-opening');
await p.keyboard.press('Space'); await until("return d.intro === -1 && g.hero.state === 'stand' && g.hero.pad === 'clarke-quay-mrt'", 'Space: standing on Clarke Quay station');
await until("return document.querySelector('.sg-kakis')?.textContent.includes('12 × bumboat')", 'Kaki\'s order pops up as a notification'); await until("return document.querySelector('.sg-goal')?.textContent.includes('Fly into the beacon')", 'the goal says to fly into the beacon');
ok((await text('.sg-chstage')).includes('Chapter 2: Up the river') && (await text('.sg-chstage')).includes('Stage 1 of 3'), 'the HUD box names the chapter and stage'); await readable('chapter HUD'); await shot('09-hud-kaki');
await place(-226, 25, -104); await until("return d.intro === 0 && !!document.querySelector('.sg-new')", 'the beacon opens stage 1\'s card');
ok((await text('.sg-new')) === 'New: Follow the marker', 'with the gold "New:" line'); ok((await text('.sg-intro')).includes('Boat check') && (await text('.sg-intro')).includes('Stage 1 of 3'), 'its name and number');
await readable('stage card'); await shot('10-stage-card');
await p.keyboard.press('Space'); await until('return d.intro === -1 && g.active', 'Space: stage 1 on'); await until("return document.querySelector('.sg-goal')?.textContent.includes('gold point')", 'the goal line from the chapter');
await place(-205, 33, -95); await until("return d.log.includes('clear') && g.stage === 1", 'reaching the point clears stage 1');
await until("return [...document.querySelectorAll('.sg-pop')].some((e) => e.textContent.includes('Stage 1 clear') && e.textContent.includes('+3'))", 'with 3 stars');
ok(await G('return d.suit.story.includes(200)'), 'saved as stage key 200'); ok(await G('return d.story.chapter === 2 && d.story.stage === 1'), 'and Continue moved on');

// ---- Continue: menu, then back to chapter 2 stage 2 ----
await p.keyboard.press('Escape'); await p.click('.sg-pause >> text=Menu'); await until("return d.screen === 'start'", 'menu');
ok((await text('.sg-panel-start')).includes('Continue: Chapter 2, Stage 2'), 'the start card offers Continue: Chapter 2, Stage 2');
await p.click('text=Continue: Chapter 2, Stage 2'); await until("return d.screen === 'play' && g.chapter?.n === 2 && g.stage === 1 && !g.active && g.hero.state === 'fly'", 'Continue flies in towards stage 2\'s beacon');

// ---- stage 2: the timer, the lent shield, Kaki mid-stage, a meter, running out of time ----
await place(-215, 33, -122); await until('return d.intro === 1', 'stage 2\'s card');
ok((await text('.sg-new')).startsWith('New: The shield (K)'), 'New: the shield'); ok((await text('.sg-intro')).includes('Timed: 2:00') && (await text('.sg-lendline')).includes('Lent to you for the story'), 'it says it is timed and that the shield is lent');
await readable('timed stage card'); await shot('11-stage-lend');
await p.keyboard.press('Space'); await until('return d.intro === -1', 'go');
await until("return document.querySelector('.sg-verbs span.lent[data-verb=\"shield\"] .sg-lent')?.textContent === 'Lent'", 'the shield\'s tile shows, marked Lent');
ok(!(await text('.sg-verbs')).includes('train it'), 'and it does not ask to be trained');
await until("return document.querySelector('.sg-kakis')?.textContent.includes('running late')", 'Kaki: "Your delivery is running late"');
await until("return document.querySelector('.sg-meter[data-meter=\"fx\"]')?.textContent.includes('2/2')", 'the meter: drones left 2/2');
ok(/2:00|1:5\d/.test(await text('.sg-timer')), 'the timer counts down from 2:00');
await p.keyboard.down('k'); await until('return g.shieldOn', 'K raises the lent shield'); await p.keyboard.up('k');
await readable('HUD with timer, meter and lent tile'); await shot('12-hud-meter');
await G("g.drones.find((q) => q.tag === 'fx' && q.state !== 'defeat').state = 'defeat'"); await until("return !!document.querySelector('.sg-meter.warn') && document.querySelector('.sg-meter')?.textContent.includes('1/2')", 'one down: 1/2, the meter turns red');
await G('g.timer = 9 * 60'); await until("return !!document.querySelector('.sg-chstage.late')", 'the last 10 s turn the timer red'); await readable('late timer'); await shot('13-late');
await G('g.timer = 2'); await until("return d.fail && !!document.querySelector('.sg-fail')", 'running out: Try again'); ok((await text('.sg-fail')).includes('Out of time'), 'saying it was the time');
await p.keyboard.press('Space'); await until("return !d.fail && g.stage === 1 && g.active && g.drones.filter((q) => q.tag === 'fx' && q.state !== 'defeat').length === 2", 'Space retries the stage from its start');
ok(await G("return g.has('shield')"), 'the shield is still lent');
await G("for (const q of g.drones) if (q.tag === 'fx') q.state = 'defeat'"); await until('return g.stage === 2', 'both down: stage 2 clear');
ok(await G("return d.suit.trained.includes('shield') && g.has('shield')"), 'the lent shield is marked trained, and still worn after the stars came in');
await until("return !document.querySelector('.sg-meter[data-meter=\"fx\"]')", 'its meter comes down');

// ---- stage 3: a fill meter, the golden sky, the win, Kaki's "Rerouting", on to chapter 3 ----
await place(-200, 39, -80); await until('return d.intro === 2', 'stage 3\'s card'); await until("return d.skyNow === 'golden'", 'the stage sets its golden sky'); await p.keyboard.press('Enter'); await until('return d.intro === -1', 'Enter goes');
await until("return document.querySelector('.sg-meter[data-meter=\"fill\"]')?.textContent.includes('%')", 'a fill meter shows as a share');
await place(-180, 39, -60); await until("return g.won", 'the point wins chapter 2');
await until("return [...document.querySelectorAll('.sg-kakis .sg-kaki')].some((e) => e.textContent.includes('Rerouting to: Chinatown'))", 'Kaki: "Order failed", "Rerouting to: Chinatown"');
await until("return d.screen === 'results'", 'then the results', 12000);
const res = await text('.sg-panel-results'); ok(res.includes('Singapore River is safe!') && res.includes('Order failed.') && res.includes('Rerouting to: Chinatown.'), 'the results card: the district is safe, Kaki\'s lines');
ok(res.includes('On to Chapter 3') && !res.includes('soon lah'), 'and on to chapter 3, which is ready'); await readable('chapter results'); await shot('14-results');
ok(await G('return d.story.open === 3 && d.story.clears[2] === 1 && d.story.chapter === 3 && d.suit.chapters.includes(2) && [200, 201, 202].every((k) => d.suit.story.includes(k))'), 'saved: chapter 3 open, chapter 2 cleared, its stars and +5');

// ---- chapter 3 (the last ready): its end says "coming soon", never an ending ----
await p.keyboard.press('Space'); await until("return g.chapter?.n === 3 && d.intro === 99", 'Space: on to chapter 3\'s opening card'); await p.keyboard.press('Space');
await place(-205, 33, 30); await until('return d.intro === 0', 'its stage card'); await p.keyboard.press('Space'); await until('return g.active', 'go');
await place(-190, 39, 40); await until("return d.screen === 'results'", 'chapter 3 won', 12000);
const end = await text('.sg-panel-results'); ok(end.includes('Chinatown is safe!') && end.includes('Order rescheduled. New ETA: soon lah!') && end.includes('Chapter 4: coming soon'), 'the last chapter built ends with "Order rescheduled" and "Chapter 4: coming soon"');
ok(!end.includes('On to Chapter'), 'with no next chapter to go to'); await readable('coming soon results'); await shot('15-coming-soon');
await p.click('.sg-panel-results >> text=Menu'); await until("return d.screen === 'start'", 'Menu');
await p.keyboard.press('c'); await until('return d.list', 'the list again'); ok((await card(2)).includes('Cleared 1×') && (await card(2)).includes('14/14'), 'chapter 2: cleared, all 14 stars');
ok((await card(3)).includes('Cleared 1×') && (await card(4)).includes('Coming soon'), 'chapter 3 cleared; 4 still coming soon');
await p.click('.sg-chcard[data-chapter="1"]'); await until("return d.screen === 'play' && d.mode === 'story' && !g.chapter && d.intro === 0", 'chapter 1 from the list is the old story, from its stage card');
ok((await text('.sg-intro')).includes('Stage 1 of 5') && !(await has('.sg-new')), 'chapter 1\'s stage card as it was');
await p.keyboard.press('Escape'); await until("return d.screen === 'start'", 'menu');

// ---- the stable hook the chapter packets use: start any chapter with stages, LIVE or not ----
await G('d.playChapter(3, 0)'); await until('return g.chapter?.n === 3 && d.intro === 99', 'window.__skyline().playChapter(n, stage) starts a chapter');

ok(errors.length === 0, `no page errors: ${errors.join(' | ')}`);
console.log(`skyline chapters e2e: ${n} checks passed`);
await b.close();
