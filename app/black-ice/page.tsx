'use client';
// Black Ice: the page. Keys and gamepad, the fixed 60 Hz loop, a bar above the lake with the goal, the hearts and the
// three stars as they stand (nothing lies over the ice but captions), the marker over whatever the goal is, an arrow to the
// Baron when he is off screen, the key cue over Dora's head, cards and the save. Rules in lib/black-ice-game.ts, drawing in lib/black-ice-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlackIce, NONE, SAVE_KEY, TPS, YACHT, cleanOf, freshSave, parseSave, starsOf, type Ev, type Input, type Save, type Say } from '@/lib/black-ice-game';
import { LAST, STAGES, covered } from '@/lib/black-ice-stages';
import { Bot } from '@/lib/black-ice-bot';
import type { BlackIceScene } from '@/lib/black-ice-scene';
import { BlackIceSound } from './sound';
import './black-ice.css';

type Screen = 'title' | 'card' | 'play' | 'pause' | 'ko' | 'win';
interface Hud { goal: string; done: number; of: number; unit: string; hearts: number; ice: number; par: number; clean: boolean; tea: boolean }
interface Pop { id: number; text: string; x: number; z: number; small: boolean; /** room to leave round the place, how much it matters, when it was put up, above (1) or below (-1) */ r: number; rank: number; at: number; up: number }
interface Cue { text: string; key?: string; down?: boolean }
const NAMES: Record<Say['who'], string> = { dora: 'Dora', enzo: 'Enzo', baron: 'Baron Barguzin', pup: 'Pup', deep: '' };
const MOVE: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
/** the painting behind a card: words on the calm ice at the left, the scene at the right */
const back = (n: string) => ({ backgroundImage: `linear-gradient(90deg,#02121af2 0,#02121ac7 30%,#02121a33 50%,#02121a00 62%),url(/black-ice/${n}.webp)`, ...(n === 'card5' ? { backgroundPosition: '0 50%' } : null) /* a narrow window crops the far side, never the room for the words */ });
const PAINTED = ['title', 'card1', 'card2', 'card3', 'card4', 'card5', 'card6', 'ko', 'finale', 'face-dora', 'face-enzo', 'face-baron', 'face-pup', 'face-deep'];
const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** the one cue over her head: what to press now. The first stage only, and only while it has not been done yet */
function cueOf(g: BlackIce): Cue | null {
  const d = g.dora; if (g.over || d.state === 'hop' || g.opts.stage !== 0 || g.closes > 1) return null;
  if (g.beat === 0 && g.beatT > 25) return Math.hypot(d.vx, d.vz) < 0.02 ? { text: 'to skate', key: '← ↑ ↓ →' } : null;
  if (!d.cutting && g.loose && g.openTries > 0 && !g.slabs.some((s) => s.phase === 'crack')) return { text: g.loose.end ? 'hold it, and go on from the ring' : 'hold it, back to the start of your line', key: 'SPACE' };
  if (g.ring && Math.hypot(d.x - g.ring.x, d.z - g.ring.z) < g.ring.r + 2.6) { if (!d.cutting) return { text: 'hold it, and skate', key: 'SPACE' }; if (g.strokeD < 3) return { text: 'keep holding', key: 'SPACE', down: true }; }
  if (d.cutting && g.stroke && g.strokeD > 5) { const a = g.stroke.from; if (a && Math.hypot(a.x - d.x, a.z - d.z) < 4.5) return { text: 'back to the start of the line' }; }
  return null;
}
const KO: Record<BlackIce['why'], [string, string]> = {
  hits: ['Out cold', 'Enzo has hot tea in the sled. You start again from here, with the ice as it was.'],
  tea: ['Not a glass left', 'The thieves got away with all of it. Sink one on its way home and its glass bobs back up. You start again from this raid.'],
  hut: ['There goes the hut', 'It is heavy, and you cut all the way round it. Enzo has fished it out. You start again from this raid.'],
};

export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<BlackIceScene | null>(null), sound = useRef<BlackIceSound | null>(null), game = useRef<BlackIce | null>(null), keys = useRef(new Set<string>()), bot = useRef<Bot | null>(null), manual = useRef(false), forced = useRef<Input | null>(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(''), [screen, setScreen] = useState<Screen>('title'), [stage, setStage] = useState(0), [save, setSave] = useState<Save>(freshSave), [hud, setHud] = useState<Hud | null>(null), [say, setSay] = useState<Say | null>(null), [pops, setPops] = useState<Pop[]>([]), [cue, setCue] = useState<Cue | null>(null);
  const scr = useRef<Screen>('title'), saveR = useRef<Save>(freshSave()), stageR = useRef(0), mark = useRef<HTMLDivElement>(null), standEl = useRef<HTMLElement>(null), cueEl = useRef<HTMLDivElement>(null), popEls = useRef(new Map<number, HTMLDivElement>()), popId = useRef(0), popList = useRef<Pop[]>([]), sayT = useRef(0), sayQ = useRef<Say[]>([]), sayBeat = useRef(0), openedAt = useRef(0), foe = useRef<HTMLDivElement>(null), foes = useRef<(HTMLDivElement | null)[]>([]), cueShown = useRef(new Map<string, number>()), told = useRef(new Map<string, number>());
  const go = useCallback((s: Screen) => { scr.current = s; openedAt.current = performance.now(); keys.current.clear(); setScreen(s); sound.current?.hush(s !== 'play', s !== 'play' && s !== 'win'); }, []);
  const write = useCallback((f: (s: Save) => void) => { const s = structuredClone(saveR.current); f(s); saveR.current = s; setSave(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window: play on without saving */ } }, []);
  const load = useCallback((n: number) => { const seed = Number(new URLSearchParams(window.location.search).get('seed')) || 7; stageR.current = n; setStage(n); game.current = new BlackIce({ stage: n, seed }); scene.current?.setGame(game.current); popList.current = []; setPops([]); sayQ.current = []; setSay(null); cueShown.current.clear(); told.current.clear(); }, []);
  const begin = useCallback((n: number) => { sound.current?.start(saveR.current.sound); load(n); go('card'); }, [go, load]);
  const retry = useCallback(() => { game.current!.retry(); scene.current!.reset(); go('play'); }, [go]);
  /** the button that is lit. A key held over from play must not press it; a click always counts */
  const confirm = useCallback((key = false) => {
    const s = scr.current; if (key && performance.now() - openedAt.current < 350) return; if (s === 'title') begin(saveR.current.best[LAST] ? 0 : saveR.current.stage); else if (s === 'card') go('play'); else if (s === 'pause') go('play'); else if (s === 'ko') retry(); else if (s === 'win') { if (stageR.current < LAST) begin(stageR.current + 1); else { load(0); go('title'); } }
  }, [begin, go, load, retry]);

  /** what the page itself does about an event: captions, words on the ice, cards */
  const hear = useCallback((evs: Ev[]) => {
    // words over the ice: one at a time. Of what happens at once the best is shown, and nothing lesser talks over it
    let best: { text: string; x: number; z: number; r: number; rank: number; small: boolean; few: number } | null = null; const pop = (text: string, x: number, z: number, small = false, rank = small ? 3 : 6, r = 1.3, n = 0) => { if (!best || rank > best.rank) best = { text, x, z, r, rank, small, few: n }; };
    // a remark that explains something is made a few times, not for ever
    const few = (n: number, text: string, x: number, z: number, r = 1.3) => { if ((told.current.get(text) ?? 0) < n) pop(text, x, z, true, 1, r, n); };
    const show = () => { if (!best) return; const b = best, now = performance.now(), on = popList.current[0]; if (on && now - on.at < 1150 && (on.rank > b.rank || on.text === b.text)) return; if (b.few) told.current.set(b.text, (told.current.get(b.text) ?? 0) + 1); const p: Pop = { id: ++popId.current, text: b.text, x: b.x, z: b.z, r: b.r, rank: b.rank, at: now, small: b.small, up: 0 }; popList.current = [p]; setPops([p]); window.setTimeout(() => { if (popList.current[0]?.id !== p.id) return; popList.current = []; popEls.current.clear(); setPops([]); }, 1300); };
    const g = game.current!; for (const e of evs) {
      if (e.k === 'say') { sayQ.current = [e.say]; sayT.current = Math.min(sayT.current, 0.7); } else if (e.k === 'drop') { if (e.big) pop(e.n > 1 ? g.drills.filter((q) => q.kind === 'polish' && q.state === 'sunk' && q.t < 90).length > 1 ? 'BOTH the big ones!' : 'The big one, and company!' : 'Down goes the big one!', e.x, e.z, false, 9, 2.2); else if (e.n > 1) pop(['', '', 'Two in one!', 'Three in one!', 'Four in one!', 'FIVE in one!'][Math.min(5, e.n)], e.x, e.z, false, 6 + Math.min(5, e.n) / 10, 1.8); else few(3, 'Down it goes', e.x, e.z); }
      else if (e.k === 'big') few(3, 'Too big to come loose: cut a smaller piece', e.x, e.z); else if (e.k === 'float' && !g.goal.text.startsWith('It has')) { if (!g.yacht) few(2, 'It floats', e.x, e.z); } else if (e.k === 'balk') few(3, 'Too small for it!', e.x, e.z); else if (e.k === 'close') few(3, 'Joined!', e.x, e.z); /* an end that only meets an edge gets no words, just its small mark; but why a line stops is said */ else if (e.k === 'rim') { if (!evs.some((q) => q.k === 'close') && (e.floe || e.shore)) few(2, e.floe ? 'The line stops at loose ice' : 'The line ends at the snow', e.x, e.z); } else if (e.k === 'rub') few(3, 'Line gone', e.x, e.z); else if (e.k === 'hurt' && g.drills.some((q) => q.kind === 'polish' && Math.hypot(q.x - e.x, q.z - e.z) < 2.4)) pop('Mind the brushes!', e.x, e.z - 1.4, true); else if (e.k === 'theft') { const q = g.drills.find((k) => k.id === e.id); pop('It has a glass!', q?.x ?? g.hut!.x, (q?.z ?? g.hut!.z) + 1.6, true); } else if (e.k === 'back') pop('Glass saved!', e.x, e.z, true); else if (e.k === 'tea') pop('Hot tea: one heart back!', e.x, e.z - 0.6, true, 7);
      else if (e.k === 'horn') few(2, 'His lane follows you until it turns white', g.dora.x, g.dora.z, 2.4);
      else if (e.k === 'lock') pop(covered(g) ? 'Stay there!' : 'Jump aside!', g.dora.x, g.dora.z, true, 10, 2.4); else if (e.k === 'dunk') pop(e.left ? 'SPLASH' : 'Down with all hands', g.yacht!.x, g.yacht!.z, false, 9, 2.4); else if (e.k === 'crunch' && g.yacht?.state === 'stuck') { popList.current = []; pop('Stuck!', e.x, e.z, false, 8, 2); }
      else if (e.k === 'win') { const n = stageR.current, st = starsOf(g), ice = g.iceLeft(), ticks = g.stats.ticks; if (n <= LAST) write((s) => { const b = s.best[n]; s.best[n] = { stars: Math.max(st, b?.stars ?? 0), ice: Math.max(ice, b?.ice ?? 0), ticks: b ? Math.min(ticks, b.ticks) : ticks }; s.stage = Math.max(s.stage, Math.min(LAST, n + 1)); }); }
    } show();
  }, [write]);

  useEffect(() => {
    for (const n of PAINTED) { const i = new Image(); i.src = `/black-ice/${n}.webp`; }
    let alive = true, raf = 0, last = 0, acc = 0, hudKey = '', cueKey = ''; const s0 = parseSave((() => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } })()), q = new URLSearchParams(window.location.search); saveR.current = s0; setSave(s0); sound.current = new BlackIceSound(); const first = q.has('lab') ? LAST + 1 : Math.min(LAST, Math.max(0, (Number(q.get('stage')) || 1) - 1)); load(first);
    const read = (): Input => {
      if (forced.current) return forced.current; if (bot.current) return bot.current.step(game.current!); let x = 0, z = 0; for (const k of keys.current) { const m = MOVE[k]; if (m) { x += m[0]; z += m[1]; } } let cut = keys.current.has('Space');
      const pad = navigator.getGamepads?.().find((p) => p); if (pad) { const [ax, az] = pad.axes; if (Math.hypot(ax, az) > 0.25) { x = ax; z = az; } if (pad.buttons[14]?.pressed) x = -1; if (pad.buttons[15]?.pressed) x = 1; if (pad.buttons[12]?.pressed) z = -1; if (pad.buttons[13]?.pressed) z = 1; cut ||= pad.buttons[0]?.pressed || pad.buttons[7]?.pressed; } return { x: Math.sign(x) * Math.min(1, Math.abs(x)), z: Math.sign(z) * Math.min(1, Math.abs(z)), cut };
    };
    const tick = (inp: Input) => { const g = game.current!, ev = g.step(inp); scene.current?.on(ev); sound.current?.play(ev, g); hear(ev); if (g.over === 'win' && g.overT === 110) go('win'); if (g.over === 'ko' && g.overT === 70) go('ko'); };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016), g = game.current, sc = scene.current; last = now; if (!g || !sc) return; const playing = scr.current === 'play';
      if (playing && !manual.current) { acc += dt * TPS; while (acc >= 1 && scr.current === 'play') { acc -= 1; tick(read()); } } else if (scr.current === 'title' && !manual.current) { g.dora.vx = g.dora.vz = 0; }
      sc.calm = saveR.current.calm; sc.title = scr.current === 'title'; sc.render(dt, playing && !manual.current ? acc : 1); if (playing) sound.current?.frame(g);
      sayT.current -= dt; if (sayT.current <= 0) { const n = sayQ.current.shift(); if (n) { sayBeat.current = g.beat; setSay(n); sayT.current = Math.max(1.6 + n.text.length * 0.052, (sound.current?.speak(n.text) ?? 0) + 0.2); } else if (sayT.current > -1) { setSay(null); sayT.current = -2; } }
      // what somebody said about the last step is not left standing over the next one
      if (g.beat !== sayBeat.current && sayT.current > 1.1) { sayBeat.current = g.beat; sayT.current = 1.1; }
      const h: Hud = { goal: g.goal.text, done: g.goal.done, of: g.goal.of, unit: g.goal.unit, hearts: g.dora.hearts, ice: Math.floor(g.iceLeft() * 100 + 0.001), par: Math.round(g.stage.par * 100), clean: cleanOf(g), tea: !!g.hut }, k = JSON.stringify(h); if (k !== hudKey) { hudKey = k; setHud(h); } let c = scr.current === 'play' ? cueOf(g) : null; { // each cue is up for four seconds, and comes back only if she is still stuck six seconds later
        const t = c?.text ?? '', seen = cueShown.current; if (t) { const v = (seen.get(t) ?? 0) + dt; seen.set(t, v > 10 && !g.closes ? 0 : v); if (v > 4) c = null; } } const ck = JSON.stringify(c); if (ck !== cueKey) { cueKey = ck; setCue(c); }
      const W = canvas.current!.clientWidth, H = canvas.current!.clientHeight, place = (el: HTMLElement | null | undefined, x: number, y: number) => { if (el) { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.visibility = 'visible'; } };
      { // over her head, or under her feet when what she is after is just behind that
        const d = g.dora, low = g.goal.kind !== 'none' && g.goal.z < d.z - 0.3 && g.goal.z > d.z - 6 && Math.abs(g.goal.x - d.x) < 3.5, p = low ? sc.project(d.x, 0, d.z + 1.0) : sc.project(d.x, 2.75, d.z); cueEl.current?.classList.toggle('low', low); place(cueEl.current, p.x * W, p.y * H); } { const p = popList.current[0], el = p && popEls.current.get(p.id); if (p && el) { // above the catch, or below it where there is no room or Dora is in the way; the side is chosen once
          const half = el.offsetWidth * 0.59 + 16 /* it swells as it comes up */, at = (up: number) => { const u = sc.project(p.x, up > 0 ? 0.6 : 0, p.z - up * p.r); return { x: Math.min(W - half, Math.max(half, u.x * W)), y: u.y * H + (up > 0 ? -34 : 40) }; }, d = sc.project(g.dora.x, 1.1, g.dora.z), clash = (q: { x: number; y: number }) => q.y < 60 || q.y > H - 40 || (Math.abs(q.x - d.x * W) < half + 40 && Math.abs(q.y - d.y * H) < 105); if (!p.up) p.up = clash(at(1)) && !clash(at(-1)) ? -1 : 1; const q = at(p.up); place(el, q.x, Math.min(H - 40, Math.max(56, q.y))); } }
      const m = mark.current; if (m) { const on = scr.current === 'play' && g.goal.kind !== 'none'; m.style.display = on ? '' : 'none'; if (standEl.current) standEl.current.style.display = g.ring?.stand ? '' : 'none'; if (on) { const p = sc.project(g.goal.x, g.goal.kind === 'pup' ? 0.4 : 2.1, g.goal.z), b = Math.sin(now / 160) * 5; if (p.on) { place(m, p.x * W, p.y * H - 26 + b); (m.firstElementChild as SVGElement).style.transform = ''; } else { const a = Math.atan2(p.y - 0.5, p.x - 0.5), r = Math.min(0.455 / Math.max(1e-3, Math.abs(Math.cos(a))), 0.4 / Math.max(1e-3, Math.abs(Math.sin(a)))); place(m, (0.5 + Math.cos(a) * r) * W, Math.min(H - 72, (0.5 + Math.sin(a) * r) * H)); (m.firstElementChild as SVGElement).style.transform = `rotate(${a - Math.PI / 2}rad)`; } } }
      { // iron that is off the picture: a small arrow at the edge for each, the nearest three
        const out = scr.current === 'play' ? g.drills.filter((q) => (q.state === 'chase' || q.state === 'enter' || q.state === 'wind' || q.state === 'flee') && !sc.project(q.x, 0.5, q.z).on).sort((p, q) => Math.hypot(p.x - g.dora.x, p.z - g.dora.z) - Math.hypot(q.x - g.dora.x, q.z - g.dora.z)) : [];
        foes.current.forEach((el, k) => { if (!el) return; const q = out[k]; el.style.display = q ? '' : 'none'; if (!q) return; const p = sc.project(q.x, 0.5, q.z), a = Math.atan2(p.y - 0.5, p.x - 0.5), r = Math.min(0.475 / Math.max(1e-3, Math.abs(Math.cos(a))), 0.455 / Math.max(1e-3, Math.abs(Math.sin(a)))); place(el, (0.5 + Math.cos(a) * r) * W, Math.min(H - 66, (0.5 + Math.sin(a) * r) * H)); el.className = `bi-off ${q.kind}`; (el.firstElementChild as SVGElement).style.transform = `rotate(${a}rad)`; }); }
      const f = foe.current; if (f) { // the Baron, when he is off screen: which side, and whether he has made up his mind
        const y = g.yacht, p = y && scr.current === 'play' && (y.state === 'haul' || y.state === 'turn' || y.state === 'aim' || y.state === 'charge') ? sc.project(y.x, 0.8, y.z) : null, off = !!p && !p.on; f.style.display = off ? '' : 'none'; if (p && off) { const a = Math.atan2(p.y - 0.5, p.x - 0.5), r = Math.min(0.44 / Math.max(1e-3, Math.abs(Math.cos(a))), 0.41 / Math.max(1e-3, Math.abs(Math.sin(a)))); place(f, (0.5 + Math.cos(a) * r) * W, Math.min(H - 84, (0.5 + Math.sin(a) * r) * H)); (f.lastElementChild as HTMLElement).style.transform = `rotate(${a}rad)`; f.classList.toggle('lock', y!.state === 'charge' || (y!.state === 'aim' && y!.t >= YACHT.aim - YACHT.lock)); f.classList.toggle('aim', y!.state === 'aim'); } }
    };
    void import('@/lib/black-ice-scene').then((m) => m.BlackIceScene.create(canvas.current!)).then((sc) => { if (!alive) { sc.dispose(); return; } scene.current = sc; sc.setGame(game.current!); setReady(true); if (q.has('lab') || q.has('stage')) { go('play'); } raf = requestAnimationFrame(frame); }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    const down = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code in MOVE || e.code === 'Space') e.preventDefault(); if (e.repeat) return; const s = scr.current; if (e.code === 'KeyM') { const v = !saveR.current.sound; write((o) => { o.sound = v; }); sound.current?.setOn(v); return; }
      if (s === 'play') { sound.current?.start(saveR.current.sound); if (e.code === 'Escape' || e.code === 'KeyP') { go('pause'); return; } keys.current.add(e.code); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); confirm(true); } else if (e.code === 'Escape' && s === 'pause') go('play'); else if (e.code === 'KeyR' && s === 'pause') begin(stageR.current); };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); }, blur = () => { keys.current.clear(); if (scr.current === 'play' && !manual.current && !bot.current) go('pause'); }, size = () => scene.current?.resize(); window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); window.addEventListener('resize', size);
    (window as unknown as { __blackice: unknown }).__blackice = () => ({ get g() { return game.current; }, get sc() { return scene.current; }, get sound() { return sound.current; }, get screen() { return scr.current; }, get manual() { return manual.current; }, set manual(v: boolean) { manual.current = v; }, step: (n = 1, inp?: Partial<Input>) => { for (let k = 0; k < n; k++) tick(inp ? { ...NONE, ...inp } : bot.current ? bot.current.step(game.current!) : NONE); }, play: (n: number) => { load(n); go('play'); }, bot: (on: boolean, skill = 0) => { bot.current = on ? new Bot(skill, 3) : null; } });
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); window.removeEventListener('resize', size); sound.current?.stop(); scene.current?.dispose(); scene.current = null; };
  }, [begin, confirm, go, hear, load, write]);

  const g = game.current, S = STAGES[stage], stars = g ? starsOf(g) : 0, star = (n: number) => <>{'★'.repeat(n)}<i>{'★'.repeat(3 - n)}</i></>, done = !!save.best[LAST], total = Object.values(save.best).reduce((a, b) => a + b.stars, 0);
  return (
    <main className="bi" data-ready={ready} data-screen={screen}>
      <div className="bi-bar">{ready && screen !== 'title' && screen !== 'card' && hud && (<>
        <div className="bi-hearts" aria-label={`${hud.hearts} hearts`}>{[0, 1, 2].map((k) => <i key={k} className={`bi-heart${k < hud.hearts ? '' : ' off'}`} />)}</div>
        <div className="bi-goal" key={hud.goal} data-goal><span>{hud.goal}</span>{hud.of > 0 && <b>{hud.done} of {hud.of} {hud.unit}</b>}</div>
        <div className="bi-aims" aria-label="Stars"><span className={hud.clean ? 'on' : ''}><i>★</i>{hud.tea ? (hud.clean ? 'All the tea' : 'Tea lost') : hud.clean ? 'No hits' : 'Hit'}</span><span className={hud.ice >= hud.par ? 'on' : ''}><i>★</i>Ice {hud.ice}%<small>keep {hud.par}%</small></span></div>
      </>)}</div>
      <div className="bi-field">
        <canvas ref={canvas} tabIndex={-1} aria-label="The lake" />
        <div ref={mark} className="bi-mark" style={{ display: 'none' }}><svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 36 L6 14 Q20 20 34 14 Z" fill="#ffcf6a" stroke="#3b2700" strokeWidth="2.500" strokeLinejoin="round" /></svg><b ref={standEl}>Stand here</b></div>
        <div ref={foe} className="bi-foe" style={{ display: 'none' }}><b>Baron</b><svg width="34" height="34" viewBox="-17 -17 34 34"><path d="M15 0 L-7 -12 Q-2 0 -7 12 Z" fill="#fff" stroke="#4a0610" strokeWidth="2" strokeLinejoin="round" /></svg></div>
        {[0, 1, 2].map((k) => <div key={k} ref={(el) => { foes.current[k] = el; }} className="bi-off" style={{ display: 'none' }}><svg width="38" height="38" viewBox="-19 -19 38 38"><path d="M16 0 L-9 -13 Q-3 0 -9 13 Z" strokeWidth="3" strokeLinejoin="round" /></svg></div>)}
        <div ref={cueEl} className="bi-cue">{cue && <div>{cue.key && <span className={`bi-key${cue.down ? ' down' : ''}`}>{cue.key}</span>}{cue.text}</div>}</div>
        {pops.map((p) => <div key={p.id} className={`bi-pop${p.small ? ' small' : ''}`} ref={(el) => { if (el) popEls.current.set(p.id, el); }}><div>{p.text}</div></div>)}
      </div>
      <div className="bi-say">{say && screen === 'play' && <span key={say.who}>{/* eslint-disable-next-line @next/next/no-img-element */}<img className={say.who} src={`/black-ice/face-${say.who}.webp`} alt="" />{NAMES[say.who] && <b className={say.who}>{NAMES[say.who]}</b>}{say.text}</span>}</div>
      {!ready && <div className="bi-load">{failed ? `The lake would not load: ${failed}` : 'The lake is freezing over...'}</div>}

      {ready && screen === 'title' && (
        <div className="bi-veil bi-art bi-title" style={back('title')}><div className="bi-card">
          <h1>Black Ice</h1><p>{done ? <>The lake is quiet, and the old one is asleep.<br />{total} of {(LAST + 1) * 3} stars.</> : <>A metre of ice, a mile of black water.<br />Cut it free, and iron goes to the bottom.</>}</p>
          <div className="bi-row"><button className="bi-btn" onClick={() => confirm()}>{done ? 'Play again from the start' : save.stage ? `Go on: ${STAGES[save.stage].name}` : 'Start'}</button><a className="bi-btn alt" href="/">← Arcade</a></div>
          {save.stage > 0 && <div className="bi-stages">{STAGES.slice(0, LAST + 1).map((s, k) => <button key={s.name} disabled={k > save.stage} onClick={() => begin(k)}><span>{k + 1}. {s.name}</span><span className="st">{'★'.repeat(save.best[k]?.stars ?? 0)}</span></button>)}</div>}
          <div className="bi-keys"><span><span className="bi-key">← ↑ ↓ →</span> skate</span><span><span className="bi-key">SPACE</span> hold to cut</span></div>
        </div></div>
      )}
      {screen === 'card' && <div className="bi-veil bi-art" style={back(`card${stage + 1}`)}><div className="bi-card"><h2>{stage + 1}. {S.name}</h2><div className="sub">{S.sub}</div>{S.card.map((l) => <p key={l}>{l}</p>)}{stage === 0 && <div className="bi-keys"><span><span className="bi-key">← ↑ ↓ →</span> skate</span><span><span className="bi-key">SPACE</span> hold to cut</span></div>}<div className="bi-row"><button className="bi-btn" onClick={() => confirm()}>Onto the ice</button></div></div></div>}
      {screen === 'pause' && <div className="bi-veil"><div className="bi-card"><h2>Paused</h2><p>{hud?.goal}</p><div className="bi-row"><button className="bi-btn" onClick={() => go('play')}>Go on</button><button className="bi-btn alt" onClick={() => begin(stage)}>Start the stage again</button><button className="bi-btn alt" onClick={() => { load(0); go('title'); }}>Leave the lake</button></div>
        <div className="bi-row"><button className="bi-btn alt" onClick={() => { const v = !save.sound; write((s) => { s.sound = v; }); sound.current?.setOn(v); }}>Sound: {save.sound ? 'on' : 'off'}</button><button className="bi-btn alt" onClick={() => write((s) => { s.calm = !s.calm; })}>Screen shake: {save.calm ? 'off' : 'on'}</button></div></div></div>}
      {screen === 'ko' && g && <div className="bi-veil bi-art" style={back('ko')}><div className="bi-card"><h2>{KO[g.why][0]}</h2><p>{KO[g.why][1]}</p><div className="bi-row"><button className="bi-btn" onClick={() => confirm()}>Try again</button></div></div></div>}
      {screen === 'win' && g && <div className="bi-veil bi-art" style={back(stage === LAST ? 'finale' : `card${stage + 1}`)}><div className="bi-card"><h2>{S.name}</h2><div className="bi-stars">{star(stars)}</div><div className="bi-list">
        <i className="on">★</i><span>Cleared</span><b>{time(g.stats.ticks / TPS)}</b>
        <i className={cleanOf(g) ? 'on' : ''}>★</i><span>{g.hut ? 'Every glass of tea kept' : 'Never hit'}</span><b className={cleanOf(g) ? '' : 'no'}>{cleanOf(g) ? 'yes' : g.stats.retries ? 'tried again' : g.hut ? `${g.hut.glasses} of ${g.hut.of}` : `hit ${g.stats.hits} time${g.stats.hits > 1 ? 's' : ''}`}</b>
        <i className={g.iceLeft() >= S.par ? 'on' : ''}>★</i><span>Ice left, {Math.round(S.par * 100)}% or more</span><b className={g.iceLeft() < S.par ? 'no' : ''}>{Math.floor(g.iceLeft() * 100 + 0.001)}%</b></div>
        <div className="bi-row"><button className="bi-btn" onClick={() => confirm()}>{stage < LAST ? `Next: ${STAGES[stage + 1].name}` : 'Back to the shore'}</button><button className="bi-btn alt" onClick={() => begin(stage)}>Again</button></div></div></div>}
    </main>
  );
}
