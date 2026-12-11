'use client';
// Otter Defence (game 135): the page. Each scene is one painted 1536×1024 stage that scales to the window (fixed camera):
// the investigation is the scene of the crime, the hearing is the bandstand in the Botanic Gardens. Painted sprites
// (public/otter-defence/, frames in lib/otter-defence-atlas.ts) play their own pose for every action. The rules live in
// lib/otter-defence-game.ts and the cases in lib/otter-defence-cases.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CASES, GUIDE, WITNESS, LEAVES, SAVE_KEY, caseDef, startCase, search, allFound, startHearing, guidePages, bag, canCompare, compare,
  testimony, visible, select, press, present, accuse, gold, parseSave, freshSave, toCur, resume, finishCase, caseOpen,
  type Case, type GuideId, type Save,
} from '@/lib/otter-defence-game';
import type { Accused, Who } from '@/lib/otter-defence-cases';
import { ATLAS, PLATES as PLATE_LIST } from '@/lib/otter-defence-atlas';
import { OtterSound } from './sound';
import './otter-defence.css';

const SW = 1536, SH = 1024;
type Screen = 'title' | 'board' | 'news' | 'investigate' | 'hearing' | 'closed' | 'ending';
type Panel = '' | 'pause' | 'settings' | 'reset' | 'notebook' | 'bag';
type Who2 = 'dora' | 'judge' | 'wit' | 'enzo' | 'story' | 'teach';
interface Line { who: Who2; text: string; name?: string; newWit?: boolean }
interface Snap { who: Who; cards: { id: string; text: string }[]; broke: number }
type FxKind = 'press' | 'present' | 'break' | 'wrong' | 'nudge' | 'adjourn' | 'walk' | 'won' | 'say';
type Fx = { kind: FxKind; at: number; x0?: number; y0?: number; x1?: number; y1?: number };

const ITEM_FRAME: Record<string, number> = { fenceCast: 0, holtCast: 1, scale: 2, photo: 3, bag: 4, sleepTree: 5, ledgeFeather: 6, roostFeather: 7, rainTree: 8, planterJar: 9, wallowJar: 10, sideBySide: 11, poster: 12, drumstick: 13, chilli: 14, crust: 15, stall: 16 };
const GUIDE_FRAME: Record<GuideId | 'hornbill', number> = { otter: 0, monitor: 1, macaque: 2, civet: 3, junglefowl: 4, koel: 5, boar: 6, rabbit: 7, crow: 8, myna: 9, cat: 10, hornbill: 11 };
/** witnesses painted facing right, flipped so they face Dora */
const FLIP_SHEET = new Set<string>(['witB', 'witC', 'witD']);
const WIT: Record<Who, [string, number]> = { civet: ['witA', 0], squirrel: ['witA', 4], gecko: ['witB', 0], robin: ['witB', 4], sparrow: ['witC', 0], myna: ['witC', 4], cat: ['witD', 0] };
const ACC: Record<Accused, number> = { otters: 0, macaques: 2, rooster: 4, boar: 6, crow: 8 };
/** each case's real culprit: lurking frame, caught frame, where it lurks in the hearing and how tall */
const LURK: Record<string, { lurk: [string, number] | null; caught: [string, number]; x: number; y: number; h: number; hc: number; flip?: boolean }> = {
  monitor: { lurk: ['lurk', 0], caught: ['lurk', 1], x: 1390, y: 720, h: 110, hc: 170, flip: true },
  civet: { lurk: ['witA', 0], caught: ['witD', 5], x: 1440, y: 700, h: 150, hc: 220 },
  koel: { lurk: ['witD', 7], caught: ['witD', 6], x: 1430, y: 330, h: 110, hc: 160 },
  rabbit: { lurk: ['lurk', 2], caught: ['lurk', 3], x: 1360, y: 760, h: 80, hc: 150, flip: true },
  cat: { lurk: null, caught: ['witD', 4], x: 0, y: 0, h: 0, hc: 0 },
};
const ENZO_HOME = { x: 230, y: 1000 };
/** the keys for each case's new thing, shown on its teaching card */
const TEACH_KEYS: Record<number, string> = {
  1: 'Keys: ← → pick a statement, P presses it, E opens the bag, then a number and Enter present that item.',
  2: 'Keys: ← → pick a statement, P presses it.',
  3: 'When a testimony breaks, the next witness steps up with new statement cards.',
  4: 'Keys: E opens the bag; pick one item, press C (or Compare with…), then pick the other.',
  5: 'Keys: 1 to 5 pick a suspect, or click a portrait.',
};
const ASSETS = [...Object.keys(ATLAS), ...PLATE_LIST].map((k) => `/otter-defence/${k}.webp`);
const PLATES = new Set(PLATE_LIST);

/** one painted frame, drawn so the sheet's tallest frame is h pixels tall (all frames of a sheet share one scale) */
function Spr({ sheet, i, h, className, style, title }: { sheet: string; i: number; h: number; className?: string; style?: React.CSSProperties; title?: string }) {
  const a = ATLAS[sheet];
  if (!a || !a.f[i]) return <span role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} data-sheet={sheet} data-frame={i} className={'od-spr od-missing ' + (className ?? '')} style={{ width: Math.round(h * .62), height: h, ...style }} />;
  const f = a.f[i], s = h / a.ref;
  return <span aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} aria-label={title} data-sheet={sheet} data-frame={i} className={'od-spr ' + (className ?? '')} style={{ width: Math.round(f[2] * s), height: Math.round(f[3] * s), backgroundImage: `url(/otter-defence/${sheet}.webp)`, backgroundSize: `${a.w * s}px ${a.h * s}px`, backgroundPosition: `${-f[0] * s}px ${-f[1] * s}px`, ...style }} />;
}
/** a sprite stood on the stage floor: centred on x, feet at y (stage pixels) */
const At = ({ x, y, z = 1, children, className }: { x: number; y: number; z?: number; children: React.ReactNode; className?: string }) => (
  <div className={'od-at ' + (className ?? '')} style={{ left: x, top: y, zIndex: z }}>{children}</div>
);
const Plate = ({ name }: { name: string }) => PLATES.has(name) ? <img className="od-bg" src={`/otter-defence/${name}.webp`} alt="" draggable={false} /> : <div className={'od-bg od-bg-missing od-bg-' + name} />;
const ItemArt = ({ id, h = 90, name }: { id: string; h?: number; name?: string }) => <Spr sheet="items" i={ITEM_FRAME[id] ?? 17} h={h} title={name} className="od-item-art" />;

export default function OtterDefencePage() {
  const cRef = useRef<Case | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const sndRef = useRef<OtterSound | null>(null);
  const fxRef = useRef<Fx[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const thenRef = useRef<(() => void) | null>(null);
  const enzoAt = useRef({ ...ENZO_HOME });
  const [ready, setReady] = useState(false);
  const [screen, setScreenState] = useState<Screen>('title');
  const [panel, setPanelState] = useState<Panel>('');
  const [queue, setQueueState] = useState<Line[]>([]);
  const [say, setSay] = useState<Line | null>(null);
  const [found, setFound] = useState<string | null>(null);   // the item card Enzo just brought back
  const [bagSel, setBagSel] = useState<string | null>(null);
  const [cmpFirst, setCmpFirst] = useState<string | null>(null);
  const [nbTab, setNbTab] = useState<'guide' | 'evidence'>('guide');
  const [nbPage, setNbPage] = useState(0);
  const [ver, setVer] = useState(0);
  const [now, setNow] = useState(0);
  const [scale, setScale] = useState(1);
  const [save, setSaveState] = useState<Save>(freshSave());
  const [snap, setSnap] = useState<Snap | null>(null);   // the testimony just broken, shown until the next witness steps up
  const screenRef = useRef<Screen>('title'), panelRef = useRef<Panel>(''), queueRef = useRef<Line[]>([]);
  const bump = useCallback(() => setVer((v) => v + 1), []);
  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s); }, []);
  const setPanel = useCallback((p: Panel) => { panelRef.current = p; setPanelState(p); }, []);
  const setQueue = useCallback((q: Line[]) => { queueRef.current = q; setQueueState(q); }, []);
  const setSave = useCallback((sv: Save) => { saveRef.current = sv; setSaveState(sv); try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch { /* private mode */ } }, []);
  const fx = (kind: FxKind, o: Partial<Fx> = {}) => { fxRef.current = [...fxRef.current.filter((f) => f.kind !== kind), { kind, at: performance.now(), ...o }]; };
  const since = (kind: FxKind) => { const f = fxRef.current.find((e) => e.kind === kind); return f ? now - f.at : Infinity; };
  const snd = (n: Parameters<OtterSound['play']>[0]) => sndRef.current?.play(n);
  /** keep the case in progress in the save, so a reload resumes it */
  const keep = useCallback(() => { const c = cRef.current; if (c) setSave({ ...saveRef.current, cur: toCur(c) }); }, [setSave]);

  // load: save, art, the clock, the stage size
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const sv = parseSave(raw); saveRef.current = sv; setSaveState(sv);
    sndRef.current = new OtterSound(() => saveRef.current.sound);
    let left = ASSETS.length, alive = true;
    const done = () => { if (--left <= 0 && alive) setReady(true); };
    if (!left) setReady(true);
    for (const u of ASSETS) { const im = new Image(); im.onload = done; im.onerror = done; im.src = u; }
    const t = setInterval(() => setNow(performance.now()), 90);
    const fit = () => { const w = wrapRef.current?.clientWidth ?? SW; setScale(Math.min(w / SW, (window.innerHeight - 70) / SH)); };
    fit(); window.addEventListener('resize', fit);
    return () => { alive = false; clearInterval(t); window.removeEventListener('resize', fit); };
  }, []);

  const c = cRef.current;
  const d = c ? caseDef(c.n) : null;
  const ts = c && (c.stage === 'hearing') ? testimony(c) : null;
  const vis = c && c.stage === 'hearing' ? visible(c) : [];
  const items = c ? bag(c) : [];
  const head = queue[0] ?? null;
  const busy = !!head;
  const walking = since('walk') < 2000;

  // ---------------------------------------------------------------- flow
  const lines = (...l: (Line | false | null | undefined)[]) => l.filter(Boolean) as Line[];
  const witName = () => { const t = cRef.current && testimony(cRef.current); return t ? WITNESS[t.who].name : ''; };
  const openCase = useCallback((n: number) => {
    const cur = saveRef.current.cur;
    cRef.current = cur && cur.n === n ? resume(cur) : startCase(n);
    fxRef.current = []; enzoAt.current = { ...ENZO_HOME }; setFound(null); setBagSel(null); setCmpFirst(null); setSay(null); setQueue([]); setPanel('');
    const st = cRef.current.stage;
    if (st === 'investigate' && !cRef.current.found.length) setScreen('news');
    else if (st === 'investigate') setScreen('investigate');
    else enterHearing(true);
    keep(); bump(); sndRef.current?.play('page');
  }, [bump, keep, setPanel, setQueue, setScreen]); // eslint-disable-line react-hooks/exhaustive-deps

  const enterHearing = (resumed = false) => {
    const cc = cRef.current!; const dd = caseDef(cc.n);
    setScreen('hearing'); setFound(null); setPanel(''); setSay(null);
    const t = testimony(cc);
    const q = lines(
      { who: 'judge', text: resumed ? `Order! The hearing of ${dd.accusedName} continues.` : `Order! Order! This court will hear the case of ${dd.accusedName}. ${dd.news}`, name: 'Justice Kenyalang, the hornbill judge' },
      !resumed && (dd.teachAt === 'hearing' || dd.teachAt === 'bag') && { who: 'teach', text: dd.teach, name: dd.newThing },
      cc.stage === 'hearing' && t && { who: 'story', text: t.intro },
    );
    setQueue(q);
    if (cc.stage === 'culprit') thenRef.current = null;
    sndRef.current?.play('gavel'); fx('present', { at: -1e9 });
    bump();
  };
  const advance = () => {
    const q = queueRef.current; if (!q.length) return;
    const rest = q.slice(1); setQueue(rest); snd('page');
    if (q[0].who !== 'teach' && q[0].who !== 'story') setSay(q[0]);
    if (!rest.length || rest[0].newWit || rest[0].who === 'teach') setSnap(null);
    if (!rest.length) { const f = thenRef.current; thenRef.current = null; setSay(null); f?.(); (document.activeElement as HTMLElement | null)?.blur?.(); }
    bump();
  };
  const closeCase = () => {
    const cc = cRef.current!; setSave(finishCase(saveRef.current, cc)); setScreen(cc.n === CASES.length ? 'ending' : 'closed'); snd('won'); bump();
  };

  // ---------------------------------------------------------------- actions
  const doSearch = (h: number) => {
    const cc = cRef.current; if (!cc || screenRef.current !== 'investigate' || walking || panelRef.current) return;
    const spot = caseDef(cc.n).hotspots[h]; if (!spot || cc.found.includes(spot.item)) return;
    const it = search(cc, h); if (!it) return;
    const side = spot.x > 1300 ? -120 : 120;
    const to = { x: Math.max(260, Math.min(1290, spot.x + side)), y: spot.y > 620 ? Math.min(1010, spot.y + 150) : 1010 };
    if (to.y > 800) to.x = Math.min(to.x, 1160);   // keep Enzo clear of the field bag dock
    fx('walk', { x0: enzoAt.current.x, y0: enzoAt.current.y, x1: to.x, y1: to.y }); enzoAt.current = to;
    setFound(null); snd('step');
    setTimeout(() => { setFound(it.id); snd('find'); bump(); }, 2000);
    keep(); bump();
  };
  const doHearing = () => { const cc = cRef.current; if (!cc || walking || !startHearing(cc)) return; keep(); enterHearing(); };
  const doSelect = (i: number) => { const cc = cRef.current; if (!cc || busy || cc.stage !== 'hearing') return; if (select(cc, i)) { snd('pick'); setSay(null); bump(); } };
  const doPress = () => {
    const cc = cRef.current; if (!cc || busy || cc.stage !== 'hearing') return;
    const r = press(cc); if (!r) return;
    fx('press'); snd('press');
    setSay({ who: 'wit', text: r.text, name: witName() });
    if (r.revealed) setQueue([{ who: 'wit', text: r.text, name: witName() }, { who: 'story', text: `A new statement joins the testimony: "${r.revealed.text}"` }]);
    keep(); bump();
  };
  const doPresent = (id: string | null) => {
    const cc = cRef.current; if (!cc || busy || cc.stage !== 'hearing' || !id) return;
    const tBefore = testimony(cc), who = tBefore ? WITNESS[tBefore.who].name : '';
    const before: Snap | null = tBefore ? { who: tBefore.who, cards: visible(cc).map((x) => ({ id: x.id, text: x.text })), broke: cc.sel } : null;
    const r = present(cc, id); if (!r) return;
    setPanel(''); setCmpFirst(null); fx('present'); snd('gavel');
    if (r.kind === 'break' || r.kind === 'won') {
      fx('break'); setTimeout(() => snd('crack'), 300);
      const dd = caseDef(cc.n), nt = testimony(cc), st = cc.stage as Case['stage'];
      const q = lines(
        { who: 'dora', text: r.line, name: 'Dora' },
        { who: 'wit', text: r.next ?? '', name: who },
      );
      if (st === 'hearing' && nt) {
        if (dd.teachAt === 'second' && cc.t === 1) q.push({ who: 'teach', text: dd.teach, name: dd.newThing });
        q.push(nt.who !== tBefore?.who
          ? { who: 'story', text: `A new witness takes the stand: ${WITNESS[nt.who].name}, ${WITNESS[nt.who].kind}. ${nt.intro}`, newWit: true }
          : { who: 'story', text: `${WITNESS[nt.who].name} gives new testimony. ${nt.intro}`, newWit: true });
      } else if (st === 'culprit') {
        q.push({ who: 'teach', text: dd.teach, name: dd.newThing });
      } else if (st === 'won') {
        q.push({ who: 'story', text: dd.reveal }, { who: 'judge', text: `Not guilty! ${dd.free}`, name: 'Justice Kenyalang' });
        thenRef.current = closeCase; fx('won');
      }
      setQueue(q); setSay(null); setBagSel(null); setSnap(before);
    } else if (r.kind === 'nudge') { fx('nudge'); snd('nudge'); setSay({ who: 'wit', text: `${r.line} (No leaf lost.)`, name: who }); }
    else if (r.kind === 'wrong') { fx('wrong'); snd('leaf'); setSay({ who: 'judge', text: `${r.line} (Justice Kenyalang drops a leaf: ${cc.leaves} left.)`, name: 'Justice Kenyalang' }); }
    else if (r.kind === 'adjourn') {
      fx('adjourn'); snd('adjourn');
      setQueue([{ who: 'judge', text: `${r.line}`, name: 'Justice Kenyalang' }, { who: 'story', text: 'The last leaf falls. Justice Kenyalang flaps off for a fig break, and the hearing starts again from the first witness. Your evidence stays in the bag.' }, { who: 'story', text: testimony(cc)!.intro }]);
      setSay(null);
    }
    keep(); bump();
  };
  const doCompare = (a: string, b: string) => {
    const cc = cRef.current; if (!cc) return;
    const r = compare(cc, a, b); setCmpFirst(null);
    if (!r.line) return;
    snd('compare');
    if (r.made) setBagSel(r.made.id);
    setSay({ who: 'enzo', text: r.line, name: 'Enzo' });
    keep(); bump();
  };
  const doAccuse = (g: GuideId) => {
    const cc = cRef.current; if (!cc || busy || cc.stage !== 'culprit') return;
    const r = accuse(cc, g); if (!r) return;
    if (r.kind === 'won') {
      fx('won'); fx('break'); snd('gavel'); const dd = caseDef(cc.n);
      setQueue([{ who: 'story', text: dd.reveal }, { who: 'judge', text: `Not guilty! ${dd.free}`, name: 'Justice Kenyalang' }]); thenRef.current = closeCase; setSay(null);
    } else if (r.kind === 'adjourn') {
      fx('adjourn'); snd('adjourn');
      setQueue([{ who: 'judge', text: r.line, name: 'Justice Kenyalang' }, { who: 'story', text: 'The last leaf falls. Justice Kenyalang flaps off for a fig break, and the hearing starts again from the first witness. Your evidence stays in the bag.' }, { who: 'story', text: testimony(cc)!.intro }]);
    } else { fx('wrong'); snd('leaf'); setSay({ who: 'judge', text: `${r.line} (Justice Kenyalang drops a leaf: ${cc.leaves} left.)`, name: 'Justice Kenyalang' }); }
    keep(); bump();
  };
  const pickItem = (id: string) => {
    const cc = cRef.current; if (!cc) return;
    if (cmpFirst) { if (id !== cmpFirst) doCompare(cmpFirst, id); return; }
    setBagSel(id); snd('pick'); bump();
  };
  const openBag = () => { if (busy && screenRef.current === 'hearing') return; setPanel(panelRef.current === 'bag' ? '' : 'bag'); setCmpFirst(null); snd('page'); };
  const startCompare = () => { const cc = cRef.current; if (!cc || !canCompare(cc) || !bagSel) return; setCmpFirst(bagSel); snd('pick'); };

  // ---------------------------------------------------------------- keys
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    sndRef.current?.wake();
    const k = e.key, scr = screenRef.current, pn = panelRef.current, cc = cRef.current;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'Escape') {
      e.preventDefault();
      if (cmpFirst) { setCmpFirst(null); return; }
      if (pn === 'settings' || pn === 'reset') setPanel(scr === 'investigate' || scr === 'hearing' ? 'pause' : '');
      else if (pn) setPanel('');
      else if (scr === 'investigate' || scr === 'hearing') setPanel('pause');
      else if (scr === 'board') setScreen('title');
      return;
    }
    if (pn === 'pause' || pn === 'settings' || pn === 'reset') return;
    const tgt = e.target as HTMLElement | null;
    const onBtn = !!tgt && tgt.tagName === 'BUTTON' || (tgt?.tagName === 'A');
    if ((k === 'n' || k === 'N') && (scr === 'investigate' || scr === 'hearing')) { e.preventDefault(); setPanel(pn === 'notebook' ? '' : 'notebook'); setNbTab('guide'); setNbPage(0); snd('page'); return; }
    if (pn === 'notebook') {
      if (k === 'Tab') { e.preventDefault(); setNbTab((t) => (t === 'guide' ? 'evidence' : 'guide')); setNbPage(0); }
      else if (k === 'ArrowRight') { e.preventDefault(); setNbPage((p) => p + 1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); setNbPage((p) => Math.max(0, p - 1)); }
      return;
    }
    if (scr === 'title' && (k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); startOrContinue(); return; }
    if (scr === 'board' && /^[1-5]$/.test(k)) { const n = Number(k); if (caseOpen(saveRef.current, n)) { e.preventDefault(); openCase(n); } return; }
    if (scr === 'news' && (k === 'Enter' || k === ' ')) { e.preventDefault(); setScreen('investigate'); snd('page'); return; }
    if ((scr === 'closed' || scr === 'ending') && (k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); afterClosed(); return; }
    if (!cc) return;
    if (queueRef.current.length) { if (k === 'Enter' || k === ' ') { e.preventDefault(); advance(); } return; }
    if (scr === 'investigate') {
      if (/^[1-9]$/.test(k)) { e.preventDefault(); doSearch(Number(k) - 1); return; }
      if (k === 'h' || k === 'H') { e.preventDefault(); doHearing(); return; }
      if ((k === 'Enter' || k === ' ') && found && !onBtn) { e.preventDefault(); setFound(null); return; }
      if (k === 'e' || k === 'E') { e.preventDefault(); openBag(); return; }
      if (pn === 'bag' && /^[1-9]$/.test(k)) { const it = items[Number(k) - 1]; if (it) pickItem(it.id); return; }
      return;
    }
    if (scr !== 'hearing') return;
    if (cc.stage === 'culprit') { if (/^[1-5]$/.test(k)) { e.preventDefault(); const p = caseDef(cc.n).culprit!; doAccuse(p.options[Number(k) - 1]); } return; }
    if (pn === 'bag') {
      if (/^[1-9]$/.test(k)) { e.preventDefault(); const it = items[Number(k) - 1]; if (it) pickItem(it.id); return; }
      if (k === 'Enter' && !(onBtn && tgt?.closest('.od-bagpanel') && !tgt.closest('.od-ev'))) { e.preventDefault(); if (!cmpFirst) doPresent(bagSel); return; }
      if (k === 'c' || k === 'C') { e.preventDefault(); startCompare(); return; }
      if (k === 'e' || k === 'E') { e.preventDefault(); setPanel(''); setCmpFirst(null); return; }
      return;
    }
    if (found && (k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); setFound(null); return; }
    if (k === 'ArrowRight') { e.preventDefault(); doSelect(cc.sel + 1); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); doSelect(cc.sel - 1); return; }
    if (k === 'p' || k === 'P') { e.preventDefault(); doPress(); return; }
    if (k === 'e' || k === 'E') { e.preventDefault(); openBag(); return; }
    if (k === 'c' || k === 'C') { e.preventDefault(); if (canCompare(cc)) { openBag(); } return; }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); const w = () => sndRef.current?.wake(); window.addEventListener('keydown', h); window.addEventListener('pointerdown', w); return () => { window.removeEventListener('keydown', h); window.removeEventListener('pointerdown', w); }; }, []);

  const nextOpen = useMemo(() => { for (const k of CASES) if (!save.done.includes(k.n)) return k.n; return CASES.length; }, [save]);
  const startOrContinue = () => { const sv = saveRef.current; if (sv.cur) openCase(sv.cur.n); else if (!sv.done.length) openCase(1); else setScreen('board'); };
  const afterClosed = () => { const cc = cRef.current; if (screenRef.current === 'ending' || !cc) { setScreen('board'); return; } openCase(Math.min(CASES.length, cc.n + 1)); };

  // ---------------------------------------------------------------- poses (each action has its own painted frame)
  const alt = (ms: number, off = 0) => Math.floor((now + off) / ms) % 2;
  const blink = (period: number, len: number, off = 0) => ((now + off) % period) < len;
  const poses = useMemo(() => {
    if (!c) return null;
    const won = c.stage === 'won', speaking = head?.who === 'wit' || say?.who === 'wit';
    // Dora
    let dora = 0, doraAnim = 'idle';
    if (since('present') < 1200) { dora = 3; doraAnim = 'present'; }
    else if (since('wrong') < 2600 || since('adjourn') < 2500) { dora = 5; doraAnim = 'oops'; }
    else if (since('break') < 2600 || (head?.who === 'dora')) { dora = 6; doraAnim = 'delighted'; }
    else if (won || since('won') < 4000) { dora = alt(400) ? 7 : 6; doraAnim = 'cheer'; }
    else if (since('nudge') < 1800) { dora = 4; doraAnim = 'think'; }
    else if (since('press') < 1200) { dora = 2; doraAnim = 'press'; }
    else if (panel === 'notebook' || panel === 'bag' || screen === 'investigate') { dora = 1; doraAnim = 'read'; }
    else if (blink(7000, 1600)) { dora = 4; doraAnim = 'think'; }
    // Enzo
    let enzo = 0, enzoAnim = 'idle', ex = enzoAt.current.x, ey = enzoAt.current.y, enzoFlip = false;
    const w = fxRef.current.find((f) => f.kind === 'walk'), wt = since('walk');
    if (screen === 'investigate' && w && wt < 1000) { const p = wt / 1000; ex = w.x0! + (w.x1! - w.x0!) * p; ey = w.y0! + (w.y1! - w.y0!) * p; enzo = 1 + alt(160); enzoAnim = 'walk'; enzoFlip = w.x1! < w.x0!; }
    else if (screen === 'investigate' && wt < 2000) { enzo = 3 + alt(450); enzoAnim = 'crouch'; }
    else if (screen === 'investigate' && wt < 3600) { enzo = 5; enzoAnim = 'holdup'; }
    else if (since('break') < 2600 || since('won') < 5000 || won) { enzo = 6; enzoAnim = 'cheer'; }
    else if (since('wrong') < 2000 || since('adjourn') < 2500) { enzo = 7; enzoAnim = 'shrug'; }
    else if (since('say') < 1500 && say?.who === 'enzo') { enzo = 5; enzoAnim = 'holdup'; }
    if (screen === 'hearing') { ex = ENZO_HOME.x; ey = ENZO_HOME.y; }
    // judge
    let judge = 0, judgeAnim = 'idle', judgeY = 0;
    const at = since('adjourn');
    if (at < 2600) { judge = 6; judgeAnim = 'fly'; judgeY = -Math.min(1, at / 1600) * 340; }
    else if (since('present') < 450) { judge = 3; judgeAnim = 'gavelUp'; }
    else if (since('present') < 1100) { judge = 4; judgeAnim = 'gavelDown'; }
    else if (won || since('won') < 5000 || head?.who === 'judge' && /Not guilty/.test(head.text)) { judge = alt(500) ? 7 : 0; judgeAnim = 'nod'; }
    else if (since('wrong') < 2200 || c.leaves <= 2) { judge = 5; judgeAnim = 'frown'; }
    else if (since('press') < 1600) { judge = 2; judgeAnim = 'listen'; }
    else if (head?.who === 'judge') { judge = alt(600) ? 4 : 3; judgeAnim = 'gavel'; }
    else { judge = blink(3800, 240) ? 1 : 0; judgeAnim = 'idle'; }
    // witness
    const t = testimony(c), wit = snap ? WIT[snap.who] : t ? WIT[t.who] : (d?.lurker === 'cat' ? WIT.cat : null);
    let witF = 0, witAnim = 'idle';
    if (since('break') < 1800) { witF = 3; witAnim = 'flinch'; }
    else if (since('press') < 1400) { witF = 2; witAnim = 'pressed'; }
    else if (speaking) { witF = alt(260); witAnim = 'talk'; }
    let witSheet = wit, witFrame = wit ? wit[1] + witF : 0;
    if ((won || c.stage === 'culprit') && d?.lurker === 'cat') { witSheet = ['witD', 0]; witFrame = won ? 4 : 2; witAnim = won ? 'confess' : 'pressed'; }
    if (!t && !snap && c.stage === 'won' && d?.lurker !== 'cat') witSheet = null;
    // accused and the lurker
    const acc = d ? ACC[d.accused] + (won ? 1 : 0) : 0, accAnim = won ? 'freed' : 'worried';
    const lk = d ? LURK[d.lurker] : null, caught = won || (head?.who === 'story' && head.text === d?.reveal);
    return { dora, doraAnim, enzo, enzoAnim, enzoFlip, ex, ey, judge, judgeAnim, judgeY, witSheet, witFrame, witAnim, acc, accAnim, lk, caught };
  }, [c, d, now, head, say, panel, screen, ver, snap]); // eslint-disable-line react-hooks/exhaustive-deps

  // what to do next, always on screen
  const hint = useMemo(() => {
    if (!c || panel === 'pause' || panel === 'settings') return '';
    if (screen === 'investigate') {
      if (walking) return 'Enzo is searching...';
      if (allFound(c)) return 'Enzo has searched everything. Go to the hearing (H).';
      return `Click a glowing spot (or press 1 to ${d!.hotspots.length}) to send Enzo to search it.`;
    }
    if (screen !== 'hearing' || busy) return busy ? 'Press Enter (or click Next) to go on.' : '';
    if (c.stage === 'culprit') return 'Pick the culprit from the gallery (1 to 5).';
    if (panel === 'bag') return cmpFirst ? 'Now pick the item to compare it with.' : `Pick an item (1 to ${items.length}), then Present it against the selected statement (Enter)${canCompare(c) ? ', or Compare it with another (C)' : ''}.`;
    const unpressedRevealer = vis.some((s) => s.reveals && !c.revealed.includes(`${c.t}:${s.reveals}`));
    if (c.n === 2 && unpressedRevealer && c.pressed.length < 2) return 'Press each statement (P): a witness may know more than they say.';
    return 'Select the statement that can\'t be true (← →), then open the bag (E) and present the evidence. Press (P) to hear more. The field guide is in your notebook (N).';
  }, [c, d, screen, panel, busy, walking, cmpFirst, items.length, vis, ver]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const w = window as unknown as { __otter?: () => unknown };
    w.__otter = () => {
      const cc = cRef.current, t = cc && cc.stage === 'hearing' ? testimony(cc) : null;
      return {
        screen: screenRef.current, panel: panelRef.current, save: saveRef.current, ready, n: cc?.n ?? 0, stage: cc?.stage ?? '', found: cc?.found ?? [], made: cc?.made ?? [],
        t: cc?.t ?? 0, sel: cc?.sel ?? 0, leaves: cc?.leaves ?? 0, lost: cc?.lost ?? 0, restarts: cc?.restarts ?? 0, visible: cc && cc.stage === 'hearing' ? visible(cc).map((s) => s.id) : [],
        bag: cc ? bag(cc).map((i) => i.id) : [], breaks: t?.breaks ?? [], queue: queueRef.current.length, head: queueRef.current[0] ?? null, say, bagSel, cmpFirst, card: found, hint, poses,
        culprit: cc ? caseDef(cc.n).culprit?.answer ?? null : null, options: cc ? caseDef(cc.n).culprit?.options ?? [] : [], compares: cc ? caseDef(cc.n).compares : [], gold: cc ? gold(cc) : false,
      };
    };
  });

  // ---------------------------------------------------------------- render pieces
  const leafMeter = c && (
    <div className="od-leaves" role="meter" aria-label="Justice Kenyalang's patience" aria-valuemin={0} aria-valuemax={LEAVES} aria-valuenow={c.leaves}>
      {Array.from({ length: LEAVES }, (_, i) => <Spr key={i} sheet="ui" i={i < c.leaves ? 0 : 1} h={52} className={i < c.leaves ? 'od-leaf' : 'od-leaf od-fallen'} />)}
      <span className="od-leaves-label">Patience: {c.leaves} lea{c.leaves === 1 ? 'f' : 'ves'} left</span>
    </div>
  );
  const topButtons = (
    <div className="od-topbtns">
      <button type="button" className="od-btn od-small" onClick={() => { setPanel(panel === 'notebook' ? '' : 'notebook'); setNbTab('guide'); setNbPage(0); snd('page'); }}>Notebook <kbd>N</kbd></button>
      <button type="button" className="od-btn od-small" onClick={() => setPanel('pause')}>Pause <kbd>Esc</kbd></button>
    </div>
  );
  const bagDock = c && (
    <div className="od-bagdock">
      <button type="button" className="od-bagbtn" onClick={openBag} disabled={busy && screen === 'hearing'} aria-label={`Field bag: ${items.length} item${items.length === 1 ? '' : 's'}. Open it (E).`}>
        <Spr sheet="ui" i={4} h={items.length > 3 ? 96 : 120} className="od-bag-art" />
        <span className="od-bag-items">{items.map((it, k) => <span key={it.id} className="od-bag-slot"><ItemArt id={it.id} h={items.length > 3 ? 44 : 54} /><kbd>{k + 1}</kbd></span>)}</span>
        <span className="od-bag-cap">Field bag <kbd>E</kbd></span>
      </button>
    </div>
  );
  const foundCard = c && found && (() => {
    const it = bag(c).find((i) => i.id === found); if (!it) return null;
    const page = caseDef(c.n).hotspots.find((h) => h.item === found)?.guide;
    return (
      <div className="od-found" role="status" aria-label={`Found: ${it.name}`}>
        <ItemArt id={it.id} h={120} name={it.name} />
        <div><b>{it.name}</b><p>{it.card}</p>{page && <p className="od-newpage">New field guide page: {GUIDE[page].name}. Open the notebook (N).</p>}</div>
        <button type="button" className="od-btn od-small" onClick={() => setFound(null)}>OK <kbd>Enter</kbd></button>
      </div>
    );
  })();

  const investigation = c && d && poses && (
    <div className="od-scene">
      <Plate name={`scene${c.n}`} />
      {d.hotspots.map((h, i) => {
        const done = c.found.includes(h.item);
        return (
          <button type="button" key={i} className={'od-hot' + (done ? ' od-done' : '')} style={{ left: h.x, top: h.y }} onClick={() => doSearch(i)} disabled={done || walking} aria-label={`${i + 1}: ${h.label}${done ? ' (searched)' : ''}`}>
            <Spr sheet="ui" i={6} h={done ? 60 : 84} className={done ? '' : 'od-glow'} />
            <span className="od-hot-tag"><kbd>{i + 1}</kbd>{h.label}{done ? ' ✓' : ''}</span>
          </button>
        );
      })}
      <At x={140} y={1016} z={6}><Spr sheet="dora" i={poses.dora} h={300} className={'od-dora-' + poses.doraAnim} /></At>
      <At x={poses.ex} y={poses.ey} z={7} className={poses.enzoFlip ? 'od-flip' : ''}><Spr sheet="enzo" i={poses.enzo} h={230} className={'od-enzo-' + poses.enzoAnim} /></At>
      {topButtons}
      <div className="od-casetag">Case {c.n} · {d.title} · searching {d.place}</div>
      {hint && !panel && <div className="od-hint" role="status">{hint}</div>}
      {foundCard}
      {bagDock}
      {allFound(c) && <button type="button" className="od-btn od-main od-gohear" onClick={doHearing} disabled={walking}>Go to the hearing <kbd>H</kbd></button>}
    </div>
  );

  const speaker = head && head.who !== 'teach' ? head : say;
  const hearing = c && d && poses && (
    <div className="od-scene">
      <Plate name="hearing" />
      {poses.lk?.lurk && !poses.caught && <At x={poses.lk.x} y={poses.lk.y} z={2} className={'od-lurker' + (poses.lk.flip ? ' od-flip' : '')}><Spr sheet={poses.lk.lurk[0]} i={poses.lk.lurk[1]} h={poses.lk.h} /></At>}
      {poses.lk && poses.caught && d.lurker !== 'cat' && <At x={Math.min(1440, poses.lk.x)} y={Math.max(poses.lk.y, 640)} z={9} className={'od-caught' + (poses.lk.flip ? ' od-flip' : '')}><Spr sheet={poses.lk.caught[0]} i={poses.lk.caught[1]} h={poses.lk.hc} /></At>}
      <At x={768} y={455 + poses.judgeY} z={3}><Spr sheet="judge" i={poses.judge} h={250} className={'od-judge-' + poses.judgeAnim} /></At>
      <At x={290} y={650} z={4}><Spr sheet="accused" i={poses.acc} h={230} className={'od-acc-' + poses.accAnim} /></At>
      {poses.witSheet && <At x={1100} y={675} z={5} className={FLIP_SHEET.has(poses.witSheet[0]) ? 'od-flip' : ''}><Spr sheet={poses.witSheet[0]} i={poses.witFrame} h={250} className={'od-wit-' + poses.witAnim} /></At>}
      {poses.witSheet && (snap || ts) && <div className="od-witname">{WITNESS[(snap ?? ts)!.who].name}<small>{WITNESS[(snap ?? ts)!.who].kind}</small></div>}
      <At x={545} y={985} z={8}><Spr sheet="dora" i={poses.dora} h={330} className={'od-dora-' + poses.doraAnim} /></At>
      <At x={ENZO_HOME.x} y={ENZO_HOME.y} z={8}><Spr sheet="enzo" i={poses.enzo} h={240} className={'od-enzo-' + poses.enzoAnim} /></At>
      {/* testimony cards */}
      {snap ? (
        <div className="od-cards" aria-label={`Testimony of ${WITNESS[snap.who].name}, broken`}>
          {snap.cards.map((x, i) => (
            <div key={x.id} className={'od-card' + (i === snap.broke ? ' od-broken' : ' od-faded')}>
              <span className="od-card-n">{i + 1}</span>
              <span className="od-card-text">{x.text}</span>
              {i === snap.broke && <span className="od-crack" aria-hidden="true"><Spr sheet="ui" i={3} h={80} /></span>}
            </div>
          ))}
        </div>
      ) : c.stage === 'hearing' && ts && (
        <div className="od-cards" role="listbox" aria-label={`Testimony of ${WITNESS[ts.who].name}`}>
          {vis.map((s, i) => (
            <button type="button" role="option" aria-selected={c.sel === i} key={s.id} className={'od-card' + (c.sel === i ? ' od-sel' : '') + (c.pressed.includes(`${c.t}:${s.id}`) ? ' od-pressed' : '') + (s.hidden ? ' od-newcard' : '')} onClick={() => doSelect(i)} disabled={busy}>
              <span className="od-card-n">{i + 1}</span>
              <span className="od-card-text">{s.text}</span>
            </button>
          ))}
        </div>
      )}
      {leafMeter}
      {topButtons}
      {hint && !panel && <div className="od-hint od-hint-hear" role="status">{hint}</div>}
      {/* the dialogue box */}
      <div className={'od-talk' + (speaker ? ' od-talk-' + speaker.who : '')} role="log" aria-live="polite">
        {speaker ? <><b>{speaker.who === 'story' ? (speaker.newWit ? 'New testimony' : 'At the bandstand') : speaker.name}</b><p>{speaker.text}</p></>
          : c.stage === 'hearing' && vis[c.sel] ? <><b>{WITNESS[ts!.who].name}</b><p>&ldquo;{vis[c.sel].text}&rdquo;</p></> : <p>&nbsp;</p>}
        <div className="od-talk-btns">
          {busy ? <button type="button" className="od-btn od-main" onClick={advance} autoFocus>Next <kbd>Enter</kbd></button> : c.stage === 'hearing' && <>
            <button type="button" className="od-btn" onClick={doPress}>Press <kbd>P</kbd></button>
            <button type="button" className="od-btn od-main" onClick={openBag}>Present… <kbd>E</kbd></button>
          </>}
        </div>
      </div>
      {bagDock}
      {foundCard}
      {/* the culprit pick */}
      {c.stage === 'culprit' && !busy && d.culprit && (
        <div className="od-overlay od-dim">
          <div className="od-panel od-culprit" role="dialog" aria-label="Name the culprit">
            <h2>{d.culprit.prompt}</h2>
            <div className="od-row">
              {d.culprit.options.map((g, i) => (
                <button type="button" key={g} className="od-suspect" onClick={() => doAccuse(g)}>
                  <Spr sheet="guide" i={GUIDE_FRAME[g]} h={150} /><span><kbd>{i + 1}</kbd>{GUIDE[g].name}</span>
                </button>
              ))}
            </div>
            {say && <p className="od-culprit-say">{say.text}</p>}
            <p className="od-small-line">Check the notebook (N) and the bag (E) first if you like: looking is free.</p>
          </div>
        </div>
      )}
      {/* teaching moment */}
      {head?.who === 'teach' && (
        <div className="od-overlay od-dim">
          <div className="od-panel od-teachcard" role="dialog" aria-label={`New: ${head.name}`}>
            <span className="od-newtag">New in this case</span>
            <h2>{head.name}</h2>
            <p className="od-teach">{head.text}</p>
            {TEACH_KEYS[c.n] && <p className="od-small-line">{TEACH_KEYS[c.n]}</p>}
            <button type="button" className="od-btn od-main" onClick={advance} autoFocus>Got it <kbd>Enter</kbd></button>
          </div>
        </div>
      )}
    </div>
  );

  const bagPanel = c && panel === 'bag' && (
    <div className="od-overlay od-dim" onClick={(e) => { if (e.target === e.currentTarget) setPanel(''); }}>
      <div className="od-panel od-bagpanel" role="dialog" aria-label="Field bag">
        <h2>Field bag</h2>
        {screen === 'hearing' && c.stage === 'hearing' && vis[c.sel] && <p className="od-against">Presenting against statement {c.sel + 1}: &ldquo;{vis[c.sel].text}&rdquo;</p>}
        {say?.who === 'enzo' && !cmpFirst && <p className="od-enzo-line">Enzo: {say.text}</p>}
        {cmpFirst && <p className="od-against">Compare <b>{bag(c).find((i) => i.id === cmpFirst)?.name}</b> with… pick another item.</p>}
        <div className="od-bagrow">
          {items.map((it, k) => (
            <button type="button" key={it.id} className={'od-ev' + (bagSel === it.id ? ' od-sel' : '') + (cmpFirst === it.id ? ' od-cmp' : '')} onClick={() => pickItem(it.id)} aria-pressed={bagSel === it.id}>
              <ItemArt id={it.id} h={104} />
              <b><kbd>{k + 1}</kbd>{it.name}</b>
              <span>{it.card}</span>
            </button>
          ))}
        </div>
        <div className="od-row">
          {screen === 'hearing' && c.stage === 'hearing' && <button type="button" className="od-btn od-main" disabled={!bagSel || !!cmpFirst} onClick={() => doPresent(bagSel)}>Present it <kbd>Enter</kbd></button>}
          {canCompare(c) && screen === 'hearing' && <button type="button" className="od-btn" disabled={!bagSel || !!cmpFirst} onClick={startCompare}>Compare with… <kbd>C</kbd></button>}
          <button type="button" className="od-btn" onClick={() => { setPanel(''); setCmpFirst(null); }}>Close <kbd>E</kbd></button>
        </div>
      </div>
    </div>
  );

  // the notebook: the field guide (this case's pages and every page from cases already won) and the evidence list
  const pages = useMemo(() => {
    if (!c) return [] as GuideId[];
    const earlier = CASES.filter((k) => save.done.includes(k.n) && k.n !== c.n).flatMap((k) => k.hotspots.map((h) => h.guide).filter(Boolean)) as GuideId[];
    return [...new Set([...guidePages(c), ...earlier])];
  }, [c, save, ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const per = 3, maxPage = Math.max(0, Math.ceil(pages.length / per) - 1), pg = Math.min(nbPage, maxPage);
  const notebook = c && panel === 'notebook' && (
    <div className="od-overlay od-dim" onClick={(e) => { if (e.target === e.currentTarget) setPanel(''); }}>
      <div className="od-panel od-notebook" role="dialog" aria-label="Dora's notebook">
        <div className="od-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={nbTab === 'guide'} className={'od-tab' + (nbTab === 'guide' ? ' od-on' : '')} onClick={() => { setNbTab('guide'); setNbPage(0); }}>Field guide</button>
          <button type="button" role="tab" aria-selected={nbTab === 'evidence'} className={'od-tab' + (nbTab === 'evidence' ? ' od-on' : '')} onClick={() => setNbTab('evidence')}>Evidence</button>
          <span className="od-tabkeys"><kbd>Tab</kbd> switch · <kbd>←</kbd><kbd>→</kbd> pages · <kbd>N</kbd> close</span>
        </div>
        {nbTab === 'guide' && (pages.length ? <>
          <div className="od-pages">
            {pages.slice(pg * per, pg * per + per).map((g) => (
              <div key={g} className="od-page">
                <Spr sheet="guide" i={GUIDE_FRAME[g]} h={150} title={GUIDE[g].name} />
                <h3>{GUIDE[g].name}</h3>
                <ul>{GUIDE[g].facts.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            ))}
          </div>
          <div className="od-row">
            <button type="button" className="od-btn od-small" disabled={pg === 0} onClick={() => setNbPage(pg - 1)}>← Previous</button>
            <span className="od-pageno">Page {pg + 1} of {maxPage + 1}</span>
            <button type="button" className="od-btn od-small" disabled={pg >= maxPage} onClick={() => setNbPage(pg + 1)}>Next →</button>
          </div>
        </> : <p className="od-teach">No pages yet. Enzo adds a page when he finds a clue about an animal.</p>)}
        {nbTab === 'evidence' && (
          <div className="od-evlist">
            {items.length ? items.map((it) => <div key={it.id} className="od-evline"><ItemArt id={it.id} h={70} /><div><b>{it.name}</b><span>{it.card}</span></div></div>) : <p className="od-teach">The bag is empty. Search the scene first.</p>}
          </div>
        )}
        <button type="button" className="od-btn od-main" onClick={() => setPanel('')}>Close <kbd>N</kbd></button>
      </div>
    </div>
  );

  const board = (
    <div className="od-scene">
      <Plate name="title" />
      <div className="od-boardwrap">
        <h2>The case board</h2>
        <p className="od-sub">Win a case to open the next one. A gold leaf marks a case won without losing any of the judge&apos;s patience.</p>
        <div className="od-cases">
          {CASES.map((k) => {
            const open = caseOpen(save, k.n), done = save.done.includes(k.n), g = save.gold.includes(k.n), cur = save.cur?.n === k.n;
            return (
              <button type="button" key={k.n} className={'od-case' + (done ? ' od-done' : '') + (open ? '' : ' od-locked')} disabled={!open} onClick={() => openCase(k.n)} aria-label={`Case ${k.n}: ${k.title}${done ? ', won' : ''}${g ? ', gold leaf' : ''}${cur ? ', in progress' : ''}${open ? '' : ', locked'}`}>
                <b><kbd>{k.n}</kbd> Case {k.n}</b>
                <Spr sheet="accused" i={ACC[k.accused]} h={110} />
                <span className="od-case-title">{k.title}</span>
                <small>{k.place}</small>
                {done && <em className="od-won">Not guilty{g ? ' · gold leaf' : ''}</em>}
                {g && <Spr sheet="ui" i={0} h={40} className="od-goldleaf" />}
                {cur && !done && <em>In progress</em>}
                {!open && <em>Locked</em>}
              </button>
            );
          })}
        </div>
        <button type="button" className="od-btn" onClick={() => setScreen('title')}>Back <kbd>Esc</kbd></button>
      </div>
    </div>
  );

  return (
    <main className="od-root" data-ready={ready ? 'true' : 'false'}>
      <div className="od-head">
        <Link className="od-back" href="/">← Arcade</Link>
        <h1>Otter Defence</h1>
        <span className="od-tagline">Dawn hearings at the Botanic Gardens bandstand</span>
      </div>
      <div className="od-wrap" ref={wrapRef}>
        <div className="od-frame" style={{ width: SW * scale, height: SH * scale }}>
          <div className="od-stage" style={{ transform: `scale(${scale})` }}>
            {!ready && <div className="od-loading">Setting up the bandstand…</div>}
            {ready && screen === 'title' && (
              <div className="od-scene">
                <Plate name="title" />
                <At x={920} y={505} z={3}><Spr sheet="judge" i={poses?.judge ?? 0} h={230} /></At>
                <At x={250} y={960} z={4}><Spr sheet="enzo" i={0} h={250} /></At>
                <At x={1290} y={960} z={4} className="od-flip"><Spr sheet="dora" i={1} h={300} /></At>
                <div className="od-titlecard">
                  <h2>Otter Defence</h2>
                  <p>The news blamed the otters. And the macaques, the rooster, the boar and the crow. At dawn in the Botanic Gardens bandstand, Dora defends them, with the evidence Enzo finds.</p>
                  <div className="od-row">
                    <button type="button" className="od-btn od-main" autoFocus onClick={startOrContinue}>{save.cur ? `Continue case ${save.cur.n}` : save.done.length ? 'Case board' : 'Take the first case'}</button>
                    {(save.done.length > 0 || save.cur) && <button type="button" className="od-btn" onClick={() => setScreen('board')}>Case board</button>}
                    <button type="button" className="od-btn" onClick={() => setPanel('settings')}>Settings</button>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'board' && board}
            {ready && screen === 'news' && c && d && (
              <div className="od-scene">
                <Plate name={`scene${c.n}`} />
                <div className="od-overlay od-dim">
                  <div className="od-panel" role="dialog" aria-label={`Case ${c.n}`}>
                    <span className="od-newtag">Case {c.n} of {CASES.length}</span>
                    <h2>{d.title}</h2>
                    <Spr sheet="accused" i={ACC[d.accused]} h={170} />
                    <p className="od-teach">{d.news}</p>
                    <p className="od-small-line">The accused can&apos;t speak, so first Enzo searches {d.place} for evidence. New in this case: <b>{d.newThing.toLowerCase()}</b>.</p>
                    <button type="button" className="od-btn od-main" autoFocus onClick={() => { setScreen('investigate'); snd('page'); }}>Search the scene <kbd>Enter</kbd></button>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'investigate' && investigation}
            {ready && screen === 'hearing' && hearing}
            {ready && screen === 'closed' && c && d && (
              <div className="od-scene">
                <Plate name="hearing" />
                <div className="od-overlay od-dim">
                  <div className="od-panel" role="dialog" aria-label="Case closed">
                    <span className="od-newtag">Case {c.n} closed</span>
                    <h2>Not guilty!</h2>
                    <Spr sheet="accused" i={ACC[d.accused] + 1} h={190} className="od-acc-freed" />
                    <p className="od-teach">{d.free}</p>
                    <p className="od-small-line">{gold(c) ? 'Not one leaf lost: a gold leaf for the case board.' : `Won, with ${c.lost} lea${c.lost === 1 ? 'f' : 'ves'} lost. Play it again any time for a gold leaf.`}</p>
                    <div className="od-row">
                      <button type="button" className="od-btn od-main" autoFocus onClick={afterClosed}>Next case <kbd>Enter</kbd></button>
                      <button type="button" className="od-btn" onClick={() => setScreen('board')}>Case board</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'ending' && (
              <div className="od-scene">
                <Plate name="ending" />
                <At x={770} y={520} z={3}><Spr sheet="judge" i={alt(500) ? 7 : 0} h={220} /></At>
                {(['otters', 'macaques', 'rooster', 'boar', 'crow'] as Accused[]).map((a, k) => <At key={a} x={[220, 470, 1060, 1300, 1450][k]} y={[640, 620, 620, 640, 600][k]} z={4}><Spr sheet="accused" i={ACC[a] + 1} h={[170, 190, 170, 190, 140][k]} /></At>)}
                <At x={200} y={1010} z={5}><Spr sheet="enzo" i={6} h={250} /></At>
                <At x={1360} y={1010} z={5} className="od-flip"><Spr sheet="dora" i={6} h={300} /></At>
                <div className="od-overlay od-bottom">
                  <div className="od-panel" role="dialog" aria-label="All five cases won">
                    <h2>Five cases, five not guilty!</h2>
                    <p className="od-teach">The otters, the macaques, the rooster, the boar and the crow are cleared, and the real culprits have promised to behave. Justice Kenyalang declares the bandstand open for breakfast.</p>
                    <p className="od-small-line">Cases won: {save.done.length}/5 · Gold leaves: {save.gold.length}/5</p>
                    <div className="od-row">
                      <button type="button" className="od-btn od-main" autoFocus onClick={() => setScreen('board')}>Case board</button>
                      <Link className="od-btn" href="/">Back to the arcade</Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {ready && bagPanel}
            {ready && notebook}
            {(panel === 'pause' || panel === 'settings' || panel === 'reset') && (
              <div className="od-overlay od-dim">
                {panel === 'pause' && (
                  <div className="od-panel" role="dialog" aria-label="Paused">
                    <h2>Paused</h2>
                    <div className="od-col">
                      <button type="button" className="od-btn od-main" autoFocus onClick={() => setPanel('')}>Resume <kbd>Esc</kbd></button>
                      <button type="button" className="od-btn" onClick={() => { setPanel(''); setScreen('board'); }}>Case board</button>
                      <button type="button" className="od-btn" onClick={() => setPanel('settings')}>Settings</button>
                      <Link className="od-btn" href="/">Back to the arcade</Link>
                    </div>
                    <p className="od-small-line">Your case is saved as you go.</p>
                  </div>
                )}
                {panel === 'settings' && (
                  <div className="od-panel" role="dialog" aria-label="Settings">
                    <h2>Settings</h2>
                    <div className="od-col">
                      <button type="button" className="od-btn" aria-pressed={save.sound} onClick={() => { setSave({ ...saveRef.current, sound: !saveRef.current.sound }); sndRef.current?.wake(); }}>Sound: {save.sound ? 'On' : 'Off'}</button>
                      <button type="button" className="od-btn" onClick={() => setPanel('reset')}>Reset progress</button>
                      <button type="button" className="od-btn od-main" autoFocus onClick={() => setPanel(screen === 'investigate' || screen === 'hearing' ? 'pause' : '')}>Back</button>
                    </div>
                    <p className="od-small-line">Keys: 1 to 4 search, H hearing, ← → pick a statement, P press, E the bag, then a number and Enter to present, C compare, N notebook, Esc pause.</p>
                  </div>
                )}
                {panel === 'reset' && (
                  <div className="od-panel" role="dialog" aria-label="Reset progress">
                    <h2>Reset progress?</h2>
                    <p className="od-teach">This wipes every won case, gold leaf and case in progress.</p>
                    <div className="od-row">
                      <button type="button" className="od-btn od-danger" onClick={() => { setSave({ ...freshSave(), sound: saveRef.current.sound }); cRef.current = null; setQueue([]); setPanel(''); setScreen('title'); }}>Yes, reset</button>
                      <button type="button" className="od-btn od-main" autoFocus onClick={() => setPanel('settings')}>Keep my cases</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <section className="od-help">
        <h2>How to play</h2>
        <p>Each case starts at the scene: click the glowing spots and Enzo brings back evidence, and sometimes a new page for the field guide in Dora&apos;s notebook. Then the hearing: the witness&apos;s testimony runs along the top as statement cards. <b>Press</b> a statement to hear more. When one can&apos;t be true, select it, open the <b>field bag</b> and <b>present</b> the evidence that proves it wrong. A wrong present costs one of the judge&apos;s five leaves and says why it didn&apos;t fit; losing all five restarts the hearing, with your evidence kept. There is no clock.</p>
        <p><b>Keys:</b> <kbd>1</kbd>–<kbd>4</kbd> search, <kbd>H</kbd> go to the hearing, <kbd>←</kbd> <kbd>→</kbd> pick a statement, <kbd>P</kbd> press, <kbd>E</kbd> open the bag, a number then <kbd>Enter</kbd> present, <kbd>C</kbd> compare (from case 4), <kbd>N</kbd> notebook (<kbd>Tab</kbd> and <kbd>←</kbd> <kbd>→</kbd> inside), <kbd>Enter</kbd> or <kbd>Space</kbd> go on, <kbd>Esc</kbd> pause.</p>
      </section>
    </main>
  );
}
