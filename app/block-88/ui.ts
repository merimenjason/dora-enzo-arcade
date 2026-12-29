// Block 88: input, clock, panels and saving. The rules are in lib/block-88-game.ts; the notes come from lib/block-88-music.ts.
import { Block, dealOf, COLS, DAYS, FAMILIES, FLATS, FLOORS, HOURS, ITEMS, ITEM_IDS, LAST, SHOUT, TPS, TRAIT, advice, aloneOf, cluesOf, duetName, finished, floorOf, floorsOpen, happyAt, heardAt, hourOf, hoursLine, isLine, lastWords, liftStops, lonelyIn, madAt, mid, near, parseSave, partyOf, plural, residents, shown, songOf, suits, told, tomorrow, unit, upsetIn, whyNot, whySad, type Ev, type Fact, type Hour, type Item, type Song, type State, type Turn, type Who } from '@/lib/block-88-game';
import { BAR_SEC, SHOW_BARS, chordAt } from '@/lib/block-88-music';
import { BlockScene, GROUND, rectOf, waitAt, type Emote, type Spot, type View } from '@/lib/block-88-scene';
import { HUE, signHtml, timeSvg } from '@/lib/block-88-signs';
import { Band, Player, render, type Heard } from './sound';

/** the title shows somebody else's block, never the answer to this one */
const KEY = 'block-88-v4', AHEAD = .15, DREAM = finished(88);
type Saved = { s: State | null; snd: boolean; calm: boolean; done: number };
const esc = (s: string) => s.replace(/[&<>"]/g, q => `&#${q.charCodeAt(0)};`), name = (w: Who) => FAMILIES[w].name;

export const mount = (root: HTMLElement) => {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#b88-' + id)!, canvas = $<HTMLCanvasElement>('c'), scene = new BlockScene(canvas);
  let saved: Saved = { s: null, snd: true, calm: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, done: 0 };
  try { const j = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (j) saved = { s: parseSave(JSON.stringify(j.s)), snd: j.snd !== false, calm: !!j.calm, done: Number(j.done) || 0 }; } catch { /* a damaged save is ignored */ }
  let game = new Block(saved.s), phase: View['phase'] = 'title', ctx: AudioContext | null = null, band: Band | null = null, off = NaN, manual = false, clockAt = 0, t = 0, last = performance.now(), raf = 0, dead = false;
  const player = new Player(); let queue: Heard[] = [];
  let held: { who: Who; x: number; y: number; from: number; sticky: boolean; keys: boolean } | null = null, press: { x: number; y: number; who: Who | null; flat: number } | null = null, mouse = { x: -999, y: -999 }, hover = -1;
  let cursor = { row: 0, col: 0, on: false }, listen = -1, listenTill = 0, focus: Who | null = null, focusTill = 0, introAt = 0, litFloors = 4, unlit = new Set<number>(), blackAt = -1, songKey = '', soft: Partial<Record<Who, number>> = {}, card: 'eve' | 'tale' | 'end' | 'shop' | 'help' | 'new' | 'book' | null = null, toastTill = 0, said = '', saveAt = 0, padWas: boolean[] = [], padWait = 0;
  let about: Who | null = null, aboutTill = 0, whoKey = '', caption = '', party: ReturnType<typeof partyOf> = [], say: { who: Who; text: string; k: string; at: number; till: number; /** where the bubble is, or null when the words are in the card on the left */ box: { dir: Spot['dir']; x: number; y: number } | null } | null = null, /** who the pointer was on last, and where it was when the day began */ looked: Who | null = null, still: { x: number; y: number } | null = null, nag: { who: Who; till: number } | null = null, night: { turns: Turn[]; done: boolean; i: number } | null = null, spot = -1, turnAt = 0, eveAt = 0, backAt = -1, hour = -1, doraAt = 0; const emotes: View['emotes'] = new Map(), notYet = new Set<Who>(), guests: View['guests'] = new Map(), away = new Set<Who>(), naps = new Map<Who, number>(), cheered = new Set<Who>(); /** what newcomers still have to say on arrival */ let chatter: { who: Who; text: string }[] = [], chatAt = 0, story1: View['story'] = null, laugh = -9;

  // ---- clock: the audio clock once there is one, so the picture can't drift from the sound
  const clock = () => !manual && ctx && ctx.state === 'running' && off === off ? ctx.currentTime + off : clockAt;
  const wake = () => {
    if (!ctx) { try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } band = new Band(ctx); band.out.gain.value = saved.snd ? .8 : 0; void band.warm(); songKey = ''; }
    if (ctx.state !== 'running') void ctx.resume().then(() => { off = clockAt - ctx!.currentTime; }); else if (off !== off) off = clockAt - ctx.currentTime;
  };
  const sfx: Band['sfx'] = (k, m = 0, g = .3, at) => { if (band && ctx?.state === 'running') band.sfx(k, m, g, at); }, inSec = (d: number) => ctx ? ctx.currentTime + .01 + d : undefined;
  const chord = () => chordAt(game.deal.paint, player.running ? player.bar(clock()) : 6), chime = (n: number, up = 0, g = .12, gap = .07) => { const v = chord().voicing; for (let i = 0; i < n; i++) sfx('vibes', v[i % 4] + 12 * (1 + Math.floor(i / 4)) + up, g, inSec(i * gap)); };

  // ---- the song the block is playing now
  const songNow = (): Song => {
    if (phase !== 'play') { const song = songOf(DREAM); if (phase === 'intro') { song.homes = song.homes.map(h => ({ ...h, lit: floorOf(h.flat) <= litFloors })); song.sets = litFloors >= 4 ? song.sets : []; song.full = litFloors >= 4 ? 4 : litFloors; } return song; }
    const s = game.s, now = clock(), song = songOf(s, listen >= 0 ? s.flats[listen] : now < focusTill ? focus : null); soft = {}; for (const h of song.homes) if (notYet.has(h.who)) h.glad = 0;
    if (held) for (const h of song.homes) soft[h.who] = h.who === held.who ? .1 : .4;
    if (listen >= 0 && !held) { for (const h of song.homes) soft[h.who] = h.flat === listen ? 1.25 : .07; soft['set' as Who] = .07; }
    if (unlit.size) { song.homes = song.homes.map(h => ({ ...h, lit: h.lit && !unlit.has(h.flat) })); const lit = new Set(song.homes.filter(h => h.lit).map(h => h.who)); song.sets = song.sets.filter(q => q.key.split('+').every(w => lit.has(w as Who))); song.rows = song.rows.filter(q => lit.has(q.mad)); }
    return song;
  };
  const retune = () => {
    const song = songNow(), key = JSON.stringify([song, soft]); if (key === songKey) return; songKey = key; player.set(song); if (band) band.stage(song, soft, null);
    const any = song.homes.some(h => h.lit); if (any && !player.running) player.start(clock() + (phase === 'play' ? .3 : 0)); if (!song.homes.length) player.running = false;
  };

  // ---- words
  const toast = (title: string, text: string, kind = '', secs = 4.2) => { const e = $('toast'); e.className = 'on ' + kind; e.innerHTML = `<b>${esc(title)}</b>${esc(text)}`; toastTill = t + secs; };
  /** what somebody says: in a bubble where there is a free place beside them, otherwise in the card on the left. One voice at a time */
  const tell = (who: Who, text: string, k = '', secs = 5.5) => { say = { who, text, k, at: t, till: t + secs, box: null }; looked = lookAt(); const e = $('say'); e.hidden = false; e.className = k; e.textContent = text; if (held?.who === who) { hush(); return; } seat(); e.hidden = !say.box; if (say.box) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } card88(); };
  const hush = () => { if (!say) return; say = null; $('say').hidden = true; side(); };
  const TAIL = 11;
  /** does this part of the page, in pixels, lie on a name, a flat number or somebody's hours? */
  const onLabel = (x: number, y: number, w: number, h: number) => scene.labels.some(l => { const a = scene.toScreen(l.x, l.y), b = scene.toScreen(l.x + l.w, l.y + l.h); return x < b.x + 2 && x + w > a.x - 2 && y < b.y + 2 && y + h > a.y - 2; });
  const withTail = (d: Spot['dir'], x: number, y: number, w: number, h: number): [number, number, number, number] => d === 'up' ? [x, y, w, h + TAIL] : d === 'down' ? [x, y - TAIL, w, h + TAIL] : d === 'right' ? [x - TAIL, y, w + TAIL, h] : [x, y, w + TAIL, h];
  /** find the words a free place: the widest shape that fits, as near to the speaker as it goes */
  const seat = () => {
    if (!say) return; const e = $('say'), big = innerWidth > 1600 ? 1.25 : 1, clip = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); say.box = null; e.classList.remove('up', 'down', 'left', 'right');
    for (const s of scene.spots(game.s, say.who)) {
      const a = scene.toScreen(s.x0, s.y0), b = scene.toScreen(s.x1, s.y1), q = scene.toScreen(s.tx, s.ty), x0 = Math.max(a.x, scene.column) + (s.dir === 'right' ? TAIL : 0), x1 = Math.min(b.x, innerWidth - 8) - (s.dir === 'left' ? TAIL : 0), y0 = Math.max(a.y, 6) + (s.dir === 'down' ? TAIL : 0), y1 = b.y - (s.dir === 'up' ? TAIL : 0);
      for (const m of [380, 300, 240, 190, 150]) { const most = Math.min(m * big, x1 - x0); if (most < 110) break; e.style.maxWidth = `${most}px`; const w = e.offsetWidth, h = e.offsetHeight; if (w > x1 - x0 || h > y1 - y0) continue;
        const flat = s.dir === 'left' || s.dir === 'right', x = s.dir === 'right' ? x0 : s.dir === 'left' ? x1 - w : clip(q.x - w / 2, x0, x1 - w), want = flat ? clip(q.y - h / 2, y0, y1 - h) : s.dir === 'up' ? y1 - h : y0;
        for (let d = 0; d <= y1 - y0 - h + 6; d += 6) for (const y of flat ? [want - d, want + d] : [s.dir === 'up' ? want - d : want + d]) if (y >= y0 - .5 && y + h <= y1 + .5 && !onLabel(...withTail(s.dir, x, y, w, h))) { const at = scene.toWorld(x, y); say.box = { dir: s.dir, ...at }; e.classList.add(s.dir); stay(); return; } }
    }
  };
  /** the bubble goes along with the picture. If a name or somebody's hours come up under it, the words move */
  const stay = () => {
    if (!say?.box) return; const e = $('say'), { dir } = say.box, p = scene.toScreen(say.box.x, say.box.y), w = e.offsetWidth, h = e.offsetHeight, f = game.s.flats.indexOf(say.who), at = scene.toScreen(f < 0 ? 0 : rectOf(f).x + 108, f < 0 ? GROUND - 72 : rectOf(f).y + 62);
    e.style.left = `${p.x}px`; e.style.top = `${p.y}px`; e.style.setProperty('--tail', dir === 'up' || dir === 'down' ? `${Math.max(18, Math.min(w - 18, at.x - p.x))}px` : `${Math.max(16, Math.min(h - 16, at.y - p.y))}px`);
  };
  const place = () => { if (!say) return; if (!game.s.flats.includes(say.who) && !game.s.wait.includes(say.who) || held?.who === say.who) { hush(); return; } if (!say.box) return; stay(); const e = $('say'), p = scene.toScreen(say.box.x, say.box.y); if (p.x < scene.column - 1 || onLabel(...withTail(say.box.dir, p.x, p.y, e.offsetWidth, e.offsetHeight))) { seat(); e.hidden = !say.box; card88(); } };
  const mood = (w: Who, k: Emote, wait = 0) => emotes.set(w, { k, at: t + wait });
  const likeLine = (w: Who) => FAMILIES[w].likes[game.deal.like[w]]!.t, hr = (w: Who, k: Fact) => shown(game.s, w, k) ? hourOf(game.s, w, k) : undefined, signs = (w: Who, short = false) => signHtml(w, 'busy', hr(w, 'busy'), short) + signHtml(w, 'rest', hr(w, 'rest'), short);
  const list = (l: Who[]) => l.length < 2 ? l.map(mid).join('') : `${l.slice(0, -1).map(mid).join(', ')} and ${mid(l[l.length - 1])}`;
  const want = (w: Who) => { const k = game.s.know[w]; return k?.like ? `<p class="like">♥ Wants ${TRAIT[game.deal.like[w]].name}</p>` : `<p>“${esc(likeLine(w))}”</p>${k?.no.length ? `<p class="no">Not it: ${k.no.map(q => `<s>${TRAIT[q].name}</s>`).join('')}</p>` : ''}`; };
  /** who has to be asked about somebody's hours, if they still have to be */
  const askWho = (w: Who) => { const a = cluesOf(game.s, w).ask; return a && !told(game.s, w) && !(shown(game.s, w, 'busy') && shown(game.s, w, 'rest')) ? a : null; };
  /** what you know about somebody */
  const page = (w: Who) => { const s = game.s, a = askWho(w), open = hr(w, 'busy') === undefined || hr(w, 'rest') === undefined; return `<p class="is">${esc(isLine(s, w))}</p>${want(w)}<div class="sgs">${signs(w)}</div>${!open ? '' : a ? `<p class="no">Click ${esc(mid(a))}. ${plural(a) ? 'They know' : `${FAMILIES[a].short} knows`} their hours.</p>` : `<p>“${esc(hoursLine(s, w))}”</p>`}`; };
  const status = (w: Who) => { const s = game.s, f = s.flats.indexOf(w); return f < 0 ? 'Waiting downstairs.' : whySad(s, w) || `Happy with ${list(suits(s, f))}.`; };
  /** the card comes up for whoever is in your hand, under the pointer, or has just told you something */
  const card88 = () => { const was = `${$('who').hidden}${whoKey}`; tell88(); if (was !== `${$('who').hidden}${whoKey}`) fit(); };
  const tell88 = () => {
    const s = game.s, over = held ? held.who : lookAt(), line = say && !say.box && !held ? say : null; if (over) { about = over; aboutTill = 0; } const w = line?.who ?? over ?? (t < aboutTill ? about : null), show = !!w && (s.flats.includes(w) || s.wait.includes(w)) && phase === 'play' && !player.show && !night && !card && hour < 0; $('who').hidden = !show; if (!show || !w) { whoKey = ''; return; }
    let h = `<h3>${esc(name(w))}</h3>${line ? `<p class="says ${line.k}">“${esc(line.text)}”</p>` : ''}`; if (!held) { const now = status(w); if (!line || over === w) h += `${page(w)}${line && now.includes(line.text) ? '' : `<p class="at${s.flats.includes(w) && whySad(s, w) ? ' sad' : ''}">${esc(now)}</p>`}`; }
    else { h += `${want(w)}<div class="sgs">${signs(w)}</div>`; if (hover >= 0 && s.flats[hover] !== held.who) { const k = game.look(held.who, hover), to = game.after(held.who, hover), l = near(hover).filter(f => to[f]).map(f => { const x = to[f]!; return `<div class="nb"><b>${floorOf(f) > floorOf(hover) ? 'Above' : floorOf(f) < floorOf(hover) ? 'Below' : 'Beside'}: ${esc(FAMILIES[x].short)}</b>${signs(x, true)}<span>${s.know[x]?.like ? `♥ ${TRAIT[game.deal.like[x]].name}` : esc(likeLine(x))}</span></div>`; }).join(''); h += `<p class="at"><b>${unit(hover)}</b>${!k.open ? k.swap ? '. Nobody can change places with a burst pipe. Find an empty flat.' : '. Nobody can move in here today.' : (k.swap ? `. ${esc(name(k.swap))} ${plural(k.swap) ? 'go' : 'goes'} ${k.bumps ? 'back down to wait' : `to ${unit(held.from)}`}.` : '.') + (k.stairs ? ' The lift doesn’t stop here.' : '') + (l ? '' : ' Nobody next door.')}</p>${k.open ? l : ''}`; } }
    if (h !== whoKey) { whoKey = h; $('who').innerHTML = h; }
  };
  const doraSays = (): string => hour >= 0 ? `${['Morning', 'Afternoon', 'Night'][hour]}. This is who is busy then, and who is resting.` : blackAt >= 0 ? 'Alamak! No power!' : chatter.length && game.s.day === 1 && !lookAt() ? 'Here they come. Listen: when is each family busy, and when do they rest?' : advice(game.s).text;
  const side = () => {
    const s = game.s, busy = phase !== 'play' || !!player.show || !!night; $('col').hidden = busy; $('col').classList.toggle('holding', !!held); if ((busy || card) && say) { say = null; $('say').hidden = true; } $('dora').hidden = busy || !!card || !!held;
    $('day').innerHTML = `<small>Block 88, ${esc(game.deal.town)}</small>${s.phase === 'free' ? 'After the New Year' : `Day ${s.day}: ${esc(DAYS[s.day - 1])}`}`; $('goals').innerHTML = game.goals().map(g => `<li class="${g.done ? 'done' : ''}">${esc(g.text)}</li>`).join('') + (game.ready() ? ([['Kept awake', upsetIn(s)], ['Still lonely', lonelyIn(s)]] as const).map(([h, l]) => l.length ? `<li class="sad">${h}: ${esc(list([...l]))}</li>` : '').join('') : '');
    $('trips').hidden = s.trips < 0; $('trips').innerHTML = `<span>Movers’ trips left: ${s.trips}</span>${Array.from({ length: Math.min(16, s.allowed) }, (_, i) => `<i class="${i < s.trips ? '' : 'gone'}"></i>`).join('')}`;
    const e = $<HTMLButtonElement>('eve'), ok = game.ready() || s.phase === 'free', tired = !ok && s.trips === 0; e.className = ok || tired ? 'ready' : 'wait'; e.disabled = !(ok || tired); e.innerHTML = s.phase === 'free' ? 'Play the show again' : ok ? (s.day === LAST ? 'Light up the block' : 'Say good night') + '<kbd>Enter</kbd>' : tired ? 'Sleep on it<kbd>Enter</kbd>' : 'Finish today’s list first';
    $('book').classList.toggle('nudge', s.day === 3 && s.did === 0 && !s.again); $('shop').hidden = !s.favours; $('new2').hidden = phase !== 'play'; for (const b of root.querySelectorAll<HTMLElement>('[data-hour]')) b.setAttribute('aria-pressed', String(+b.dataset.hour! === hour)); if (s.dark && !night) roam(); $('snd').textContent = `Sound: ${saved.snd ? 'on' : 'off'}`; $('calm').textContent = `Motion: ${saved.calm ? 'less' : 'full'}`; root.classList.toggle('calm', saved.calm);
    const line = doraSays(); if (line !== said) { said = line; doraAt = t; const b = $('dora'); b.textContent = line; b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); } card88(); fit();
  };
  /** the buttons at the foot of the column stay on the screen. When the card about a family needs the room, Dora waits, then the settings do */
  const fit = () => { const c = $('col'); c.classList.remove('tight', 'tighter', 'tightest'); for (const k of ['tight', 'tighter', 'tightest']) if (Math.max(...[...c.children].map(e => (e as HTMLElement).offsetTop + (e as HTMLElement).offsetHeight)) > c.clientHeight) c.classList.add(k); };
  const show = (kind: typeof card, html: string, cls = '') => { card = kind; const e = $('card'); e.hidden = !kind; e.className = cls; e.innerHTML = html; e.querySelector<HTMLButtonElement>('.main')?.focus({ preventScroll: true }); side(); };
  const close = () => { show(null, ''); };
  /** the one thing the town council will pay for */
  const shop = () => { const s = game.s, no = [1, 2, 3, 4].filter(f => !liftStops(s, f)); show('shop', `<h2>The town council will pay for one</h2><p>You can choose now or later, but only once.</p><div class="shop">${ITEM_IDS.map(i => `<button data-buy="${i}" ${s.phase !== 'plan' || !s.favours ? 'disabled' : ''}><b>${esc(ITEMS[i].name)}</b><span>${esc(ITEMS[i].note)}${i === 'lift' && no.length ? ` Now it skips ${no.join(' and ')}.` : ''}</span></button>`).join('')}</div><div class="row"><button class="main" data-x>Not yet</button></div>`); };
  /** everybody on one page, laid out like the block */
  const book = () => { const s = game.s, cell = (w: Who | null, f: number) => w ? `<div><b>${esc(name(w))}</b><p class="${s.know[w]?.like ? 'like' : ''}">${s.know[w]?.like ? `♥ ${TRAIT[game.deal.like[w]].name}` : esc(likeLine(w))}</p><span>${signs(w, true)}</span></div>` : `<div class="none">${f >= 0 ? unit(f) : ''}</div>`, open4 = floorsOpen(s.day); let h = ''; for (let fl = open4; fl >= 1; fl--) for (let q = 0; q < COLS; q++) { const f = (fl - 1) * COLS + q; h += cell(s.flats[f], f); } show('book', `<h2>Notebook</h2><div class="bk">${h}</div>${s.wait.length ? `<h3>Waiting downstairs</h3><div class="bk">${s.wait.map(w => cell(w, -1)).join('')}</div>` : ''}<div class="row"><button class="main" data-x>Back to the block</button></div>`, 'wide'); };
  const chip = (h: Hour) => `<span class="sg" style="background:${HUE[h][0]};color:${HUE[h][1]}">${timeSvg(h)}${HOURS[h]}</span>`;
  const help = () => show('help', `<h2>How to play</h2><p><i>Drag families into flats.</i> Left, right, above and below all count as next door.</p><p><i>Every day has three times:</i> ${chip(0)} ${chip(1)} ${chip(2)} Everybody is busy in one of them and rests in one. Signs show which: ${signHtml('wok', 'busy', 2)} ${signHtml('piano', 'rest', 2)}</p><p><i>A happy home</i> has the neighbour it longs for, and is awake when that neighbour is busy. Asleep, it hears nothing.</p><p><i>A quarrel</i> is somebody loud next door to somebody resting: a loudspeaker and a z in the same colour.</p><p><i>Changing places</i> is one trip: drop a family on another. From day 2 trips are counted. Out of trips? Sleep on it.</p><p>Keys: arrows and Space to move people, E to ask, B notebook, 1 2 3 times of day, Enter good night, M sound.</p><div class="row"><button class="main" data-x>Back to the block</button></div>`);

  // ---- the evening: each home that changed today, one at a time, and the neighbour who did it comes round
  const story = () => {
    if (!night) return; const n = night, most = Math.min(3, n.turns.length); story1 = null; guests.clear(); away.clear(); if (n.i < most) { const q = n.turns[n.i]; spot = q.flat; turnAt = t + (saved.calm ? .2 : 1); if (q.n === 1) story1 = { who: q.who, at: turnAt }; focus = q.who; focusTill = clock() + 60; listen = -1; if (q.who !== 'erhu') { songKey = ''; retune(); } show('tale', `<h2>${esc(name(q.who))}, ${unit(q.flat)}</h2><p>${esc(q.text)}</p><div class="row"><button class="main" data-next>${n.i + 1 < most ? 'Who else?' : 'Go on'}<kbd>Enter</kbd></button></div>`, 'low'); return; }
    spot = -1; turnAt = 0; notYet.clear(); focusTill = 0; songKey = ''; retune(); if (n.done && game.s.dark) { roam(); show(null, ''); game.relight(); flush(); eveAt = t + 3.2; } else goodNight();
  };
  const goodNight = () => {
    if (!night) return; const n = night, s = game.s, sad = [...upsetIn(s), ...lonelyIn(s)], why = (w: Who) => `<i>${esc(name(w))} ${plural(w) ? 'are' : 'is'} still ${madAt(s, s.flats.indexOf(w)).length ? 'unhappy' : 'lonely'}.</i> ${esc(whySad(s, w).replace(/^Lonely\. /, ''))}`; for (const w of residents(s)) if (hourOf(s, w, 'rest') === 2 && !madAt(s, s.flats.indexOf(w)).length) naps.set(w, 1e9);
    show('eve', `<h2>${n.done ? 'Good night, Block 88' : 'The movers went home'}</h2>${!n.done ? '<p>Today’s list isn’t finished. They’ll be back tomorrow with more trips, and nothing is lost.</p>' : sad.length ? `<p>${sad.slice(0, 3).map(why).join('<br>')}${sad.length > 3 ? `<br><i>And ${sad.length - 3} more.</i>` : ''}</p>` : '<p>Everybody is happy tonight.</p>'}${n.done ? `<p>${esc(tomorrow(s))}</p>` : ''}<div class="row"><button class="main" data-morning>${n.done ? `Good morning, day ${s.day + 1}` : `Try day ${s.day} again`}<kbd>Enter</kbd></button></div>`, 'low');
  };
  /** in the blackout, once every floor has its lit windows, the homes without light go next door with a candle */
  const roam = () => { guests.clear(); away.clear(); const s = game.s; if (!s.dark || !(game.ready() || night?.done)) return; s.flats.forEach((w, f) => { if (!w || happyAt(s, f)) return; const g = near(f).find(q => s.flats[q] && happyAt(s, q) && !guests.has(q)); if (g !== undefined) { guests.set(g, { who: w, at: t }); away.add(w); } }); };

  // ---- things that happened
  let first = '';
  const react = (e: Ev) => {
    const s = game.s; switch (e.type) {
      case 'day': { story1 = null; night = null; spot = -1; eveAt = 0; notYet.clear(); guests.clear(); away.clear(); naps.clear(); cheered.clear(); hour = -1; backAt = -1; close(); hush(); focus = null; focusTill = 0; listen = -1; about = null; still = { ...mouse }; cursor.on = false; if (e.day > 1) for (const w of residents(s)) if (hourOf(s, w, 'rest') === 0) naps.set(w, t + 3.5); chatter = e.again ? [] : s.wait.map(w => ({ who: w, text: heardAt(s, w)[0].text })); chatAt = t + 2.2 + s.wait.length * .3; scene.sendEnzo(-1); scene.jump(); if (e.day > 1 || phase === 'play') sfx('lorry', 0, .09, inSec(.1)); if (e.day === 6 && s.dark && !e.again) { blackAt = clock(); unlit = new Set(Array.from({ length: FLATS }, (_, i) => i)); scene.thunder(); sfx('boom', 0, .6); sfx('switch', 0, .5, inSec(.12)); } else { unlit = dim(); blackAt = -1; } break; }
      case 'move': emotes.clear(); naps.clear(); chatter = []; hush(); scene.dropped(e.who, e.flat, t); sfx('door', 0, .5); sfx('pop', 0, .12, inSec(.05)); focus = e.who; focusTill = clock() + BAR_SEC * 4; listen = -1; about = e.who; scene.sendEnzo(-1); break;
      case 'out': sfx('door', 0, .3); break;
      case 'glad': { laugh = t; const f = s.flats.indexOf(e.who), g = s.flats.indexOf(e.by); scene.sparkle(f, g); if (s.dark) sfx('switch', 0, .4); if (!say && !cheered.has(e.who)) { cheered.add(e.who); tell(e.who, FAMILIES[e.who].yes, 'good', 5); } mood(e.who, 'heart', .15); if (e.first && !madAt(s, g).length) { toast(...duetName(e.key), '', 3.2); chime(6); } else chime(3); break; }
      case 'mad': { if (first !== 'mad') { first = 'mad'; scene.bang(saved.calm ? 0 : 7); sfx('slam', 0, .42); sfx('knock', 0, .4, inSec(.16)); sfx('knock', 0, .3, inSec(.3)); tell(e.who, SHOUT[FAMILIES[e.by].gives[0]], 'bad', 2.6); } break; }
      case 'calm': break; case 'lost': if (!say) tell(e.who, `Where did ${mid(e.by)} go?`, '', 3.5); break;
      case 'asleep': naps.set(e.who, t + 6); tell(e.who, whyNot(s, e.who, e.by), '', 6); sfx('clack', 0, .12, inSec(.2)); break;
      case 'heard': break;
      case 'meh': { const l = TRAIT[e.trait].meh; tell(e.who, l[(s.moves + e.who.length) % l.length]); sfx('clack', 0, .12, inSec(.2)); break; }
      case 'alone': break;
      case 'goal': [74, 78, 81, 86].forEach((m, i) => sfx('ding', m, .13, inSec(.25 + i * .09))); scene.jump(); break;
      case 'spent': break;
      case 'buy': chime(4, 0, .14); sfx('coin', 86, .2); toast(e.item === 'lift' ? 'The lift is fixed' : 'Thick carpets everywhere', ITEMS[e.item].note, '', 4); break;
      case 'relit': if (!night) { unlit.clear(); break; } backAt = t; unlit = new Set(s.flats.flatMap((w, f) => w && !happyAt(s, f) ? [f] : [])); chime(8, 0, .12, .05); scene.jump(); toast('The lights are back!', '', '', 3.4); break;
      case 'evening': night = { ...e, i: 0 }; hour = -1; chatter = []; naps.clear(); if (!s.dark) { guests.clear(); away.clear(); } e.turns.forEach(q => notYet.add(q.who)); focusTill = 0; listen = -1; emotes.clear(); scene.sendEnzo(-1); break;
      case 'show': { close(); toastTill = 0; $('toast').className = ''; night = null; notYet.clear(); emotes.clear(); guests.clear(); away.clear(); naps.clear(); chatter = []; hour = -1; unlit.clear(); listen = -1; scene.sendEnzo(-1); queue = []; focusTill = 0; $('skip').hidden = $('prog').hidden = false; $('skip').textContent = 'Skip the show'; songKey = ''; retune(); party = partyOf(s); caption = ''; player.begin(clock() + 1, party.map(q => q.who)); break; }
      case 'showEnd': { player.show = null; player.start(clock() + 1.2); songKey = ''; saved.done++; $('skip').hidden = $('prog').hidden = $('cap').hidden = true; show('end', `<h2>Happy New Year, Block 88</h2>${lastWords(s).map(q => `<p>${esc(q.text)}</p>`).join('')}<p>Another block has other people, with other evenings.</p><div class="row"><button class="main" data-x>Stay a while</button><button data-deal>Start another block</button><button data-encore>Play the show again</button></div>`); break; }
      default: break;
    }
  };
  const flush = () => { const l = game.drain(); if (!l.length) return; first = ''; for (const e of l) react(e); songKey = ''; retune(); side(); save(); };
  const save = () => { saved.s = phase === 'play' || saved.s ? game.s : null; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private window */ } saveAt = t; };

  // ---- picking up and putting down
  const blocked = () => phase !== 'play' || !!card || !!player.show || !!night || game.s.phase === 'evening' || blackAt >= 0;
  const grab = (who: Who, x: number, y: number, o: { sticky?: boolean; keys?: boolean } = {}) => { if (blocked()) return; if (!game.s.trips) { toast('No trips left today', 'Sleep on it.', 'soft', 3); press = null; return; } chatter = []; hour = -1; aboutTill = 0; hush(); held = { who, x, y, from: game.s.flats.indexOf(who), sticky: !!o.sticky, keys: !!o.keys }; listen = -1; scene.sendEnzo(-1); emotes.delete(who); hover = -1; sfx('pop', 0, .22); canvas.classList.add('held'); retune(); side(); };
  const aim = (f: number) => { if (!held || f === hover) return; hover = f; if (f >= 0) sfx('clack', 0, .07); card88(); };
  const letGo = () => { held = press = null; hover = -1; canvas.classList.remove('held'); songKey = ''; retune(); side(); };
  const drop = () => { if (!held) return; const { who, from } = held, f = hover, w = scene.toWorld(mouse.x, mouse.y), down = !held.keys && f < 0 && from >= 0 && w.y > 720 && w.x > 290 && w.x < 1280; letGo(); if (f >= 0) { const no = game.place(who, f); if (no) { toast('Not there', no + '.', 'soft', 3); sfx('knock', 0, .2); } else if (f === from) sfx('door', 0, .3); } else if (down) game.out(who); else sfx('clack', 0, .16); flush(); };
  /** Enzo goes to somebody's door, or over to them on the pavement, and asks about their hours */
  const hear = (w: Who | null) => { if (!w || blocked()) return; const s = game.s, flat = s.flats.indexOf(w), i = s.wait.indexOf(w), l = game.listen(w); chatter = []; hour = -1; naps.clear(); listen = flat; about = l[0].about; aboutTill = t + 12; listenTill = clock() + BAR_SEC * 3; if (flat >= 0) scene.sendEnzo(flat); else scene.sendEnzo(-1, scene.waiterX(i, s.wait.length) + 96); sfx('ding', 81, .14); game.drain(); tell(w, l.map(q => q.text).join(' '), 'ear', 9); songKey = ''; retune(); side(); save(); };
  const evening = () => { if (blocked()) return; const s = game.s; if (s.phase === 'free') { const no = game.encore(); if (no) toast('Not yet', no + '.', 'soft', 2.4); flush(); return; } const no = game.evening(); if (no) toast('Not yet', no, 'soft', 2.4); flush(); };
  const restart = (seed: number) => { game = new Block(null, seed); scene.art.need([...game.s.wait, 'building-' + game.deal.paint]); player.show = null; player.running = false; queue = []; saved.s = null; unlit.clear(); blackAt = -1; focusTill = 0; night = null; spot = -1; eveAt = 0; guests.clear(); away.clear(); naps.clear(); hour = -1; chatter = []; notYet.clear(); emotes.clear(); hush(); about = null; $('prog').hidden = $('cap').hidden = true; close(); begin(true); };
  const askNew = () => show('new', '<h2>Start another block?</h2><p>This one will be cleared, and everyone moves out. A new block has other people, with other hours and other evenings.</p><div class="row"><button class="main" data-x>Keep this block</button><button data-deal>A different block</button><button data-again>This one from day 1</button></div>');
  const another = () => restart(1 + Math.floor(Math.random() * 9000));

  // ---- the opening: the block as it could be, then the lights go out floor by floor and it's empty
  const begin = (intro: boolean) => { wake(); (document.activeElement as HTMLElement | null)?.blur?.(); $('title').classList.add('off'); if (intro) { phase = 'intro'; introAt = t; litFloors = 4; $('skip').textContent = 'Skip'; $('skip').hidden = false; scene.jump(); songKey = ''; player.running = false; retune(); } else enter(); side(); };
  const enter = () => { phase = 'play'; $('skip').hidden = true; player.running = false; songKey = ''; scene.perfs.clear(); if (game.s.phase === 'evening') game.morning(); if (game.s.dark) { blackAt = -1; unlit = dim(); } retune(); flush(); side(); save(); if (game.s.phase !== 'free') sfx('lorry', 0, .09, inSec(.2)); };
  /** the flats without power: in the blackout, everyone who isn't happy */
  const dim = () => { const s = game.s; return new Set(s.dark ? Array.from({ length: FLATS }, (_, f) => f).filter(f => !happyAt(s, f)) : []); };

  // ---- each frame
  const tick = (dt: number) => {
    t += dt; clockAt = ctx && ctx.state === 'running' && !manual && off === off ? ctx.currentTime + off : clockAt + dt; const now = clock(), s = game.s;
    if (phase === 'intro') { const u = t - introAt, f = u < 5.4 ? 4 : Math.max(0, 4 - Math.floor((u - 5.4) / .38) - 1); if (f !== litFloors) { litFloors = f; sfx('switch', 0, .6); scene.bang(saved.calm ? 0 : 2); retune(); } if (u > 8.2) enter(); }
    if (phase === 'play') {
      game.step(Math.max(1, Math.round(dt * TPS)));
      if (focusTill && now > focusTill) { focusTill = 0; retune(); } if (listen >= 0 && now > listenTill) { listen = -1; scene.sendEnzo(-1); retune(); }
      if (blackAt >= 0) { const u = now - blackAt - 2.2, l = s.flats.flatMap((w, f) => w && happyAt(s, f) ? [f] : []); if (u > 0) { const n = Math.floor(u / .42) + 1, before = unlit.size; unlit = dim(); l.slice(n).forEach(f => unlit.add(f)); if (unlit.size !== before) { sfx('switch', 0, .4); retune(); } if (n >= l.length) { blackAt = -1; retune(); side(); } } } else if (s.dark && backAt < 0) { const d = dim(); if (d.size !== unlit.size || [...d].some(f => !unlit.has(f))) { unlit = d; retune(); } }
      if (backAt >= 0) { const n = Math.floor((t - backAt - .5) / .5), left = [...unlit].filter(f => floorOf(f) > n + 1); if (left.length !== unlit.size) { unlit = new Set(left); guests.clear(); away.clear(); sfx('switch', 0, .6); scene.bang(saved.calm ? 0 : 2); songKey = ''; retune(); } if (n >= 4) { backAt = -1; unlit.clear(); } }
      { const l = held ? null : lookAt(); /* pointing at somebody else ends what is being said, and the newcomers wait until you have finished looking */ if (l !== looked) { looked = l; if (l && say && say.who !== l) hush(); else if (chatter.length) side(); } if (l && !cursor.on) chatAt = Math.max(chatAt, t + .5); }
      if (chatter.length && t >= chatAt && !say && !blocked() && !held && hour < 0) { const q = chatter.shift()!; if (s.wait.includes(q.who)) { tell(q.who, q.text, 'ear', 2 + q.text.length * .04); sfx('clack', 1, .1); } }
      for (const [w, till] of naps) if (t > till) naps.delete(w);
      if (eveAt && t >= eveAt) { eveAt = 0; goodNight(); }
      if (night && !card && !eveAt && s.phase === 'evening' && s.t > 1.7 * TPS) story();
      if (turnAt && t >= turnAt && night) { turnAt = 0; const q = night.turns[night.i]; notYet.delete(q.who); scene.sparkle(q.flat, q.flat); if (q.by !== q.who && s.flats.includes(q.by)) { guests.set(q.flat, { who: q.by, at: t + (saved.calm ? -2 : .2) }); away.add(q.by); } chime(5); songKey = ''; retune(); }
      if (player.show) { const b = now < player.show.t0 ? 0 : Math.floor(player.pos(now)), q = party[b], line = q ? `<b>${esc(name(q.who))}</b>${esc(q.text)}` : '<b>Happy New Year, Block 88</b>'; if (line !== caption) { caption = line; const e = $('cap'); e.innerHTML = line; e.hidden = false; e.classList.toggle('top', b >= party.length - 1); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } const u = Math.min(1, player.pos(now) / SHOW_BARS), left = Math.max(0, Math.ceil(player.showEnd - now)); $('prog').querySelector('i')!.style.width = `${u * 100}%`; $('prog').querySelector('span')!.textContent = `0:${String(left).padStart(2, '0')}`; if (now > player.showEnd) { game.settleIn(); flush(); } } if (t - saveAt > 6) save();
      if (cursor.on && held?.keys) { const f = cursorFlat(); if (f >= 0) { const r = rectOf(f); held.x += (r.x + 108 - held.x) * .3; held.y += (r.y + 60 - held.y) * .3; } else { const p = waitAt(cursor.col, game.s.wait.length); held.x += (p.x - held.x) * .3; held.y += (p.y - 90 - held.y) * .3; } }
    }
    if (say) { if (t > say.till) hush(); }
    if (toastTill && t > toastTill) { toastTill = 0; $('toast').className = ''; }
    // the band
    const live = ctx?.state === 'running' && !manual && !!band && off === off; player.skip(now); for (const h of player.take(now + (live ? AHEAD : 0))) { queue.push(h); if (live) band!.play(h.n, Math.max(ctx!.currentTime, h.at - off)); }
    queue.sort((a, b) => a.at - b.at); while (queue.length && queue[0].at <= now) { const h = queue.shift()!; scene.note(h.n, h.at, phase === 'play' ? s : DREAM, saved.calm); }
    pad();
  };
  const cursorFlat = () => cursor.on && cursor.row > 0 ? (cursor.row - 1) * COLS + cursor.col : -1;
  /** the person under the pointer or the cursor */
  const lookAt = (): Who | null => { if (blocked() || still && !cursor.on) return null; if (cursor.on) return cursor.row ? game.s.flats[cursorFlat()] : game.s.wait[cursor.col] ?? null; const [x, y] = xy(); return under(x, y).who; };
  const draw = (dt: number) => {
    const s = game.s, now = clock(), dream = phase !== 'play', bar = player.show ? Math.max(0, player.pos(now)) : 0, over = !held && phase === 'play' && !cursor.on ? still ? -1 : scene.flatAt(...xy()) : hover; if (phase === 'play') card88();
    scene.draw({ s: dream ? DREAM : s, t, dt, now, phase, held: held && { who: held.who, x: held.x, y: held.y }, hover: blocked() ? -1 : over, look: held && hover >= 0 ? game.look(held.who, hover) : null, cursor: blocked() ? -1 : cursorFlat(), cursorWait: cursor.on && cursor.row === 0 && !held ? cursor.col : -1, emotes, spot, notYet, guests, away, asleep: new Set(naps.keys()), hour, up: !!night && card === 'eve', talk: t - doraAt < 3 && !say, mute: say?.who ?? null, story: story1, laugh, nag: nag && t < nag.till && !held ? nag.who : null, next: w => player.next(w, now), night: !!night, listen, unlit: phase === 'play' ? unlit : new Set(), show: player.show ? { bar: Math.min(SHOW_BARS, bar), order: player.show.order } : null, calm: saved.calm, litFloors }); if (say) place();
  };
  const xy = (): [number, number] => { const w = scene.toWorld(mouse.x, mouse.y); return [w.x, w.y]; };
  const frame = (n: number) => { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.25, Math.max(0, (n - last) / 1000)); last = n; if (manual) return; tick(dt); draw(dt); };

  // ---- mouse and touch
  const at = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); mouse = { x: e.clientX - b.left, y: e.clientY - b.top }; return scene.toWorld(mouse.x, mouse.y); };
  const under = (x: number, y: number): { who: Who | null; flat: number } => { const i = scene.waiterAt(x, y, game.s.wait.length); if (i >= 0) return { who: game.s.wait[i], flat: -1 }; const f = scene.flatAt(x, y); return { who: f >= 0 ? game.s.flats[f] : null, flat: f }; };
  const down = (e: PointerEvent) => { if (e.button) { if (held) letGo(); return; } wake(); const w = at(e); cursor.on = false; still = null; if (blocked()) return; if (held) { aim(scene.flatAt(w.x, w.y)); drop(); return; } const u = under(w.x, w.y); press = { x: mouse.x, y: mouse.y, ...u }; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => { const w = at(e); if (still && Math.hypot(mouse.x - still.x, mouse.y - still.y) > 8) still = null; if (press?.who && !held && Math.hypot(mouse.x - press.x, mouse.y - press.y) > 6) { cursor.on = false; grab(press.who, w.x, w.y); } if (held && !held.keys) { held.x = w.x; held.y = w.y; aim(scene.flatAt(w.x, w.y)); } else if (held?.keys && Math.hypot(e.movementX, e.movementY) > 3) { held.keys = false; held.sticky = true; cursor.on = false; } if (!held) canvas.classList.toggle('can', !blocked() && !!under(w.x, w.y).who); };
  const up = (e: PointerEvent) => { const w = at(e), p = press; press = null; if (e.button) return; if (held && !held.sticky) { aim(scene.flatAt(w.x, w.y)); drop(); } else if (!held && p?.who) { hear(p.who); if (game.s.moves < 9) nag = { who: p.who, till: t + 3.5 }; } };
  const lost = () => { press = null; if (held && !held.sticky && !held.keys) letGo(); };

  // ---- keys and pad share these
  const top = () => Math.min(FLOORS, floorsOpen(game.s.day));
  const go = (dx: number, dy: number) => { if (blocked()) return; const n = game.s.wait.length; if (!cursor.on) { cursor.on = true; if (!held) cursor = n ? { row: 0, col: 0, on: true } : { row: 1, col: 0, on: true }; } else { let { row, col } = cursor; if (dy) { const was = row; row = Math.max(n && !held ? 0 : 1, Math.min(top(), row + dy)); if (was > 0 && row === 0) col = Math.max(0, Math.min(n - 1, col)); if (row > 0) col = Math.min(COLS - 1, col); } if (dx) col = Math.max(0, Math.min((row === 0 ? n : COLS) - 1, col + dx)); cursor = { row, col, on: true }; if (!held) sfx('clack', 1, .07); } if (held) { held.keys = true; aim(cursorFlat()); } card88(); };
  const act = () => { if (blocked()) return; if (held) { if (cursor.on) aim(cursorFlat()); drop(); return; } if (!cursor.on) { go(0, 0); if (!game.s.wait.length) return; } const f = cursorFlat(), who = f >= 0 ? game.s.flats[f] : game.s.wait[cursor.col]; if (!who) { sfx('clack', 2, .1); return; } const p = f >= 0 ? { x: rectOf(f).x + 108, y: rectOf(f).y + 60 } : { x: scene.waiterX(cursor.col, game.s.wait.length), y: GROUND - 90 }; grab(who, p.x, p.y, { sticky: true, keys: true }); if (!held) return; if (f < 0) cursor = { row: 1, col: Math.min(COLS - 1, cursor.col), on: true }; aim(cursorFlat()); };
  const mute = () => { saved.snd = !saved.snd; wake(); if (band && ctx) band.out.gain.setTargetAtTime(saved.snd ? .8 : 0, ctx.currentTime, .03); side(); save(); };
  const skip = () => { if (phase === 'intro') enter(); else if (player.show) { game.settleIn(); flush(); } };
  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; wake(); const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, btn = document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLAnchorElement;
    if (phase === 'title') return; if (phase === 'intro' || player.show) { if (['Enter', ' ', 'Escape'].includes(k)) { e.preventDefault(); skip(); } return; }
    if (card) { if ((k === 'Escape' || k === 's' && card === 'shop' || k === 'b' && card === 'book') && card !== 'eve' && card !== 'tale') close(); return; } const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (dirs[k]) { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); go(...dirs[k]); } else if (k === ' ') { if (btn) return; e.preventDefault(); act(); } else if (k === 'Enter') { if (btn) return; e.preventDefault(); if (held) act(); else if (game.ready() || game.s.phase === 'free' || !game.s.trips) evening(); else act(); } else if (k === 'Escape' && held) letGo(); else if (k === 'e') { hear(lookAt()); } else if (k === 'm') mute(); else if (k === 'b') open(book); else if (k === 's' && game.s.favours) open(shop); else if ('123'.includes(k)) showHour(hour === +k - 1 ? -1 : +k - 1);
  };
  /** one of the three times of day, across the whole block, from what you know */
  const showHour = (h: number) => { if (h >= 0 && (blocked() || held)) return; if (h === hour) return; hour = h; chatter = []; emotes.clear(); if (h >= 0) { hush(); sfx('clack', h, .1); } side(); };
  /** the book and the shop open even while the band is playing, but not over a story */
  const open = (f: () => void) => { if (phase !== 'play' || player.show || night || blackAt >= 0) return; if (held) letGo(); f(); };
  const pad = () => { const g = [...(navigator.getGamepads?.() ?? [])].find(Boolean); if (!g) return; const b = g.buttons.map(q => q.pressed), hit = (i: number) => b[i] && !padWas[i], ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0; padWait -= 1; if (g.buttons.some(q => q.pressed)) wake(); const dx = b[15] || ax > .5 ? 1 : b[14] || ax < -.5 ? -1 : 0, dy = b[12] || ay < -.5 ? 1 : b[13] || ay > .5 ? -1 : 0;
    if (!dx && !dy) padWait = 0; else if (padWait <= 0) { go(dx, dy); padWait = 13; } if (hit(0)) { if (phase === 'title') $('go').click(); else if (phase === 'intro') enter(); else if (card) $('card').querySelector<HTMLButtonElement>('.main')?.click(); else act(); } if (hit(1)) { if (held) letGo(); else if (card && card !== 'eve') close(); } if (hit(2)) hear(lookAt()); if (hit(3)) open(book); if (hit(9)) evening(); padWas = b; };
  const click = (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return; wake(); if (e.detail) b.blur(); /* a mouse click must not leave Enter and Space stuck on that button */
    switch (b.id) { case 'b88-go': begin(!saved.s); return; case 'b88-new': another(); return; case 'b88-skip': skip(); return; case 'b88-snd': mute(); break; case 'b88-calm': saved.calm = !saved.calm; side(); save(); break; case 'b88-help': open(help); break; case 'b88-book': open(book); break; case 'b88-new2': if (!player.show && phase === 'play' && !night) { if (held) letGo(); askNew(); } break; case 'b88-shop': open(shop); break; case 'b88-eve': evening(); break; }
    if ('x' in b.dataset) close(); else if ('next' in b.dataset) { if (night) { if (turnAt) notYet.delete(night.turns[night.i].who); turnAt = 0; story1 = null; night.i++; story(); } } else if ('morning' in b.dataset) { game.morning(); flush(); } else if ('encore' in b.dataset) { close(); evening(); } else if ('deal' in b.dataset) another(); else if ('again' in b.dataset) restart(game.s.seed);
    else if (b.dataset.buy) { const no = game.grant(b.dataset.buy as Item); close(); if (no) toast('Not yet', no + '.', 'soft', 2.4); flush(); } else if (b.dataset.hour) { pinned = pinned === +b.dataset.hour ? -1 : +b.dataset.hour; showHour(pinned); } if (!card) b.blur();
  };
  let pinned = -1; const strip = $('times'), overHour = (e: PointerEvent) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-hour]'); if (b && e.pointerType !== 'touch') showHour(+b.dataset.hour!); }, offHour = () => { pinned = -1; showHour(-1); }; strip.addEventListener('pointerover', overHour); strip.addEventListener('pointerleave', offHour); strip.querySelectorAll<HTMLElement>('[data-hour]').forEach((b, h) => { b.innerHTML = timeSvg(h as Hour) + ['Morning', 'Afternoon', 'Night'][h]; b.style.background = HUE[h][0]; b.style.color = HUE[h][1]; });
  const size = () => { scene.resize(); root.style.setProperty('--col', `${scene.column}px`); }, hide = () => { if (document.hidden) { save(); void ctx?.suspend(); clockAt = clock(); } else if (ctx) { void ctx.resume().then(() => { off = clockAt - ctx!.currentTime; }); last = performance.now(); } }, resized = () => { size(); };

  let boomAt = -9; scene.onBoom = () => { if (t - boomAt > .9) { boomAt = t; sfx('boom', 0, .1); } }; $('go').textContent = saved.s ? `Carry on, day ${saved.s.day}` : 'Move in'; $('new').hidden = !saved.s && !saved.done;
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', lost); const menu = (e: Event) => e.preventDefault(); canvas.addEventListener('contextmenu', menu); root.addEventListener('click', click); window.addEventListener('keydown', key); window.addEventListener('resize', resized); document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', save);
  size(); retune(); side(); const live = () => { if (!dead) root.dataset.ready = 'true'; }; /* what today needs comes first: the sky and the building, and everybody who lives here. The rest arrive while the title is up, and their windows light one by one */
  const wants = () => { const s = saved.s ?? game.s, on = !!saved.s; return [...new Set(['sky-dawn', 'building-' + dealOf(s.seed).paint, ...(on ? s.flats.filter(w => w) as Who[] : []), ...s.wait])]; }; scene.art.load(['sky-night', 'building-' + dealOf(88).paint, ...wants()]).then(live, e => { console.error('Block 88 could not load its paintings', e); live(); }); $<HTMLButtonElement>('go').focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
  const api = {
    get game() { return game; }, get s() { return game.s; }, get phase() { return phase; }, get held() { return held?.who ?? null; }, get hover() { return hover; }, get listen() { return listen; }, get card() { return card; }, get unlit() { return [...unlit]; }, get audio() { return ctx?.state ?? 'none'; }, get muted() { return !saved.snd; }, get show() { return player.show ? player.pos(clock()) : -1; }, get song() { return player.song; }, get frames() { return scene.frames; }, get busy() { return blocked(); }, get playing() { return player.running; }, clockNow: () => clock(),
    get manual() { return manual; }, set manual(v: boolean) { clockAt = clock(); manual = v; if (!v && ctx) off = clockAt - ctx.currentTime; }, step(n = 1) { for (let i = 0; i < n; i++) tick(1 / TPS); draw(Math.min(.6, n / TPS)); },
    /** where on the page a flat or a waiting family is */
    flatXY(f: number) { const r = rectOf(f), p = scene.toScreen(r.x + 108, r.y + 72); return [p.x, p.y]; }, waitXY(w: Who) { const q = scene.toScreen(scene.waiterX(game.s.wait.indexOf(w), game.s.wait.length), GROUND - 45); return [q.x, q.y]; }, render, scene, get about() { return about; }, get said() { return say ? { who: say.who, text: say.text, card: !say.box } : null; }, tell, /** another block, for the tests */ put(s: State) { game = new Block(s); emotes.clear(); chatter = []; hush(); songKey = ''; retune(); side(); }, get caption() { return caption; }, get hour() { return hour; }, get guests() { return [...guests].map(([f, g]) => [f, g.who]); }, get asleep() { return [...naps.keys()]; }, get chatter() { return chatter.length; }, get night() { return night ? night.i : -1; }, start: restart,
  };
  (window as unknown as { __block88?: () => typeof api }).__block88 = () => api;
  return () => { dead = true; cancelAnimationFrame(raf); save(); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', lost); canvas.removeEventListener('contextmenu', menu); root.removeEventListener('click', click); window.removeEventListener('keydown', key); window.removeEventListener('resize', resized); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', save); scene.dispose(); void ctx?.close(); delete (window as unknown as { __block88?: unknown }).__block88; };
};
