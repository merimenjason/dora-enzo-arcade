'use client';
// Lost and Found, Changi (game 135): the page. A fixed view of the lost-property counter under the Jewel's rain vortex
// (and, for case 5, the Canopy Bridge): the painted sprites (public/lost-and-found/, frames in lib/lost-and-found-atlas.ts)
// are laid out on a 1536×1024 stage that scales to the window, and every action plays its own painted pose.
// The rules live in lib/lost-and-found-game.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CASES, SAVE_KEY, MAX_PATIENCE, POCKETS_TO_OPEN, startCase, openPocket, beginHearing, visible, selected, setSpeaker, selectStmt, pickItem,
  press, present, nextMove, canPair, starEarned, ownerOf, parseSave, freshSave, notePockets, finishCase, caseOpen, caseOf, factsOf, pocketsLeft,
  type Hearing, type Save, type Event, type Case,
} from '@/lib/lost-and-found-game';
import { ATLAS } from '@/lib/lost-and-found-atlas';
import { FoundSound } from './sound';
import './lost-and-found.css';

const SW = 1536, SH = 1024;
type Screen = 'title' | 'log' | 'intro' | 'pockets' | 'hearing' | 'won' | 'ending';
type Panel = '' | 'pause' | 'settings' | 'reset' | 'inspect';
type FxKind = 'open' | 'press' | 'present' | 'pick' | 'card' | 'speaker' | 'won';
type Fx = { kind: FxKind; at: number; p?: number };
const MODAL: Event['kind'][] = ['wrong', 'recess', 'crack', 'story', 'break'];

/** item id -> [sheet, frame] */
const ITEM_ART: Record<string, [string, number]> = {
  shirt: ['itemsA', 0], globe: ['itemsA', 1], tarts: ['itemsA', 2], pass: ['itemsA', 3], flops: ['itemsA', 4], keychain: ['itemsA', 5], crossword: ['itemsA', 6],
  blankets: ['itemsA', 7], bottles: ['itemsA', 8], strip: ['itemsA', 9], biscuits: ['itemsA', 10], rattle: ['itemsA', 11],
  cream: ['itemsB', 0], duck: ['itemsB', 1], lettuce: ['itemsB', 5], receipt: ['itemsB', 6], bag: ['itemsB', 7], tags: ['itemsB', 8], husk: ['itemsB', 9], napkin: ['itemsB', 10], card: ['itemsB', 11],
  photoL: ['torn', 0], photoR: ['torn', 1], postL: ['torn', 2], postR: ['torn', 3], drawL: ['torn', 4], drawR: ['torn', 5],
  ice: ['itemsC', 0], lens: ['itemsC', 1], photos: ['itemsC', 2], ticket: ['itemsC', 3], feather: ['itemsC', 4], fish: ['itemsC', 5], sketch: ['itemsC', 6], map: ['itemsC', 7],
};
const PAIR_ART: Record<string, [string, number]> = { photo: ['itemsB', 2], postcard: ['itemsB', 3], drawing: ['itemsB', 4] };
const UI = { bar: 0, crack: 1, broken: 2, stamp: 3, star: 4, card: 5, tag: 6, gavel: 7, burst: 8, bell: 9, bubble: 10, badge: 11 };
const POCKET_ZIP: [string, number] = ['itemsC', 8], POCKET_OPEN: [string, number] = ['itemsC', 9], ORCHID: [string, number] = ['itemsC', 10], WILTED: [string, number] = ['itemsC', 11];
const CL_SHEET = ['clA', 'clB', 'clC', 'clD', 'clE'];
/** which painted claimants face away from the counter and are mirrored: [left, right] per case */
const CL_FLIP: [boolean, boolean][] = [[false, false], [false, true], [false, false], [false, false], [false, false]];
const GOODS = [0, 1, 2, 3, 4];
/** claimant frames on its sheet: left claimant 0-4, right 5-9 */
const CF = { talk: 0, pressed: 1, shock: 2, end: 3, wait: 4 };
const ASSETS = [...Object.keys(ATLAS).map((k) => `/lost-and-found/${k}.webp`), '/lost-and-found/bg.webp', '/lost-and-found/bridge.webp'];

/** one painted frame, drawn so the sheet's tallest frame is h pixels tall (all frames of a sheet share one scale) */
function Spr({ sheet, i, h, className, style, title }: { sheet: string; i: number; h: number; className?: string; style?: React.CSSProperties; title?: string }) {
  const a = ATLAS[sheet];
  if (!a || !a.f[i]) return <span role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} data-sheet={sheet} data-frame={i} className={'lf-spr lf-missing ' + (className ?? '')} style={{ width: h * .7, height: h, ...style }} />;
  const f = a.f[i], s = h / a.ref;
  return <span aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} aria-label={title} data-sheet={sheet} data-frame={i} className={'lf-spr ' + (className ?? '')} style={{ width: Math.round(f[2] * s), height: Math.round(f[3] * s), backgroundImage: `url(/lost-and-found/${sheet}.webp)`, backgroundSize: `${a.w * s}px ${a.h * s}px`, backgroundPosition: `${-f[0] * s}px ${-f[1] * s}px`, ...style }} />;
}
/** a sprite stood on the stage floor: centred on x, feet at y (stage pixels) */
const At = ({ x, y, z = 1, children, className, style }: { x: number; y: number; z?: number; children: React.ReactNode; className?: string; style?: React.CSSProperties }) => (
  <div className={'lf-at ' + (className ?? '')} style={{ left: x, top: y, zIndex: z, ...style }}>{children}</div>
);
const ItemArt = ({ c, p, h, className, silhouette }: { c: Case; p: number; h: number; className?: string; silhouette?: boolean }) => {
  const it = c.pockets[p], [sh, i] = ITEM_ART[it.id];
  return <Spr sheet={sh} i={i} h={h} title={silhouette ? undefined : it.name} className={(className ?? '') + (silhouette ? ' lf-silhouette' : '')} />;
};

export default function LostAndFoundPage() {
  const sRef = useRef<Hearing | null>(null);
  const saveRef = useRef<Save>(freshSave());
  const sndRef = useRef<FoundSound | null>(null);
  const fxRef = useRef<Fx[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [screen, setScreenState] = useState<Screen>('title');
  const [panel, setPanelState] = useState<Panel>('');
  const [card, setCardState] = useState<Event | null>(null);
  const [, setVer] = useState(0);
  const [now, setNow] = useState(0);
  const [scale, setScale] = useState(1);
  const [save, setSaveState] = useState<Save>(freshSave());
  const screenRef = useRef<Screen>('title'), panelRef = useRef<Panel>(''), cardRef = useRef<Event | null>(null);
  const bump = useCallback(() => setVer((v) => v + 1), []);
  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s); }, []);
  const setPanel = useCallback((p: Panel) => { panelRef.current = p; setPanelState(p); }, []);
  const setCard = useCallback((e: Event | null) => { cardRef.current = e; setCardState(e); }, []);
  const setSave = useCallback((sv: Save) => { saveRef.current = sv; setSaveState(sv); try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch { /* private mode */ } }, []);
  const fx = (kind: FxKind, o: Partial<Fx> = {}) => { fxRef.current = [...fxRef.current.filter((f) => f.kind !== kind), { kind, at: performance.now(), ...o }]; };
  const since = (kind: FxKind) => { const f = fxRef.current.find((e) => e.kind === kind); return f ? now - f.at : Infinity; };
  const fxOf = (kind: FxKind) => fxRef.current.find((e) => e.kind === kind);
  const snd = (n: Parameters<FoundSound['play']>[0]) => sndRef.current?.play(n);

  // load: save, art, the clock, the stage size
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* none */ }
    const sv = parseSave(raw); saveRef.current = sv; setSaveState(sv);
    sndRef.current = new FoundSound(() => saveRef.current.sound);
    let left = ASSETS.length, alive = true;
    const done = () => { if (--left <= 0 && alive) setReady(true); };
    for (const u of ASSETS) { const im = new Image(); im.onload = done; im.onerror = done; im.src = u; }
    const t = setInterval(() => setNow(performance.now()), 90);
    const fit = () => { const w = wrapRef.current?.clientWidth ?? SW; setScale(Math.min(w / SW, (window.innerHeight - 70) / SH)); };
    fit(); window.addEventListener('resize', fit);
    return () => { alive = false; clearInterval(t); window.removeEventListener('resize', fit); };
  }, []);

  const s = sRef.current;
  const c = s ? caseOf(s) : null;
  const presentFx = fxOf('present');
  const busy = !!presentFx && now - presentFx.at < 900;

  // ---------------------------------------------------------------- actions
  const beginCase = useCallback((ci: number) => {
    const st = startCase(ci, saveRef.current.open[CASES[ci].id] ?? []);
    sRef.current = st; fxRef.current = []; setCard(null); setPanel(''); setScreen('intro'); sndRef.current?.play('chime'); bump();
  }, [bump, setCard, setPanel, setScreen]);
  const leaveIntro = () => { const st = sRef.current; if (!st) return; setScreen(st.phase === 'hearing' ? 'hearing' : 'pockets'); fx('speaker'); snd('page'); bump(); };
  const doOpen = (p: number) => {
    const st = sRef.current; if (!st || screenRef.current !== 'pockets') return;
    if (openPocket(st, p)) { fx('open', { p }); snd('zip'); setSave(notePockets(saveRef.current, st)); bump(); }
  };
  const doBegin = () => { const st = sRef.current; if (!st) return; if (beginHearing(st)) { setScreen('hearing'); fx('speaker'); snd('chime'); bump(); } };
  const doSpeaker = (who: 0 | 1) => { const st = sRef.current; if (!st || busy || cardRef.current) return; if (st.speaker !== who && setSpeaker(st, who)) { fx('speaker'); snd('page'); bump(); } };
  const doSelect = (i: number) => { const st = sRef.current; if (!st || busy || cardRef.current) return; if (selectStmt(st, i)) { snd('pick'); bump(); } };
  const doPick = (p: number) => { const st = sRef.current; if (!st || busy || cardRef.current) return; if (pickItem(st, p)) { fx('pick', { p }); snd('pick'); bump(); } };
  const doPress = () => { const st = sRef.current; if (!st || busy || cardRef.current) return; if (press(st)) { fx('press'); snd('press'); bump(); } };
  const doPresent = () => {
    const st = sRef.current; if (!st || busy || cardRef.current) return;
    const pk = [...st.picked];
    const ev = present(st); if (!ev) return;
    fx('present', { p: pk[0] }); snd('present');
    const kind = ev.kind;
    setTimeout(() => {
      if (kind === 'wrong') snd('wrong'); else if (kind === 'recess') snd('recess'); else if (kind === 'crack' || kind === 'story') snd('crack'); else if (kind === 'break') { snd('break'); setTimeout(() => snd('gavel'), 500); }
      setCard({ ...ev, pockets: pk }); fx('card'); bump();
    }, 900);
    bump();
  };
  const closeCard = () => {
    const st = sRef.current, ev = cardRef.current; if (!st || !ev) return;
    setCard(null);
    if (ev.kind === 'break') { setSave(finishCase(saveRef.current, st)); fx('won'); setScreen('won'); snd('win'); }
    else snd('page');
    bump();
  };
  const toNext = () => { const st = sRef.current; if (!st) return; if (st.ci + 1 >= CASES.length) { setScreen('ending'); snd('win'); } else beginCase(st.ci + 1); bump(); };
  const openInspect = () => { const st = sRef.current; if (!st || busy || cardRef.current) return; if (!st.picked.length && st.opened.length) pickItem(st, st.opened[0]); setPanel('inspect'); snd('page'); bump(); };

  // keys
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    sndRef.current?.wake();
    const k = e.key, scr = screenRef.current, pn = panelRef.current;
    if (k === 'Escape') {
      e.preventDefault();
      if (pn === 'settings' || pn === 'reset') setPanel(scr === 'hearing' || scr === 'pockets' ? 'pause' : '');
      else if (pn) setPanel('');
      else if (scr === 'hearing' || scr === 'pockets' || scr === 'intro') setPanel('pause');
      else if (scr === 'log') setScreen('title');
      return;
    }
    if (pn === 'inspect' && (k === 'Enter' || k === ' ' || k === 'i' || k === 'I')) { e.preventDefault(); setPanel(''); return; }
    if (pn) return;
    const tgt = e.target as HTMLElement | null;
    // a focused menu or card button presses itself; stage buttons (statements, items, pockets) leave Enter/Space to the game
    if ((k === 'Enter' || k === ' ') && tgt && tgt.tagName === 'BUTTON' && !tgt.matches('.lf-stagebtn')) return;
    if (cardRef.current) { if (k === 'Enter' || k === ' ') { e.preventDefault(); closeCard(); } return; }
    if (scr === 'title' && (k === 'Enter' || k === ' ')) { e.preventDefault(); beginCase(firstOpen); return; }
    if (scr === 'intro' && (k === 'Enter' || k === ' ')) { e.preventDefault(); leaveIntro(); return; }
    if (scr === 'won' && (k === 'Enter' || k === ' ')) { e.preventDefault(); toNext(); return; }
    const st = sRef.current; if (!st) return;
    if (scr === 'pockets') {
      if (/^[1-7]$/.test(k)) { e.preventDefault(); doOpen(Number(k) - 1); return; }
      if (k === 'Enter' || k === ' ') { e.preventDefault(); doBegin(); return; }
    }
    if (scr === 'hearing') {
      const n = visible(st, st.speaker).length;
      if (k === 'ArrowUp') { e.preventDefault(); doSelect((st.sel + n - 1) % n); return; }
      if (k === 'ArrowDown') { e.preventDefault(); doSelect((st.sel + 1) % n); return; }
      if (k === 'Tab' || k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); doSpeaker(k === 'ArrowLeft' ? 0 : k === 'ArrowRight' ? 1 : (1 - st.speaker) as 0 | 1); return; }
      if (/^[1-5]$/.test(k)) { e.preventDefault(); const p = st.opened[Number(k) - 1]; if (p != null) doPick(p); return; }
      if (k === 'q' || k === 'Q') { e.preventDefault(); doPress(); return; }
      if (k === 'e' || k === 'E' || k === 'Enter' || k === ' ') { e.preventDefault(); doPresent(); return; }
      if (k === 'i' || k === 'I') { e.preventDefault(); openInspect(); return; }
    }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); const w = () => sndRef.current?.wake(); window.addEventListener('keydown', h); window.addEventListener('pointerdown', w); return () => { window.removeEventListener('keydown', h); window.removeEventListener('pointerdown', w); }; }, []);

  const firstOpen = useMemo(() => { for (const cc of CASES) if (!save.done.includes(cc.n)) return cc.n - 1; return 0; }, [save]);

  // ---------------------------------------------------------------- poses (each action has its own painted frames)
  const blink = (period: number, len: number, off = 0) => ((now + off) % period) < len;
  const alt = (ms: number, off = 0) => Math.floor((now + off) / ms) % 2;
  const poses = useMemo(() => {
    if (!s || !c) return null;
    const ev = card ?? s.last, cardT = since('card'), pt = presentFx ? now - presentFx.at : Infinity;
    const winT = since('won');
    const won = screen === 'won';
    // Dora
    let dora: [string, number] = ['doraA', blink(3400, 260) ? 1 : 0], doraAnim = 'idle';
    if (pt < 900) { dora = ['doraA', pt < 450 ? 4 : 5]; doraAnim = 'present'; }
    else if (won || (card && card.kind !== 'wrong' && card.kind !== 'recess')) { dora = ['doraB', 2 + alt(320)]; doraAnim = 'cheer'; }
    else if (card && (card.kind === 'wrong' || card.kind === 'recess')) { dora = ['doraB', 4 + (cardT < 900 ? 0 : 1)]; doraAnim = 'oops'; }
    else if (panel === 'inspect') { dora = ['doraB', alt(900)]; doraAnim = 'inspect'; }
    else if (since('press') < 1500) { dora = ['doraA', since('press') < 700 ? 2 : 3]; doraAnim = 'press'; }
    // Enzo
    let enzo: [string, number] = ['enzoA', blink(2900, 260, 900) ? 1 : 0], enzoAnim = 'idle', enzoX = 1090;
    const ot = since('open'), op = fxOf('open')?.p;
    if (screen === 'pockets' && ot < 1300 && op != null) { enzo = ['enzoA', ot < 650 ? 2 : 3]; enzoAnim = 'unzip'; enzoX = pocketX(op); }
    else if (screen === 'pockets' && s.opened.length < POCKETS_TO_OPEN) { enzo = ['enzoB', 4 + alt(1100)]; enzoAnim = 'rummage'; enzoX = 1180; }
    else if (screen === 'pockets') { enzo = ['enzoA', 0]; enzoX = 1180; }
    else if (won) { enzo = ['enzoB', alt(300)]; enzoAnim = 'cheer'; }
    else if (card && (card.kind === 'wrong' || card.kind === 'recess')) { enzo = ['enzoB', 2 + (cardT < 900 ? 0 : 1)]; enzoAnim = 'shrug'; }
    else if (pt < 900) { enzo = ['enzoA', 5]; enzoAnim = 'holdup'; }
    else if (since('pick') < 900) { enzo = ['enzoA', 4]; enzoAnim = 'hand'; }
    else if (card) { enzo = ['enzoB', 5]; enzoAnim = 'found'; }
    // the judge
    let judge = blink(3800, 240) ? 1 : 0, judgeAnim = 'calm';
    if (won) { judge = winT < 700 ? 5 : 7; judgeAnim = winT < 700 ? 'gavel' : 'smile'; }
    else if (card?.kind === 'break') { judge = cardT < 500 ? 4 : 5; judgeAnim = 'gavel'; }
    else if (card?.kind === 'recess') { judge = 6; judgeAnim = 'recess'; }
    else if (card?.kind === 'wrong' || (s.patience <= 2 && screen === 'hearing')) { judge = 3; judgeAnim = 'frown'; }
    else if (since('press') < 2000 || card) { judge = 2; judgeAnim = 'listen'; }
    // claimants
    const cl = ([0, 1] as const).map((who) => {
      const base = who === 0 ? 0 : 5, isOwner = c.claimants[who].owner;
      let f = CF.wait, anim = 'wait';
      if (won) { f = CF.end; anim = isOwner ? 'joy' : 'sheepish'; }
      else if (card && card.who === who && (card.kind === 'crack' || card.kind === 'story' || card.kind === 'break')) { f = CF.shock; anim = 'shock'; }
      else if (screen === 'pockets') { f = CF.talk; anim = 'claim'; }
      else if (s.speaker === who) {
        if (since('press') < 1800 && ev?.who === who) { f = CF.pressed; anim = 'pressed'; }
        else { f = CF.talk; anim = 'talk'; }
      }
      if (s.crack[who] && !won && anim === 'wait') anim = 'waitCracked';
      return { f: base + f, anim };
    });
    return { dora, doraAnim, enzo, enzoAnim, enzoX, judge, judgeAnim, cl };
  }, [s, c, now, card, panel, screen, presentFx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dora's note: always says what to do next
  const hint = useMemo(() => {
    if (!s || !c || card || busy) return '';
    if (screen === 'pockets') {
      const left = pocketsLeft(s);
      if (left > 0) return `Pick ${left === POCKETS_TO_OPEN ? 'five pockets' : left === 1 ? 'one more pocket' : `${left} more pockets`} for Enzo to open (keys 1 to 7). The shape through the fabric hints at what is inside.`;
      return 'Five pockets open. Start the hearing (Enter).';
    }
    if (screen !== 'hearing') return '';
    const st = selected(s), other = c.claimants[1 - s.speaker].short;
    if (!s.picked.length) {
      if (c.n === 2 && !s.revealed.length) return 'Too vague to catch? Press (Q) a statement and the claimant says more.';
      return `Pick a statement (↑ ↓), then an item below (1 to 5) that shows it can't be true. Tab hears ${other}.`;
    }
    const it = s.picked.map((p) => c.pockets[p]);
    if (canPair(s) && it.length === 1 && it[0].half) return 'That is half a picture. Pick its other half too (another number), then Present.';
    return `Present the ${it.map((x) => x.name).join(' and the ')} against “${st?.text ?? ''}”? Press E or Enter.`;
  }, [s, c, card, busy, screen, now]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const w = window as unknown as { __lostfound?: () => unknown };
    w.__lostfound = () => {
      const st = sRef.current, cc = st ? caseOf(st) : null;
      return {
        screen: screenRef.current, panel: panelRef.current, card: cardRef.current, save: saveRef.current, ready,
        case: cc?.id ?? '', n: cc?.n ?? 0, phase: st?.phase ?? '', opened: st?.opened ?? [], patience: st?.patience ?? 0, speaker: st?.speaker ?? 0, sel: st?.sel ?? 0,
        picked: st?.picked ?? [], round: st?.round ?? [0, 0], crack: st?.crack ?? [false, false], broken: st?.broken ?? null, wrongs: st?.wrongs ?? 0, recesses: st?.recesses ?? 0,
        revealed: st?.revealed ?? [], caught: st?.caught ?? [], last: st?.last ?? null,
        statements: st ? ([0, 1] as const).map((w2) => visible(st, w2).map((x) => ({ id: x.id, text: x.text, attr: x.attr ?? null, value: x.value ?? null }))) : [],
        items: st && cc ? st.opened.map((p) => ({ p, id: cc.pockets[p].id, shows: cc.pockets[p].shows, half: cc.pockets[p].half ?? null })) : [],
        hint, poses, next: st && st.phase === 'hearing' ? nextMove(st) : null,
      };
    };
  });

  // ---------------------------------------------------------------- render pieces
  const stageBg = c?.stage === 'bridge' ? '/lost-and-found/bridge.webp' : '/lost-and-found/bg.webp';

  const bars = s && c && (
    <div className="lf-bars">
      {([0, 1] as const).map((who) => {
        const cl = c.claimants[who], broken = s.broken === who, cracked = s.crack[who];
        return (
          <button type="button" key={who} className={'lf-bar lf-stagebtn lf-bar' + who + (s.speaker === who && screen === 'hearing' ? ' lf-speaking' : '')} onClick={() => doSpeaker(who)} disabled={screen !== 'hearing'} aria-label={`${cl.name}'s claim: ${broken ? 'broken' : cracked ? 'cracked' : 'whole'}. Hear ${cl.short}'s testimony.`}>
            <span className="lf-bar-slot"><i className={broken ? 'lf-empty' : cracked ? 'lf-half' : ''} /></span>
            {(cracked || broken) && <span className={'lf-bar-crack' + (broken ? ' lf-bar-broken' : '')}><Spr sheet="ui" i={UI.crack} h={broken ? 86 : 56} /></span>}
            <span className="lf-portrait"><Spr sheet={CL_SHEET[s.ci]} i={(who === 0 ? 0 : 5) + CF.wait} h={300} /></span>
            <span className="lf-bar-name">{cl.short}{broken ? ': broken' : cracked ? ': cracked' : ''}</span>
          </button>
        );
      })}
      <div className="lf-patience" role="meter" aria-label="The mousedeer's patience" aria-valuemin={0} aria-valuemax={MAX_PATIENCE} aria-valuenow={s.patience}>
        {Array.from({ length: MAX_PATIENCE }, (_, i) => <Spr key={i} sheet={i < s.patience ? ORCHID[0] : WILTED[0]} i={i < s.patience ? ORCHID[1] : WILTED[1]} h={46} className={i < s.patience ? 'lf-orchid' : 'lf-wilted'} />)}
        <span className="lf-patience-label">Patience {s.patience}/{MAX_PATIENCE}</span>
      </div>
    </div>
  );

  const stage = s && c && poses && (
    <div className="lf-scene">
      <img className="lf-bg" src={stageBg} alt="" draggable={false} />
      <At x={c.stage === 'bridge' ? 660 : 700} y={600} z={2}><Spr sheet="judge" i={poses.judge} h={250} className={'lf-judge-' + poses.judgeAnim} /></At>
      {!(screen === 'won' && c.n !== 3) && <At x={c.stage === 'bridge' ? 840 : 940} y={628} z={3}><Spr sheet="goods" i={GOODS[s.ci]} h={c.n === 1 ? 165 : 150} title={`The lost ${c.item}`} className="lf-goods" /></At>}
      {([0, 1] as const).map((who) => (
        <At key={who} x={who === 0 ? 165 : 1371} y={890} z={4} className={'lf-cl lf-cl-' + poses.cl[who].anim}>
          <span className={'lf-face' + (CL_FLIP[s.ci][who] ? ' lf-flip' : '')}><Spr sheet={CL_SHEET[s.ci]} i={poses.cl[who].f} h={440} /></span>
        </At>
      ))}
      {screen !== 'pockets' && <At x={470} y={880} z={6} className={'lf-dora lf-dora-' + poses.doraAnim}>
        <Spr sheet={poses.dora[0]} i={poses.dora[1]} h={290} />
        {poses.doraAnim === 'present' && presentFx?.p != null && <span className="lf-held lf-held-dora"><ItemArt c={c} p={presentFx.p} h={110} /></span>}
      </At>}
      <At x={poses.enzoX} y={screen === 'pockets' ? 616 : 880} z={screen === 'pockets' ? 12 : 6} className={'lf-enzo lf-enzo-' + poses.enzoAnim}>
        <Spr sheet={poses.enzo[0]} i={poses.enzo[1]} h={screen === 'pockets' ? 230 : 280} />
        {poses.enzoAnim === 'hand' && s.picked[0] != null && <span className="lf-held lf-held-enzo"><ItemArt c={c} p={s.picked[s.picked.length - 1]} h={90} /></span>}
      </At>
    </div>
  );

  const pocketsUi = s && c && screen === 'pockets' && (
    <>
      {([0, 1] as const).map((who) => (
        <div key={who} className={'lf-opening lf-opening' + who} role="note"><b>{c.claimants[who].name}</b><span>“{c.claimants[who].opening}”</span></div>
      ))}
      <div className="lf-pockets" role="group" aria-label={`The ${c.item}'s seven pockets`}>
        <div className="lf-pockets-head"><b>The {c.item}, found at {c.found}: {pocketsLeft(s)} of {POCKETS_TO_OPEN} pockets left to open</b></div>
        <div className="lf-pocket-row">
          {c.pockets.map((it, p) => {
            const open = s.opened.includes(p);
            return (
              <button type="button" key={p} className={'lf-pocket lf-stagebtn' + (open ? ' lf-open' : '')} onClick={() => doOpen(p)} disabled={open || pocketsLeft(s) === 0} aria-label={open ? `${it.pocket}: ${it.name}` : `Open the ${it.pocket} (key ${p + 1}): ${it.cue}`}>
                <span className="lf-pocket-art">
                  <Spr sheet={open ? POCKET_OPEN[0] : POCKET_ZIP[0]} i={open ? POCKET_OPEN[1] : POCKET_ZIP[1]} h={96} className="lf-pocket-bg" />
                  <span className="lf-pocket-item"><ItemArt c={c} p={p} h={open ? 80 : 64} silhouette={!open} /></span>
                </span>
                <kbd>{p + 1}</kbd>
                <b>{it.pocket}</b>
                <small>{open ? it.name : it.cue}</small>
              </button>
            );
          })}
        </div>
        <button type="button" className="lf-btn lf-main lf-begin" disabled={pocketsLeft(s) > 0} onClick={doBegin}>Start the hearing <kbd>Enter</kbd></button>
      </div>
    </>
  );

  const st = s && screen === 'hearing' ? selected(s) : null;
  const ev = s?.last;
  const hearingUi = s && c && screen === 'hearing' && (
    <>
      <div className={'lf-testimony lf-t' + s.speaker} role="region" aria-label={`${c.claimants[s.speaker].name}'s testimony`}>
        <div className="lf-tabs" role="tablist">
          {([0, 1] as const).map((who) => <button type="button" role="tab" aria-selected={s.speaker === who} key={who} className={'lf-tab lf-stagebtn' + (s.speaker === who ? ' lf-on' : '')} onClick={() => doSpeaker(who)}>{c.claimants[who].name}{s.round[who] > 0 ? ' (new story)' : ''}</button>)}
          <span className="lf-tabkey"><kbd>Tab</kbd> switch</span>
        </div>
        <ol className="lf-stmts">
          {visible(s, s.speaker).map((x, i) => {
            const caught = s.caught.includes(x.id), isNew = s.revealed.includes(x.id);
            return (
              <li key={x.id}>
                <button type="button" className={'lf-stmt lf-stagebtn' + (s.sel === i ? ' lf-sel' : '') + (caught ? ' lf-caught' : '') + (isNew ? ' lf-new' : '')} onClick={() => doSelect(i)} aria-pressed={s.sel === i}>
                  <span className="lf-stmt-n">{i + 1}</span><span className="lf-stmt-text">{x.text}</span>{isNew && <em>new</em>}{caught && <em className="lf-caught-tag">fib caught</em>}
                </button>
              </li>
            );
          })}
        </ol>
        {hint && <div className="lf-hint lf-hint-card" role="status">{hint}</div>}
        {ev && (ev.kind === 'press' || ev.kind === 'reveal') && ev.who === s.speaker && (
          <div className="lf-reply" role="status"><b>{c.claimants[ev.who].short}:</b> “{ev.line}”{ev.kind === 'reveal' && <em> A new statement joins the testimony.</em>}</div>
        )}
      </div>
      <div className="lf-strip" role="group" aria-label="Items from the opened pockets">
        <div className="lf-slots">
          {s.opened.map((p, k) => {
            const it = c.pockets[p], on = s.picked.includes(p);
            return (
              <button type="button" key={p} className={'lf-slot lf-stagebtn' + (on ? ' lf-on' : '')} onClick={() => doPick(p)} aria-pressed={on} aria-label={`Item ${k + 1}: ${it.name}. ${it.caption}`}>
                <kbd>{k + 1}</kbd>
                <ItemArt c={c} p={p} h={90} />
                <span>{it.name}</span>
              </button>
            );
          })}
        </div>
        <div className="lf-caption" role="status">{s.picked.length ? s.picked.map((p) => c.pockets[p].caption).join('  ·  ') : `Click an item to read what it shows.${canPair(s) ? ' Click a second item to present two together.' : ''}`}</div>
        <div className="lf-actions">
          <button type="button" className="lf-btn" onClick={doPress} disabled={!st || busy}>Press <kbd>Q</kbd></button>
          <button type="button" className="lf-btn lf-main" onClick={doPresent} disabled={!st || !s.picked.length || busy || s.caught.includes(st?.id ?? '')}>Present <kbd>E</kbd></button>
          <button type="button" className="lf-btn" onClick={openInspect} disabled={busy}>Inspect <kbd>I</kbd></button>
        </div>
      </div>
    </>
  );

  const cardUi = s && c && card && (() => {
    const cl = c.claimants[card.who ?? 0], pk = card.pockets ?? [];
    const pair = pk.length === 2 ? factsOf(c, pk).pair : null;
    const bad = card.kind === 'wrong' || card.kind === 'recess';
    const title = { wrong: 'That doesn’t fit', recess: 'Recess!', crack: 'Cracked!', story: 'Cracked! A new story…', break: 'Claim broken!' }[card.kind as 'wrong'] ?? '';
    return (
      <div className="lf-overlay lf-dim">
        <div className={'lf-card lf-event ' + (bad ? 'lf-bad' : 'lf-good')} role="dialog" aria-label={title}>
          <h2>{title}</h2>
          <div className="lf-card-items">
            {pair ? <Spr sheet={PAIR_ART[pair.id][0]} i={PAIR_ART[pair.id][1]} h={150} title={`the ${pair.name}, put together`} /> : pk.map((p) => <ItemArt key={p} c={c} p={p} h={130} />)}
            {card.kind === 'break' && <Spr sheet="ui" i={UI.burst} h={150} className="lf-burst" />}
          </div>
          {bad ? <p className="lf-why">{card.line}</p> : <p className="lf-shown">{card.shown}</p>}
          {!bad && card.line && <p className="lf-quote"><b>{cl.short}:</b> “{card.line}”</p>}
          {card.judge && <p className="lf-judge-line">{card.kind === 'wrong' ? `${card.judge} (Patience ${s.patience}/${MAX_PATIENCE})` : card.judge}</p>}
          {card.kind === 'recess' && <p className="lf-small">Mistakes are cheap: the hearing starts again with the same five pockets open.</p>}
          <button type="button" className="lf-btn lf-main" autoFocus onClick={closeCard}>{card.kind === 'break' ? `Hand it back to ${c.claimants[ownerOf(c)].short}` : card.kind === 'recess' ? 'Start the hearing again' : 'Back to the hearing'} <kbd>Enter</kbd></button>
        </div>
      </div>
    );
  })();

  const inspectUi = s && c && panel === 'inspect' && (
    <div className="lf-overlay lf-dim" onClick={() => setPanel('')}>
      <div className="lf-card lf-inspect" role="dialog" aria-label="Inspect" onClick={(e) => e.stopPropagation()}>
        <h2>{s.picked.length ? s.picked.map((p) => c.pockets[p].name).join(' and ') : 'Nothing picked'}</h2>
        <div className="lf-inspect-items">{s.picked.map((p) => <div key={p} className="lf-inspect-one"><ItemArt c={c} p={p} h={260} /><small>from the {c.pockets[p].pocket}</small></div>)}</div>
        {s.picked.map((p) => <p key={p} className="lf-shown">{c.pockets[p].caption}</p>)}
        <button type="button" className="lf-btn lf-main" autoFocus onClick={() => setPanel('')}>Close <kbd>I</kbd></button>
      </div>
    </div>
  );

  const logbook = (
    <div className="lf-scene">
      <img className="lf-bg" src="/lost-and-found/bg.webp" alt="" draggable={false} />
      <div className="lf-overlay">
        <div className="lf-card lf-log" role="dialog" aria-label="The lost-property logbook">
          <h2>The lost-property logbook</h2>
          <p className="lf-sub">Each case won gets a stamp; a case won with no wrong presents gets a star too.</p>
          <div className="lf-cases">
            {CASES.map((cc, ci) => {
              const open = caseOpen(save, cc.n), done = save.done.includes(cc.n), star = save.stars.includes(cc.n);
              return (
                <button type="button" key={cc.id} className={'lf-case' + (done ? ' lf-done' : '') + (open ? '' : ' lf-locked')} disabled={!open} onClick={() => beginCase(ci)} aria-label={`Case ${cc.n}: ${cc.title}${done ? ', stamped' : ''}${star ? ', with a star' : ''}${open ? '' : ', locked'}`}>
                  <Spr sheet="goods" i={GOODS[ci]} h={90} />
                  <b>Case {cc.n}: {cc.title}</b><span>{cc.found} · {cc.newThing}</span>
                  {done && <Spr sheet="ui" i={UI.stamp} h={64} className="lf-imprint" />}
                  {star && <Spr sheet="ui" i={UI.star} h={44} className="lf-starbadge" />}
                  {!open && <em>Locked</em>}
                </button>
              );
            })}
          </div>
          <button type="button" className="lf-btn" onClick={() => setScreen('title')}>Back <kbd>Esc</kbd></button>
        </div>
      </div>
    </div>
  );

  return (
    <main className="lf-root" data-ready={ready ? 'true' : 'false'}>
      <div className="lf-head">
        <Link className="lf-back" href="/">← Arcade</Link>
        <h1>Lost and Found, Changi</h1>
        <span className="lf-tagline">Whose is it really? A hearing at the Jewel&apos;s lost-property counter</span>
      </div>
      <div className="lf-wrap" ref={wrapRef}>
        <div className="lf-frame" style={{ width: SW * scale, height: SH * scale }}>
          <div className="lf-stage" style={{ transform: `scale(${scale})` }}>
            {!ready && <div className="lf-loading">Opening the counter…</div>}
            {ready && screen === 'title' && (
              <div className="lf-scene">
                <img className="lf-bg" src="/lost-and-found/bg.webp" alt="" draggable={false} />
                <At x={560} y={930} z={3} className="lf-dora lf-dora-idle"><Spr sheet="doraA" i={blink(3400, 260) ? 1 : 0} h={320} /></At>
                <At x={980} y={930} z={3} className="lf-enzo lf-enzo-idle"><Spr sheet="enzoA" i={blink(2900, 260, 900) ? 1 : 0} h={310} /></At>
                <At x={768} y={600} z={2}><Spr sheet="judge" i={blink(3800, 240) ? 1 : 0} h={250} className="lf-judge-calm" /></At>
                <div className="lf-titlecard">
                  <h2>Lost and Found, Changi</h2>
                  <p>Two travellers claim the same lost item. Enzo opens five pockets, Dora questions both claimants, and the luggage itself shows who is fibbing.</p>
                  <div className="lf-row">
                    <button type="button" className="lf-btn lf-main" autoFocus onClick={() => beginCase(firstOpen)}>{save.done.length ? (save.done.length >= CASES.length ? 'Play case 1 again' : `Continue: case ${firstOpen + 1}`) : 'Open the counter'}</button>
                    <button type="button" className="lf-btn" onClick={() => setScreen('log')}>Logbook</button>
                    <button type="button" className="lf-btn" onClick={() => setPanel('settings')}>Settings</button>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'log' && logbook}
            {ready && s && c && (screen === 'intro' || screen === 'pockets' || screen === 'hearing' || screen === 'won') && (
              <>
                {stage}
                {bars}
                {pocketsUi}
                {hearingUi}
                {hint && screen === 'pockets' && <div className="lf-hint lf-hint-top" role="status">{hint}</div>}
                <div className="lf-topbar">
                  <button type="button" className="lf-btn lf-small" onClick={() => setPanel('pause')}>Pause <kbd>Esc</kbd></button>
                  <span className="lf-casetag">Case {c.n} · {c.title}</span>
                </div>
                {cardUi}
              </>
            )}
            {ready && screen === 'intro' && s && c && (
              <div className="lf-overlay lf-dim">
                <div className="lf-card" role="dialog" aria-label={`Case ${c.n}`}>
                  <h2>Case {c.n}: {c.title}</h2>
                  <div className="lf-row lf-center"><Spr sheet="goods" i={GOODS[s.ci]} h={120} /></div>
                  <p className="lf-lead">Found at {c.found}. {c.claimants[0].name} and {c.claimants[1].name} both say it is theirs.</p>
                  <p className="lf-teach"><b>New:</b> {c.teach}</p>
                  <p className="lf-small">{c.n > 1 ? 'Pressing is free. ' : ''}A wrong present costs one of the mousedeer&apos;s {MAX_PATIENCE} orchids of patience; run out and the hearing simply starts again, with the same pockets open.</p>
                  <button type="button" className="lf-btn lf-main" autoFocus onClick={leaveIntro}>{s.phase === 'hearing' ? 'Back to the hearing' : 'Open the pockets'} <kbd>Enter</kbd></button>
                </div>
              </div>
            )}
            {ready && screen === 'won' && s && c && (
              <div className="lf-overlay lf-dim lf-bottom">
                <div className="lf-card" role="dialog" aria-label="Case stamped">
                  <h2>Case {c.n} stamped!</h2>
                  <div className="lf-row lf-center"><Spr sheet="ui" i={UI.stamp} h={110} className="lf-thump" />{starEarned(s) && <Spr sheet="ui" i={UI.star} h={90} />}</div>
                  <p className="lf-lead">{c.claimants[ownerOf(c)].name} gets the {c.item} back.</p>
                  <p className="lf-small">{starEarned(s) ? 'Not one wrong present: a star for the logbook.' : `Won with ${s.wrongs} wrong present${s.wrongs === 1 ? '' : 's'}. Play it again any time for a star.`}</p>
                  <div className="lf-row">
                    <button type="button" className="lf-btn lf-main" autoFocus onClick={toNext}>{s.ci + 1 >= CASES.length ? 'The end' : `Case ${s.ci + 2}`} <kbd>Enter</kbd></button>
                    <button type="button" className="lf-btn" onClick={() => setScreen('log')}>Logbook</button>
                  </div>
                </div>
              </div>
            )}
            {ready && screen === 'ending' && (
              <div className="lf-scene">
                <img className="lf-bg" src="/lost-and-found/bridge.webp" alt="" draggable={false} />
                <div className="lf-ending-row">
                  {CASES.map((cc, ci) => <Spr key={cc.id} sheet={CL_SHEET[ci]} i={(cc.claimants[0].owner ? 0 : 5) + CF.end} h={250} className="lf-hop" style={{ animationDelay: `${ci * .15}s` }} />)}
                </div>
                <At x={560} y={1000} z={5} className="lf-dora"><Spr sheet="doraB" i={2 + alt(320)} h={260} /></At>
                <At x={980} y={1000} z={5} className="lf-enzo"><Spr sheet="enzoB" i={alt(300, 150)} h={250} /></At>
                <div className="lf-overlay lf-top">
                  <div className="lf-card" role="dialog" aria-label="Every case closed">
                    <h2>Every lost thing, home again</h2>
                    <p className="lf-lead">The suitcase, the pram, Kopi, the durians and the camera bag are all back with their owners. The mousedeer files the logbook, and Dora and Enzo treat everyone to teh tarik.</p>
                    <p className="lf-small">Stamps: {save.done.length}/{CASES.length} · Stars: {save.stars.length}/{CASES.length}</p>
                    <div className="lf-row">
                      <button type="button" className="lf-btn lf-main" autoFocus onClick={() => setScreen('log')}>Logbook</button>
                      <Link className="lf-btn" href="/">Back to the arcade</Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {inspectUi}
            {panel && panel !== 'inspect' && (
              <div className="lf-overlay lf-dim">
                {panel === 'pause' && (
                  <div className="lf-card" role="dialog" aria-label="Paused">
                    <h2>Paused</h2>
                    <div className="lf-col">
                      <button type="button" className="lf-btn lf-main" autoFocus onClick={() => setPanel('')}>Resume <kbd>Esc</kbd></button>
                      <button type="button" className="lf-btn" onClick={() => { if (s) beginCase(s.ci); }}>Restart the case (pockets stay open)</button>
                      <button type="button" className="lf-btn" onClick={() => { setPanel(''); setCard(null); setScreen('log'); }}>Logbook</button>
                      <button type="button" className="lf-btn" onClick={() => setPanel('settings')}>Settings</button>
                      <Link className="lf-btn" href="/">Back to the arcade</Link>
                    </div>
                  </div>
                )}
                {panel === 'settings' && (
                  <div className="lf-card" role="dialog" aria-label="Settings">
                    <h2>Settings</h2>
                    <div className="lf-col">
                      <button type="button" className="lf-btn" aria-pressed={save.sound} onClick={() => { setSave({ ...saveRef.current, sound: !saveRef.current.sound }); sndRef.current?.wake(); }}>Sound: {save.sound ? 'On' : 'Off'}</button>
                      <button type="button" className="lf-btn" onClick={() => setPanel('reset')}>Reset progress</button>
                      <button type="button" className="lf-btn lf-main" autoFocus onClick={() => setPanel(screen === 'hearing' || screen === 'pockets' ? 'pause' : '')}>Back</button>
                    </div>
                    <p className="lf-small">Keys: 1 to 7 open pockets; in the hearing ↑ ↓ pick a statement, Tab switches claimant, 1 to 5 pick items, Q presses, E or Enter presents, I inspects, Esc pauses.</p>
                  </div>
                )}
                {panel === 'reset' && (
                  <div className="lf-card" role="dialog" aria-label="Reset progress">
                    <h2>Reset progress?</h2>
                    <p className="lf-lead">This wipes every stamp, star and opened pocket from the logbook.</p>
                    <div className="lf-row">
                      <button type="button" className="lf-btn lf-danger" onClick={() => { setSave({ ...freshSave(), sound: saveRef.current.sound }); sRef.current = null; setCard(null); setPanel(''); setScreen('title'); }}>Yes, reset</button>
                      <button type="button" className="lf-btn lf-main" autoFocus onClick={() => setPanel('settings')}>Keep my stamps</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <section className="lf-help">
        <h2>How to play</h2>
        <p>Two travellers claim the same lost item. First pick five of the luggage&apos;s seven pockets for Enzo to open: the shape through the fabric hints at what is inside, and every choice of five can still win. In the hearing, pick a statement and <b>Press</b> it to hear more, or <b>Present</b> an item that shows it can&apos;t be true. A caught fib breaks the claim, and the other traveller gets the item back. From case 3, present two torn halves together. A wrong present costs one orchid of patience; lose all four and the hearing starts again with the same pockets.</p>
        <p><b>Keys:</b> <kbd>1</kbd>–<kbd>7</kbd> open pockets, <kbd>↑</kbd> <kbd>↓</kbd> pick a statement, <kbd>Tab</kbd> switches claimant, <kbd>1</kbd>–<kbd>5</kbd> pick items, <kbd>Q</kbd> presses, <kbd>E</kbd> or <kbd>Enter</kbd> presents, <kbd>I</kbd> inspects, <kbd>Esc</kbd> pauses.</p>
      </section>
    </main>
  );
}

/** the stage x of pocket p's tile in the pocket row (for Enzo to stand over while he unzips it) */
function pocketX(p: number) { return 341 + p * 142; }
