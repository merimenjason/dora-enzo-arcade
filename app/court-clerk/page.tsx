'use client';
// Court Clerk (game 133): the page. A fixed first-person view from behind the clerk's desk in the Second Court:
// the painted sprites (public/court-clerk/, frames in lib/court-clerk-atlas.ts) are laid out on a 1536×1024 stage
// that scales to the window, and every action plays its own painted pose. The rules live in lib/court-clerk-game.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  DAYS, GATES, SAVE_KEY, SOULS, WITNESS_NAMES, MAX_FROWN, openGates, casesFor, current, startDay, ask, sendEnzo, pick, stamp, next,
  canAsk, canSendEnzo, showsExcuse, parseSave, freshSave, finishDay, dayOpen, starEarned, excuseLine, witnessLine, scrollLine,
  type Clerk, type Pic, type Save, type Who,
} from '@/lib/court-clerk-game';
import { ATLAS } from '@/lib/court-clerk-atlas';
import { ClerkSound } from './sound';
import './court-clerk.css';

const SW = 1536, SH = 1024;
type Screen = 'title' | 'book' | 'intro' | 'court' | 'done' | 'ending';
type Panel = '' | 'pause' | 'settings' | 'reset';
type Fx = { kind: 'case' | 'ask' | 'enzo' | 'pick' | 'stamp'; at: number; i?: number; gate?: number; ok?: boolean };

const PICS: Record<Pic, [string, number]> = {
  tray: ['pictoA', 0], queue: ['pictoA', 1], chope: ['pictoA', 2], litter: ['pictoA', 3], durian: ['pictoA', 4], wheel: ['pictoA', 5], phone: ['pictoA', 6], samples: ['pictoA', 7], fib: ['pictoA', 8], rude: ['pictoA', 9],
  ring: ['pictoA', 10], clatter: ['pictoA', 11], yell: ['pictoA', 12], stink: ['pictoA', 13], blot: ['pictoA', 14],
  pigeon: ['pictoB', 0], wind: ['pictoB', 1], monkey: ['pictoB', 2], king: ['pictoB', 3], hawker: ['pictoB', 4], mrt: ['pictoB', 5], bus: ['pictoB', 6], market: ['pictoB', 7], toast: ['pictoB', 8], cat: ['pictoB', 9], auntie: ['pictoB', 10], clock: ['pictoB', 11], tick: ['pictoB', 12], ask: ['pictoB', 13], ear: ['pictoB', 14],
};
const PIC_NAME: Partial<Record<Pic, string>> = { tray: 'tray left on a table', queue: 'cutting a queue', chope: 'tissue packet on a seat', litter: 'dropped wrapper', durian: 'durian on the MRT', wheel: 'did nothing', phone: 'loud phone on the bus', samples: 'every free sample', fib: 'crossed fingers', rude: 'angry words', ring: 'a ringtone', clatter: 'clattering tray', yell: 'shouting', stink: 'a stink', blot: 'ink blot', pigeon: 'a pigeon', wind: 'the wind', monkey: 'a monkey', king: 'the King', hawker: 'hawker centre', mrt: 'MRT', bus: 'bus', market: 'supermarket', toast: 'kaya toast', ear: 'heard it' };
const WIT: Record<Who, [string, number]> = { cat: ['witA', 0], hawker: ['witA', 2], cleaner: ['witA', 4], pigeon: ['witA', 6], driver: ['witB', 0], schoolboy: ['witB', 2], guard: ['witB', 4], lion: ['witB', 6] };
const WIT_X = [330, 1090, 500];
// the guards stand behind the witness statues; a witness's bubble moves sideways (toward the middle) until it clears
// both guards' widest frames (open-gate poses included) by BUBBLE_GAP stage pixels
const GUARD_H = 400, BUBBLE_H = 150, BUBBLE_GAP = 12;
const GUARDS: [string, number][] = [['ox', 330], ['horse', 1180]];
const bubbleDX = (x: number) => {
  const bw = (ATLAS.ui.f[5][2] * BUBBLE_H) / ATLAS.ui.ref;
  const boxes = GUARDS.map(([sh, gx]) => { const a = ATLAS[sh], hw = (Math.max(...a.f.map((f) => f[2])) * GUARD_H) / a.ref / 2; return [gx - hw - BUBBLE_GAP, gx + hw + BUBBLE_GAP]; });
  const clear = (c: number) => c - bw / 2 >= 0 && c + bw / 2 <= SW && boxes.every(([l, r]) => c + bw / 2 <= l || c - bw / 2 >= r);
  const cands = [x, ...boxes.flatMap(([l, r]) => [l - bw / 2, r + bw / 2])].filter(clear);
  cands.sort((a, b) => Math.abs(a - x) - Math.abs(b - x) || Math.abs(a - SW / 2) - Math.abs(b - SW / 2));
  return Math.round((cands[0] ?? x) - x);
};
const BUBBLE_DX = WIT_X.map(bubbleDX);
/** the ten stamp boxes painted in book.webp, day 1 to 10 ([left, top, right, bottom] in stage pixels, measured from the painting) */
const BOOK_BOXES: [number, number, number, number][] = [
  [284, 154, 455, 322], [506, 154, 678, 322], [284, 357, 455, 527], [506, 357, 678, 527], [385, 563, 567, 736],
  [818, 154, 986, 322], [1037, 154, 1207, 322], [818, 357, 986, 527], [1037, 357, 1207, 527], [921, 563, 1102, 736],
];
/** the painted book with an imprint in the box of every day done and a star where one was earned; `fresh` thumps in */
const BookStamps = ({ save, fresh }: { save: Save; fresh?: number }) => (
  <div className="cc-bookstamps" aria-hidden="true">
    {BOOK_BOXES.map(([l, t, r, b], i) => {
      const d = i + 1, done = save.done.includes(d), star = save.stars.includes(d);
      return (
        <span key={d} className="cc-bookbox" data-day={d} data-done={done} data-star={star} style={{ left: l, top: t, width: r - l, height: b - t }}>
          {done && <Spr sheet="ui" i={2} h={138} className={'cc-book-imprint' + (d === fresh ? ' cc-thump' : '')} />}
          {star && <Spr sheet="ui" i={3} h={66} className={'cc-book-star' + (d === fresh ? ' cc-thump' : '')} />}
        </span>
      );
    })}
  </div>
);
const gateSprite = (g: number, open: boolean): [string, number] => (g <= 5 ? ['gatesA', g - 1 + (open ? 5 : 0)] : ['gatesB', g - 6 + (open ? 5 : 0)]);
/** each court's sentence scene, painted empty (vigC, vigD) so the sentenced soul can stand in it */
const scene = (g: number): [string, number] => (g <= 6 ? ['vigC', g - 1] : ['vigD', g - 7]);
/** where the soul stands in each court's scene: [centre x, feet y] as fractions of the panel, and its height in pixels */
const SPOT: Record<number, [number, number, number]> = {
  1: [.28, .93, 170], 2: [.3, .93, 170], 3: [.3, .93, 170], 4: [.34, .93, 170], 5: [.22, .93, 170],
  6: [.47, .45, 100], 7: [.3, .93, 170], 8: [.3, .93, 170], 9: [.3, .93, 170], 10: [.3, .93, 170],
};
const VIG_H = 250;
/** the sentence picture: the court's scene with the sentenced soul, relieved, standing in it */
const SentencePic = ({ gate, soul }: { gate: number; soul: string }) => {
  const [sh, fi] = scene(gate), so = SOULS[soul], [x, y, h] = SPOT[gate], f = ATLAS[sh].f[fi], w = (f[2] * VIG_H) / ATLAS[sh].ref;
  return (
    <span className="cc-vigbox" style={{ width: Math.round(w), height: VIG_H }} role="img" aria-label={`${so.name} serving the sentence`}>
      <Spr sheet={sh} i={fi} h={VIG_H} className="cc-vig" />
      <span className="cc-vig-spot" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}><Spr sheet={so.sheet} i={so.row * 3 + 1} h={h} className="cc-vig-soul" /></span>
    </span>
  );
};
const ASSETS = [...Object.keys(ATLAS).map((k) => `/court-clerk/${k}.webp`), '/court-clerk/bg.webp', '/court-clerk/title.webp', '/court-clerk/ending.webp', '/court-clerk/book.webp'];

/** one painted frame, drawn so the sheet's tallest frame is h pixels tall (all frames of a sheet share one scale) */
function Spr({ sheet, i, h, className, style, title }: { sheet: string; i: number; h: number; className?: string; style?: React.CSSProperties; title?: string }) {
  const a = ATLAS[sheet];
  if (!a || !a.f[i]) return <span className={'cc-spr cc-missing ' + (className ?? '')} style={{ width: h * .6, height: h, ...style }} />;
  const f = a.f[i], s = h / a.ref;
  return <span aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} aria-label={title} data-sheet={sheet} data-frame={i} className={'cc-spr ' + (className ?? '')} style={{ width: Math.round(f[2] * s), height: Math.round(f[3] * s), backgroundImage: `url(/court-clerk/${sheet}.webp)`, backgroundSize: `${a.w * s}px ${a.h * s}px`, backgroundPosition: `${-f[0] * s}px ${-f[1] * s}px`, ...style }} />;
}
const PicTile = ({ p, h = 86 }: { p: Pic; h?: number }) => <Spr sheet={PICS[p][0]} i={PICS[p][1]} h={h} title={PIC_NAME[p] ?? p} className="cc-pic" />;
/** a sprite stood on the stage floor: centred on x, feet at y (stage pixels) */
const At = ({ x, y, z = 1, children, className, onClick, label }: { x: number; y: number; z?: number; children: React.ReactNode; className?: string; onClick?: () => void; label?: string }) => (
  onClick
    ? <button type="button" aria-label={label} className={'cc-at cc-click ' + (className ?? '')} style={{ left: x, top: y, zIndex: z }} onClick={onClick}>{children}</button>
    : <div className={'cc-at ' + (className ?? '')} style={{ left: x, top: y, zIndex: z }}>{children}</div>
);

export default function CourtClerkPage() {
  const sRef = useRef<Clerk | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const sndRef = useRef<ClerkSound | null>(null);
  const fxRef = useRef<Fx[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [screen, setScreenState] = useState<Screen>('title');
  const [panel, setPanelState] = useState<Panel>('');
  const [ver, setVer] = useState(0);
  const [now, setNow] = useState(0);
  const [scale, setScale] = useState(1);
  const [save, setSaveState] = useState<Save>(freshSave());
  const screenRef = useRef<Screen>('title'), panelRef = useRef<Panel>('');
  const bump = useCallback(() => setVer((v) => v + 1), []);
  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s); }, []);
  const setPanel = useCallback((p: Panel) => { panelRef.current = p; setPanelState(p); }, []);
  const setSave = useCallback((sv: Save) => { saveRef.current = sv; setSaveState(sv); try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch { /* private mode */ } }, []);
  const fx = (kind: Fx['kind'], o: Partial<Fx> = {}) => { fxRef.current = [...fxRef.current.filter((f) => f.kind !== kind), { kind, at: performance.now(), ...o }]; };
  const since = (kind: Fx['kind']) => { const f = fxRef.current.find((e) => e.kind === kind); return f ? now - f.at : Infinity; };
  const fxOf = (kind: Fx['kind']) => fxRef.current.find((e) => e.kind === kind);
  const snd = (n: Parameters<ClerkSound['play']>[0]) => sndRef.current?.play(n);

  // load: save, art, the clock, the stage size
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const sv = parseSave(raw); saveRef.current = sv; setSaveState(sv);
    sndRef.current = new ClerkSound(() => saveRef.current.sound);
    let left = ASSETS.length, alive = true;
    const done = () => { if (--left <= 0 && alive) setReady(true); };
    for (const u of ASSETS) { const im = new Image(); im.onload = done; im.onerror = done; im.src = u; }
    const t = setInterval(() => setNow(performance.now()), 90);
    const fit = () => { const w = wrapRef.current?.clientWidth ?? SW; setScale(Math.min(w / SW, (window.innerHeight - 70) / SH)); };
    fit(); window.addEventListener('resize', fit);
    return () => { alive = false; clearInterval(t); window.removeEventListener('resize', fit); };
  }, []);

  const s = sRef.current;
  const c = s && (screen === 'court' || screen === 'intro') ? current(s) : null;
  const stampFx = fxOf('stamp');
  const busy = !!stampFx && now - stampFx.at < 950;
  const verdictShown = !!s && (s.phase === 'right' || s.phase === 'wrong' || s.phase === 'adjourned') && !busy;
  const enzoT = since('enzo');
  const scrollShown = !!s?.scroll && enzoT > 2600;

  // ---------------------------------------------------------------- actions
  const beginDay = useCallback((d: number) => { sRef.current = startDay(d); fxRef.current = []; setPanel(''); setScreen('intro'); sndRef.current?.play('day'); bump(); }, [bump, setPanel, setScreen]);
  const openCourt = useCallback(() => { setScreen('court'); fx('case'); bump(); }, [bump, setScreen]); // eslint-disable-line react-hooks/exhaustive-deps
  const doAsk = (i: number) => { const st = sRef.current; if (!st || busy || verdictShown) return; if (ask(st, i)) { fx('ask', { i }); snd('ask'); bump(); } };
  const doEnzo = () => { const st = sRef.current; if (!st || busy || verdictShown || st.scroll) return; if (sendEnzo(st)) { fx('enzo'); snd('enzo'); bump(); } };
  const doPick = (g: number) => { const st = sRef.current; if (!st || busy || verdictShown) return; if (pick(st, g)) { fx('pick', { gate: g }); snd('pick'); bump(); } };
  const doStamp = () => {
    const st = sRef.current; if (!st || busy || verdictShown || st.pick == null) return;
    const g = st.pick, v = stamp(st); if (!v) return;
    fx('stamp', { gate: g, ok: v.ok }); snd('stamp');
    setTimeout(() => { snd('gate'); }, 300);
    setTimeout(() => { if (st.phase === 'adjourned') snd('adjourn'); else if (v.ok) { snd('right'); sndRef.current?.sentence(g); } else snd('wrong'); }, 950);
    bump();
  };
  const doNext = () => {
    const st = sRef.current; if (!st || busy) return;
    const wasRight = st.phase === 'right';
    next(st); fxRef.current = fxRef.current.filter((f) => f.kind !== 'stamp');
    if (wasRight) fxRef.current = fxRef.current.filter((f) => f.kind !== 'enzo' && f.kind !== 'ask');
    if (st.phase === 'dayDone') { setSave(finishDay(saveRef.current, st)); setScreen(st.day === DAYS.length ? 'ending' : 'done'); snd('day'); }
    else { if (wasRight || st.ci === 0) fx('case'); snd('page'); }
    bump();
  };
  const cycleWitness = () => {
    const st = sRef.current; if (!st || !canAsk(st)) return; const cc = current(st); if (!cc.witnesses.length) return;
    const f = fxOf('ask'); const i = st.asked.findIndex((a) => !a); doAsk(i >= 0 ? i : ((f?.i ?? -1) + 1) % cc.witnesses.length);
  };

  // keys
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    sndRef.current?.wake();
    const k = e.key, scr = screenRef.current, pn = panelRef.current;
    if (k === 'Escape') {
      e.preventDefault();
      if (pn === 'settings' || pn === 'reset') setPanel(scr === 'court' ? 'pause' : '');
      else if (pn === 'pause') setPanel('');
      else if (scr === 'court') setPanel('pause');
      else if (scr === 'book') setScreen('title');
      return;
    }
    if (pn) return;
    const tgt = e.target as HTMLElement | null;
    // a focused card or menu button presses itself; desk buttons (gates, ledger, Enzo, statues) leave Enter/Space to the stamp
    if ((k === 'Enter' || k === ' ') && tgt && tgt.tagName === 'BUTTON' && !tgt.matches('.cc-click, .cc-gate, .cc-stamp, .cc-enzo-btn, .cc-ledger')) return;
    if (scr === 'intro' && (k === 'Enter' || k === ' ')) { e.preventDefault(); openCourt(); return; }
    if (scr === 'court') {
      const st = sRef.current; if (!st) return;
      if (verdictShown && (k === 'Enter' || k === ' ')) { e.preventDefault(); doNext(); return; }
      if (k === 'Enter' || k === ' ') { e.preventDefault(); doStamp(); return; }
      if (/^[0-9]$/.test(k)) { e.preventDefault(); doPick(k === '0' ? 10 : Number(k)); return; }
      if (k === 'w' || k === 'W') { e.preventDefault(); cycleWitness(); return; }
      if (k === 'e' || k === 'E') { e.preventDefault(); doEnzo(); return; }
    }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); const w = () => sndRef.current?.wake(); window.addEventListener('keydown', h); window.addEventListener('pointerdown', w); return () => { window.removeEventListener('keydown', h); window.removeEventListener('pointerdown', w); }; }, []);

  // ---------------------------------------------------------------- poses (each action has its own painted frames)
  const blink = (period: number, len: number, off = 0) => ((now + off) % period) < len;
  const alt = (ms: number, off = 0) => Math.floor((now + off) / ms) % 2;
  const poses = useMemo(() => {
    if (!s || !c) return null;
    const st = stampFx ? now - stampFx.at : Infinity;
    const after = stampFx && st >= 950 ? st - 950 : -1; // time since the verdict showed
    const ok = stampFx?.ok;
    // Dora
    let dora: [string, number], doraAnim = 'read';
    if (st < 300) { dora = ['doraB', 2]; doraAnim = 'stamp'; }
    else if (st < 950) { dora = ['doraB', 3]; doraAnim = 'stamp'; }
    else if (after >= 0 && s.phase === 'right') { dora = ['doraC', alt(260)]; doraAnim = 'cheer'; }
    else if (after >= 0 && (s.phase === 'wrong' || s.phase === 'adjourned')) { dora = ['doraC', 2 + alt(420)]; doraAnim = 'worried'; }
    else if (since('ask') < 1800) { dora = ['doraB', alt(500)]; doraAnim = 'look'; }
    else if (since('pick') < 1000) { dora = ['doraA', 2 + alt(220)]; doraAnim = 'write'; }
    else dora = ['doraA', blink(3200, 800) ? 1 : 0];
    // Enzo
    let enzo: [string, number] = ['enzoA', alt(600)], enzoX = 0, enzoAnim = 'idle', enzoHidden = false;
    if (s.scroll && enzoT < 800) { enzo = ['enzoA', 2 + alt(130)]; enzoX = (enzoT / 800) * 520; enzoAnim = 'runOff'; }
    else if (s.scroll && enzoT < 1800) { enzoHidden = true; enzoAnim = 'away'; }
    else if (s.scroll && enzoT < 2600) { enzo = ['enzoB', alt(130)]; enzoX = (1 - (enzoT - 1800) / 800) * 520; enzoAnim = 'runBack'; }
    else if (after >= 0 && s.phase === 'right') { enzo = ['enzoC', 2 + alt(300)]; enzoAnim = 'cheer'; }
    else if (after >= 0 && s.phase !== 'right') { enzo = ['enzoC', alt(500)]; enzoAnim = 'shrug'; }
    else if (scrollShown && c.scroll) { enzo = ['enzoB', 2 + (blink(2600, 700) ? 1 : 0)]; enzoAnim = 'holdScroll'; }
    else if (scrollShown && !c.scroll && enzoT < 4600) { enzo = ['enzoC', alt(500)]; enzoAnim = 'shrug'; }
    // magistrate
    let mag: [string, number], magAnim: string;
    if (s.phase === 'adjourned' && after >= 0) { mag = ['magB', 0]; magAnim = 'angry'; }
    else if (after >= 0 && s.phase === 'right' && c.soul === 'king') { mag = ['magB', 2 + alt(300)]; magAnim = 'laugh'; }
    else if (after >= 0 && s.phase === 'right') { mag = after < 2400 && alt(420) ? ['magB', 1] : ['magA', 0]; magAnim = 'nod'; }
    else if (s.frown >= 2) { mag = ['magA', 3]; magAnim = 'frown2'; }
    else if (s.frown === 1) { mag = ['magA', 2]; magAnim = 'frown1'; }
    else { mag = ['magA', blink(3600, 260) ? 1 : 0]; magAnim = 'calm'; }
    // guards and gates
    const gateOpen = stampFx && st >= 300 && st < 2600 ? stampFx.gate! : 0;
    const guard = gateOpen ? 2 + alt(260) : alt(1400);
    // soul
    const soul = SOULS[c.soul];
    let soulF = soul.row * 3, soulAnim = 'nervous', soulDX = 0, soulOp = 1;
    const ct = since('case');
    if (ct < 600) { soulDX = -260 * (1 - ct / 600); soulOp = ct / 600; }
    if (after >= 0 && s.phase === 'right') { soulF = soul.row * 3 + 1; soulAnim = 'relieved'; if (after > 900) { soulDX = Math.min(1, (after - 900) / 900) * 520; soulOp = 1 - Math.min(1, (after - 900) / 900); } }
    else if (after >= 0) { soulF = soul.row * 3 + 2; soulAnim = 'dismayed'; }
    // witnesses
    const askF = fxOf('ask');
    const wit = c.witnesses.map((w, i) => { const talking = askF?.i === i && now - askF.at < 2200; return { talking, f: WIT[w.who][1] + (talking ? alt(200) : 0) }; });
    return { dora, doraAnim, enzo, enzoX, enzoHidden, enzoAnim, mag, magAnim, guard, gateOpen, soulSheet: soul.sheet, soulF, soulAnim, soulDX, soulOp, wit };
  }, [s, c, now, stampFx, enzoT, scrollShown, ver]); // eslint-disable-line react-hooks/exhaustive-deps

  // the clerk's note: always says what to do next
  const hint = useMemo(() => {
    if (!s || !c || s.phase !== 'case' || busy) return '';
    const blotted = c.blot != null, anyAsked = s.asked.some(Boolean);
    if (s.scroll && !scrollShown) return 'Enzo is running for the scroll. Wait for him to hold it up.';
    if (blotted && c.witnesses.length && !anyAsked) return 'An ink blot hides the deed! Click a witness statue (or press W) to see what it saw.';
    if (canSendEnzo(s) && !s.scroll && blotted && !c.witnesses.length) return 'An ink blot hides the deed and nobody saw it. Send Enzo (E): his scroll shows what really happened.';
    if (canSendEnzo(s) && !s.scroll && c.witnesses.length > 1 && anyAsked) return 'Witnesses can be wrong. Send Enzo (E): his scroll is always right.';
    if (canSendEnzo(s) && !s.scroll && s.day >= 5 && (!c.witnesses.length || anyAsked)) return 'Is the ledger even right about who did it? Send Enzo (E) to check.';
    if (s.pick == null) return s.day === 1 ? 'Find the deed in the ledger, then click the gate with the same picture (or press its number).' : 'Pick the gate on the right that fits the clues (keys 1 to 0).';
    return `${GATES[s.pick - 1].name} picked. Press the red Stamp (Enter) to send ${SOULS[c.soul].name} through.`;
  }, [s, c, busy, ver, scrollShown]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const w = window as unknown as { __clerk?: () => unknown };
    w.__clerk = () => {
      const st = sRef.current, cc = st && screenRef.current === 'court' ? current(st) : null;
      return { screen: screenRef.current, panel: panelRef.current, save: saveRef.current, day: st?.day ?? 0, ci: st?.ci ?? 0, phase: st?.phase ?? '', frown: st?.frown ?? 0, wrongs: st?.wrongs ?? 0, pick: st?.pick ?? null, asked: st?.asked ?? [], scroll: st?.scroll ?? false, caseId: cc?.id ?? '', answer: cc?.answer ?? 0, open: st ? openGates(st.day) : [], last: st?.last ?? null, hint, poses, ready };
    };
  });

  // ---------------------------------------------------------------- render
  const dayDef = s ? DAYS[s.day - 1] : null;
  const nextDay = useMemo(() => { for (const d of DAYS) if (!save.done.includes(d.n)) return d.n; return DAYS.length; }, [save]);

  const court = s && c && poses && (
    <div className="cc-scene">
      <img className="cc-bg" src="/court-clerk/bg.webp" alt="" draggable={false} />
      {/* frown meter */}
      <div className="cc-frown" role="meter" aria-label="The King's frown" aria-valuemin={0} aria-valuemax={MAX_FROWN} aria-valuenow={s.frown}>
        <Spr sheet="ui" i={1} h={92} />
        <div className="cc-frown-slot"><i style={{ width: `${(s.frown / MAX_FROWN) * 100}%` }} />{[1, 2].map((n) => <b key={n} style={{ left: `${(n / MAX_FROWN) * 100}%` }} />)}</div>
        <span className="cc-frown-label">Frown {s.frown}/{MAX_FROWN}</span>
      </div>
      <At x={GUARDS[0][1]} y={560} z={2}><Spr sheet="ox" i={poses.guard} h={GUARD_H} className={poses.gateOpen ? '' : 'cc-breathe'} /></At>
      <At x={GUARDS[1][1]} y={560} z={2}><Spr sheet="horse" i={poses.guard} h={GUARD_H} className={poses.gateOpen ? '' : 'cc-breathe2'} /></At>
      <At x={755} y={470} z={3}><Spr sheet={poses.mag[0]} i={poses.mag[1]} h={400} className={'cc-mag-' + poses.magAnim} /></At>
      {/* witnesses */}
      {canAsk(s) && c.witnesses.map((w, i) => (
        <At key={i} x={WIT_X[i]} y={712} z={5} onClick={() => doAsk(i)} label={`Witness: the ${WITNESS_NAMES[w.who]}. Click to see what it saw.`} className={'cc-wit' + (s.asked[i] ? ' cc-asked' : ' cc-glow')}>
          <Spr sheet={WIT[w.who][0]} i={poses.wit[i].f} h={210} className={poses.wit[i].talking ? 'cc-talk' : 'cc-breathe'} />
          <span className="cc-tag">{WITNESS_NAMES[w.who]}</span>
          {s.asked[i] && <span className="cc-bubble" role="note" aria-label={witnessLine(w, SOULS[c.soul])} style={{ transform: `translateX(calc(-50% + ${BUBBLE_DX[i]}px))` }}><Spr sheet="ui" i={5} h={BUBBLE_H} className={'cc-bubble-bg' + (BUBBLE_DX[i] < 0 ? ' cc-flip' : '')} /><span className="cc-bubble-pics">{w.saw.map((p, k) => <PicTile key={k} p={p} h={w.saw.length > 1 ? 62 : 80} />)}</span></span>}
        </At>
      ))}
      {/* the soul */}
      <At x={768 + poses.soulDX} y={835} z={6} className={'cc-soul cc-soul-' + poses.soulAnim}>
        <div style={{ opacity: poses.soulOp }}><Spr sheet={poses.soulSheet} i={poses.soulF} h={400} /></div>
      </At>
      {showsExcuse(s) && poses.soulOp > .5 && s.phase === 'case' && (
        <div className="cc-excuse" role="note"><span className="cc-excuse-pics">{c.excuse!.map((p, k) => <PicTile key={k} p={p} h={70} />)}</span><span className="cc-excuse-text">{SOULS[c.soul].name}: {excuseLine(c)}</span></div>
      )}
      <div className="cc-name">{SOULS[c.soul].name}<small>Soul {s.ci + 1} of {casesFor(s.day).length}</small></div>
      {/* desk: Dora, the ledger, the stamp, Enzo */}
      <At x={150} y={1018} z={8}><Spr sheet={poses.dora[0]} i={poses.dora[1]} h={300} className={'cc-dora-' + poses.doraAnim} /></At>
      <div className="cc-ledger" aria-label={`Ledger of ${SOULS[c.soul].name}`}>
        <Spr sheet="ui" i={4} h={200} className="cc-ledger-bg" />
        <span className="cc-ledger-pics">{c.ledger.map((p, k) => <span key={k} className={'cc-lp' + (k === c.blot ? ' cc-blotted' : '')}><PicTile p={k === c.blot ? 'blot' : p} h={c.ledger.length > 2 ? 92 : 104} /><small>{k === 0 ? (p === 'toast' ? 'the case' : 'where') : 'what they did'}</small></span>)}</span>
        <span className="cc-ledger-cap">Ledger</span>
      </div>
      <button type="button" className={'cc-stamp' + (s.pick != null && s.phase === 'case' ? ' cc-ready' : '')} onClick={doStamp} disabled={s.pick == null || busy || verdictShown} aria-label="Stamp: send the soul through the picked gate (Enter)">
        <Spr sheet="ui" i={0} h={130} className={busy ? 'cc-thump' : ''} /><span>Stamp <kbd>Enter</kbd></span>
      </button>
      {canSendEnzo(s) && (
        <button type="button" className="cc-enzo-btn" onClick={doEnzo} disabled={s.scroll || busy || verdictShown} aria-label="Send Enzo to the scene for the scroll (E)">
          <Spr sheet="ui" i={7} h={70} /><span>{s.scroll ? (scrollShown ? 'Scroll fetched' : 'Enzo is running…') : 'Send Enzo'} {!s.scroll && <kbd>E</kbd>}</span>
        </button>
      )}
      {!poses.enzoHidden && (
        <At x={1110 + poses.enzoX} y={1018} z={9} className={'cc-enzo cc-enzo-' + poses.enzoAnim}>
          <Spr sheet={poses.enzo[0]} i={poses.enzo[1]} h={270} />
          {poses.enzoAnim === 'holdScroll' && c.scroll && <span className="cc-scroll-pics" role="note" aria-label={scrollLine(c)}>{c.scroll.map((p, k) => <PicTile key={k} p={p} h={c.scroll!.length > 1 ? 66 : 84} />)}</span>}
        </At>
      )}
      {scrollShown && <div className="cc-scroll-line" role="status">{scrollLine(c)}</div>}
      {/* the ten gates */}
      <div className="cc-gates" role="group" aria-label="The ten gates">
        {GATES.map((g) => {
          const open = openGates(s.day).includes(g.n), [sh, fi] = gateSprite(g.n, poses.gateOpen === g.n);
          return (
            <button type="button" key={g.n} className={'cc-gate' + (open ? '' : ' cc-locked') + (s.pick === g.n ? ' cc-picked' : '')} disabled={!open || busy || verdictShown} onClick={() => doPick(g.n)} aria-label={open ? `Gate ${g.n % 10}: ${g.name}, for souls who ${g.wrong}` : `${g.name}: locked until day ${g.opens}`} title={open ? `${g.name}: ${g.wrong}` : `Opens on day ${g.opens}`}>
              <Spr sheet={sh} i={fi} h={84} />
              <span className="cc-plaque"><PicTile p={g.icon} h={30} /></span>
              <span className="cc-gate-tag"><kbd>{g.n % 10}</kbd>{g.short}</span>
            </button>
          );
        })}
      </div>
      {hint && <div className="cc-hint" role="status">{hint}</div>}
      <div className="cc-topbar">
        <button type="button" className="cc-btn cc-small" onClick={() => setPanel('pause')}>Pause <kbd>Esc</kbd></button>
        <span className="cc-daytag">Day {s.day} · {dayDef!.title}</span>
      </div>
      {/* verdict */}
      {verdictShown && s.last && (
        <div className="cc-overlay cc-dim">
          <div className={'cc-card cc-verdict ' + (s.phase === 'right' ? 'cc-ok' : 'cc-bad')} role="dialog" aria-label="Verdict">
            {s.phase === 'right' && <>
              <h2>{GATES[s.last.gate - 1].name}!</h2>
              {c.soul === 'king' ? <span className="cc-vigbox"><Spr sheet="vigB" i={4} h={VIG_H} className="cc-vig" /></span> : <SentencePic gate={s.last.gate} soul={c.soul} />}
              <p className="cc-sentence">{c.soul === 'king' ? 'The King laughs till his hat falls off. His sentence: make kaya toast for the whole court.' : s.last.sentence}</p>
              <p className="cc-small-line">{s.last.line} The King nods.</p>
              <button type="button" className="cc-btn cc-main" onClick={doNext} autoFocus>{s.ci + 1 >= casesFor(s.day).length ? 'Close the day' : 'Next soul'} <kbd>Enter</kbd></button>
            </>}
            {s.phase === 'wrong' && <>
              <h2>Sent back!</h2>
              <p className="cc-why">{s.last.line}</p>
              <p className="cc-small-line">The King frowns ({s.frown}/{MAX_FROWN}). Look again: asking costs nothing.</p>
              <button type="button" className="cc-btn cc-main" onClick={doNext} autoFocus>Back to the desk <kbd>Enter</kbd></button>
            </>}
            {s.phase === 'adjourned' && <>
              <h2>Court adjourned!</h2>
              <Spr sheet="vigB" i={5} h={220} className="cc-vig" />
              <p className="cc-why">{s.last.line}</p>
              <p className="cc-small-line">Three wrong sends and the King needs a nap. The day starts again; nothing else is lost.</p>
              <button type="button" className="cc-btn cc-main" onClick={doNext} autoFocus>Start the day again <kbd>Enter</kbd></button>
            </>}
          </div>
        </div>
      )}
    </div>
  );

  const stampBook = (
    <div className="cc-scene cc-bookscene">
      <img className="cc-bg" src="/court-clerk/book.webp" alt="" draggable={false} />
      <div className="cc-book">
        <h2>The clerk&apos;s stamp book</h2>
        <p className="cc-sub">Each day closed earns a stamp; a day with no wrong sends earns a star too.</p>
        <div className="cc-days">
          {DAYS.map((d) => {
            const open = dayOpen(save, d.n), done = save.done.includes(d.n), star = save.stars.includes(d.n);
            return (
              <button type="button" key={d.n} className={'cc-day' + (done ? ' cc-done' : '') + (open ? '' : ' cc-locked')} disabled={!open} onClick={() => beginDay(d.n)} aria-label={`Day ${d.n}: ${d.title}${done ? ', stamped' : ''}${star ? ', with a star' : ''}${open ? '' : ', locked'}`}>
                <b>Day {d.n}</b><span>{d.title}</span>
                {done && <Spr sheet="ui" i={2} h={64} className="cc-imprint" />}
                {star && <Spr sheet="ui" i={3} h={40} className="cc-starbadge" />}
                {!open && <em>Locked</em>}
              </button>
            );
          })}
        </div>
        <button type="button" className="cc-btn" onClick={() => setScreen('title')}>Back <kbd>Esc</kbd></button>
      </div>
    </div>
  );

  return (
    <main className="cc-root" data-ready={ready ? 'true' : 'false'}>
      <div className="cc-head">
        <Link className="cc-back" href="/">← Arcade</Link>
        <h1>Court Clerk</h1>
        <span className="cc-tagline">Night shift at the Second Court of Haw Par Villa</span>
      </div>
      <div className="cc-wrap" ref={wrapRef}>
        <div className="cc-frame" style={{ width: SW * scale, height: SH * scale }}>
          <div className="cc-stage" style={{ transform: `scale(${scale})` }}>
            {!ready && <div className="cc-loading">Opening the court…</div>}
            {ready && screen === 'title' && (
              <div className="cc-scene">
                <img className="cc-bg" src="/court-clerk/title.webp" alt="" draggable={false} />
                <div className="cc-titlecard">
                  <h2>Court Clerk</h2>
                  <p>The Second King&apos;s clerk is on leave. Dora takes the desk for the night shift, Enzo runs the errands, and every soul needs sending through the right gate.</p>
                  <div className="cc-row">
                    <button type="button" className="cc-btn cc-main" autoFocus onClick={() => beginDay(save.done.length ? nextDay : 1)}>{save.done.length ? `Continue: Day ${nextDay}` : 'Start the night shift'}</button>
                    <button type="button" className="cc-btn" onClick={() => setScreen('book')}>Stamp book</button>
                    <button type="button" className="cc-btn" onClick={() => setPanel('settings')}>Settings</button>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'book' && stampBook}
            {ready && (screen === 'court' || screen === 'intro') && court}
            {ready && screen === 'intro' && dayDef && (
              <div className="cc-overlay cc-dim">
                <div className="cc-card" role="dialog" aria-label={`Day ${dayDef.n}`}>
                  <h2>Day {dayDef.n}: {dayDef.title}</h2>
                  <p className="cc-teach">{dayDef.teach}</p>
                  {dayDef.gates.length > 0 && <div className="cc-newgates"><span>{dayDef.n === 1 ? 'Open gates:' : 'New gate:'}</span>{dayDef.gates.map((g) => <span key={g} className="cc-newgate"><PicTile p={GATES[g - 1].icon} h={56} /><b>{GATES[g - 1].name}</b><small>{GATES[g - 1].wrong}</small></span>)}</div>}
                  <p className="cc-small-line">{dayDef.cases} souls tonight. No clock: the King frowns only at a wrong send, and three wrong sends restart the day.</p>
                  <button type="button" className="cc-btn cc-main" autoFocus onClick={openCourt}>Open court <kbd>Enter</kbd></button>
                </div>
              </div>
            )}
            {ready && screen === 'done' && s && (
              <div className="cc-scene">
                <img className="cc-bg" src="/court-clerk/book.webp" alt="" draggable={false} />
                <BookStamps save={save} fresh={s.day} />
                <div className="cc-overlay cc-under-book">
                  <div className="cc-card cc-donecard" role="dialog" aria-label="Day stamped">
                    <h2>Day {s.day} stamped!</h2>
                    <p className="cc-teach">{starEarned(s) ? 'Not one wrong send: a gold star for the stamp book.' : `Done, with ${s.wrongs} wrong send${s.wrongs === 1 ? '' : 's'}. Play it again any time for a star.`}</p>
                    <div className="cc-row">
                      <button type="button" className="cc-btn cc-main" autoFocus onClick={() => beginDay(s.day + 1)}>Day {s.day + 1}</button>
                      <button type="button" className="cc-btn" onClick={() => setScreen('book')}>Stamp book</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'ending' && (
              <div className="cc-scene">
                <img className="cc-bg" src="/court-clerk/ending.webp" alt="" draggable={false} />
                <div className="cc-overlay cc-bottom">
                  <div className="cc-card" role="dialog" aria-label="The end of the night shift">
                    <h2>Case of the kaya toast: closed!</h2>
                    <p className="cc-teach">The King owns up, laughs till his hat falls off, and makes kaya toast for the whole court. The clerk comes back from leave to a very tidy ledger.</p>
                    <p className="cc-small-line">Stamps: {save.done.length}/10 · Stars: {save.stars.length}/10</p>
                    <div className="cc-row">
                      <button type="button" className="cc-btn cc-main" autoFocus onClick={() => setScreen('book')}>Stamp book</button>
                      <Link className="cc-btn" href="/">Back to the arcade</Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {panel && (
              <div className="cc-overlay cc-dim">
                {panel === 'pause' && (
                  <div className="cc-card" role="dialog" aria-label="Paused">
                    <h2>Paused</h2>
                    <div className="cc-col">
                      <button type="button" className="cc-btn cc-main" autoFocus onClick={() => setPanel('')}>Resume <kbd>Esc</kbd></button>
                      <button type="button" className="cc-btn" onClick={() => { if (s) beginDay(s.day); }}>Restart the day</button>
                      <button type="button" className="cc-btn" onClick={() => { setPanel(''); setScreen('book'); }}>Stamp book</button>
                      <button type="button" className="cc-btn" onClick={() => setPanel('settings')}>Settings</button>
                      <Link className="cc-btn" href="/">Back to the arcade</Link>
                    </div>
                  </div>
                )}
                {panel === 'settings' && (
                  <div className="cc-card" role="dialog" aria-label="Settings">
                    <h2>Settings</h2>
                    <div className="cc-col">
                      <button type="button" className="cc-btn" aria-pressed={save.sound} onClick={() => { setSave({ ...saveRef.current, sound: !saveRef.current.sound }); sndRef.current?.wake(); }}>Sound: {save.sound ? 'On' : 'Off'}</button>
                      <button type="button" className="cc-btn" onClick={() => setPanel('reset')}>Reset progress</button>
                      <button type="button" className="cc-btn cc-main" autoFocus onClick={() => setPanel(screen === 'court' ? 'pause' : '')}>Back</button>
                    </div>
                    <p className="cc-small-line">Keys: 1 to 9 and 0 pick a gate, W asks the witnesses, E sends Enzo, Enter or Space stamps, Esc pauses.</p>
                  </div>
                )}
                {panel === 'reset' && (
                  <div className="cc-card" role="dialog" aria-label="Reset progress">
                    <h2>Reset progress?</h2>
                    <p className="cc-teach">This wipes every stamp and star from the stamp book.</p>
                    <div className="cc-row">
                      <button type="button" className="cc-btn cc-danger" onClick={() => { setSave({ ...freshSave(), sound: saveRef.current.sound }); sRef.current = null; setPanel(''); setScreen('title'); }}>Yes, reset</button>
                      <button type="button" className="cc-btn cc-main" autoFocus onClick={() => setPanel('settings')}>Keep my stamps</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <section className="cc-help">
        <h2>How to play</h2>
        <p>Each soul&apos;s ledger shows what they did. Pick the gate with the matching picture on the right, then press the red <b>Stamp</b>. From day 2, click the witness statues to see what they saw; from day 3, <b>Send Enzo</b> for a scroll that is always true. A wrong send makes the King frown and tells you which clue pointed elsewhere; three in a day and the court adjourns, so the day starts again. There is no clock.</p>
        <p><b>Keys:</b> <kbd>1</kbd>–<kbd>9</kbd> and <kbd>0</kbd> pick a gate, <kbd>W</kbd> asks the witnesses, <kbd>E</kbd> sends Enzo, <kbd>Enter</kbd> or <kbd>Space</kbd> stamps, <kbd>Esc</kbd> pauses.</p>
      </section>
    </main>
  );
}
