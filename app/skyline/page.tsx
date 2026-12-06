'use client';
// Skyline Guardians: the page. Keys and mouse, the fixed 60 Hz loop, the HUD (one line saying what to do next and one
// marker or edge arrow pointing at it), the stage cards, pause, the fail and results cards and the save. Free Flight
// (F on the start card) swaps in its own HUD (stars, tokens, rooftops, the course clock) and the log (L). Crossing into
// another district shows its name in a short banner. G on the start or pause card opens the Workshop (the suit upgrades,
// bought with stars: lib/skyline-suits.ts), where the hero turns on the void-deck mat. Rules in
// lib/skyline-game.ts and lib/skyline-free.ts, drawing in lib/skyline-scene.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { LAND_ORDER, NONE, RINGS, SAVE_KEY, STAGES, SkylineGame, TPS, TurnEase, padById, parseSave, type Ev, type Input, type Save, type Who } from '@/lib/skyline-game';
import { ALL_KINDS, COURSES, SUIT_KINDS, EVENT_NAMES, FREE_KEY, FREE_KEY_V1, FREE_KEY_V2, FreeFlight, JETS, ROOFTOPS, SKIES, TOKENS, fmtT, freePad, migrateFree, parseFree, resumeWhere, type FreeSave, type SkyId } from '@/lib/skyline-free';
import type { Mark, SkylineScene } from '@/lib/skyline-scene';
import { PAINTS, SLOTS, SUIT_KEY, TRAINING, VERBS, VERB_ORDER, blocked, buy, equip, freshSuit, lifetime, nextUp, paintOpen, parseSuit, storyStars, tierOf, untrained, wallet, worn, STORY_STARS, FULL_STARS, type SlotId, type SuitSave, type VerbId } from '@/lib/skyline-suits';
import { SHOW, TRAIL } from '@/lib/skyline-night';
import { ChapterGame, savedName, type Meter } from '@/lib/skyline-story';
import { CHAPTERS, CHAPTER_ONE, KAKI_ONE } from '@/lib/skyline-chapters';
import { SAVE_KEY_V2, chapterStars, creditStage, parseSaveV2, recordV2, toV1, type SaveV2 } from '@/lib/skyline-story-save';
import { NO_PIP, stageKey, type Chapter } from '@/lib/skyline-story-kit';
import { RIDE_T, districtOfStation, stationById } from '@/lib/skyline-mrt';
import { districtById } from '@/lib/skyline-districts';
import { SkylineSound } from './sound';
import './skyline.css';

type Screen = 'start' | 'play' | 'results';
/** the chapters round (docs/skyline-chapters.md): the intro value for a chapter's opening card (Kaki's order, before stage 1's beacon) */
const OPENING = 99;
/** the ongoing story's end: the card after the last chapter built, and the locked card after chapter 9 */
const RESCHEDULED = 'Order rescheduled. New ETA: soon lah!';
/** each MRT line's own colour (the ride card's stripe) */
const LINE_COLOUR: Record<string, string> = { 'North South': '#d42e12', 'East West': '#009645', 'North East': '#9900aa', Circle: '#fa9e0d', Downtown: '#005ec4', 'Thomson-East Coast': '#9d5b25' };
/** a chapter stage's HUD icon, from what its goal asks for */
const KIND_ICON: Record<string, string> = { ring: 'hud-ring.webp', beacon: 'hud-ring.webp', pad: 'hud-pad.webp', drone: 'hud-drone.webp', worker: 'hud-worker.webp', boss: 'hud-boss.webp', item: 'hud-worker.webp' };
type Toast = { id: number; text: string };
/** what the chapter list shows for one chapter (chapter 1 is SkylineGame's own story; 10 is the locked "Coming soon") */
interface ListCard { n: number; name: string; district: string; stages: number; ready: boolean }
/** the HUD's chapter box: which chapter and stage, and a timed stage's seconds left */
interface ChapterHud { n: number; name: string; stage: number; of: number; title: string; time: number | null; meters: (Meter & { id: string })[]; lent: VerbId[] }
/** the MRT card (standing on a station) or the ride (the train moving) */
interface RideHud { phase: 'card' | 'ride'; at: string; to: string | null; list: string[]; k: number }
/** the MRT ride card's game: Free Flight's, or a chapter that runs its own hop (chapter 9's 9.2, its rules' `ride`) */
const rideOf = (g: SkylineGame | null) => {
  if (g instanceof FreeFlight) return { now: g.ride, list: g.rides, to: (id: string) => g.rideTo(id) };
  const r = g instanceof ChapterGame ? g.chapter.rules.ride : undefined;
  return r && g instanceof ChapterGame ? { now: r.now(g), list: r.list(g), to: (id: string) => r.to(g, id) } : null;
};
const stationName = (id: string | null) => (id ? stationById(id)?.name ?? id : '');
const stationLine = (id: string | null) => (id ? stationById(id)?.line ?? '' : '');
const stationWhere = (id: string) => { const d = districtOfStation(id); return d ? districtById(d).name : ''; };
type Pop = { id: number; text: string; tone: 'good' | 'bad' | 'info' };
interface FreeHud { stars: number; tokens: number; roofs: number; course: string; clock: string; event: string; left: string; time: number; secs: number;
  /** the night show (lib/skyline-night.ts): its step and line, each barge's hijack meter (0..1, or saved/lost), the photo hold */
  show: { title: string; line: string; barges: { k: number; saved: boolean; lost: boolean }[] | null; photo: boolean } | null }
interface PowerHud { verb: VerbId; key: string; on: boolean; ready: number; fresh: boolean; lent: boolean }
interface Hud { chapter: ChapterHud | null; edge: string | null; ride: RideHud | null; power: { now: number; max: number; list: PowerHud[] } | null; label: string; kind: string; mark: Mark; hp: number; max: number; who: Who; stage: number; active: boolean; count: string; icon: string; boss: number; keys: string; warn: boolean; air: boolean; near: boolean; free: FreeHud | null; top: [number, number, number][]; floor: number; goalB: number; goalW: number; pips: { x: number; y: number; a: number }[]; land: string | null; hd: number; flat: number }
/** the tab playing Free Flight writes a stamp here; another tab still open sees it and stops writing the save */
const FREE_OWNER = 'skyline-free-owner';
const FREE_KEYS = 'Fly anywhere in the city. Calls pop up near you: follow the marker. Gold hoops start time trials. Golden tokens and rooftops count too. L opens the log (and the sky: try Night)';
/** the night show's steps, as the HUD names them */
const SHOW_TITLE: Record<string, string> = { call: 'Marina Bay Lights', barges: 'Save the launch barges', trail: 'The light trail', finale: 'The finale', photo: 'Say cheese!' };
const art = (n: string) => `/art/skyline/${n}`;
const MOVE: Record<string, [number, number]> = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], KeyD: [0, 1] };
const TURN: Record<string, number> = { KeyQ: -1, ArrowLeft: -1, KeyE: 1, ArrowRight: 1 };
const ICON = ['hud-ring.webp', 'hud-pad.webp', 'hud-drone.webp', 'hud-worker.webp', 'hud-boss.webp'];
const HERO_NOTE: Record<Who, string> = { dora: 'Dora: the faster boost', enzo: 'Enzo: the wider blast' };
const POWER_NAME: Record<VerbId, string> = { shield: 'Shield', tractor: 'Tractor', pods: 'Rockets', dash: 'Dash' };
const POWER_KEY: Record<string, VerbId> = { KeyK: 'shield', KeyI: 'tractor', KeyU: 'pods', KeyX: 'dash' };
/** a call's clock for the HUD: the seconds left and the share of its time left (-1: no clock, as while carrying, when the call waits for the landing) */
/** the live drones other than the marked one that the player cannot see: off the screen, or hidden because they sit right
 *  between the camera and the hero. Each gets a small red pip at the screen's edge (or where it hides), pointing at it, so
 *  no hijacker is lost under the hero's feet */
const dronePips = (g: SkylineGame, sc: { screen(x: number, y: number, z: number): Mark; droneShown(id: number): boolean }) => {
  const q = g.goal(), out: { x: number; y: number; a: number }[] = [];
  for (const d of g.drones) {
    if (d.state === 'defeat' || d.kind === 'drill' || (d.tag && NO_PIP.has(d.tag)) || Math.hypot(d.x - q.x, d.y - q.y, d.z - q.z) < 0.5 || Math.hypot(d.x - g.hero.x, d.z - g.hero.z) > 120) continue;
    const m = sc.screen(d.x, d.y, d.z), a = Math.atan2(m.y - 0.5, m.x - 0.5); if (m.on && sc.droneShown(d.id)) continue;
    out.push(m.on ? { x: m.x, y: m.y, a: Math.PI / 2 } : { x: Math.min(0.95, Math.max(0.05, 0.5 + Math.cos(a) * 0.62)), y: Math.min(0.8, Math.max(0.2, 0.5 + Math.sin(a) * 0.62)), a });
    if (out.length >= 8) break;
  }
  return out;
};
const callClock = (e: { t: number; limit: number; item: string; kind: string } | null) => (!e || e.item === 'held' ? { time: -1, secs: 0 } : { time: Math.max(0, 1 - e.t / e.limit), secs: Math.max(0, Math.ceil((e.limit - e.t) / TPS)) });
/** the pad C would land on, for the cue; in the landing stage only the pad asked for (another pad is not offered) */
const padCue = (g: SkylineGame) => { const p = g.padUnder(); return p && g.funnels(p) ? p.name : null; };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** each visit flies its own seed, so Free Flight's first call (and the drones' draws) differ from one session to the next;
 *  `?seed=N` pins it (the browser tests use ?seed=7, the seed every session had before) */
let SESSION = 0;
const sessionSeed = () => {
  if (!SESSION) { const q = Number(new URLSearchParams(window.location.search).get('seed')); SESSION = q > 0 ? Math.floor(q) : 1 + Math.floor(Math.random() * 100000); }
  return SESSION;
};
/** `?mrt=1` turns Free Flight's MRT on before packet I does (MRT_ON): the browser tests ride the card with it */
const mrtFlag = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mrt') === '1';
export default function SkylinePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null), sceneRef = useRef<SkylineScene | null>(null), soundRef = useRef<SkylineSound | null>(null), deflectAt = useRef(0), gameRef = useRef<SkylineGame | null>(null), demoRef = useRef(new SkylineGame({ seed: 5 }));
  const [ready, setReady] = useState(false), [failed, setFailed] = useState('');
  const [screen, setScreenS] = useState<Screen>('start'), screenRef = useRef<Screen>('start'), [intro, setIntroS] = useState(-1), introRef = useRef(-1), [paused, setPausedS] = useState(false), pausedRef = useRef(false);
  const [save, setSaveS] = useState<Save>(() => parseSave(null)), saveRef = useRef(save), [hud, setHud] = useState<Hud | null>(null), [pops, setPops] = useState<Pop[]>([]), [fail, setFailS] = useState(''), failRef = useRef(''), [result, setResult] = useState<(SkylineGame['stats'] & { full: boolean; chapter: number }) | null>(null);
  const held = useRef(new Set<string>()), fireRef = useRef(false), tapRef = useRef(false), mouseFire = useRef(false), swapRef = useRef(false), look = useRef(0), drag = useRef(false), ids = useRef(0), winT = useRef(-1), log = useRef<string[]>([]), manual = useRef(false), plays = useRef(0), unlockedAt = useRef(-1e9), ease = useRef(new TurnEase());
  const fpsRef = useRef({ frames: 0, since: 0, avg: 0, samples: [] as number[] });
  // a dash: speed lines over the whole screen for a moment (the scene kicks the view wider at the same time)
  const [dashN, setDashN] = useState(0);
  const [banner, setBanner] = useState<{ id: number; name: string } | null>(null), bannerRef = useRef<{ id: number; name: string } | null>(null);
  const [free, setFreeS] = useState<FreeSave>(() => parseFree(null)), freeRef = useRef(free), [logOpen, setLogS] = useState(false), logRef = useRef(false);
  // the suit: shared by both heroes, saved under skyline-suit-v1; the Workshop is drawn instead of the city while open
  const [suit, setSuitS] = useState<SuitSave>(() => freshSuit()), suitRef = useRef(suit), [shop, setShopS] = useState<Who | null>(null), shopRef = useRef<Who | null>(null), podTap = useRef(false), dashTap = useRef(false);
  const setSuit = (x: SuitSave) => { suitRef.current = x; setSuitS(x); sceneRef.current?.setSuit(x); { const g = gameRef.current; if (g instanceof ChapterGame) g.rewear(x); else g?.wear(x); } try { localStorage.setItem(SUIT_KEY, JSON.stringify(x)); } catch { /* private window */ } };
  /** stars Free Flight has earned (the running game's count if one is on) */
  const freeStars = () => { const g = gameRef.current; return g instanceof FreeFlight ? g.save.stars : freeRef.current.stars; };
  const freeShows = () => { const g = gameRef.current; return g instanceof FreeFlight ? g.save.shows : freeRef.current.shows; };
  // opened with G in flight, the Workshop closes straight back to flight; from a card it goes back to that card
  const shopResume = useRef(false);
  const setShop = (w: Who | null) => { if (!w && shopResume.current) { shopResume.current = false; setPaused(false); } shopRef.current = w; setShopS(w); clearKeys(); };
  const setFree = (f: FreeSave) => { freeRef.current = f; setFreeS(f); try { localStorage.setItem(FREE_KEY, JSON.stringify(f)); } catch { /* private window */ } };
  const setLog = (o: boolean) => { logRef.current = o; setLogS(o); };
  const setScreen = (s: Screen) => { screenRef.current = s; setScreenS(s); };
  const setFail = (f: string) => { failRef.current = f; setFailS(f); };
  const clearKeys = () => { held.current.clear(); fireRef.current = false; tapRef.current = false; mouseFire.current = false; look.current = 0; drag.current = false; };
  const setIntro = (v: number) => { introRef.current = v; setIntroS(v); clearKeys(); };
  const setPaused = (p: boolean) => { if (!p) setLog(false); pausedRef.current = p; setPausedS(p); clearKeys(); if (p) { soundRef.current?.suspend(); if (document.pointerLockElement) document.exitPointerLock(); } else soundRef.current?.resume(); };
  // the story save is skyline-run-v2 (every chapter); `save` is chapter 1's view of it, and it is still written to
  // skyline-run-v1 too, so chapter 1 reads and saves exactly as before and an older build loses nothing
  const [story, setStoryS] = useState<SaveV2>(() => parseSaveV2(null, null)), storyRef = useRef(story);
  const setStory = (s: SaveV2) => { storyRef.current = s; setStoryS(s); const v1 = toV1(s); saveRef.current = v1; setSaveS(v1); try { localStorage.setItem(SAVE_KEY_V2, JSON.stringify(s)); localStorage.setItem(SAVE_KEY, JSON.stringify(v1)); } catch { /* private window */ } };
  /** the hero, help and sound switches (chapter 1's view): the rest of the save moves only through recordV2 */
  const setSave = (s: Save) => setStory({ ...storyRef.current, assist: s.assist, who: s.who, muted: s.muted });
  // the chapters: the registry's (chapter files, `ready` from LIVE), or a test's own through window.__skyline().chapters
  const [chapters, setChaptersS] = useState<Chapter[]>(CHAPTERS), chaptersRef = useRef(chapters), [forced, setForced] = useState(false);
  /** the chapter list and its Continue show once a chapter past the first is ready (packet I), or a test turns them on */
  const chOn = forced || chapters.some((c) => c.ready), chOnRef = useRef(chOn); chOnRef.current = chOn;
  const chapterOf = (n: number) => chaptersRef.current.find((c) => c.n === n) ?? null;
  const [list, setListS] = useState(false), listRef = useRef(false), [listSel, setListSelS] = useState(0), listSelRef = useRef(0);
  const setList = (o: boolean) => { listRef.current = o; setListS(o); };
  const setListSel = (i: number) => { listSelRef.current = i; setListSelS(i); };
  // Kaki's delivery-app toasts, and the MRT card's pick
  const [kaki, setKaki] = useState<Toast[]>([]), [rideSel, setRideSelS] = useState(0), rideSelRef = useRef(0);
  const setRideSel = (i: number) => { rideSelRef.current = i; setRideSelS(i); };
  const kakiPop = (text: string, ms = 5200) => { const id = ++ids.current; setKaki((k) => [...k.filter((x) => x.text !== text).slice(-1), { id, text }]); setTimeout(() => setKaki((k) => k.filter((x) => x.id !== id)), ms); };
  const mute = () => { const m = !saveRef.current.muted; soundRef.current?.setMuted(m); setSave({ ...saveRef.current, muted: m }); };
  const loopErr = useRef(false);
  const pop = (text: string, tone: Pop['tone'], ms = 1600) => { const id = ++ids.current; setPops((p) => [...p.filter((x) => x.text !== text).slice(-1), { id, text, tone }]); setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), ms); };
  /** the goal line and the pops under it, as [left, right, bottom + room for the marker's top half] in shares of the screen */
  /** the top of the key bar along the bottom (as a fraction of the height): the marker and its distance stay above it */
  // the goal box's widest: the room between the left column (the hero panel) and the right one (the tally, the call card), so
  // at 1024 px it wraps to more lines instead of running over both
  const goalRoom = () => { let l = 0, r = window.innerWidth; for (const el of document.querySelectorAll('.sg-who, .sg-tally, .sg-now, .sg-stage')) { const b = el.getBoundingClientRect(); if (b.width <= 0) continue; if (b.left + b.width / 2 < window.innerWidth / 2) l = Math.max(l, b.right); else r = Math.min(r, b.left); } const half = Math.min(window.innerWidth / 2 - l, r - window.innerWidth / 2) - 12; return half > 150 ? Math.round(half * 2) : 0; };
  const hudFloor = () => { const el = document.querySelector('.sg-help'); const r = el?.getBoundingClientRect(); return r && r.height > 0 ? r.top / window.innerHeight : 1; };
  const hudTop = () => [...document.querySelectorAll('.sg-goal, .sg-pops .sg-pop, .sg-who, .sg-tally, .sg-now, .sg-kakis, .sg-mrt')].map((el): [number, number, number] => { const r = el.getBoundingClientRect(); return [(r.left - 30) / window.innerWidth, (r.right + 30) / window.innerWidth, (r.bottom + 40) / window.innerHeight]; });
  const blur = () => (document.activeElement as HTMLElement | null)?.blur?.();

  const start = useCallback((stage = 0) => {
    const s = saveRef.current; gameRef.current = new SkylineGame({ seed: sessionSeed() + plays.current++ * 13, assist: s.assist, stage, who: s.who, run: stage > 0 ? s.run : null, suit: suitRef.current }); setShop(null); sceneRef.current?.reset(); sceneRef.current?.setSky('day');
    winT.current = -1; log.current = []; setPops([]); setKaki([]); setList(false); setFail(''); setResult(null); setPaused(false); setScreen('play'); setIntro(stage === 0 ? 0 : -1);
    if (stage > 0) pop(`Fly into the golden beacon to start Stage ${stage + 1}`, 'info', 3200); blur();
  }, []);
  /** a chapter (2 to 9): ChapterGame from its first stage (the opening card with Kaki's order, on the station) or from a
   *  saved stage (flying in towards that stage's beacon); chapter 1 is `start`, as it always was */
  const startChapter = useCallback((n: number, stage = 0, force = false) => {
    if (n === 1) { start(stage); return; }
    const c0 = chapterOf(n); if (!c0 || (!c0.ready && !force) || !c0.stages.length) return;
    const c = c0.ready ? c0 : { ...c0, ready: true };
    const s = storyRef.current, at = Math.max(0, Math.min(c.stages.length - 1, stage)), g = new ChapterGame({ chapter: c, seed: sessionSeed() + plays.current++ * 13, assist: s.assist, who: s.who, suit: suitRef.current, stage: at, run: at > 0 && s.chapter === n ? s.run : null });
    gameRef.current = g; setShop(null); sceneRef.current?.reset(); sceneRef.current?.setSky(c.stages[at].sky ?? 'day');
    winT.current = -1; log.current = []; setPops([]); setKaki([]); setList(false); setFail(''); setResult(null); setPaused(false); setScreen('play'); setIntro(at === 0 ? OPENING : -1);
    if (at > 0) pop(`Fly into the golden beacon to start Stage ${at + 1}`, 'info', 3200); blur();
  }, [start]);
  /** Free Flight: all of Marina Bay, no timer, no fail; progress from FREE_KEY, apart from the story's save */
  const startFree = useCallback(() => {
    const s = saveRef.current; gameRef.current = new FreeFlight({ seed: sessionSeed() + plays.current++ * 13, assist: s.assist, who: s.who, save: freeRef.current, suit: suitRef.current, ...(mrtFlag() ? { mrt: true } : {}) }); setShop(null); sceneRef.current?.reset(); sceneRef.current?.setSky(freeRef.current.sky);
    // this tab now owns the save: a stamp of its own (the save may be byte-identical, which fires no storage event) quiets another tab still open
    setFree((gameRef.current as FreeFlight).saveNow); try { localStorage.setItem(FREE_OWNER, `${Date.now()}-${Math.random()}`); } catch { /* private window */ }
    winT.current = -1; log.current = []; setPops([]); setKaki([]); setList(false); setFail(''); setResult(null); setPaused(false); setScreen('play'); setIntro(-1); pop('Free Flight: the whole city is yours', 'info', 2400); blur();
  }, []);
  const toStart = useCallback(() => { const g = gameRef.current; setShop(null); if (g instanceof FreeFlight) setFree(g.saveNow); sceneRef.current?.setSky('day'); soundRef.current?.night(false); setIntro(-1); gameRef.current = null; sceneRef.current?.reset(); setPaused(false); setFail(''); setScreen('start'); if (document.pointerLockElement) document.exitPointerLock(); blur(); }, []);
  /** where Continue goes: a ready chapter's saved stage (after a chapter is won, the next chapter's first), or chapter 1's saved stage */
  const contTarget = () => {
    const s2 = storyRef.current; if (s2.chapter > 1) { const c = chapterOf(s2.chapter); return c?.ready && c.stages.length ? { n: s2.chapter, stage: Math.min(s2.stage, c.stages.length - 1) } : null; }
    return saveRef.current.stage > 0 ? { n: 1, stage: saveRef.current.stage } : null;
  };
  /** the chapter list's cards: Marina Bay, chapters 2 to 9, and the locked "Chapter 10: coming soon" */
  const listCards = (): ListCard[] => [{ n: 1, name: CHAPTER_ONE.name, district: 'Satay, a crane worker and the crane-mech', stages: CHAPTER_ONE.stages, ready: true },
    ...chaptersRef.current.map((c) => ({ n: c.n, name: c.name, district: [c.district, ...(c.also ?? [])].map((d) => districtById(d).name).join(' & '), stages: c.stages.length, ready: c.ready && c.stages.length > 0 })),
    { n: 10, name: 'Coming soon', district: 'Kaki\u2019s next order', stages: 0, ready: false }];
  const playable = (c: ListCard) => c.ready && c.n <= storyRef.current.open;
  /** the chapter after n, if it can be played now */
  const nextReady = (n: number) => { const c = chapterOf(n + 1); return !!c && c.ready && c.stages.length > 0; };
  const retry = useCallback(() => { const g = gameRef.current; if (!g) return; g.retry(); sceneRef.current?.reset(); setFail(''); clearKeys(); blur(); }, []);

  const onEvent = useCallback((e: Ev, g: SkylineGame) => {
    soundRef.current?.event(e); sceneRef.current?.event(e, g); log.current.push(e.k); if (log.current.length > 300) log.current.shift();
    // the hero swapped in with Tab is the one the next flight starts with (story or Free Flight)
    if (e.k === 'switch' && saveRef.current.who !== e.who) setSave({ ...saveRef.current, who: e.who });
    // the suit's powers (both modes)
    if (e.k === 'nopower') { pop(`Not enough power for the ${POWER_NAME[e.verb].toLowerCase()}: wait a moment for the bar to refill`, 'bad', 1600); return; }
    if (e.k === 'shield' && e.pop) { pop('Shield popped: out of power', 'bad', 1400); return; }
    if (e.k === 'block') { pop('Blocked!', 'good', 700); return; }
    // the drone storm's shells: a glancing blast (said at most every few seconds), a bolt bounced home, a shell broken
    if (e.k === 'dash') setDashN((n) => n + 1);
    if (e.k === 'deflect') { if (performance.now() - deflectAt.current > 3500) { deflectAt.current = performance.now(); pop('Zing! A charged shell: hold K as its bolt comes to bounce it back', 'info', 2200); } return; }
    if (e.k === 'bounce') { pop('Bounced back!', 'good', 900); return; }
    if (e.k === 'shellbreak') { pop('Shell broken! Blast it now', 'good', 1400); return; }
    if (e.k === 'crack') { pop('Armour cracked! Now blast it', 'good', 1400); return; }
    if (e.k === 'reeled') { pop('Reeled in!', 'good', 900); return; }
    if (e.k === 'armor' && e.x !== undefined) { pop('Clang! That shell needs rockets (U)', 'info', 1400); return; }
    if (e.k === 'trainbeacon') { pop(`New power to try: follow the marker to the gold beacon`, 'info', 3000); return; }
    if (e.k === 'train') { pop(`${TRAINING[e.verb].name}: ${TRAINING[e.verb].text}`, 'info', 5200); return; }
    if (e.k === 'drill') { pop(`${e.n} of ${e.of}`, 'good', 700); return; }
    if (e.k === 'trained') { pop(e.stars ? `Training passed: the ${POWER_NAME[e.verb].toLowerCase()} is yours! +${e.stars} ★` : 'Training passed!', 'good', 3200); if (g instanceof FreeFlight) setFree(g.saveNow); if (g.suit) setSuit({ ...g.suit, trained: [...g.suit.trained] }); return; }
    if (e.k === 'trainfail') { pop('Out of time: fly back into the gold beacon to try again', 'bad', 3000); return; }
    if (e.k === 'splat') { pop('Splat! Foam: hold K when a drone flashes red', 'bad', 1400); return; }
    if (e.k === 'district') { const b = { id: ++ids.current, name: e.name }; bannerRef.current = b; setBanner(b); setTimeout(() => { if (bannerRef.current === b) { bannerRef.current = null; setBanner(null); } }, 2600); return; }
    // the chapters' generic events: Kaki's notifications (or a plain line), a power lent for the story; meters are read off the game
    if (e.k === 'toast') { if (e.from === 'kaki') kakiPop(e.text); else pop(e.text, 'info', 3200); return; }
    if (e.k === 'meter') return;
    if (e.k === 'lend') { pop(`Lent to you: the ${POWER_NAME[e.verb].toLowerCase()} (${VERBS[e.verb].label})`, 'good', 3600); return; }
    if (g instanceof FreeFlight) {
      const keep = () => setFree(g.saveNow);
      // the MRT: the card opens on a station (its pick back to the top), the train leaves, and arrives
      if (e.k === 'ride') {
        if (e.phase === 'open') setRideSel(0);
        else if (e.phase === 'arrive' && e.to) { pop(`Doors opening: ${stationName(e.to)}`, 'good', 2400); const b = { id: ++ids.current, name: stationWhere(e.to) }; bannerRef.current = b; setBanner(b); setTimeout(() => { if (bannerRef.current === b) { bannerRef.current = null; setBanner(null); } }, 2600); keep(); }
        return;
      }
      // the night show: each step announced, each barge saved or lost, the stars at the end
      if (e.k === 'show') { if (e.phase === 'finale') return; pop(e.text, e.phase === 'photo' ? 'good' : 'info', e.phase === 'photo' ? 2600 : 4200); return; }
      if (e.k === 'barge') { pop(e.saved ? `${['The Esplanade', 'The Helix', 'The Merlion'][e.i]} barge is safe! +2 ★` : `${['The Esplanade', 'The Helix', 'The Merlion'][e.i]} barge was hijacked: its fireworks are lost`, e.saved ? 'good' : 'bad', 2400); keep(); return; }
      if (e.k === 'showdone') { pop(`What a show! +${e.stars} ★`, 'good', 5200); keep(); return; }
      if (e.k === 'unlock' && e.name.includes('Workshop')) { pop(`Unlocked: ${e.name}!`, 'good', 4200); keep(); return; }
      if (e.k === 'call') pop(e.text, 'info', 3000);
      else if (e.k === 'done') { pop(`${e.text} +${e.stars} ★`, 'good', 2800); keep(); }
      else if (e.k === 'missed') { pop(e.text, 'bad', 2800); keep(); }
      else if (e.k === 'pickup') { pop(e.kind === 'cat' ? 'Got the cat! Land on any pad' : e.kind === 'kite' ? `Got the kite! Take it to the kid on ${freePad(g.event?.pad ?? 'merlion').name}` : 'Caught! Land on any pad', 'good', 2400); keep(); }
      else if (e.k === 'token') { pop(`Golden token ${e.n} of ${e.of} +1 ★`, 'good', 1600); keep(); }
      else if (e.k === 'roof') { pop(`First landing on ${freePad(e.pad).name}: ${e.n} of ${e.of} rooftops +1 ★`, 'good', 2400); keep(); }
      else if (e.k === 'course') pop(`${COURSES.find((c) => c.id === e.id)!.name}: go! Fly through the hoops`, 'info', 2000);
      else if (e.k === 'hoop') { pop(g.showOn ? `Hoop ${e.n} of ${e.of} +1 ★` : e.n === e.of ? 'Finish!' : `Hoop ${e.n} of ${e.of}`, 'good', 800); if (g.showOn) keep(); }
      else if (e.k === 'finish') { const c = COURSES.find((q) => q.id === e.id)!; pop(`${c.name}: ${fmtT(e.ticks)} s${e.best ? ' · best!' : ''}${e.stars ? ` +${e.stars} ★` : ''}`, 'good', 3200); keep(); }
      else if (e.k === 'quit') pop('Course dropped: fly through its start hoop to try again', 'bad', 2400);
      else if (e.k === 'unlock') { pop(`Unlocked: ${e.name}! Pick them in the log (L)`, 'good', 3200); keep(); }
      else if (e.k === 'escaped') pop('A drone got away with a stick of satay!', 'bad', 1600);
      else if (e.k === 'respawn') pop('Knocked out! Back on your feet on the nearest pad', 'bad', 2400);
      else if (e.k === 'land') keep();
      else if (e.k === 'catch' || e.k === 'splash') { if (e.k === 'splash') pop('Missed! They are fine: they climb back up for another try', 'bad', 2400); }
      else if (e.k === 'hurt') pop(e.hp > 0 ? 'Ouch!' : 'Knocked out!', 'bad', 900);
      else if (e.k === 'switch') pop(e.who === 'dora' ? 'Dora: faster boost' : 'Enzo: wider blast', 'info', 1100);
      return;
    }
    if (g instanceof ChapterGame) {
      const c = g.chapter;
      if (e.k === 'ride') { if (e.phase === 'open') setRideSel(0); return; } // the hop's card (rideOf): the chapter says the rest
      if (e.k === 'stage') { setIntro(e.n); sceneRef.current?.setSky(c.stages[e.n]?.sky ?? 'day'); setPops((p) => p.filter((x) => !x.text.startsWith('Fly into the golden beacon'))); }
      else if (e.k === 'clear') {
        // stars the first time (and the chapter's +5 for its last stage), a lent power marked trained, Continue moved on
        const last = e.n === c.stages.length - 1, su = suitRef.current, first = !su.story.includes(stageKey(c.n, e.n)), firstCh = last && !su.chapters.includes(c.n), stars = (first ? STORY_STARS : 0) + (firstCh ? FULL_STARS : 0);
        setSuit(creditStage(su, c.n, e.n, last, c.stages[e.n]?.lends));
        pop(`${last ? 'Return to sender!' : `Stage ${e.n + 1} clear!`}${stars ? ` +${stars} ★ for the Workshop` : ''}`, 'good', 2600);
        if (!g.won) setStory(recordV2(storyRef.current, g, c.n, c.stages.length));
      }
      else if (e.k === 'hurt') pop(e.hp > 0 ? 'Ouch!' : 'Knocked out!', 'bad', 900);
      else if (e.k === 'switch') pop(e.who === 'dora' ? 'Dora: faster boost' : 'Enzo: wider blast', 'info', 1100);
      else if (e.k === 'win') winT.current = performance.now();
      return;
    }
    if (e.k === 'stage') setIntro(e.n);
    else if (e.k === 'clear') {
      const su = suitRef.current, first = !su.story.includes(e.n); if (first) setSuit({ ...su, story: [...su.story, e.n] });
      pop(`${e.n === STAGES.length - 1 ? 'The crane-mech is down!' : `Stage ${e.n + 1} clear!`}${first ? ` +${STORY_STARS} ★ for the Workshop` : ''}`, 'good', 2600); if (!g.won) setStory(recordV2(storyRef.current, g, 1, STAGES.length));
    }
    else if (e.k === 'ring') pop(`Ring ${e.n} of ${RINGS.length}`, 'good', 900);
    else if (e.k === 'land' && g.stage === 1 && g.active) pop(`Landed on ${padById(e.pad).name}`, 'good');
    else if (e.k === 'stolen') pop(e.left > 0 ? `A drone got away with satay! ${e.left} more and the stalls close` : 'Too much satay stolen!', 'bad', 2200);
    else if (e.k === 'catch') pop('Caught! Now land on a pad', 'good', 2000);
    else if (e.k === 'splash') pop('Missed! The crane will lift them back up', 'bad', 2200);
    else if (e.k === 'deliver') pop('The worker is safe!', 'good');
    else if (e.k === 'hurt') pop(e.hp > 0 ? 'Ouch!' : 'Knocked out!', 'bad', 900);
    else if (e.k === 'phase') pop(e.n === 1 ? 'It is launching drones now!' : 'Watch for the red band: its boom sweeps!', 'bad', 2600);
    else if (e.k === 'armor' && g.boss?.state !== 'windup') pop('Clang! Its cab is shut: wait for it to open', 'info', 1200);
    else if (e.k === 'switch') pop(e.who === 'dora' ? 'Dora: faster boost' : 'Enzo: wider blast', 'info', 1100);
    else if (e.k === 'win') { winT.current = performance.now(); if (g.full && !suitRef.current.full) setSuit({ ...suitRef.current, full: true }); }
  }, []);

  useEffect(() => {
    try { const s2 = parseSaveV2(localStorage.getItem(SAVE_KEY_V2), localStorage.getItem(SAVE_KEY)), s = toV1(s2); storyRef.current = s2; setStoryS(s2); saveRef.current = s; setSaveS(s); const f = migrateFree(localStorage.getItem(FREE_KEY), localStorage.getItem(FREE_KEY_V2), localStorage.getItem(FREE_KEY_V1)); freeRef.current = f; setFreeS(f); const su = parseSuit(localStorage.getItem(SUIT_KEY)); suitRef.current = su; setSuitS(su); } catch { /* no storage */ }
    soundRef.current = new SkylineSound(saveRef.current.muted); let raf = 0, last = performance.now(), acc = 0, alive = true, hudAt = 0, freeAt = 0, quiet = false;
    const prev = { x: 0, y: 0, z: 0, yaw: 0, g: null as SkylineGame | null };
    const input = (): Input => {
      let mx = 0, sx = 0, turn = 0; for (const k of held.current) { if (MOVE[k]) { mx += MOVE[k][0]; sx += MOVE[k][1]; } if (TURN[k]) turn += TURN[k]; }
      const H = held.current, l = look.current; look.current = 0; const sw = swapRef.current; swapRef.current = false; const tap = tapRef.current; tapRef.current = false; // a tap shorter than a frame still fires
      const pt = podTap.current, dt2 = dashTap.current; podTap.current = dashTap.current = false; // rockets and dash fire on the press, so a quick tap counts too
      return { mx: Math.sign(mx), sx: Math.sign(sx), up: H.has('Space'), down: H.has('KeyC') || H.has('ControlLeft'), boost: H.has('ShiftLeft') || H.has('ShiftRight'), turn: ease.current.step(turn), look: l, fire: fireRef.current || mouseFire.current || tap, swap: sw, shield: H.has('KeyK'), tractor: H.has('KeyI'), pods: H.has('KeyU') || pt, dash: H.has('KeyX') || dt2 };
    };
    const frame = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(frame);
      // one bad frame (a renderer error, e.g. three's WebGPU 'Texture already initialized' a first-timer hit once) must not stop
      // the loop for good: before, the throw skipped the next requestAnimationFrame and the world froze until a reload
      try { tick(now); } catch (e) { if (!loopErr.current) console.error(e); loopErr.current = true; }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; const g = gameRef.current, sc = sceneRef.current, F = fpsRef.current;
      F.frames++; if (now - F.since >= 1000) { if (F.since) { F.samples.push(F.frames * 1000 / (now - F.since)); if (F.samples.length > 120) F.samples.shift(); F.avg = F.samples.reduce((a, b) => a + b, 0) / F.samples.length; } F.frames = 0; F.since = now; }
      if (g && screenRef.current === 'play' && !pausedRef.current && introRef.current < 0 && !manual.current && !failRef.current) {
        acc += dt; let n = 0;
        while (acc >= 1 / TPS && n++ < 8) { acc -= 1 / TPS; const h = g.hero; prev.x = h.x; prev.y = h.y; prev.z = h.z; prev.yaw = h.yaw; prev.g = g; const inp = input(); for (const e of g.step(inp)) onEvent(e, g); inp.look = 0; }
        if (g.failed && g.failT > 60 && !failRef.current) { setFail(g.failed); soundRef.current?.event({ k: 'fail', why: g.failed }); if (document.pointerLockElement) document.exitPointerLock(); }
        // the results card, 3.2 s after the win (chapter 9 holds it 9 s, while Kaki's cargo jet takes off)
        if (g.won && winT.current > 0 && now - winT.current > (g instanceof ChapterGame && g.chapter.n === 9 ? 9000 : 3200) && screenRef.current === 'play') { const cg = g instanceof ChapterGame ? g : null, cn = cg ? cg.chapter.n : 1; setStory(recordV2(storyRef.current, g, cn, cg ? cg.chapter.stages.length : STAGES.length)); setResult({ ...g.stats, full: g.full, chapter: cn }); setScreen('results'); if (document.pointerLockElement) document.exitPointerLock(); }
      } else acc = 0;
      if (g) soundRef.current?.fan(screenRef.current === 'play' && !pausedRef.current && g.hero.state !== 'stand', g.pose === 'boost' ? 1 : g.pose === 'hover' ? 0.1 : 0.5); else soundRef.current?.fan(false, 0);
      if (sc && shopRef.current) sc.shop(shopRef.current, dt);
      else if (sc) {
        // draw between the last two ticks (the loop steps at 60 Hz, the screen may refresh at 120 or drift off 60): the hero
        // and the camera glide instead of stepping every other frame, so a steady mouse turn is smooth; a jump (a retry, a
        // respawn) is not smoothed
        const live = g && prev.g === g && screenRef.current === 'play' && !pausedRef.current && introRef.current < 0 && !manual.current && !failRef.current, h = g?.hero;
        const k = Math.min(1, acc * TPS), jump = !h || Math.hypot(h.x - prev.x, h.y - prev.y, h.z - prev.z) > 4;
        if (live && h && !jump) {
          const x = h.x, y = h.y, z = h.z, yaw = h.yaw; let dy = yaw - prev.yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
          h.x = prev.x + (x - prev.x) * k; h.y = prev.y + (y - prev.y) * k; h.z = prev.z + (z - prev.z) * k; h.yaw = yaw - dy * (1 - k);
          try { sc.render(g, dt); } finally { h.x = x; h.y = y; h.z = z; h.yaw = yaw; }
        } else sc.render(g ?? demoRef.current, pausedRef.current || introRef.current >= 0 ? dt * 0.25 : dt);
      }
      if (sc && g && screenRef.current === 'play' && now - hudAt > 50) {
        // Free Flight writes its save every few seconds too (where the hero is), not only on an event, so a closed tab loses nothing
        // (a tab left open behind another goes quiet once the other one writes, so it never puts the hero back where it was; its own key or click wakes it)
        if (g instanceof FreeFlight && !quiet && now - freeAt > 5000) { freeAt = now; try { localStorage.setItem(FREE_KEY, JSON.stringify(g.saveNow)); } catch { /* private window */ } }
        hudAt = now; soundRef.current?.night(sc.skyNow() === 'night' && !pausedRef.current); const top = hudTop(); const goal = g.goal(), b = g.boss, st = g.stage, fg = g instanceof FreeFlight ? g : null, fe = fg?.event, fc = fg?.course, cdef = fc ? COURSES.find((q) => q.id === fc.id)! : null;
        const fh: FreeHud | null = fg ? { stars: fg.save.stars, tokens: fg.save.tokens.length, roofs: fg.save.roofs.length, course: cdef ? `${cdef.name} · ${fc!.n - 1} of ${cdef.hoops.length - 1} hoops` : '', clock: cdef ? `${fmtT(fc!.t)} s${fg.save.bests[cdef.id] ? ` · best ${fmtT(fg.save.bests[cdef.id])} s` : ` · par ${cdef.par} s`}` : '', event: fe ? EVENT_NAMES[fe.kind] : '', left: !fe ? '' : fe.ids.length ? ((n: number) => `${n} ${n === 1 ? 'drone' : 'drones'} to stop`)(fg.drones.filter((q) => fe.ids.includes(q.id) && q.state !== 'defeat').length) : fe.item === 'held' ? 'carrying: land on a pad' : '', ...callClock(fe ?? null), show: showHud(fg) } : null;
        const cg = g instanceof ChapterGame ? g : null, lent = cg?.lent ?? [];
        const count = cg || !g.active ? '' : st === 0 ? `${g.rings}/${RINGS.length}` : st === 1 ? `${g.landed.length}/${LAND_ORDER.length}` : st === 2 ? `${g.droneCount - g.downed - g.stolen} left · stolen ${g.stolen}/${g.satayLimit}` : st === 3 ? (g.carrying ? 'carrying' : g.worker?.state === 'fall' ? 'falling!' : 'on the hook') : '';
        const fresh = untrained(g.suit), power = g.verbs.length ? { now: g.power, max: g.powerMax, list: VERB_ORDER.filter((v) => g.has(v)).map((v) => ({ verb: v, key: VERBS[v].label, on: v === 'shield' ? g.shieldOn : v === 'tractor' ? !!g.tow : v === 'dash' ? g.dashT > 0 : g.podT > 0, ready: v === 'pods' ? 1 - g.podCd / VERBS.pods.cooldown : v === 'dash' ? 1 - g.dashCd / VERBS.dash.cooldown : 1, fresh: v === fresh && !lent.includes(v), lent: lent.includes(v) })) } : null;
        const ch: ChapterHud | null = cg ? { n: cg.chapter.n, name: cg.chapter.name, stage: st, of: cg.chapter.stages.length, title: cg.stageDef.name, time: cg.active && !cg.won ? cg.timeLeft : null, meters: Object.entries(cg.meters).map(([id, q]) => ({ id, ...q })), lent } : null;
        const rg = rideOf(g), rd = rg?.now ?? null, ride: RideHud | null = rd ? { phase: rd.phase, at: rd.at, to: rd.to, list: rg!.list, k: rd.phase === 'ride' ? Math.min(1, rd.t / RIDE_T) : 0 } : null;
        setHud({ chapter: ch, edge: g.edgeWarn, ride, power, label: goal.label, kind: goal.kind, mark: sc.screen(goal.x, goal.y, goal.z), hp: g.hp, max: g.maxHp, who: g.who, stage: st, active: g.active, count, icon: cg ? KIND_ICON[goal.kind] ?? 'hud-alert.webp' : ICON[st], boss: b ? b.hp / b.max : 0, keys: fg ? (g.t < 14 * TPS && !fg.showOn ? FREE_KEYS : '') : g.active && g.stageT < 12 * TPS ? g.stageDef.keys : '', warn: g.inDanger || goal.label.startsWith('Drones') || goal.label.startsWith('A worker') || goal.label.startsWith('Catch') || !!ch?.meters.some((q) => q.warn) || (ch?.time != null && ch.time <= 10), air: g.hero.state !== 'stand', near: goal.kind === 'pad' ? !!g.padUnder() || Math.hypot(goal.x - g.hero.x, goal.z - g.hero.z) < 8 : Math.hypot(goal.x - g.hero.x, goal.z - g.hero.z) < 14, free: fh, top, floor: hudFloor(), goalB: ((r) => (r && r.height > 0 ? r.bottom / window.innerHeight : 0))(document.querySelector('.sg-goal')?.getBoundingClientRect()), goalW: goalRoom(), pips: dronePips(g, sc), land: g.hero.state === 'fly' ? padCue(g) : null, hd: Math.hypot(goal.x - g.hero.x, goal.y - g.hero.y, goal.z - g.hero.z), flat: Math.hypot(goal.x - g.hero.x, goal.z - g.hero.z) });
        // once the cab opens or a red warning starts, a 'cab is shut: wait' note from a blast a moment ago would contradict the line above it
        if (g.bossOpen || g.boss?.state === 'windup') setPops((p) => (p.some((x) => x.text.startsWith('Clang')) ? p.filter((x) => !x.text.startsWith('Clang')) : p));
      }
    };
    void import('@/lib/skyline-scene').then((m) => m.SkylineScene.create(canvasRef.current!)).then((sc) => { if (!alive) { sc.dispose(); return; } sceneRef.current = sc; sc.setSuit(suitRef.current); setReady(true); }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    raf = requestAnimationFrame(frame); const rs = () => sceneRef.current?.resize(), bl = () => { clearKeys(); if (screenRef.current === 'play' && introRef.current < 0 && gameRef.current && !gameRef.current.won) setPaused(true); };
    // leaving the page (closing the tab, reloading, switching away): Free Flight's save is written there and then
    const keepFree = () => { const g = gameRef.current; if (g instanceof FreeFlight && !quiet) try { localStorage.setItem(FREE_KEY, JSON.stringify(g.saveNow)); } catch { /* private window */ } };
    const vis = () => { if (document.visibilityState === 'hidden') keepFree(); };
    // another tab wrote the save: this one stops writing until it is played again (a first-timer reopened the game in a new
    // tab, the old one kept running, and its save every 5 s put them back at Merlion Park)
    const other = (e: StorageEvent) => { if (e.key !== FREE_KEY && e.key !== FREE_OWNER) return; quiet = true; if (e.key === FREE_KEY && !(gameRef.current instanceof FreeFlight)) { const f = parseFree(e.newValue); freeRef.current = f; setFreeS(f); } }, wake = () => { quiet = false; };
    window.addEventListener('resize', rs); window.addEventListener('blur', bl); window.addEventListener('pagehide', keepFree); document.addEventListener('visibilitychange', vis);
    window.addEventListener('storage', other); window.addEventListener('keydown', wake, true); window.addEventListener('pointerdown', wake, true);
    return () => { alive = false; cancelAnimationFrame(raf); keepFree(); window.removeEventListener('resize', rs); window.removeEventListener('blur', bl); window.removeEventListener('pagehide', keepFree); document.removeEventListener('visibilitychange', vis); window.removeEventListener('storage', other); window.removeEventListener('keydown', wake, true); window.removeEventListener('pointerdown', wake, true); sceneRef.current?.dispose(); soundRef.current?.dispose(); };
  }, [onEvent]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code, scr = screenRef.current; if (c === 'Space' || c === 'Tab' || c.startsWith('Arrow') || c === 'Enter' || c.startsWith('Shift') || c.startsWith('Control')) e.preventDefault(); soundRef.current?.unlock(); if (e.repeat) return;
      if (c === 'KeyM') { mute(); return; }
      // the Workshop: G (or Esc) closes it, Tab shows the other hero; nothing else reaches the game behind it
      if (shopRef.current) { if (c === 'KeyG' || c === 'Escape') setShop(null); else if (c === 'Tab') setShop(shopRef.current === 'dora' ? 'enzo' : 'dora'); return; }
      if (scr === 'start' && listRef.current) {
        const cards = listCards(), i = listSelRef.current, mv = c === 'ArrowLeft' ? -1 : c === 'ArrowRight' ? 1 : c === 'ArrowUp' ? -2 : c === 'ArrowDown' ? 2 : 0;
        if (mv) setListSel(Math.max(0, Math.min(cards.length - 1, i + mv)));
        else if (/^Digit[1-9]$/.test(c)) setListSel(Number(c.slice(5)) - 1);
        else if (c === 'Enter' || c === 'Space') { const k = cards[i]; if (k && playable(k) && sceneRef.current) startChapter(k.n, storyRef.current.chapter === k.n ? storyRef.current.stage : 0); }
        else if (c === 'Escape' || c === 'KeyC') setList(false);
        return;
      }
      if (scr === 'start' && chOnRef.current) {
        // the chapters' start card: Space continues (or starts chapter 1), C opens the chapter list, N starts the current chapter over
        const s = saveRef.current, t = contTarget();
        if (c === 'Space' || c === 'Enter') { if (sceneRef.current) { if (t) startChapter(t.n, t.stage); else start(0); } }
        else if (c === 'KeyC') { setListSel(Math.max(0, Math.min(9, (t?.n ?? 1) - 1))); setList(true); }
        else if (c === 'KeyN') { if (sceneRef.current) startChapter(t?.n ?? 1, 0); }
        else if (c === 'KeyF') { if (sceneRef.current) startFree(); } else if (c === 'KeyT') setSave({ ...s, assist: !s.assist }); else if (c === 'Tab') setSave({ ...s, who: s.who === 'dora' ? 'enzo' : 'dora' }); else if (c === 'KeyG') { if (sceneRef.current) setShop(s.who); }
        return;
      }
      if (scr === 'start') {
        const s = saveRef.current; if (c === 'Space' || c === 'Enter' || c === 'KeyC') { if (sceneRef.current) start(s.stage); } else if (c === 'KeyF') { if (sceneRef.current) startFree(); } else if (c === 'KeyN') { if (sceneRef.current) start(0); } else if (c === 'KeyT') setSave({ ...s, assist: !s.assist }); else if (c === 'Tab') setSave({ ...s, who: s.who === 'dora' ? 'enzo' : 'dora' }); else if (c === 'KeyG') { if (sceneRef.current) setShop(s.who); } return;
      }
      if (scr === 'results') {
        // a won chapter: Space goes on to the next chapter when it is ready, else flies this one again (R always does)
        const g = gameRef.current, cn = g instanceof ChapterGame ? g.chapter.n : 1, on = chOnRef.current && nextReady(cn);
        if (c === 'Space' || c === 'Enter') { if (on) startChapter(cn + 1, 0); else startChapter(cn, 0); } else if (c === 'KeyR' && on) startChapter(cn, 0); else if (c === 'Escape') toStart(); return;
      }
      if (introRef.current >= 0) { if (c === 'Space' || c === 'Enter') setIntro(-1); else if (c === 'Escape') toStart(); return; }
      if (failRef.current) { if (c === 'Space' || c === 'Enter' || c === 'KeyR') retry(); else if (c === 'Escape') toStart(); return; }
      const isFree = gameRef.current instanceof FreeFlight;
      if (isFree && c === 'KeyL') { if (logRef.current) setPaused(false); else { setPaused(true); setLog(true); } return; }
      if (c === 'Escape' || c === 'KeyP') { if (c === 'Escape' && performance.now() - unlockedAt.current < 400) return; if (logRef.current) { setLog(false); if (c === 'Escape') return; } if (!gameRef.current?.won) setPaused(!pausedRef.current); return; }
      if (pausedRef.current) { if (c === 'KeyR' && !isFree) { setPaused(false); retry(); } else if (c === 'KeyG' && !logRef.current) setShop(gameRef.current?.who ?? saveRef.current.who); return; }
      if (c === 'KeyG') { if (!gameRef.current?.won) { setPaused(true); setShop(gameRef.current?.who ?? saveRef.current.who); shopResume.current = true; } return; }
      // the MRT card: the arrow keys (or 1 to 9) pick a station and Enter rides; Space or a move key takes off, which cancels it
      { const r = rideOf(gameRef.current); if (r?.now) {
        if (r.now.phase === 'ride') { if (c in MOVE || c === 'Space' || c === 'Enter') return; }
        else { const n = r.list.length, i = rideSelRef.current;
          if (c === 'ArrowUp' || c === 'ArrowDown') { if (n) setRideSel((i + (c === 'ArrowUp' ? n - 1 : 1)) % n); return; }
          if (c === 'Enter') { if (n) r.to(r.list[Math.min(i, n - 1)]); return; }
          if (/^Digit[1-9]$/.test(c)) { const k = Number(c.slice(5)) - 1; if (k < n) r.to(r.list[k]); return; } } } }
      { const v = POWER_KEY[c], g = gameRef.current; if (v && g?.has(v) && g.hero.state === 'stand') pop(`Take off first (Space): the ${POWER_NAME[v].toLowerCase()} works in the air`, 'info', 2200); }
      if (c === 'Tab') swapRef.current = true; else if (c === 'KeyJ') { fireRef.current = true; tapRef.current = true; } else { held.current.add(c); if (c === 'KeyU') podTap.current = true; if (c === 'KeyX') dashTap.current = true; }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'KeyJ') fireRef.current = false; held.current.delete(e.code); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [start, startChapter, startFree, toStart, retry]);

  // the mouse: move it to turn (with the pointer locked, or while holding the right button), left button blasts
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const playing = () => screenRef.current === 'play' && !pausedRef.current && introRef.current < 0 && !failRef.current;
    const md = (e: MouseEvent) => { if (!playing()) return; soundRef.current?.unlock(); if (e.button === 0) { mouseFire.current = true; tapRef.current = true; if (!document.pointerLockElement && cv.requestPointerLock) { try { void (cv.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not allowed here */ } } } else if (e.button === 2) drag.current = true; };
    const mu = (e: MouseEvent) => { if (e.button === 0) mouseFire.current = false; else if (e.button === 2) drag.current = false; };
    const mm = (e: MouseEvent) => { if (!playing()) return; if (document.pointerLockElement === cv || drag.current) look.current += e.movementX * 0.0035; };
    // Esc while the pointer is locked frees the mouse (the browser does that) and pauses here; the same Esc must not unpause again
    const lock = () => { if (!document.pointerLockElement) unlockedAt.current = performance.now(); if (!document.pointerLockElement && screenRef.current === 'play' && introRef.current < 0 && gameRef.current && !gameRef.current.won && !pausedRef.current && !failRef.current) setPaused(true); };
    const ctx = (e: Event) => e.preventDefault();
    cv.addEventListener('mousedown', md); window.addEventListener('mouseup', mu); window.addEventListener('mousemove', mm); document.addEventListener('pointerlockchange', lock); cv.addEventListener('contextmenu', ctx);
    return () => { cv.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); window.removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', lock); cv.removeEventListener('contextmenu', ctx); };
  }, []);

  useEffect(() => {
    (window as unknown as { __skyline: () => unknown }).__skyline = () => ({
      screen: screenRef.current, mode: gameRef.current ? (gameRef.current.free ? 'free' : 'story') : null, logOpen: logRef.current, free: freeRef.current, courses: COURSES, tokens: TOKENS, paused: pausedRef.current, intro: introRef.current, fail: !!gameRef.current?.failed, game: gameRef.current, save: saveRef.current, log: log.current, backend: sceneRef.current?.backend,
      clips: sceneRef.current?.clips(), playing: sceneRef.current?.playing(), counts: sceneRef.current?.counts(), info: sceneRef.current?.info(), camera: sceneRef.current?.camera(), camProbe: () => sceneRef.current?.camProbe(), skyNow: sceneRef.current?.skyNow(), sky: (k: SkyId) => sceneRef.current?.setSky(k), night: sceneRef.current?.nightInfo(), banner: bannerRef.current?.name ?? null, fps: fpsRef.current.avg, fpsSamples: fpsRef.current.samples.slice(),
      goal: gameRef.current && sceneRef.current ? { ...gameRef.current.goal(), mark: sceneRef.current.screen(gameRef.current.goal().x, gameRef.current.goal().y, gameRef.current.goal().z) } : null,
      suit: suitRef.current, shop: shopRef.current, suitInfo: sceneRef.current?.suitInfo(), wallet: wallet(freeStars(), suitRef.current), setSuit: (x: SuitSave) => setSuit(x), shopSpark: () => sceneRef.current?.shopSpark(),
      project: (x: number, y: number, z: number) => sceneRef.current?.screen(x, y, z) ?? null,
      // the chapters round's test hooks (stable: the chapter packets' e2e use them; docs/skyline-chapters-notes/U.md):
      //  story: the skyline-run-v2 save; chapterOn: the chapter list is showing; list/listSel: the list is open, its pick
      //  chapters(list): swap chapters 2.. for a test's own (by n; a fixture may set ready), and show the chapter UI
      //  playChapter(n, stage): start chapter n (from 0) at a stage, even when it is not in LIVE (it must have stages)
      story: storyRef.current, chapterOn: chOnRef.current, list: listRef.current, listSel: listSelRef.current, rideSel: rideSelRef.current,
      chapters: (over: Chapter[]) => { const next = CHAPTERS.map((c) => over.find((o) => o.n === c.n) ?? c); chaptersRef.current = next; setChaptersS(next); setForced(true); },
      playChapter: (n: number, stage = 0) => startChapter(n, stage, true),
      manual: (on: boolean) => { manual.current = on; }, step: (i: Partial<Input> = {}, n = 1) => { const g = gameRef.current!; for (let k = 0; k < n; k++) for (const e of g.step({ ...NONE, ...i })) onEvent(e, g); },
    });
  }, [onEvent, startChapter]);

  /** what Free Flight has saved, for the start card: anything earned, or a last spot to carry on from */
  const freeWhere = free.stars > 0 || free.at || free.roofs.length || free.tokens.length ? resumeWhere(free.at) : null;
  const g = gameRef.current, cgm = g instanceof ChapterGame ? g : null, st = intro >= 0 && !cgm ? STAGES[intro] ?? null : null, cst = cgm && intro >= 0 && intro !== OPENING ? cgm.chapter.stages[intro] ?? null : null, m = hud?.mark, ang = m ? Math.atan2(m.y - 0.5, m.x - 0.5) : 0;
  // the marker never sits on the goal line or the pops under it: it stops just below them, with a ▲ saying the goal is higher
  // and never under the key bar along the bottom: a goal low on screen (a pad below, a hijacker over its barge) had its
  // distance hidden behind the bar, so it stops just above it, with a ▼ saying the goal is lower
  const vh = typeof window === 'undefined' ? 720 : window.innerHeight, floorY = hud ? hud.floor - 46 / vh : 1;
  const markTop = m && hud ? hud.top.reduce((y, [l, r, b]) => (m.x > l && m.x < r ? Math.max(y, b) : y), m.y) : 0, markY = Math.min(markTop, floorY), pinned = !!m && markTop > m.y, sunk = !!m && !pinned && markY < m.y;
  const ex = Math.min(0.88, Math.max(0.12, 0.5 + Math.cos(ang) * 0.6)), under = (hud?.top ?? []).reduce((y, [l, r, b]) => (ex > l && ex < r ? Math.max(y, b) : y), 0.3);
  // above the power panel and the key bar, below the call line, its pops and the corner panels (a first-timer saw it on the pops)
  const edge = m && !m.on ? { x: ex, y: Math.min(hud?.power ? 0.64 : 0.78, (hud?.floor ?? 1) - 74 / vh, Math.max(under, 0.5 + Math.sin(ang) * 0.6)) } : null;
  const above = g && hud ? hud.kind !== 'none' && g.goal().y - (g.hero.y + 1) : 0;
  const cueOn = !!hud && typeof above === 'number' && Math.abs(above) > 6 && hud.kind !== 'none' && hud.air && (!!m?.on || hud.near) && (above > 0 || hud.near || hud.kind === 'pad');
  // the height cue sits low in the middle; a marker right behind it drops its own distance (the cue gives it) instead of overlapping
  const hideDist = cueOn && !!m && Math.abs(m.x - 0.5) < 0.16 && markY > 1 - 200 / (typeof window === 'undefined' ? 720 : window.innerHeight);
  return (
    <main className="sg-shell" data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="sg-canvas" /><a className="sg-home" href="/">‹ Arcade</a><button className="sg-mute" onClick={() => { mute(); blur(); }}>{save.muted ? 'Sound off (M)' : 'Sound on (M)'}</button>
      {screen === 'play' && hud && intro < 0 && !paused && !fail && <div className={`sg-hud${hud.free?.show?.photo ? ' sg-photo' : ''}`}>
        <div className="sg-who"><img src={art(`hud-${hud.who}.webp`)} alt="" /><div><b>{hud.who === 'dora' ? 'Dora' : 'Enzo'}</b><small>{HERO_NOTE[hud.who]} · <kbd>Tab</kbd> swap</small>
          <span className={`sg-cells${hud.hp <= 1 ? ' low' : ''}${hud.max > 7 ? ' many' : ''}`} aria-label={`Energy ${hud.hp} of ${hud.max}`}><em>Energy</em>{Array.from({ length: hud.max }, (_, i) => <i key={i} className={i < hud.hp ? 'on' : ''} />)}<b>{hud.hp}/{hud.max}</b></span></div></div>
        {hud.free ? <div className="sg-free">
          <div className="sg-tally"><span title="Stars earned"><img src={art('hud-star.webp')} alt="Stars earned" /><b>{hud.free.stars}</b><small>earned</small></span><span title="Golden tokens"><img src={art('hud-token.webp')} alt="Golden tokens" /><b>{hud.free.tokens}/{TOKENS.length}</b></span><span title="Rooftops landed on"><img src={art('hud-roof.webp')} alt="Rooftops" /><b>{hud.free.roofs}/{ROOFTOPS.length}</b></span></div>
          {hud.free.show && <div className="sg-now sg-show"><img src={art('night/burst-0.webp')} alt="" /><div><b>{hud.free.show.title}</b><small>{hud.free.show.line}</small>
            {hud.free.show.barges && <span className="sg-barges" aria-label="Launch barges">{hud.free.show.barges.map((b, i) => <span key={i} className={b.saved ? 'saved' : b.lost ? 'lost' : ''}><em>{['Esplanade', 'Helix', 'Merlion'][i]}</em><i><u style={{ width: `${b.k * 100}%` }} /></i></span>)}</span>}</div></div>}
          {!hud.free.show && hud.free.course && <div className="sg-now"><img src={art('hud-watch.webp')} alt="" /><div><b>{hud.free.course}</b><small>{hud.free.clock}</small></div></div>}
          {!hud.free.show && !hud.free.course && hud.free.event && <div className={`sg-now${hud.free.time >= 0 && hud.free.secs <= 10 ? ' late' : ''}`}><img src={art('hud-alert.webp')} alt="" /><div><b>{hud.free.event}</b><small>{[hud.free.left, hud.free.time >= 0 ? `${hud.free.secs} s left` : ''].filter(Boolean).join(' · ')}</small>{hud.free.time >= 0 && <span className="sg-clock" role="timer" aria-label={`${hud.free.secs} seconds left`}><i style={{ width: `${hud.free.time * 100}%` }} /></span>}</div></div>}
        </div> : hud.chapter ? <div className={`sg-stage sg-chstage${hud.chapter.time !== null && hud.chapter.time <= 10 ? ' late' : ''}`}><img src={art(hud.icon)} alt="" /><div><em>Chapter {hud.chapter.n}: {hud.chapter.name}</em><b>Stage {hud.chapter.stage + 1} of {hud.chapter.of}: {hud.chapter.title}</b>
          {hud.chapter.time !== null && <small className="sg-timer" role="timer" aria-label={`${hud.chapter.time} seconds left`}>{fmt(hud.chapter.time)} left</small>}</div></div>
        : <div className="sg-stage"><img src={art(hud.icon)} alt="" /><div><b>Stage {hud.stage + 1} of {STAGES.length}: {STAGES[hud.stage].name}</b>{hud.count && <small>{hud.count}</small>}</div></div>}
        {hud.power && <div className="sg-power" aria-label="Suit powers"><div className="sg-pbar"><em>Power</em><div className="sg-bar"><i style={{ width: `${(hud.power.now / hud.power.max) * 100}%` }} /></div></div>
          <div className="sg-verbs">{hud.power.list.map((v) => <span key={v.verb} className={`${v.on ? 'on' : ''}${v.fresh ? ' fresh' : ''}${v.lent ? ' lent' : ''}${v.ready < 1 ? ' cool' : ''}`} data-verb={v.verb}><img src={art(`suit/icon-${v.verb}.webp`)} alt="" /><kbd>{v.key}</kbd><small>{v.fresh ? 'New: train it' : POWER_NAME[v.verb]}</small>{v.lent && <em className="sg-lent">Lent</em>}{v.ready < 1 && <i style={{ height: `${(1 - v.ready) * 100}%` }} />}</span>)}</div></div>}
        {hud.boss > 0 && !hud.chapter && hud.stage === 4 && hud.active && <div className="sg-boss"><span>Crane-mech</span><div className="sg-bar"><i style={{ width: `${hud.boss * 100}%` }} /></div></div>}
        <div className={`sg-goal ${hud.warn ? 'warn' : ''}`} style={hud.goalW ? { maxWidth: `min(860px, 56vw, ${hud.goalW}px)` } : undefined}>{hud.edge && <em className="sg-edge" role="alert">{hud.edge}</em>}<p>{hud.label}</p>{hud.keys && <small>{hud.keys}</small>}
          {!!hud.chapter?.meters.length && <span className="sg-meters">{hud.chapter.meters.map((q) => <span key={q.id} className={`sg-meter${q.warn ? ' warn' : ''}`} data-meter={q.id}><em>{q.label}</em><i><u style={{ width: `${Math.max(0, Math.min(1, q.v / Math.max(q.max, 1e-6))) * 100}%` }} /></i><b>{Number.isInteger(q.v) && Number.isInteger(q.max) && q.max > 1 ? `${q.v}/${q.max}` : `${Math.round((q.v / Math.max(q.max, 1e-6)) * 100)}%`}</b></span>)}</span>}</div>
        {m && m.on && hud.kind !== 'none' && hud.ride?.phase !== 'ride' && <div className={`sg-mark ${hud.kind}${pinned ? ' pinned' : ''}`} style={{ left: `${m.x * 100}%`, top: `${markY * 100}%` }}><i />{!hideDist && <span>{pinned ? '▲ ' : sunk ? '▼ ' : ''}{Math.round(hud.hd)} m</span>}</div>}
        {edge && hud.kind !== 'none' && hud.ride?.phase !== 'ride' && <div className="sg-arrow" style={{ left: `${edge.x * 100}%`, top: `${edge.y * 100}%` }}><img src={art('arrow.webp')} alt="" style={{ transform: `rotate(${ang}rad)` }} />{!(cueOn && edge.y > 0.7) && <span>{m!.behind ? 'Behind you: turn round (Q/E)' : m!.y > 0.9 ? 'Below you' : m!.y < 0.1 ? 'Above you' : 'This way'}</span>}</div>}
        {hud.pips.filter((p) => !edge || Math.hypot((p.x - edge.x) * 1.7, p.y - edge.y) > 0.14).map((p, i) => <i key={i} className="sg-pip" style={{ left: `${p.x * 100}%`, top: `${Math.min(p.y, floorY, hud.power ? 0.64 : 0.78) * 100}%`, transform: `translate(-50%,-50%) rotate(${p.a}rad)` }} />)}
        {cueOn && <div className="sg-height">{above > 0 ? '▲ Higher: hold Space' : hud.near ? '▼ Lower: hold C' : `► Keep flying: ${Math.round(hud.flat)} m to go`}</div>}
        {dashN > 0 && <div key={dashN} className="sg-speed" style={{ backgroundImage: `url(${art('fx-speedlines.webp')})` }} />}
        {hud.land && <div className="sg-landcue" role="status"><kbd>C</kbd><span>Hold to land: {hud.land}</span></div>}
        {kaki.length > 0 && <div className="sg-kakis" role="status">{kaki.map((k) => <KakiNote key={k.id} text={k.text} />)}</div>}
        {hud.ride?.phase === 'card' && <div className="sg-mrt" role="dialog" aria-label="Ride the MRT"><div className="sg-mrthead"><i className="sg-mrtlogo" style={{ borderColor: LINE_COLOUR[stationLine(hud.ride.at)] ?? '#17b3a6' }}>M</i><div><b>Ride the MRT</b><small>{stationName(hud.ride.at)} · {stationLine(hud.ride.at)} line</small></div></div>
          {hud.ride.list.length ? <ul>{hud.ride.list.map((id, i) => <li key={id}><button className={i === Math.min(rideSel, hud.ride!.list.length - 1) ? 'on' : ''} data-station={id} onClick={() => { rideOf(gameRef.current)?.to(id); blur(); }}><i style={{ background: LINE_COLOUR[stationLine(id)] ?? '#17b3a6' }} /><span>{i + 1}. {stationName(id)}<small>{stationWhere(id)}</small></span></button></li>)}</ul>
            : <p className="sg-mrtnone">No other stations yet. Land on a station in another district and it joins this list.</p>}
          <p className="sg-mrtkeys">{hud.ride.list.length > 0 && <><span><kbd>↑</kbd> <kbd>↓</kbd> pick</span><span><kbd>Enter</kbd> ride</span></>}<span><kbd>Space</kbd> take off</span></p></div>}
        {hud.ride?.phase === 'ride' && <div className="sg-train" role="status" style={{ ['--line' as string]: LINE_COLOUR[stationLine(hud.ride.to)] ?? '#17b3a6' }}><div className="sg-window"><i className="sg-blur" /></div>
          <div className="sg-trainbar"><small>Next station</small><b>{stationName(hud.ride.to)}</b><span className="sg-clock"><i style={{ width: `${hud.ride.k * 100}%` }} /></span></div></div>}
        {banner && <div key={banner.id} className="sg-banner" role="status"><small>Now flying over</small><b>{banner.name}</b></div>}
        <div className="sg-pops" style={hud?.goalB ? { top: `max(21%, calc(${(hud.goalB * 100).toFixed(1)}% + 8px))` } : undefined}>{pops.map((p) => <p key={p.id} className={`sg-pop ${p.tone}`}>{p.text}</p>)}</div>
        <div className="sg-help"><span><kbd>WASD</kbd> fly</span><span><kbd>Space</kbd>/<kbd>C</kbd> up/down</span><span><kbd>Q</kbd>/<kbd>E</kbd>, <kbd>←</kbd>/<kbd>→</kbd> or mouse turn</span><span><kbd>Shift</kbd> boost</span><span><kbd>J</kbd>/click blast</span>{hud.power?.list.map((v) => <span key={v.verb}><kbd>{v.key}</kbd> {v.verb === 'shield' || v.verb === 'tractor' ? `hold: ${POWER_NAME[v.verb].toLowerCase()}` : POWER_NAME[v.verb].toLowerCase()}</span>)}{hud.free && <span><kbd>L</kbd> log</span>}<span><kbd>G</kbd> Workshop</span><span><kbd>P</kbd> pause</span></div>
      </div>}
      {screen === 'start' && !shop && <section className="sg-card"><img className="sg-cardart" src={art('start.webp')} alt="" />
        <div className="sg-panel sg-panel-start"><h1>Skyline Guardians</h1><p>Dora and Enzo built hover-suits in their Toa Payoh void-deck workshop. Now SwarmCo&rsquo;s rogue delivery drones are loose over <b>Marina Bay</b>. Fly, land on rooftops, save the satay, rescue a crane worker and stop the crane-mech.</p>
          <div className="sg-keys"><span><kbd>WASD</kbd> fly</span><span><kbd>Space</kbd> up</span><span><kbd>C</kbd> down / land</span><span><kbd>Q</kbd> <kbd>E</kbd> or mouse: turn</span><span><kbd>Shift</kbd> boost</span><span><kbd>J</kbd> or click: blast (hold to charge)</span><span><kbd>Tab</kbd> swap hero</span><span><kbd>P</kbd> pause</span></div>
          <div className="sg-heroes" role="group" aria-label="Hero">{(['dora', 'enzo'] as Who[]).map((w) => <button key={w} className={save.who === w ? 'on' : ''} onClick={() => { setSave({ ...save, who: w }); blur(); }}><img src={art(`hud-${w}.webp`)} alt="" /><span>{w === 'dora' ? 'Dora' : 'Enzo'}</span><small>{HERO_NOTE[w]}</small></button>)}</div>
          <div className="sg-row">{chOn ? (() => { const t = contTarget(), name = t ? (t.n === 1 ? CHAPTER_ONE.name : chapterOf(t.n)?.name ?? '') : ''; return <>
            {t && ready && <button className="sg-go sg-freebtn" onClick={() => startChapter(t.n, t.stage)}>Continue: Chapter {t.n}, Stage {t.stage + 1} (Space)<small className="sg-saved">{name}</small></button>}
            <button className={t && ready ? '' : 'sg-go'} disabled={!ready} onClick={() => startChapter(t?.n ?? 1, 0)}>{!ready ? (failed ? 'Could not start 3D' : 'Loading…') : t ? `Chapter ${t.n} from Stage 1 (N)` : 'Play Chapter 1 (Space)'}</button>
            <button className="sg-chbtn" disabled={!ready} onClick={() => { setListSel(Math.max(0, (t?.n ?? 1) - 1)); setList(true); blur(); }}>Chapters (C)</button></>; })()
          : <>{save.stage > 0 && ready && <button className="sg-go" onClick={() => start(save.stage)}>Continue: Stage {save.stage + 1} (Space)</button>}
            <button className={save.stage > 0 && ready ? '' : 'sg-go'} disabled={!ready} onClick={() => start(0)}>{!ready ? (failed ? 'Could not start 3D' : 'Loading…') : save.stage > 0 ? 'New run from Stage 1 (N)' : 'Play from Stage 1 (Space)'}</button></>}
            <button className={freeWhere ? 'sg-freebtn' : ''} disabled={!ready} onClick={startFree}>{freeWhere ? <>Continue Free Flight (F)<small className="sg-saved">{free.stars} ★ · {free.tokens.length}/{TOKENS.length} tokens · {free.roofs.length}/{ROOFTOPS.length} rooftops{free.shows > 0 ? ` · ${free.shows} ${free.shows === 1 ? 'show' : 'shows'}` : ''} · from {freeWhere.pad}</small></> : 'Free Flight (F)'}</button>
            <button className="sg-shopbtn" disabled={!ready} onClick={() => { setShop(save.who); blur(); }}><img src={art('suit/icon-workshop.webp')} alt="" />Workshop (G){wallet(free.stars, suit) > 0 ? ` · ${wallet(free.stars, suit)} ★ to spend` : ''}</button>
            <button onClick={() => { setSave({ ...save, assist: !save.assist }); blur(); }}>Help: {save.assist ? 'on' : 'off'} (T)</button></div>
          <p className="sg-small">Free Flight: the whole city, five districts, no time limit, no fail screen. Rescues pop up near you, gold hoops start time trials. New: pick Night on its log (L) for a fireworks show over Marina Bay.</p>
          {save.clears > 0 && <p className="sg-small">Cleared {save.clears} {save.clears === 1 ? 'time' : 'times'} · best {fmt(save.best)}</p>}</div></section>}
      {screen === 'start' && !shop && list && <section className="sg-pause"><div className="sg-panel sg-chlist" role="dialog" aria-label="Chapters"><h2>Chapters</h2>
        <p className="sg-kicker">Kaki, SwarmCo&rsquo;s delivery drone, took an order for &ldquo;the best of Singapore&rdquo;. Beat a chapter to open the next.</p>
        <div className="sg-chgrid">{listCards().map((c, i) => { const open = c.n <= story.open, play = playable(c), max = c.stages * STORY_STARS + FULL_STARS, got = c.n <= 9 ? chapterStars(suit, c.n) : 0, clears = story.clears[c.n] ?? 0, best = story.best[c.n];
          const state = c.n === 10 ? RESCHEDULED : !c.ready ? 'Coming soon' : !open ? `Locked: beat Chapter ${c.n - 1} first` : clears ? `Cleared ${clears}× · best ${best ? fmt(best) : '–'}` : story.chapter === c.n && story.stage > 0 ? `Saved at Stage ${story.stage + 1}` : 'Open: play it';
          return <button key={c.n} data-chapter={c.n} className={`sg-chcard${i === listSel ? ' sel' : ''}${play ? '' : ' shut'}`} aria-disabled={!play} onClick={() => { setListSel(i); if (play) startChapter(c.n, story.chapter === c.n ? story.stage : 0); blur(); }}>
            <span className="sg-chnum">{c.n}</span><span className="sg-chbody"><b>{c.n === 10 ? 'Chapter 10: coming soon' : c.name}</b><small>{c.district}</small><em>{state}</em></span>{c.n <= 9 && c.ready && <span className="sg-chstars"><img src={art('hud-star.webp')} alt="" />{got}/{max}</span>}</button>; })}</div>
        <div className="sg-row"><button className="sg-go" disabled={!listCards()[listSel] || !playable(listCards()[listSel])} onClick={() => { const c = listCards()[listSel]; if (c && playable(c)) startChapter(c.n, story.chapter === c.n ? story.stage : 0); blur(); }}>Play (Enter)</button><button onClick={() => { setList(false); blur(); }}>Back (Esc)</button></div>
        <p className="sg-small"><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> pick a chapter · <kbd>Enter</kbd> play · <kbd>Esc</kbd> back</p></div></section>}
      {screen === 'results' && result && result.chapter > 1 && (() => { const c = chapterOf(result.chapter), d = c ? savedName(c) : '', secs = Math.round(result.time / TPS), on = nextReady(result.chapter); return <section className="sg-card"><img className="sg-cardart" src={art('results.webp')} alt="" />
        <div className="sg-panel sg-panel-results"><h2>{d} is safe!</h2><p className="sg-kicker">Chapter {result.chapter}: {c?.name}</p>
          <KakiNote text={c?.kaki.done ?? ''} /><KakiNote text={on ? c?.kaki.next ?? '' : RESCHEDULED} />
          <p className="sg-big">{fmt(secs)}</p>{result.full ? story.best[result.chapter] === secs && <p className="sg-best">Best time!</p> : <p className="sg-small">Continued from a save: only a run from Stage 1 sets a best time</p>}
          <ul className="sg-stats"><li><b>{result.rings}</b> rings</li><li><b>{result.drones}</b> drones downed</li><li><b>{result.hits}</b> hits taken</li><li><b>{result.kos}</b> knock-outs</li></ul>
          {!on && <p className="sg-soon">Chapter {result.chapter + 1}: coming soon. Kaki will be back.</p>}
          <div className="sg-row">{on ? <><button className="sg-go" onClick={() => startChapter(result.chapter + 1, 0)}>On to Chapter {result.chapter + 1} (Space)</button><button onClick={() => startChapter(result.chapter, 0)}>Fly it again (R)</button></> : <button className="sg-go" onClick={() => startChapter(result.chapter, 0)}>Fly again (Space)</button>}<button onClick={toStart}>Menu (Esc)</button></div></div></section>; })()}
      {screen === 'results' && result && result.chapter === 1 && <section className="sg-card"><img className="sg-cardart" src={art('results.webp')} alt="" />
        <div className="sg-panel sg-panel-results"><h2>Marina Bay is safe!</h2><p>The crane-mech is scrap, the satay is saved and the worker is home. Time to eat on the SkyPark.</p>{chOn && <><KakiNote text={KAKI_ONE.done} /><KakiNote text={nextReady(1) ? KAKI_ONE.next : RESCHEDULED} /></>}
          <p className="sg-big">{fmt(Math.round(result.time / TPS))}</p>{result.full ? save.best === Math.round(result.time / TPS) && <p className="sg-best">Best time!</p> : <p className="sg-small">Continued from a save: only a run from Stage 1 sets a best time</p>}
          <ul className="sg-stats"><li><b>{result.rings}</b> rings</li><li><b>{result.drones}</b> drones downed</li><li><b>{result.hits}</b> hits taken</li><li><b>{result.kos}</b> knock-outs</li></ul>
          <div className="sg-row">{chOn && nextReady(1) ? <><button className="sg-go" onClick={() => startChapter(2, 0)}>On to Chapter 2 (Space)</button><button onClick={() => start(0)}>Fly again (R)</button></> : <button className="sg-go" onClick={() => start(0)}>Fly again (Space)</button>}<button onClick={toStart}>Menu (Esc)</button></div></div></section>}
      {screen === 'play' && st && <section className="sg-pause sg-intro"><div className="sg-panel"><p className="sg-kicker">Stage {st.id + 1} of {STAGES.length} · {st.verb}</p><h2>{st.name}</h2><div className="sg-news"><img src={art(ICON[st.id])} alt="" /><p>{st.news}</p></div><p className="sg-keyline">{st.keys}</p>
        <div className="sg-row"><button className="sg-go" onClick={() => { setIntro(-1); blur(); }}>Go! (Space)</button><button onClick={toStart}>Menu (Esc)</button></div></div></section>}
      {screen === 'play' && cgm && intro === OPENING && <section className="sg-pause sg-intro"><div className="sg-panel"><p className="sg-kicker">Chapter {cgm.chapter.n} · {[cgm.chapter.district, ...(cgm.chapter.also ?? [])].map((d) => districtById(d).name).join(' & ')}</p><h2>{cgm.chapter.name}</h2>
        <KakiNote text={cgm.chapter.kaki.open} /><p>You start on {stationName(cgm.chapter.station)}. Fly into the golden beacon (follow the marker) to start Stage 1 of {cgm.chapter.stages.length}.</p>
        <div className="sg-row"><button className="sg-go" onClick={() => { setIntro(-1); blur(); }}>Go! (Space)</button><button onClick={toStart}>Menu (Esc)</button></div></div></section>}
      {screen === 'play' && cgm && cst && <section className="sg-pause sg-intro"><div className="sg-panel"><p className="sg-kicker">Chapter {cgm.chapter.n} · Stage {intro + 1} of {cgm.chapter.stages.length}</p><h2>{cst.name}</h2>
        {cst.idea && <p className="sg-new"><b>New:</b> {cst.idea}</p>}<div className="sg-news"><img src={art(KIND_ICON[cgm.goal().kind] ?? 'hud-alert.webp')} alt="" /><p>{cst.news}</p></div><p className="sg-keyline">{cst.keys}</p>
        {cst.timer && <p className="sg-small">Timed: {fmt(cgm.assist ? cst.timer.assist : cst.timer.strict)} to do it{cgm.assist ? ' (help on)' : ''}. Running out is just &ldquo;Try again&rdquo;.</p>}
        {cst.lends && <p className="sg-lendline"><img src={art(`suit/icon-${cst.lends}.webp`)} alt="" />Lent to you for the story: the {POWER_NAME[cst.lends].toLowerCase()}, key <kbd>{VERBS[cst.lends].label}</kbd></p>}
        <div className="sg-row"><button className="sg-go" onClick={() => { setIntro(-1); blur(); }}>Go! (Space)</button><button onClick={toStart}>Menu (Esc)</button></div></div></section>}
      {screen === 'play' && paused && !logOpen && !shop && <section className="sg-pause"><div className="sg-panel"><h2>Paused</h2><p>{cgm ? `${districtById(cgm.chapter.district).name} will wait.` : 'Marina Bay will wait.'}</p><div className="sg-row"><button className="sg-go" onClick={() => { setPaused(false); blur(); }}>Carry on (P)</button>
        {g instanceof FreeFlight ? <button onClick={() => { setLog(true); blur(); }}>Free Flight log (L)</button> : <button onClick={() => { setPaused(false); retry(); }}>Restart stage (R)</button>}<button onClick={() => { setShop(g?.who ?? save.who); blur(); }}>Workshop (G)</button><button onClick={toStart}>Menu</button></div></div></section>}
      {shop && <Workshop who={shop} suit={suit} stars={freeStars()} shows={freeShows()}
        buy={(id) => { const n = buy(suitRef.current, id, freeStars()); if (!n) return; setSuit(n); sceneRef.current?.shopSpark(); soundRef.current?.event({ k: 'unlock', name: '' }); const sl = SLOTS.find((x) => x.id === id)!; pop(sl.kind === 'verb' ? `${sl.name} bought! In Free Flight, fly into the gold beacon to learn it` : `${sl.name} level ${tierOf(n, id)} fitted!`, 'good', 2600); blur(); }}
        wear={(id, on) => { setSuit(equip(suitRef.current, id, on)); blur(); }} paint={(p) => { setSuit({ ...suitRef.current, paint: p }); blur(); }}
        swap={() => { setShop(shop === 'dora' ? 'enzo' : 'dora'); blur(); }} close={() => { setShop(null); blur(); }} pops={pops} />}
      {screen === 'play' && paused && logOpen && !shop && g instanceof FreeFlight && <FreeLog g={g} save={free} trained={suit.trained.filter((v) => g.has(v))} train={(v) => { g.startTraining(v); setPaused(false); pop(`${TRAINING[v].name}: ${TRAINING[v].text}`, 'info', 5200); blur(); }} jet={(id) => { g.save.jet = id; setFree(g.saveNow); }} sky={(id) => { g.save.sky = id; setFree(g.saveNow); sceneRef.current?.setSky(id); if (id === 'night' && (!g.show || g.show.phase === 'wait')) pop(`Night falls: the fireworks show over Marina Bay starts in about ${Math.max(1, Math.ceil((g.show?.next ?? SHOW.first) / TPS))} s`, 'info', 4200); }}
        show={(id) => { g.quitCourse(); g.cancelEvent(); g.guide = id; setPaused(false); pop(`${COURSES.find((c) => c.id === id)!.name}: follow the marker to its gold start hoop`, 'info', 2800); blur(); }}
        quit={() => { g.quitCourse(); g.guide = null; setFree(g.saveNow); setPaused(false); blur(); }} close={() => { setPaused(false); blur(); }} />}
      {screen === 'play' && fail && <section className="sg-card sg-fail"><img className="sg-cardart" src={art('fail.webp')} alt="" /><div className="sg-panel"><h2>Not this time</h2><p>{fail}</p><p>Try the stage again: you start where it began.</p><div className="sg-row"><button className="sg-go" onClick={retry}>Try again (Space)</button><button onClick={toStart}>Menu (Esc)</button></div></div></section>}
    </main>
  );
}

/** Kaki's notification, as a delivery app shows one: its screen face (two blinking eyes and a smile), the app's name, the line */
function KakiNote({ text }: { text: string }) {
  return <div className="sg-kaki"><span className="sg-kakiface" aria-hidden="true"><i /><i /><u /></span><div><small>Kaki · SwarmCo Delivery</small><p>{text}</p></div></div>;
}

/** the Free Flight log: stars and jet colours, rescues by kind, course bests against par, tokens and rooftops */
function FreeLog({ g, save, trained, train, jet, sky, show, quit, close }: { g: FreeFlight; save: FreeSave; trained: VerbId[]; train: (v: VerbId) => void; jet: (id: string) => void; sky: (id: SkyId) => void; show: (id: string) => void; quit: () => void; close: () => void }) {
  return (
    <section className="sg-pause"><div className="sg-panel sg-log" role="dialog" aria-label="Free Flight log">
      <h2>Free Flight log</h2>
      <p className="sg-kicker"><img src={art('hud-star.webp')} alt="" /> {save.stars} stars · {save.tokens.length}/{TOKENS.length} golden tokens · {save.roofs.length}/{ROOFTOPS.length} rooftops{save.shows > 0 ? ` · ${save.shows} night ${save.shows === 1 ? 'show' : 'shows'} (Marina lights paint: Workshop, G)` : ''}</p>
      <p className="sg-logsave">Saved as you fly: everything here, and where you are (next time you carry on from {resumeWhere(g.saveNow.at).pad}, {resumeWhere(g.saveNow.at).district}).</p>
      <div className="sg-logcols">
        <div><h3>Rescues</h3><ul className="sg-loglist">{ALL_KINDS.filter((k) => save.events[k] > 0 || !SUIT_KINDS.some(([q, v]) => q === k && !trained.includes(v))).map((k) => <li key={k}><span>{EVENT_NAMES[k]}</span><b>{save.events[k]}</b></li>)}</ul>
          <h3>Jet colour</h3><div className="sg-jets">{JETS.map((j) => { const open = save.stars >= j.stars; return <button key={j.id} className={save.jet === j.id ? 'on' : ''} disabled={!open} onClick={() => jet(j.id)}><i style={{ background: `#${j.color.toString(16).padStart(6, '0')}` }} />{open ? j.name : `${j.name}: ${j.stars} ★`}</button>; })}</div>
          <h3>Sky</h3><div className="sg-jets">{SKIES.map((k) => <button key={k.id} className={save.sky === k.id ? 'on' : ''} onClick={() => sky(k.id)}>{k.name}</button>)}</div></div>
        <div><h3>Time trials</h3><ul className="sg-loglist">{COURSES.map((c) => <li key={c.id}><span>{c.name}<small>{save.bests[c.id] ? `best ${fmtT(save.bests[c.id])} s · par ${c.par} s${save.par.includes(c.id) ? ' ✓' : ''}` : `par ${c.par} s · not flown yet`}</small></span>
          {g.course?.id === c.id ? <button onClick={quit}>Quit</button> : <button onClick={() => show(c.id)}>Show me</button>}</li>)}</ul>
          {trained.length > 0 && <><h3>Training</h3><ul className="sg-loglist">{trained.map((v) => <li key={v}><span>{TRAINING[v].name}<small>{POWER_NAME[v]} · passed</small></span><button onClick={() => train(v)}>Fly it again</button></li>)}</ul></>}
          <h3>Rooftops</h3><p className="sg-roofs">{ROOFTOPS.map((id) => <span key={id} className={save.roofs.includes(id) ? 'on' : ''}>{save.roofs.includes(id) ? '✓ ' : ''}{freePad(id).name}</span>)}</p></div>
      </div>
      <div className="sg-row"><button className="sg-go" onClick={close}>Back to flying (L)</button></div>
    </div></section>
  );
}

/** the Workshop: the hero turns on the void-deck mat (drawn by the scene); here the wallet, a card for each upgrade, the paint jobs */
function Workshop({ who, suit, stars, shows, buy, wear, paint, swap, close, pops }: { who: Who; suit: SuitSave; stars: number; shows: number; buy: (id: SlotId) => void; wear: (id: SlotId, on: boolean) => void; paint: (p: SuitSave['paint']) => void; swap: () => void; close: () => void; pops: Pop[] }) {
  const w = wallet(stars, suit), life = lifetime(stars, suit), nu = nextUp(suit), next = nu && !blocked(suit, nu, stars) ? nu : null; // only tag what can be bought now
  return (
    <section className="sg-shop" role="dialog" aria-label="Workshop">
      <div className="sg-shophead"><img src={art('suit/icon-workshop.webp')} alt="" /><div><h2>The Workshop</h2><p>Toa Payoh void deck, block 177. Spend stars on the suit: both heroes wear it.</p></div>
        <p className="sg-wallet" aria-label={`${w} stars to spend`}><img src={art('hud-star.webp')} alt="" /><b>{w}</b><small>to spend</small></p></div>
      <p className="sg-shopnote">Upgrades with a key are powers. They come one at a time: buy one, then fly into the gold beacon in Free Flight for its short training run, and the next can be bought.</p>
      {life === 0 && <p className="sg-earn">No stars yet. Earn them in <b>Free Flight</b> (rescues, tokens, rooftops, time trials) and the story ({STORY_STARS} ★ for each stage the first time, {FULL_STARS} more for a whole run).</p>}
      <div className="sg-slots">{SLOTS.map((sl) => {
        const t = tierOf(suit, sl.id), max = sl.tiers.length, why = blocked(suit, sl.id, stars), on = worn(suit, sl.id) > 0, tier = sl.tiers[Math.min(t, max - 1)], isVerb = sl.kind === 'verb';
        const status = isVerb && t ? (suit.trained.includes(sl.id as VerbId) ? 'Trained' : `Learn it: ${TRAINING[sl.id as VerbId].name}, at a gold beacon in Free Flight`) : '';
        return <div key={sl.id} className={`sg-slot${t ? ' owned' : ''}${next === sl.id ? ' next' : ''}${why && !t ? ' locked' : ''}`} data-slot={sl.id}>
          <img src={art(`suit/${sl.icon}.webp`)} alt="" />
          <div className="sg-slotbody"><p className="sg-slotname">{sl.name}{isVerb && <kbd>{VERBS[sl.id as VerbId].label}</kbd>}{next === sl.id && <em>Next up</em>}</p>
            <p className="sg-pips" aria-label={`${t} of ${max}`}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < t ? 'on' : ''} />)}{status && <small>{status}</small>}</p>
            <p className="sg-slottext">{t >= max ? sl.tiers[max - 1].text : tier.text}</p>
            <div className="sg-slotrow">{t < max && <button className={why ? '' : 'sg-go'} disabled={!!why} onClick={() => buy(sl.id)}>{why ?? `Buy${max > 1 ? ` level ${t + 1}` : ''} · ${tier.cost} ★`}</button>}
              {t > 0 && <button className={`sg-wear${on ? ' on' : ''}`} aria-pressed={on} onClick={() => wear(sl.id, !on)}>{on ? 'Worn ✓' : 'Taken off'}</button>}</div></div>
        </div>;
      })}</div>
      <div className="sg-paints"><p className="sg-slotname"><img src={art('suit/icon-paint.webp')} alt="" />Paint job <small>opens with stars earned, never spent</small></p>
        <div className="sg-jets">{PAINTS.map((p) => { const open = paintOpen(p.id, stars, suit, shows); return <button key={p.id} className={`${suit.paint === p.id ? 'on' : ''}${p.show ? ' sg-lights' : ''}`} disabled={!open} onClick={() => paint(p.id)}>{p.show && <img src={art('suit/icon-lights.webp')} alt="" />}{open ? p.name : p.show ? `${p.name}: finish a night show` : `${p.name}: ${p.stars} ★ earned`}</button>; })}</div>
        <p className="sg-small">{life} ★ earned in all ({storyStars(suit)} from the story)</p></div>
      <div className="sg-row"><button onClick={swap}>Show {who === 'dora' ? 'Enzo' : 'Dora'} (Tab)</button><button className="sg-go" onClick={close}>Done (G)</button></div>
      <div className="sg-pops sg-shoppops">{pops.map((p) => <p key={p.id} className={`sg-pop ${p.tone}`}>{p.text}</p>)}</div>
    </section>
  );
}
/** the night show's HUD line: what to do now, and the barges' meters while the drones are on them */
function showHud(g: FreeFlight): FreeHud['show'] {
  const s = g.show; if (!s || s.phase === 'wait') return null;
  const limit = g.assist ? SHOW.hijack.assist : SHOW.hijack.strict, left = s.barges.filter((b) => !b.saved && !b.lost).length;
  const line = s.phase === 'call' ? 'Fly to the bay: the marker shows the way' : s.phase === 'barges' ? `Before the meters fill · ${left} to save`
    : s.phase === 'trail' ? `Fly through hoop ${Math.min(s.hoop + 1, TRAIL.length)} of ${TRAIL.length}` : s.phase === 'finale' ? 'Face the bay and watch' : '';
  return { title: SHOW_TITLE[s.phase] ?? '', line, barges: s.phase === 'barges' ? s.barges.map((b) => ({ k: Math.min(1, b.held / limit), saved: b.saved, lost: b.lost })) : null, photo: s.phase === 'photo' };
}
