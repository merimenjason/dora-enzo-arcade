'use client';
// Takraw: the page. Keys, the fixed-step loop, replays, the overlays, the scorebug, the side panel (teammate, kit,
// settings), the save and the sound. Rules in lib/takraw-game.ts, drawing in lib/takraw-scene.ts, words in
// lib/takraw-data.ts. Test hooks: window.__tk() reads the game, window.__tkBot runs at the start of every sim step,
// and ?speed=N runs the clock N times faster.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ALL_CLUBS, CHALLENGES, CLUBS, DRILLS, LADDER, MATES, SEASON_BY_N, SEASONS, SHOES, STORY, STYLED_LOOKS, TRAIN_ASIA, TRAIN_COSTS, TRAIN_CUP, TRAIN_KINGS, trainMax, UPGRADES, VENUE_TAG, VENUES, VENUE_OF, WHO_INFO, type Club, type Line, type VenueId } from '@/lib/takraw-data';
import { MARSEY_CATS, TRAINING, SKILL_DRILLS, ASEAN_INVITE, ASIA_INVITE, BENCH_CARD, CAP_RALLY, CH_BONUS, COUNTER_CARD, CUP_INVITE, CURVE_CARD, DBLOCK_CARD, DBLOCK_DRILL, DIVE_CARD, DIVE_DRILL, HINT, ISLAND_INVITE, KINGS_INVITE, AURORA, LEGENDS_INVITE, FEINT_CARD, FEINT_DRILL, KUDA_CARD, KUDA_DRILL, MATE_OPENS, OLYMPIC_INVITE, RALLY_CARD, SEA_INVITE, TIMEOUT_CARD, TOUR_INVITE, VOICE, WORLD_INVITE, seasonOf } from '@/lib/takraw-data';
import { BO3, GAMEKEYS, POSES, SAVE_KEY, TIMEOUT, clamp, createTakraw, padCodes, parseSave, shoeOwned, shoeStats, type Takraw, type MatchPlan, type Best, type ChallengeResult, type Stats, type View } from '@/lib/takraw-game';
import { DRAWN, MARKER, loadCrowd, loadImg, loadKit, loadSet, loadVenue, render } from '@/lib/takraw-scene';
import { CORE_TALK_CLIPS, matchTalkClips } from '@/lib/takraw-talk';
import { TakrawSound } from './sound';
import { createRaga, type Raga, type RagaResult } from '@/lib/takraw-raga';
import { loadRaga, renderRaga } from '@/lib/takraw-raga-scene';
import { RagaBug, RagaCard, RagaDone, RagaHelp } from './raga';
import { champDailyOf, dailyOf, sgDate, DAILY_TARGET, type Daily, type DailyTier } from '@/lib/takraw-daily';
import { chShown } from '@/lib/takraw-data';
import type { DailyResult } from '@/lib/takraw-game';
import { DailyCard, DailyDone, dailyMenuLine } from './daily';
import { DIVISIONS, OPEN, freshOpen, legOf, rivalAt, setSquad, startLeague } from '@/lib/takraw-open';
import type { OpenResult } from '@/lib/takraw-game';
import { OpenCard, OpenDone, OpenMatchCard, OpenSquad, openMenuLine } from './open';
import { ROUNDS, cupRival, freshDuo, roundOf, startCup } from '@/lib/takraw-doubles';
import type { DuoResult } from '@/lib/takraw-game';
import { DuoCard, DuoDone, DuoHow, DuoQuick, duoMenuLine } from './doubles';
import { LANE_NAME, NIGHTS, nightClubOf, nightOf, nightOpen } from '@/lib/takraw-nights';
import type { NightResult } from '@/lib/takraw-game';
import { NightCard, NightDone, NightHow, NightStrip, NightsList, nightsMenuLine } from './nights';
import './takraw.css';

type Over =
  | { k: 'skillDone'; i: number }
  | { k: 'menu' } | { k: 'league' } | { k: 'quick' } | { k: 'loading'; title: string; text: string; daily?: boolean; open?: boolean; duo?: boolean; night?: boolean }
  | { k: 'talk'; lines: Line[]; i: number; twist: string; chal?: string; venue?: VenueId; done: () => void }
  | { k: 'result'; won: boolean; story: boolean; club: Club; us: number; them: number; sets: [number, number][] | null; earned: number; stall: number; bus: number; trophy: number; firstWin: boolean; st: Stats; best: Best; newBest: (keyof Best)[]; challenge: ChallengeResult | null }
  | { k: 'finale' } | { k: 'cupFinale' } | { k: 'aseanFinale' } | { k: 'kuda' } | { k: 'kudaDone'; first: boolean } | { k: 'islandFinale' } | { k: 'dive' } | { k: 'diveDone'; first: boolean } | { k: 'worldFinale' } | { k: 'dblock' } | { k: 'dblockDone'; first: boolean } | { k: 'kingsFinale' } | { k: 'timeout' } | { k: 'seaFinale' } | { k: 'asiaFinale' } | { k: 'bench' } | { k: 'feint' } | { k: 'feintDone'; first: boolean } | { k: 'tourFinale' } | { k: 'curve' } | { k: 'olympicFinale' } | { k: 'counter' } | { k: 'legendsFinale' } | { k: 'tourCup'; season: 13 | 14 } | { k: 'rally' } | { k: 'tactics' } | { k: 'pause' } | { k: 'drill'; i: number } | { k: 'drilldone'; first: boolean; skipped: boolean }
  | { k: 'raga' } | { k: 'ragaDone'; r: RagaResult }
  | { k: 'daily' } | { k: 'dailyDone'; r: DailyResult; day: Daily }
  | { k: 'open' } | { k: 'openSquad' } | { k: 'openMatch' } | { k: 'openDone'; r: OpenResult; st: Stats }
  | { k: 'duo' } | { k: 'duoHow'; club?: string } | { k: 'duoQuick' } | { k: 'duoDone'; r: DuoResult; st: Stats }
  | { k: 'nights' } | { k: 'night'; id: string } | { k: 'nightHow'; id: string } | { k: 'nightDone'; r: NightResult };
type Tab = 'team' | 'kit' | 'set';
declare global { interface Window { __tk?: () => unknown; __tkBot?: () => void; __tkNow?: () => number } }
/** the time for the daily rally: the test hook `window.__tkNow` can stand in for the clock */
const nowMs = () => (typeof window !== 'undefined' && window.__tkNow ? window.__tkNow() : Date.now());

/** arenas with TV broadcast presentation (broadcast scorebug, LIVE badge, replay wipe) */
const TV_VENUES: VenueId[] = ['stadium', 'ocbc', 'national', 'igarena', 'paris', 'olympic'];
/** clubs available in Quick match (all seasons except season two's rematches) */
const QUICK_CLUBS: Club[] = SEASONS.filter((s) => s.n !== 2).flatMap((s) => s.clubs);
const CH_LABEL: Record<string, string> = { drops: 'Soft drops', stuffs: 'Stuff blocks', margin: 'Lead', aces: 'Aces', gunting: 'Gunting', longest: 'Best rally', perfect: 'Perfect touches', quick: 'Quick sets', high: 'High sets', sets: 'Straight sets', kudas: 'Kuda serves', dives: 'Dive saves', dblocks: 'Double blocks', feints: 'Feints', curves: 'Curve serves', counters: 'Quick counters' };

export default function TakrawPage() {
  const gRef = useRef<Takraw | null>(null), soundRef = useRef<TakrawSound | null>(null), cvRef = useRef<HTMLCanvasElement>(null), stageRef = useRef<HTMLDivElement>(null);
  const callRef = useRef<HTMLDivElement>(null), tickRef = useRef<HTMLDivElement>(null), boxRef = useRef<HTMLDivElement>(null);
  const [over, setOverS] = useState<Over | null>({ k: 'menu' }), overRef = useRef<Over | null>({ k: 'menu' });
  const [replay, setReplayS] = useState(false), replayRef = useRef<{ frames: View[]; i: number; spd: number } | null>(null), [rpLabel, setRpLabel] = useState('');
  const [bug, setBugS] = useState(false), [tabSel, setTab] = useState<Tab>('team'), [resetArm, setResetArm] = useState(false), tabRef = useRef<Tab>('team');
  const [ready, setReady] = useState(false), [, bump] = useState(0), [qVenue, setQVenue] = useState<VenueId>('home'), [qBo3, setQBo3] = useState(false), [qSeason, setQSeason] = useState(0), [hideMaxed, setHideMaxed] = useState(false), [dailyTier, setDailyTier] = useState<DailyTier>('standard');
  const redraw = () => bump((v) => v + 1);
  /** when the current screen appeared: a Space or Enter in its first moments is a mash from play, not a choice */
  const overAt = useRef(0);
  const setOver = (o: Over | null) => { if (o?.k !== overRef.current?.k || o?.k === 'drill') overAt.current = performance.now(); overRef.current = o; setOverS(o); };
  const g = () => gRef.current!;
  /** the sepak raga circle, while it is on screen (its card, a round or its result); null for everything else */
  const ragaRef = useRef<Raga | null>(null), [ragaOn, setRagaOn] = useState(false);
  /** the circle's 3-2-1 before Uncle's first ball (the round is started and held paused until it ends) */
  const [count, setCount] = useState(0), countRef = useRef(0);
  /** a button for the next screen to focus instead of its first one (Back from the raga card lands on its menu entry) */
  const focusRef = useRef('');

  /* ---------- overlays ---------- */
  const closeBox = () => { setOver(null); stageRef.current?.focus({ preventScroll: true }); };
  const refocus = () => { if (gRef.current?.G.run && !overRef.current) stageRef.current?.focus({ preventScroll: true }); };
  const audioOn = () => soundRef.current?.audioOn();
  const endReplay = () => { replayRef.current = null; setReplayS(false); };
  /** from the play that earned it to the point, at most 5 s of game time; longer clips play a little faster so none runs past about 6 s */
  const startReplay = (from: number, label: string) => {
    const frames = g().hist.filter(v => v.t >= from).slice(0, 300);
    if (frames.length < 30) return;
    replayRef.current = { frames, i: 0, spd: clamp(frames.length / 360, .35, .8) };
    setRpLabel(label);
    setReplayS(true);
  };
  const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(g().P)); } catch { /* ignore */ } };

  /** everything the engine said since last time: sounds, saves, replays and the screens it ends on */
  const flush = () => {
    const G = gRef.current; if (!G) return;
    const evs = G.events.splice(0); let dirty = false;
    for (const e of evs) {
      if (e.type === 'sfx') soundRef.current?.play(e.n, e.q);
      else if (e.type === 'voice') { const f = e.clips ?? (VOICE[e.line] ? [VOICE[e.line]] : []); if (f.length) soundRef.current?.say(f, e.low); }
      else if (e.type === 'save') { save(); dirty = true; }
      else if (e.type === 'hud') dirty = true;
      else if (e.type === 'replay') { if (G.P.replays && !still()) startReplay(e.from, e.label); }
      else if (e.type === 'endReplay') endReplay();
      else if (e.type === 'result' && e.daily && G.G.daily) setOver({ k: 'dailyDone', r: e.daily, day: G.G.daily });
      else if (e.type === 'result' && e.open) setOver({ k: 'openDone', r: e.open, st: { ...G.G.st } });
      else if (e.type === 'result' && e.duo) setOver({ k: 'duoDone', r: e.duo, st: { ...G.G.st } });
      else if (e.type === 'result' && e.night) setOver({ k: 'nightDone', r: e.night });
      else if (e.type === 'result') setOver({ k: 'result', won: e.won, story: G.G.story, club: G.G.club, us: G.G.bo3 ? G.G.won.us : G.G.us, them: G.G.bo3 ? G.G.won.them : G.G.them, sets: G.G.bo3 ? G.G.scores.map((x) => [x[0], x[1]] as [number, number]) : null, earned: G.G.earned, stall: e.stall, bus: e.bus, trophy: e.trophy ?? 0, firstWin: e.firstWin, st: { ...G.G.st }, best: { ...G.P.bests[G.G.club.id] }, newBest: e.newBest, challenge: e.challenge });
      else if (e.type === 'drillComplete') { const d = G.G.drill; setTimeout(() => { if (G.G.mode === 'drill' && G.G.drill === d) { G.drillDone(e.i); flush(); } }, 1300); }
      else if (e.type === 'drillIntro') setOver({ k: 'drill', i: e.i });
      else if (e.type === 'drillsDone') setOver({ k: 'drilldone', first: e.first, skipped: e.skipped });
      else if (e.type === 'kudaDrillDone') setOver({ k: 'kudaDone', first: e.first });
      else if (e.type === 'diveDrillDone') setOver({ k: 'diveDone', first: e.first });
      else if (e.type === 'dblockDrillDone') setOver({ k: 'dblockDone', first: e.first });
      else if (e.type === 'skillDone') setOver({ k: 'skillDone', i: e.i });
      else if (e.type === 'feintDrillDone') setOver({ k: 'feintDone', first: e.first });
    }
    if (dirty) redraw();
  };

  const menu = () => { ragaRef.current?.leave(); ragaRef.current = null; setRagaOn(false); g().toMenu(); setBugS(false); flush(); setOver({ k: 'menu' }); };
  /** the raga circle's events: sounds, saves (it shares the match's save object), the scorebug and the result */
  const flushRaga = () => {
    const RG = ragaRef.current; if (!RG) return; let dirty = false;
    for (const e of RG.events.splice(0)) {
      if (e.type === 'sfx') soundRef.current?.play(e.n, e.q);
      else if (e.type === 'save') { save(); dirty = true; }
      else if (e.type === 'hud') dirty = true;
      else if (e.type === 'result') setOver({ k: 'ragaDone', r: e.r });
    }
    if (dirty) redraw();
  };
  const startRaga = async () => {
    audioOn(); setOver({ k: 'loading', title: 'Loading…', text: 'Down to the void deck.' });
    await loadRaga(g().mateSel().spr);
    let RG = ragaRef.current;
    if (!RG) { RG = createRaga({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, save: g().P }); RG.beforeStep = () => { if (RG!.events.length) flushRaga(); window.__tkBot?.(); }; ragaRef.current = RG; }
    RG.start(); RG.setPaused(true); setRagaOn(true); setBugS(false); closeBox(); flushRaga();
    window.scrollTo({ top: 0 }); stageRef.current?.scrollIntoView({ block: 'nearest' });
    const tick = (n: number) => { countRef.current = n; setCount(n); if (ragaRef.current !== RG) { countRef.current = 0; setCount(0); return; }
      if (n > 0) setTimeout(() => tick(n - 1), 600); else RG.setPaused(false); };
    tick(3);
  };

  const league = () => { const G = gRef.current; if (G && !G.G.run) G.G.venue = 'home'; if (G?.kingsOpen() && !G.P.kingsTold) { kingsInvite(); return; } if (G?.seaOpen() && !G.P.seaTold) { seaInvite(); return; } if (G?.asiaOpen() && !G.P.asiaTold) { asiaInvite(); return; } if (G?.tourOpen() && !G.P.tourTold) { tourInvite(); return; } if (G?.olympicOpen() && !G.P.olympicTold) { olympicInvite(); return; } if (G?.legendsOpen() && !G.P.legendsTold) { legendsInvite(); return; } setOver({ k: 'league' }); };
  const quick = () => setOver({ k: 'quick' });
  // an away or stadium week's intro shows that court behind the dialogue (only while no match runs; startMatch sets it again)
  const talk = (lines: Line[], done: () => void, twist = '', chal = '', venue?: VenueId) => { const G = gRef.current; if (venue && G && !G.G.run) { G.G.venue = venue; loadVenue(venue); } setOver({ k: 'talk', lines, i: 0, twist, chal, venue, done }); };
  const chapter = (i: number) => { const c = ALL_CLUBS[i], ch = CHALLENGES[c.id]; g().G.club = c; if (SEASON_BY_N[seasonOf(c.id)]?.bo3 && g().benchOpen()) setTab('team'); talk(STORY[c.id].intro, () => startMatch(c, true), c.twist, ch ? ch.txt + (g().P.stars[c.id] ? ' (done ★)' : ` Win it this way for ${CH_BONUS[seasonOf(c.id)]} bonus coins and a star.`) : '', VENUE_OF[c.id]); };
  const need4 = (c: Club) => { const b = g().benchMate(); return [c.spr, ...['dora', 'enzo', 'mate'].map((k) => (k === 'mate' ? g().mateSel().spr : g().kitSpr(k))), ...(b ? [b.spr] : [])]; };
  const startMatch = async (club: Club, story: boolean, venue?: VenueId, bo3?: boolean) => {
    audioOn();
    const G = g(); G.G.club = club; G.G.story = story; G.G.mode = 'match';
    const v = story ? VENUE_OF[club.id] || 'home' : venue || 'home';
    soundRef.current?.preload(matchTalkClips(club.id, v));
    setOver({ k: 'loading', title: 'Loading…', text: v === 'home' ? 'Lacing up.' : v === 'stadium' ? `Lacing up. Tonight: the ${VENUES[v].short}, live on TV.` : v === 'tampines' || v === 'ocbc' || v === 'chiangmai' || v === 'expo' || v === 'national' || (story && seasonOf(club.id) >= 7) ? `Lacing up. Tonight: ${VENUES[v].short}.` : `Lacing up. Away tonight: ${VENUES[v].short}.` });
    await Promise.all([loadSet(need4(club), POSES), loadVenue(v)]);
    G.startMatch(club, story, v, undefined, bo3); setBugS(true); closeBox(); flush();
  };
  const startDrills = async (i: number) => {
    const G = g(); G.startDrills(i);
    setOver({ k: 'loading', title: 'Loading…', text: '' });
    await loadSet(need4(G.G.club), POSES);
    setBugS(false); G.drillsReady(i); flush();
  };
  /** the daily rally: today's match (standard or Champions), picked from the Singapore date at the moment of the press */
  const startDaily = async (tier: DailyTier = dailyTier) => {
    audioOn(); const G = g(), day = tier === 'champions' ? champDailyOf(sgDate(nowMs())) : dailyOf(sgDate(nowMs()));
    G.G.club = day.club; G.G.mode = 'match';
    soundRef.current?.preload(matchTalkClips(day.club.id, day.venue));
    setOver({ k: 'loading', daily: true, title: 'Loading…', text: `${tier === 'champions' ? 'Champions daily' : 'Daily rally'}: the ${day.club.short}${day.venue === 'home' ? '' : `, ${VENUES[day.venue].short.toLowerCase()}`}.` });
    await Promise.all([loadSet(need4(day.club), POSES), loadVenue(day.venue)]);
    G.startMatch(day.club, false, undefined, day); setBugS(true); closeBox(); flush();
  };
  /* the Toa Payoh Open: the league's card, then the squad (once a league), the match card, the match, the result */
  const openCard = () => { if (g().G.mode !== 'menu') { g().toMenu(); setBugS(false); } flush(); setOver({ k: 'open' }); };
  const openStart = () => { const P = g().P, o = (P.open ??= freshOpen()); startLeague(o, P.beaten); o.told.card = true; save(); redraw(); overRef.current = null; setOver({ k: 'open' }); };   // null: a new card, so a mashed Space is ignored
  const openNext = () => { const L = g().P.open?.cur; if (L) setOver({ k: L.squad.length ? 'openMatch' : 'openSquad' }); };
  const openPlay = async (start: string, bench: string) => {
    audioOn(); const G = g(), o = G.P.open!, L = o.cur!, i = L.res.length, c = rivalAt(L, i), spr = (id: string) => MATES.filter((m) => m.id === id).map((m) => m.spr);
    if (legOf(i)) o.told.memory = true; else o.told.scout = true; save();
    soundRef.current?.preload(matchTalkClips(c.id, 'home'));
    setOver({ k: 'loading', open: true, title: 'Loading…', text: `Toa Payoh Open, match ${i + 1}: the ${c.short}.` });
    await Promise.all([loadSet([c.spr, G.kitSpr('dora'), G.kitSpr('enzo'), ...spr(start), ...spr(bench)], POSES), loadVenue('home')]);
    if (!G.startOpen(start, bench)) { openCard(); return; }
    setBugS(true); closeBox(); flush();
  };
  /* doubles: the cup's card, the clubs for a quick one, the one short card before a first match, the match, the result */
  const duoCard = () => { if (g().G.mode !== 'menu') { g().toMenu(); setBugS(false); } flush(); setOver({ k: 'duo' }); };
  const duoDraw = () => { const P = g().P; startCup((P.doubles ??= freshDuo()), P.beaten); save(); redraw(); overRef.current = null; setOver({ k: 'duo' }); };
  const duoPlay = async (club?: string, told = false) => {
    audioOn(); const G = g(), d = (G.P.doubles ??= freshDuo()); if (G.G.mode !== 'menu') { G.toMenu(); setBugS(false); }
    if (!d.told.card && !told) { setOver({ k: 'duoHow', club }); return; }
    d.told.card = true; save();
    const c = club ? ALL_CLUBS.find((x) => x.id === club)! : cupRival(d.cur!);
    soundRef.current?.preload(matchTalkClips(c.id, 'home'));
    setOver({ k: 'loading', duo: true, title: 'Loading…', text: club ? `Quick doubles: the ${c.short}.` : `Doubles Cup, ${ROUNDS[roundOf(d.cur!)].name.toLowerCase()}: the ${c.short}.` });
    await Promise.all([loadSet([c.spr, G.kitSpr('dora'), G.kitSpr('enzo')], POSES), loadVenue('home')]);
    if (!G.startDoubles(club)) { duoCard(); return; }
    setBugS(true); closeBox(); flush();
  };
  /* Captain's nights: the list of twelve, the night's card, the one short card before the first night, the match, the result */
  const nightsCard = () => { if (g().G.mode !== 'menu') { g().toMenu(); setBugS(false); } flush(); setOver({ k: 'nights' }); };
  const nightPlay = async (id: string, told = false) => {
    audioOn(); const G = g(), n = nightOf(id); if (!n || !nightOpen(G.P.beaten, id)) { nightsCard(); return; }
    if (G.G.mode !== 'menu') { G.toMenu(); setBugS(false); }
    if (!G.P.nights?.told && !told) { setOver({ k: 'nightHow', id }); return; }
    G.markNights();
    const c = nightClubOf(n);
    soundRef.current?.preload(matchTalkClips(c.id, 'voiddeck'));
    setOver({ k: 'loading', night: true, title: 'Loading…', text: `Captain’s night: ${c.cap} and the ${c.short}, under the Block 92 lights.` });
    await Promise.all([loadSet(need4(c), POSES), loadVenue('voiddeck')]);
    if (!G.startNight(id)) { nightsCard(); return; }
    setBugS(true); closeBox(); flush();
  };
  const finale = () => setOver({ k: 'finale' });
  const cupFinale = () => setOver({ k: 'cupFinale' });
  const aseanFinale = () => setOver({ k: 'aseanFinale' });
  /** the kuda drill stands apart from Training: index DRILLS.length */
  const kudaDrill = () => { audioOn(); startDrills(DRILLS.length); };
  const islandFinale = () => setOver({ k: 'islandFinale' });
  /** and the dive drill: index DRILLS.length + 1 */
  const diveDrill = () => { audioOn(); startDrills(DRILLS.length + 1); };
  const worldFinale = () => setOver({ k: 'worldFinale' });
  /** and the double-block drill: index DRILLS.length + 2 */
  const dblockDrill = () => { audioOn(); startDrills(DRILLS.length + 2); };
  const kingsFinale = () => setOver({ k: 'kingsFinale' });
  /** the King's Cup invitation and the coach's timeout card: once, after the World Cup final */
  const kingsInvite = () => talk(KINGS_INVITE, () => { g().markKings(); flush(); setOver({ k: 'timeout' }); });
  /** and the feint drill: index DRILLS.length + 3 */
  const feintDrill = () => { audioOn(); startDrills(DRILLS.length + 3); };
  const seaFinale = () => setOver({ k: 'seaFinale' });
  /** the SEA Games call-up and the coach's feint card: once, after the King's Cup final (or on the first league visit) */
  const seaInvite = () => talk(SEA_INVITE, () => { g().markSea(); flush(); setOver({ k: 'feint' }); });
  const asiaFinale = () => setOver({ k: 'asiaFinale' });
  /** the Asian Games call-up and the coach's bench card: once, after the SEA Games final (or on the first league visit) */
  const asiaInvite = () => talk(ASIA_INVITE, () => { g().markAsia(); flush(); setOver({ k: 'bench' }); });
  const tourFinale = () => setOver({ k: 'tourFinale' });
  const tourInvite = () => talk(TOUR_INVITE, () => { g().markTour(); flush(); setOver({ k: 'curve' }); });
  const olympicFinale = () => setOver({ k: 'olympicFinale' });
  const olympicInvite = () => talk(OLYMPIC_INVITE, () => { g().markOlympic(); flush(); setOver({ k: 'counter' }); });
  const legendsFinale = () => setOver({ k: 'legendsFinale' });
  const legendsInvite = () => talk(LEGENDS_INVITE, () => { g().markLegends(); flush(); setOver({ k: 'rally' }); });
  const callTimeout = () => {
    const engine = g();
    if (overRef.current || replayRef.current || !engine.timeout()) return;
    engine.setPaused(true);
    flush();
    setOver({ k: 'tactics' });
  };
  const togglePause = () => {
    const RG = ragaRef.current;
    const hold = (on: boolean) => soundRef.current?.hold(on);
    if (RG) { if (!RG.R.run || RG.R.over) return; if (RG.R.paused) { RG.setPaused(false); hold(false); closeBox(); } else { RG.setPaused(true); hold(true); setOver({ k: 'pause' }); } return; }
    const G = g();
    if (overRef.current?.k === 'tactics' && !G.report.plan) G.choosePlan('cover');
    if (G.G.paused || overRef.current?.k === 'pause') { G.setPaused(false); hold(false); closeBox(); return; }   // Resume always gets out
    if (!G.G.run || G.G.over) return;
    G.setPaused(true); hold(true); setOver({ k: 'pause' });
  };
  const leave = () => { soundRef.current?.hold(false); const daily = !ragaRef.current && !!g().G.daily, open = !ragaRef.current && !!g().G.open, duo = !ragaRef.current && !!g().G.dbl, night = !ragaRef.current && !!g().G.night; if (!ragaRef.current) g().leave(); menu(); if (daily) setOver({ k: 'daily' }); if (open) setOver({ k: 'open' }); if (duo) setOver({ k: 'duo' }); if (night) setOver({ k: 'nights' }); };

  /* ---------- the engine, the loop and the keys ---------- */
  useEffect(() => {
    const G = createTakraw({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, save: parseSave((() => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } })()) });
    gRef.current = G;
    // the prototype started replays and showed results inside the step; draining here keeps that order for the bot hook
    G.beforeStep = () => { if (G.events.length) flush(); window.__tkBot?.(); };
    soundRef.current = new TakrawSound(() => G.P.sound, [...new Set([...Object.values(VOICE), ...CORE_TALK_CLIPS])], () => G.P.voice);
    window.__tk = () => ({ ...G.snapshot(), open: G.G.open && { ...G.G.open }, doubles: G.G.dbl && { ...G.G.dbl }, overlay: overRef.current?.k ?? '', plan: G.report.plan, replay: !!replayRef.current, raga: ragaRef.current?.snapshot() ?? null, drawn: { actors: { ...DRAWN.actors }, ball: DRAWN.ball, props: DRAWN.props.slice(), crowd: DRAWN.crowd.slice(), at: DRAWN.at ?? null, marker: { ...MARKER } }, count: countRef.current });
    const cx = cvRef.current!.getContext('2d')!;
    const SPEED = clamp(+(new URLSearchParams(location.search).get('speed') ?? '') || 1, .25, 8);
    let impactUntil = 0;
    let last = performance.now(), raf = 0, alive = true, callTxt = '', tickTxt = '';
    const frame = (now: number) => {
      if (!alive) return;
      pollPad();
      const dt = Math.min(.1, (now - last) / 1000) * SPEED; last = now;
      const R = replayRef.current, RG = ragaRef.current;
      if (RG) { RG.advance(dt); renderRaga(cx, RG); flushRaga(); }
      else if (R) {
        R.i += dt * 60 * R.spd;
        const fI = Math.min(R.frames.length - 1, Math.floor(R.i));
        render(cx, G, R.frames[fI], false, still());
        if (R.i >= R.frames.length - 1) endReplay();
      } else {
        if (now >= impactUntil || still() || G.G.mode !== 'match') {
          const before = G.shake;
          G.advance(dt);
          if (G.shake > before && G.shake >= .20 && !still()) impactUntil = now + 58;
        }
        render(cx, G, G.viewNow(), true, still());
      }
      soundRef.current?.bed(!RG && G.G.run && G.G.mode === 'match' && !G.G.over, !!VENUES[G.G.venue].rain, !RG && G.matchPoint() && !replayRef.current);
      flush();
      const call = RG ? RG.call : G.call;
      if (call !== callTxt && callRef.current) { callTxt = call; callRef.current.textContent = callTxt; }
      const t = RG ? null : G.ticker, tt = t ? t.head + '\n' + t.text : '';
      if (tt !== tickTxt && tickRef.current) { tickTxt = tt; tickRef.current.replaceChildren(...(t ? [Object.assign(document.createElement('b'), { textContent: t.head }), document.createTextNode(t.text)] : [])); }
      raf = requestAnimationFrame(frame);
    };
    loadImg('court', '/takraw/court.jpg'); loadImg('ball', '/takraw/ball.webp'); loadCrowd(); loadKit();
    loadSet(['dora', 'enzo', G.kitSpr('dora'), G.kitSpr('enzo'), G.mateSel().spr, 'otter'], POSES);
    // preload only assets relevant to the player's current progress instead of all 9 seasons upfront
    const pre = setTimeout(() => {
      const nextIdx = ALL_CLUBS.findIndex((c) => !G.P.beaten[c.id]);
      const nearCaps = (nextIdx < 0 ? AURORA : ALL_CLUBS.slice(Math.max(0, nextIdx - 1), nextIdx + 5)).map((c) => c.capImg);
      const srcs = new Set(['/takraw/coach.jpg', '/takraw/duo.jpg', ...nearCaps, ...SHOES.slice(0, G.proOpen() ? SHOES.length : LADDER + 1).map((x) => x.img), ...UPGRADES.filter((u) => !u.opens || (u.opens === 'cup' ? G.proOpen() : !!G.P.beaten[u.opens])).map((u) => u.img)]);
      for (const src of srcs) new Image().src = src;
    }, 300);
    raf = requestAnimationFrame(frame);

    /** on a screen (menu, card, result, pause): the arrows move the focus between its buttons and never scroll the page,
     *  and a Space or Enter held down from play, repeating, or pressed as the screen appears does nothing */
    const onBox = (e: KeyboardEvent) => {
      if (!overRef.current || replayRef.current) return false;
      if ((e.code === 'Space' || e.code === 'Enter') && (e.repeat || performance.now() - overAt.current < 600)) { e.preventDefault(); return true; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        const a = document.activeElement; e.preventDefault();
        if (!a || a === document.body || a === stageRef.current || boxRef.current?.contains(a)) onScreen(e.code);
        return true;
      }
      return false;
    };
    const down = (e: KeyboardEvent) => {
      if (e.isTrusted) audioOn();   // any key wakes sound the browser put to sleep (not while paused)
      if (e.code === 'KeyM' && !e.repeat && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        const next = !G.P.sound; G.setSetting('sound', next);
        if (next) audioOn(); else soundRef.current?.stopVoice();
        flush(); return;
      }
      const RG = ragaRef.current;
      if (RG) {   // the raga circle: Esc pauses, the arrows run Dora and pick the pass
        if (countRef.current) { if (GAMEKEYS.includes(e.code)) e.preventDefault(); return; }   // the 3-2-1
        if ((e.code === 'Escape' || e.code === 'KeyP') && RG.R.run && !RG.R.over) { e.preventDefault(); togglePause(); return; }
        if (onBox(e)) return;
        if (!RG.R.run || overRef.current) return;
        if (GAMEKEYS.includes(e.code)) e.preventDefault();
        RG.keyDown(e.code); return;
      }
      const playing = G.G.run && !overRef.current;
      if ((e.code === 'Escape' || e.code === 'KeyP') && G.G.run && !G.G.over) { e.preventDefault(); togglePause(); return; }
      if (onBox(e)) return;
      if (!playing && !replayRef.current) { if (GAMEKEYS.includes(e.code) && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement)) e.preventDefault(); return; }
      if (GAMEKEYS.includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && !e.repeat) { if (replayRef.current) endReplay(); else G.press(); }
      if (e.code === 'KeyX' && !e.repeat && !replayRef.current) G.sunback();
      if (e.code === 'KeyT' && !e.repeat && !replayRef.current) callTimeout();
      if (e.code === 'KeyC' && !e.repeat && !replayRef.current) G.curveServe();
      if (e.code === 'KeyR' && !e.repeat && !replayRef.current) G.capRally();
      if ((e.code === 'KeyB' || e.code === 'PadSub') && !e.repeat && !replayRef.current) G.sub();   // B (Bench) or shoulder button: the sub, any time
      G.keyDown(e.code, true); flush();
    };
    const up = (e: KeyboardEvent) => { const RG = ragaRef.current; if (RG) { if (RG.R.run && !overRef.current && GAMEKEYS.includes(e.code)) e.preventDefault(); RG.keyUp(e.code); return; } if (G.G.run && !overRef.current && GAMEKEYS.includes(e.code)) e.preventDefault(); G.keyUp(e.code); };
    /* the gamepad: polled each frame, and each change of a button sent through the keyboard's own handlers. On a
       screen (menu, dialogue, results, pause) the stick moves the focus between its buttons, A presses the focused
       one and B presses Back or Skip. */
    let padHeld = new Set<string>();
    const fake = (code: string) => ({ code, repeat: false, preventDefault() { /* nothing to prevent */ } }) as KeyboardEvent;
    const onScreen = (code: string) => {
      const box = boxRef.current; if (!box) return;
      const bs = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), summary')].filter((el) => el.offsetParent !== null); if (!bs.length) return;
      const at = bs.indexOf(document.activeElement as HTMLElement);
      if (code === 'Space') { (at < 0 ? bs[0] : bs[at]).click(); return; }
      if (code === 'PadBack') { box.querySelector<HTMLButtonElement>('#bk, #tS, #rM')?.click(); return; }
      const step = code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : code === 'ArrowDown' || code === 'ArrowRight' ? 1 : 0; if (!step) return;
      const b = bs[at < 0 ? 0 : (at + step + bs.length) % bs.length]; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' });
    };
    const padDown = (code: string) => {
      audioOn();
      if (code === 'Escape' && overRef.current?.k === 'pause') { togglePause(); return; }
      if (overRef.current && !replayRef.current && code !== 'Escape') { if (code === 'Space' && performance.now() - overAt.current < 150) return; onScreen(code); return; }
      if (code === 'PadBack') return;
      down(fake(code));
    };
    const pollPad = () => {
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      const now = new Set<string>();
      for (const p of pads) if (p && p.connected) for (const c of padCodes(p.axes, p.buttons.map((b) => b.pressed))) now.add(c);
      for (const c of now) if (!padHeld.has(c)) padDown(c);
      for (const c of padHeld) if (!now.has(c)) (ragaRef.current ?? G).keyUp(c);
      padHeld = now;
    };
    const blur = () => { G.releaseKeys(); ragaRef.current?.releaseKeys(); };
    const vis = () => { const RG = ragaRef.current; if (document.hidden && (RG ? RG.R.run && !RG.R.paused && !RG.R.over : G.G.run && !G.G.paused && !G.G.over)) togglePause(); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur); document.addEventListener('visibilitychange', vis);
    setReady(true); redraw();
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(pre); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', vis); soundRef.current?.dispose(); delete window.__tk; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* the first button of every new screen takes the focus, as in the prototype (in Quick match, the first club: the courts are one step up) */
  useEffect(() => { if (!over) return; const b = boxRef.current, at = focusRef.current; focusRef.current = ''; const f = ((at && b?.querySelector('#' + at)) || b?.querySelector('.tk-go, [data-first]') || b?.querySelector('button')) as HTMLElement | null; f?.focus({ preventScroll: true }); }, [over, ready]);

  /* the daily's countdown and midnight rollover: the menu, the card and the result re-read the time every second */
  const [now, setNow] = useState(0);
  useEffect(() => {
    const k = over?.k; if (k !== 'menu' && k !== 'daily' && k !== 'dailyDone' && k !== 'pause') return;
    setNow(nowMs()); const t = setInterval(() => setNow(nowMs()), 1000); return () => clearInterval(t);
  }, [over?.k]);

  /* ---------- side panel ---------- */
  useEffect(() => { tabRef.current = tabSel; }, [tabSel]);
  /** a Captain's night: the rule strip flashes red for a moment each time the rule bites */
  const nightFouls = gRef.current?.G.night?.fouls ?? 0, foulsRef = useRef(0), [nightBit, setNightBit] = useState(false);
  useEffect(() => { const was = foulsRef.current; foulsRef.current = nightFouls; if (nightFouls <= was) return; setNightBit(true); const t = setTimeout(() => setNightBit(false), 1800); return () => clearTimeout(t); }, [nightFouls]);
  const G = gRef.current, P = G?.P;
  const armReset = () => { setResetArm(true); setTimeout(() => setResetArm(false), 4000); };

  /** doubles has no third teammate, so nothing about one shows while it is on screen */
  const duoOn = !ragaOn && ((!!G?.G.dbl && G.G.mode === 'match') || !!over?.k.startsWith('duo') || (over?.k === 'loading' && !!over.duo));
  const side = () => {
    if (!G || !P) return null; const tab = duoOn && tabSel === 'team' ? 'kit' : tabSel;
    const mateShown = (id: string) => G.mateOpen(id) || (id === 'pip' && P.beaten.worldxi) || (id === 'eira' && P.beaten.wombat) || id === 'marsey' || id === 'tukae' || (id === 'wichien' && G.aseanOpen()) || (id === 'batu' && G.islandsOpen()) || (id === 'haneul' && G.worldOpen()) || (id === 'henning' && G.kingsOpen()) || (id === 'bima' && G.seaOpen()) || (id === 'kenji' && G.asiaOpen()) || (id === 'rafael' && G.tourOpen()) || (id === 'juma' && G.olympicOpen());
    const upgShown = (u: (typeof UPGRADES)[number]) => !u.opens || (u.opens === 'cup' ? G.proOpen() : u.opens === 'siamese' ? G.aseanOpen() : u.opens === 'peacock' ? G.islandsOpen() : u.opens === 'sunbear' ? G.worldOpen() : u.opens === 'elephant' ? G.kingsOpen() : u.opens === 'gaur' ? G.seaOpen() : u.opens === 'snowmonkey' ? G.asiaOpen() : u.opens === 'bison' ? G.tourOpen() : u.opens === 'lion' ? G.olympicOpen() : !!P.beaten[u.opens]);
    const shoeShown = (s: (typeof SHOES)[number]) => !s.side || s.side === 'mizuno' || s.side === 'pro' || (s.side === 'asia' && G.asiaOpen()) || (s.side === 'tour' && G.tourOpen()) || (s.side === 'olympic' && G.olympicOpen());
    if (tab === 'team') { const open = G.proOpen(), bOpen = G.benchOpen(), bm = G.benchMate(), locked = G.benchLocked(), live = G.G.mode === 'match' && G.G.run && !G.G.over, curMate = live ? G.G.mateNow : G.mateSel(), curBench = bm?.id ?? '';
      return <div className="tk-list">{!live && over?.k.startsWith('open') && <p className="tk-benchbox" id="openHow"><b>The Open has its own squad</b> picked on its cards. The picks below are for every other match; training counts in both.</p>}<p className="tk-legend" id="mateHow">One teammate plays at the back with Dora and Enzo. Pick the one you want on court: only their perk works, and a swap mid-match waits for the next rally.</p>{!open && <p className="tk-lock" id="trLock">Win the night league to train your teammates.</p>}
        {bOpen && <div className="tk-benchbox" id="benchNow"><p><b>On court</b> {curMate.name}<span className="tk-bsep">·</span><b>Bench</b> {bm ? bm.name : 'nobody yet'}</p>
          <small>{locked ? 'Mid-match: swap them with the sub, B or the Sub button, once a set. Picks open again after the match.' : bm ? 'Once a set in a match, B or the Sub button brings the bench teammate on from the next rally.' : 'Press Bench on a second teammate below. Once a set in a match, B or the Sub button brings them on.'}</small>
          {bm && !locked && <button type="button" id="benchClr" onClick={() => { G.setBench(''); flush(); refocus(); }}>Clear the bench</button>}</div>}
        {MATES.filter((m) => mateShown(m.id)).map((m) => { const t = P.train[m.id] || 0, top = trainMax(m.id), max = t >= top, cost = max ? 0 : TRAIN_COSTS[t];
          if (!G.mateOpen(m.id)) return <div key={m.id} className="tk-mrow"><div className="tk-card tk-locked" data-m={m.id} id={`lock-${m.id}`}><img src={m.img} style={m.filter ? { filter: m.filter } : undefined} alt="" /><span><strong>{m.name} · {m.kind}</strong>{m.perk}{m.best && <span className="tk-best"><b>Pick when</b> {m.best}</span>}<span className="tk-buy">{MATE_OPENS[m.id].note}</span></span></div></div>;
          return <div key={m.id} className="tk-mrow"><button type="button" className={`tk-card ${curMate.id === m.id ? 'tk-on' : ''}`} data-m={m.id} disabled={locked} onClick={() => { G.setMate(m.id); flush(); loadSet([G.mateSel().spr], POSES); refocus(); }}><img src={m.img} style={m.filter ? { filter: m.filter } : undefined} alt="" /><span><strong>{m.name} · {m.kind}</strong>{m.perk}{m.best && <span className="tk-best"><b>Pick when</b> {m.best}</span>}<span className="tk-pick">{curMate.id === m.id ? `\u2713 On court with Dora and Enzo` : bOpen && curBench === m.id ? `On the bench · pick to put ${m.name} on court instead` : `Pick to put ${m.name} on court`}</span>{t > 0 && <span className="tk-lv">{TRAIN_COSTS.slice(0, top).map((_, j) => <i key={j} className={`${j < t ? 'tk-f' : ''}${j >= TRAIN_ASIA ? ' tk-plat' : j >= TRAIN_KINGS ? ' tk-top' : j >= TRAIN_CUP ? ' tk-pro' : ''}`} />)}</span>}</span></button>
            {bOpen && curMate.id !== m.id && <button type="button" className={`tk-train tk-bench${curBench === m.id ? ' tk-on' : ''}`} data-b={m.id} disabled={locked || curBench === m.id} onClick={() => { if (G.setBench(m.id)) loadSet([m.spr], POSES); flush(); refocus(); }}><strong>{curBench === m.id ? `\u2713 ${m.name} on the bench` : `Bench ${m.name}`}</strong></button>}
            {open && (() => { const cup = !max && t >= TRAIN_CUP && !G.aseanOpen(), kings = !max && t >= TRAIN_KINGS && !G.kingsWon(), asia = !max && t >= TRAIN_ASIA && !G.asiaWon(), shut = cup || kings || asia;
              return <button type="button" className="tk-train" data-t={m.id} disabled={max || shut || P.coins < cost} onClick={() => { G.trainMate(m.id); flush(); refocus(); }}><strong>{max ? (top < TRAIN_COSTS.length ? `${m.name} fully trained at level ${top}: her sets already land almost exactly on Dora’s spot, so there is nothing more to train` : `${m.name} fully trained`) : cup ? `${m.name} trained to level ${t} · levels 4 and 5 open when you win the cup` : kings ? `${m.name} trained to level ${t} · gold levels 6 and 7 open when you win the King’s Cup` : asia ? `${m.name} trained to level ${t} · platinum levels 8 and 9 open when you win the Asian Games` : `Train ${m.name} · ${t >= TRAIN_ASIA ? 'platinum ' : t >= TRAIN_KINGS ? 'gold ' : ''}level ${t + 1} · ${cost} coins`}</strong><small>{m.train}</small></button>; })()}</div>; })}</div>; }
    if (tab === 'kit') {
      const shownUp = UPGRADES.filter((u) => upgShown(u) && !(duoOn && (u.id === 'gloves' || u.id === 'icebox')));
      const maxedN = shownUp.filter((u) => P[u.id] >= u.costs.length).length;
      const listUp = hideMaxed ? shownUp.filter((u) => P[u.id] < u.costs.length) : shownUp;
      return <div className="tk-list">
      {maxedN >= 3 && <label className="tk-filter"><input type="checkbox" id="hideMaxed" checked={hideMaxed} onChange={(e) => { setHideMaxed(e.target.checked); refocus(); }} /><span>Hide maxed upgrades ({maxedN})</span></label>}
      {SHOES.map((s, i) => { if (!shoeShown(s)) return null; const own = shoeOwned(P, i), on = P.shoesOn === i, st = G.shoeState(i), buyable = st === 'buy';
        const stats = <span className="tk-stats">{shoeStats(s).map(([k, n, t, good]) => <span key={k} className="tk-stat"><b>{k}</b><span className="tk-val">{n >= 0 ? <span className="tk-pips">{[0, 1, 2, 3].map((j) => <i key={j} className={j < n ? 'tk-f' : ''} />)}</span> : null}{t && <em className={good ? 'tk-plus' : 'tk-minus'}>{t}</em>}</span></span>)}</span>;
        const sl = STYLED_LOOKS[s.look];
        const lookSrc = sl ? `/takraw/dora${sl.base ? '-' + sl.base : ''}-ready.webp` : `/takraw/dora${s.look ? '-' + s.look : ''}-ready.webp`;
        const body = (note: string) => <><img src={s.img} style={s.filter ? { filter: s.filter } : undefined} alt="" /><span><strong>{s.n}</strong>{s.txt}{stats}<span className="tk-look"><img src={lookSrc} alt="" />{s.kit}</span><span className="tk-buy">{note}</span></span></>;
        if (st === 'locked') return <div key={s.n} className="tk-card tk-locked" data-s={i}>{body(s.side === 'pro' ? 'Opens when you win the night league' : s.side === 'asia' ? 'Opens when you win the Asian Games' : s.side === 'tour' ? 'Opens when you win the World Tour' : s.side === 'olympic' ? 'Opens when you win the Olympic Exhibition' : `Opens once you own ${SHOES[LADDER - 1].n.split(' ')[0]}`)}</div>;
        const note = on ? 'Wearing' : own ? 'Owned · tap to wear' : buyable ? `Buy · ${s.cost} coins` : `Buy ${SHOES[i - 1].n.split(' ')[0]} first`;
        return <button key={s.n} type="button" className={`tk-card ${on ? 'tk-on' : ''}`} data-s={i} disabled={!own && (!buyable || P.coins < s.cost)} onClick={() => { G.shoeClick(i); flush(); loadSet([G.kitSpr('dora'), G.kitSpr('enzo')], POSES); refocus(); }}>{body(note)}</button>; })}
      {listUp.flatMap((u) => { const lv = P[u.id], open = G.proOpen(), max = lv >= u.costs.length, locked = !max && lv >= u.pro && !open, gold = !max && u.gold != null && lv >= u.gold && !G.kingsWon(), plat = !max && u.plat != null && lv >= u.plat && !G.asiaWon(), cost = max ? 0 : u.costs[lv];
        const first = !!u.group && u === listUp.find((x) => x.group === u.group);
        const head = !first ? null : u.group === 'home' ? <p key="homeHead" className="tk-group" id="homeHead">Toa Payoh CC home court<small>Our own court: lights, a bigger stand and a kopi stall.</small></p>
          : u.group === 'bag' ? <p key="bagHead" className="tk-group" id="bagHead">Match-day bag<small>Championship kit: patches, watch, towel, chalk, socks and analyst tablet.</small></p>
          : <p key="clubHead" className="tk-group" id="clubHead">Clubhouse<small>Toa Payoh CC’s gym, physio room, team bus, ice bath and trophy cabinet.</small></p>;
        if (u.opens && u.opens !== 'cup' && !P.beaten[u.opens]) return [head, <div key={u.id} className="tk-card tk-locked" data-u={u.id}><img src={u.img} style={u.filter ? { filter: u.filter } : undefined} alt="" /><span><strong>{u.n}</strong>{u.txt}<span className="tk-buy">{u.note}</span></span></div>];
        const shut = u.opens === 'cup' ? !G.aseanOpen() : u.pro === 0 && !open;
        if (shut) return [head, <div key={u.id} className="tk-card tk-locked" data-u={u.id}><img src={u.img} style={u.filter ? { filter: u.filter } : undefined} alt="" /><span><strong>{u.n}</strong>{u.txt}<span className="tk-buy">{u.opens === 'cup' ? 'Opens when you win the cup' : 'Opens when you win the night league'}</span></span></div>];
        const note = max ? 'Max level' : locked ? 'Pro levels open when you win the night league' : gold ? 'Gold levels 6 and 7 open when you win the King’s Cup' : plat ? 'Platinum levels 8 and 9 open when you win the Asian Games' : `${u.plat != null && lv >= u.plat ? 'Platinum level' : u.gold != null && lv >= u.gold ? 'Gold level' : lv >= u.pro && u.pro > 0 ? 'Pro level' : 'Level'} ${lv + 1} · ${cost} coins`;
        return [head, <button key={u.id} type="button" className="tk-card" data-u={u.id} disabled={max || locked || gold || plat || P.coins < cost} onClick={() => { G.buyUpgrade(u.id); flush(); refocus(); }}><img src={u.img} style={u.filter ? { filter: u.filter } : undefined} alt="" /><span><strong>{u.n}</strong>{u.txt}<span className="tk-lv">{u.costs.map((_, j) => <i key={j} className={`${j < lv ? 'tk-f' : ''}${u.plat != null && j >= u.plat ? ' tk-plat' : u.gold != null && j >= u.gold ? ' tk-top' : j >= u.pro && u.pro > 0 ? ' tk-pro' : ''}`} />)}</span><span className="tk-buy">{note}</span></span></button>]; })}
    </div>; }
    return <div className="tk-set">
      <label><input type="checkbox" id="sA" checked={P.assist} onChange={(e) => { G.setSetting('assist', e.target.checked); flush(); refocus(); }} /><span>Assist<small>A bigger perfect spot and a little more reach, and your player runs toward digs by themselves.</small></span></label>
      <label><input type="checkbox" id="sS" checked={P.sound} onChange={(e) => { G.setSetting('sound', e.target.checked); flush(); if (e.target.checked) audioOn(); else soundRef.current?.stopVoice(); refocus(); }} /><span>Sound<small>Kicks, whistles and the crowd. Press M any time to mute.</small></span></label>
      <label><input type="checkbox" id="sV" checked={P.voice} onChange={(e) => { G.setSetting('voice', e.target.checked); flush(); if (!e.target.checked) soundRef.current?.stopVoice(); refocus(); }} /><span>Announcer &amp; crowd<small>Uncle Lim, Auntie Rosnah and the stands. Kicks and whistles stay on with Sound.</small></span></label>
      <label><input type="checkbox" id="sR" checked={P.replays} onChange={(e) => { G.setSetting('replays', e.target.checked); flush(); refocus(); }} /><span>Replays<small>Slow-motion replay of kills, aces, blocks, great digs and long rallies. Space skips.</small></span></label>
      <button type="button" id="sX" onClick={() => { if (!resetArm) { armReset(); return; } setResetArm(false); G.reset(); flush(); if (!G.G.run) menu(); }}>{resetArm ? 'Tap again to erase progress, coins and kit' : 'Reset progress'}</button>
    </div>;
  };

  /* ---------- the overlay box ---------- */
  const who = (w: string) => WHO_INFO[w] ?? { pic: G!.G.club.capImg, name: `${G!.G.club.cap} · ${G!.G.club.name}`, filter: G!.G.club.capFilter };
  const finaleFor = (id: string) => {
    const map: Record<string, () => void> = {
      gecko: finale, gecko2: () => talk(CUP_INVITE, league), heron: cupFinale, siamese: aseanFinale,
      peacock: islandFinale, sunbear: worldFinale, elephant: kingsFinale, gaur: seaFinale, snowmonkey: asiaFinale,
      bison: tourFinale, lion: olympicFinale, worldxi: legendsFinale,
      wombat: () => setOver({ k: 'tourCup', season: 13 }), muskox: () => setOver({ k: 'tourCup', season: 14 }),
    };
    (map[id] ?? league)();
  };
  const box = () => {
    if (!over || !G || !P) return null;
    switch (over.k) {
      case 'tactics':
        return <Tactics engine={G} pick={plan => { G.choosePlan(plan); togglePause(); }} />;
      case 'menu': {
        const nextClub = ALL_CLUBS.find((c) => !P.beaten[c.id]);
        const prog = !nextClub ? 'Aurora Shield champions! Replay any week or round' : (() => {
          const s = SEASON_BY_N[seasonOf(nextClub.id)], idx = s.clubs.indexOf(nextClub);
          if (s.n === 1) return `Week ${idx + 1} of 7: ${nextClub.name}`;
          if (s.n === 2) return `Season two · Week ${idx + 1} of 7: ${nextClub.name}`;
          return `${s.menuName} · ${s.weeks[idx]}: ${nextClub.name}`;
        })();
        return <><h2>Takraw</h2><p>Three-a-side sepak takraw at Toa Payoh CC. Dora and Enzo, two chinchillas, and a third teammate take on {P.beaten.gecko ? 'the clubs of Singapore, then the world' : 'the night league'}.</p>
          <div className="tk-modes">
            <button className={`tk-mode${P.drills ? ' tk-go' : ''}`} id="mStory" type="button" onClick={() => { audioOn(); league(); }}><strong>{P.beaten.gecko ? 'Story' : 'Night league'}</strong><small>{prog}</small><em>Story</em></button>
            {(() => { const m = openMenuLine(P); return <button className="tk-mode" id="mOpen" type="button" disabled={!m.open} onClick={() => { audioOn(); openCard(); }}><strong>Toa Payoh Open</strong><small id="mOpenTxt">{m.txt}</small><em>{m.go}</em></button>; })()}
            {(() => { const m = duoMenuLine(P); return <button className="tk-mode" id="mDoubles" type="button" disabled={!m.open} onClick={() => { audioOn(); duoCard(); }}><strong>Doubles</strong><small id="mDoublesTxt">{m.txt}</small><em>{m.go}</em></button>; })()}
            {(() => { const m = nightsMenuLine(P); return <button className="tk-mode" id="mNights" type="button" disabled={!m.open} onClick={() => { audioOn(); nightsCard(); }}><strong>Captain’s nights</strong><small id="mNightsTxt">{m.txt}</small><em>{m.go}</em></button>; })()}
            {(() => { const d = dailyMenuLine(P, now || nowMs()); return <button className="tk-mode" id="mDaily" type="button" onClick={() => { audioOn(); setOver({ k: 'daily' }); }}><strong>Daily rally</strong><small id="mDailyTxt">{d.txt}</small><em>{d.done ? 'Done ✓' : 'Play'}</em></button>; })()}
            <button className="tk-mode" id="mQuick" type="button" onClick={() => { audioOn(); quick(); }}><strong>Quick match</strong><small>One match, first to 21, against any club.</small><em>Play</em></button>
            <button className={`tk-mode${P.drills ? '' : ' tk-go'}`} id="mDrill" type="button" onClick={() => { audioOn(); startDrills(0); }}><strong>Training with Cikgu Salleh</strong><small>{P.beaten.snowmonkey ? 'Choose a new skill or practise the basics.' : P.drills ? 'Done. Run the drills again any time.' : 'Seven short drills, one move each. Start here.'}</small><em>{P.drills ? 'Redo' : 'Start'}</em></button>
            <button className="tk-mode" id="mMarsey" type="button" onClick={() => startMatch(MARSEY_CATS, false, 'home', false)}>
              <strong>Marsey Cats</strong><small>{G.mateOpen('marsey') ? 'Marsey recruited. Play the Cats again.' : 'First to 21. Beat the Cats to recruit Marsey.'}</small>
              <em><img width="42" height="42" src={MARSEY_CATS.capImg} alt="" style={{borderRadius:'50%'}} /></em>
            </button>
            <button className="tk-mode" id="mRaga" type="button" onClick={() => { audioOn(); setOver({ k: 'raga' }); }}><strong>Sepak raga circle</strong><small>{P.raga ? `Keep the ball up at the void deck. Best ${P.raga.score} points, ${P.raga.touches} touches.` : 'Between league nights: keep the ball up with the neighbours at the void deck. No net.'}</small><em>Play</em></button>
          </div></>;
      }
      case 'league': {
        const goAt = ALL_CLUBS.findIndex((c) => !P.beaten[c.id]);
        const week = (c: Club, i: number) => { const open = G.chapterOpen(i), done = !!P.beaten[c.id];
          return <button key={c.id} className={`tk-mode${i === goAt && open ? ' tk-go' : ''}`} type="button" data-c={i} disabled={!open} onClick={() => chapter(i)}><strong>{STORY[c.id].title}</strong><small>{c.name}{open ? '' : seasonOf(c.id) === 3 ? ' · win the round before first' : ' · beat the week before first'}</small><em>{done ? 'Won ✓' : open ? 'Play' : 'Locked'}{P.stars[c.id] && <b className="tk-star" title="Coach's challenge done"> ★</b>}</em></button>; };
        const extra = (n: number): ReactNode => n === 4 ? <button className="tk-mode" type="button" id="kD" onClick={kudaDrill}><strong>{KUDA_DRILL.title}</strong><small>{P.kudaDrill ? 'Done. Serve three more any time.' : `New this season: ${HINT.kuda}.`}</small><em>{P.kudaDrill ? 'Redo' : 'Train'}</em></button>
          : n === 5 ? <button className="tk-mode" type="button" id="vD" onClick={diveDrill}><strong>{DIVE_DRILL.title}</strong><small>{P.diveDrill ? 'Done. Save three more any time.' : `New this season: ${HINT.dive}.`}</small><em>{P.diveDrill ? 'Redo' : 'Train'}</em></button>
          : n === 6 ? <button className="tk-mode" type="button" id="bD" onClick={dblockDrill}><strong>{DBLOCK_DRILL.title}</strong><small>{P.dblockDrill ? 'Done. Block three more any time.' : `New this season: ${HINT.dblock}.`}</small><em>{P.dblockDrill ? 'Redo' : 'Train'}</em></button>
          : n === 7 ? <button className="tk-mode" type="button" id="tD" onClick={() => setOver({ k: 'timeout' })}><strong>The timeout</strong><small>{P.timeout ? `Called. Once a match: ${HINT.timeout}.` : `New this season: ${HINT.timeout}.`}</small><em>Read</em></button>
          : n === 8 ? <><button className="tk-mode" type="button" id="fC" onClick={() => setOver({ k: 'feint' })}><strong>The feint</strong><small>{P.feint ? `Played. Against early blockers: ${HINT.feint}.` : `New this season: ${HINT.feint}.`}</small><em>Read</em></button><button className="tk-mode" type="button" id="fD" onClick={feintDrill}><strong>{FEINT_DRILL.title}</strong><small>{P.feintDrill ? 'Done. Feint three more any time.' : 'Three feints past a greedy blocker.'}</small><em>{P.feintDrill ? 'Redo' : 'Train'}</em></button></>
          : n === 9 ? <button className="tk-mode" type="button" id="sC" onClick={() => setOver({ k: 'bench' })}><strong>The bench</strong><small>{P.sub ? `Used. ${HINT.sub[0].toUpperCase()}${HINT.sub.slice(1)}.` : `New this season: ${HINT.sub}.`}</small><em>Read</em></button>
          : n === 10 ? <button className="tk-mode" type="button" id="cC" onClick={() => setOver({ k: 'curve' })}><strong>The curve serve</strong><small>{P.curve ? `Served. ${HINT.curve[0].toUpperCase()}${HINT.curve.slice(1)}.` : `New this season: ${HINT.curve}.`}</small><em>{P.curveDrill ? 'Practise again' : 'Learn & practise'}</em></button>
          : n === 11 ? <button className="tk-mode" type="button" id="qC" onClick={() => setOver({ k: 'counter' })}><strong>The quick counter</strong><small>{P.counter ? `Played. ${HINT.counter[0].toUpperCase()}${HINT.counter.slice(1)}.` : `New this season: ${HINT.counter}.`}</small><em>{P.counterDrill ? 'Practise again' : 'Learn & practise'}</em></button>
          : n === 12 ? <button className="tk-mode" type="button" id="rC2" onClick={() => setOver({ k: 'rally' })}><strong>Captain’s Rally</strong><small>{P.rally ? `Called. ${HINT.rally[0].toUpperCase()}${HINT.rally.slice(1)}.` : `New this season: ${HINT.rally}.`}</small><em>{P.rallyDrill ? 'Practise again' : 'Learn & practise'}</em></button> : null;
        const unlocked = SEASONS.filter((s) => !s.unlockClub || !!P.beaten[s.unlockClub]);
        const top = unlocked[unlocked.length - 1];
        const prev = unlocked.slice(0, -1).reverse();
        const modesOf = (s: (typeof SEASONS)[number]) => {
          const offset = ALL_CLUBS.indexOf(s.clubs[0]);
          return <div className="tk-modes">{s.clubs.map((c, i) => week(c, offset + i))}{extra(s.n)}</div>;
        };
        const bm = top.bo3 && G.benchOpen() ? G.benchMate() : null;
        return <>
          <h2 id={top.n > 1 ? `s${top.n}h` : undefined}>{top.title}</h2>
          <p>{top.desc}{top.n === 1 && !P.drills ? ' New to it? Try Training from the menu first.' : ''}</p>
          {top.bo3 && G.benchOpen() && <p className="tk-twist" id="s9Bench"><strong>Your bench</strong> {bm ? `${G.mateSel().name} on court, ${bm.name} on the bench. Change them in the Teammate tab.` : 'Nobody yet. Pick a bench teammate in the Teammate tab: each team’s card says which perk fits its second set.'}</p>}
          {modesOf(top)}
          {top.lockNote && <p id={`s${top.n + 1}lock`}>{top.lockNote}</p>}
          {prev.map((s) => {
            const won = s.clubs.filter((c) => P.beaten[c.id]).length, stars = s.clubs.filter((c) => P.stars[c.id]).length;
            return <details key={s.n} className="tk-sfold"><summary><span>{s.foldTitle}</span><em>{won}/{s.clubs.length} won{stars ? ` · ${stars} ★` : ''}</em></summary>{modesOf(s)}</details>;
          })}
          <div className="tk-row"><button type="button" id="bk" onClick={menu}>Back</button></div>
        </>;
      }
      /* a club from the cup on plays in Quick match once its story week is open; `data-c` stays its place in the full list */
      case 'quick': {
        const unlocked = SEASONS.filter((s) => !s.unlockClub || !!P.beaten[s.unlockClub]);
        const vList = unlocked.flatMap((s) => s.venues);
        const curV = vList.includes(qVenue) ? qVenue : 'home';
        const qcAll = QUICK_CLUBS.map((c, i) => ({ c, i })).filter(({ c }) => seasonOf(c.id) < 3 || G.chapterOpen(ALL_CLUBS.indexOf(c)));
        const seasonsOpen = [0, ...unlocked.filter((s) => s.n !== 2).map((s) => s.n)];
        const activeFilter = seasonsOpen.includes(qSeason) ? qSeason : 0;
        const qc = activeFilter ? qcAll.filter(({ c }) => seasonOf(c.id) === activeFilter) : qcAll;
        return <><h2>Quick match</h2><p>{qBo3 ? `Best of three sets, each to ${BO3.to}, win by two.` : 'First to 21, win by two.'} The team that scores serves. Pick a court, then a club.</p>
        <div className="tk-qbar" id="qFmt" role="radiogroup" aria-label="Match format">
          <button type="button" role="radio" aria-checked={!qBo3} className={`tk-pill${!qBo3 ? ' tk-on' : ''}`} id="qFmt21" onClick={() => setQBo3(false)}>First to 21</button>
          <button type="button" role="radio" aria-checked={qBo3} className={`tk-pill${qBo3 ? ' tk-on' : ''}`} id="qBo3" onClick={() => setQBo3(true)}>Best of 3 sets (to {BO3.to})</button>
        </div>
        <div className={`tk-venues${vList.length > 6 ? ' tk-venues-dense' : ''}`} id="qVenue" role="radiogroup" aria-label="Court">{vList.map((v) => <button key={v} type="button" role="radio" aria-checked={curV === v} className={`tk-vn${curV === v ? ' tk-on' : ''}`} id={`qv-${v}`} onClick={() => setQVenue(v)}><strong>{v === 'home' ? 'Toa Payoh CC' : VENUES[v].short}</strong>{vList.length <= 6 && <small>{v === 'home' ? 'Home, under the pavilion roof.' : VENUES[v].txt}</small>}</button>)}</div>
        {vList.length > 6 && <p className="tk-vdesc" id="qVenueDesc"><strong>{curV === 'home' ? 'Toa Payoh CC' : VENUES[curV].short}:</strong> {curV === 'home' ? 'Home, under the pavilion roof.' : VENUES[curV].txt}</p>}
        {G.cupOpen() && <div className="tk-qbar" id="qFilter" role="tablist" aria-label="Filter clubs by season">{seasonsOpen.map((sn) => <button key={sn} type="button" role="tab" aria-selected={activeFilter === sn} className={`tk-pill${activeFilter === sn ? ' tk-on' : ''}`} onClick={() => setQSeason(sn)}>{sn === 0 ? 'All' : SEASON_BY_N[sn].short}</button>)}</div>}
        <div className="tk-modes">{qc.map(({ c, i }, idx) => <button key={c.id} className="tk-mode" type="button" data-c={i} data-first={idx === 0 || undefined} onClick={() => startMatch(c, false, curV, qBo3)}><strong>{c.name}{SEASON_BY_N[seasonOf(c.id)].quickTag}</strong><small>{c.quick ?? c.twist}</small><em>Play</em></button>)}</div>
        <div className="tk-row"><button type="button" id="bk" onClick={menu}>Back</button></div></>; }
      case 'loading': return <><h2>{over.title}</h2>{over.text && <p>{over.text}</p>}</>;
      case 'talk': {
        const [w, txt] = over.lines[over.i], c = who(w), lastLine = over.i === over.lines.length - 1;
        return <><div className={c.wide ? 'tk-talk wide' : 'tk-talk'}><img src={c.pic} style={c.filter ? { filter: c.filter } : undefined} alt="" /><div><p className="tk-who">{c.name}</p><p className="tk-line">{txt}</p></div></div>
          {over.venue && <p className="tk-twist tk-venue" id="talkVenue"><strong>{VENUE_TAG[over.venue] ?? 'Away'} · {VENUES[over.venue].short}</strong> {VENUES[over.venue].txt}</p>}
          {lastLine && over.twist && <p className="tk-twist">{over.twist}</p>}
          {lastLine && over.chal && G.benchOpen() && !G.G.run && SEASON_BY_N[seasonOf(G.G.club.id)]?.bo3 && (() => { const bm = G.benchMate(); return <p className="tk-twist tk-chal" id="benchTip"><strong>Before you press Continue</strong> set your teammates in the Teammate tab on the right: on court {G.mateSel().name}, on the bench {bm ? bm.name : 'nobody yet'}. Once the match starts, only the sub swaps them.</p>; })()}
          {lastLine && over.chal && <p className="tk-twist tk-chal" id="chal"><strong>Coach&apos;s challenge</strong> {over.chal}</p>}
          <div className="tk-row"><button className="tk-go" type="button" id="tN" onClick={() => { if (over.i + 1 < over.lines.length) setOver({ ...over, i: over.i + 1 }); else over.done(); }}>{lastLine ? 'Continue' : 'Next'}</button>
            {!lastLine && <button type="button" id="tS" onClick={() => over.done()}>Skip</button>}</div></>;
      }
      case 'result': {
        const c = over.club, sets = over.sets, title = sets ? (over.won ? `You win ${over.us}–${over.them} in sets!` : `The ${c.short} win ${over.them}–${over.us} in sets.`) : over.won ? `You win ${over.us}–${over.them}!` : `The ${c.short} win ${over.them}–${over.us}.`;
        const setLine = sets && <p className="tk-sets" id="rSets">{sets.map(([a, b], j) => <span key={j} className={a > b ? 'tk-sw-us' : ''}>Set {j + 1} · {a}–{b}</span>)}</p>;
        const ch = over.challenge;
        const chal = ch && <p className={`tk-twist tk-chal${ch.done ? ' tk-chal-ok' : ''}`} id="rChal"><strong>Coach&apos;s challenge</strong> {ch.txt} {ch.done ? (ch.first ? `Done! ★ +${ch.bonus} coins.` : 'Done again.') : !over.won ? `Win the ${sets ? 'round' : 'week'} first (${Math.min(ch.got, ch.n)} of ${ch.n} this time).` : `Not this time: ${Math.min(ch.got, ch.n)} of ${ch.n}. Replay the ${sets ? 'round' : 'week'} from the league to try again.`}</p>;
        const body = <><h2>{title}</h2>{c.id === MARSEY_CATS.id && over.firstWin && <div className="tk-talk" id="marseyJoined"><img src="/takraw/mate-marsey.webp" alt="" /><div><p className="tk-who">Marsey joins your team!</p><p className="tk-line">Pick me for extra reach on digs.</p><button type="button" onClick={() => { G.setMate('marsey'); setTab('team'); menu(); }}>Play with Marsey</button></div></div>}{setLine}<StatSheet o={over} P={P} />{chal}<p id="rCoins">You earned {over.earned} coins{over.stall || over.bus || over.trophy ? `, ${[over.stall ? `${over.stall} of them from the kopi stall` : '', over.bus ? `${over.bus} from the team bus` : '', over.trophy ? `${over.trophy} from the trophy cabinet` : ''].filter(Boolean).join(' and ')}` : ''}. Spend them on kit in the side panel.</p></>;
        if (over.story) return <>{body}<div className="tk-row"><button className="tk-go" type="button" id="rC" onClick={() => talk(STORY[c.id][over.won ? 'win' : 'lose'], () => (over.won && over.firstWin ? finaleFor(c.id) : league()))}>Continue</button>
          {!over.won && <button type="button" id="rR" onClick={() => startMatch(c, true)}>Try again</button>}</div></>;
        return <>{body}<div className="tk-row"><button className="tk-go" type="button" id="rR" onClick={() => startMatch(c, false, G.G.venue, G.G.bo3)}>Rematch</button><button type="button" id="rM" onClick={menu}>Menu</button></div></>;
      }
      case 'finale': return <><img className="tk-finale" src="/takraw/finale.jpg" alt="The Toa Payoh regu lifting the night league trophy" /><h2>Night league champions</h2><p>Toa Payoh CC, champions of the night league. Cikgu Salleh says next season starts in two weeks.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={league}>Back to the league</button></div></>;
      case 'cupFinale': return <><img className="tk-finale" id="cupImg" src="/takraw/finale-cup.jpg" alt="The Toa Payoh regu lifting the national cup as the stadium stands" /><h2 id="cupH">National cup champions</h2><p>Toa Payoh CC, national inter-constituency champions, in front of a packed Singapore Indoor Stadium. Replay any round from the league, or play the cup clubs in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={() => talk(ASEAN_INVITE, () => setOver({ k: 'kuda' }))}>Continue</button></div></>;
      case 'aseanFinale': return <><img className="tk-finale" id="aseanImg" src="/takraw/finale-asean.jpg" alt="The Toa Payoh regu lifting the ASEAN club trophy in a packed Bangkok arena" /><h2 id="aseanH">ASEAN club champions</h2><p>Toa Payoh CC, champions of the ASEAN club invitational, from one void deck to Nimibutr Stadium in Bangkok. Replay any week from the league, or play the ASEAN clubs in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={() => talk(ISLAND_INVITE, () => setOver({ k: 'dive' }))}>Continue</button></div></>;
      case 'islandFinale': return <><img className="tk-finale" id="islandImg" src="/takraw/finale-islands.jpg" alt="The Toa Payoh regu lifting the island tour trophy on a floodlit beach court on Sentosa" /><h2 id="islandH">Island champions</h2><p>Toa Payoh CC, champions of the island tour: every court from the kampong on Pulau Ubin to the beach on Sentosa. Replay any week from the league, or play the island clubs in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={() => talk(WORLD_INVITE, () => setOver({ k: 'dblock' }))}>Continue</button></div></>;
      case 'worldFinale': return <><img className="tk-finale" id="worldImg" src="/takraw/finale-kallang.jpg" alt="Dora and Enzo lifting the golden World Cup globe under the OCBC Arena lights, Tukae cheering beside them, the coach in tears shaking hands with the Sun Bears' captain, Singapore flags filling the stands among those of Myanmar, Japan, India and South Korea" /><h2 id="worldH">World champions</h2><p>Singapore, world champions! Toa Payoh CC lifted the World Cup at OCBC Arena in front of a full Kallang crowd: from one void deck to the top of the world. Replay any week from the league, or play the World Cup sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={kingsInvite}>Continue</button></div></>;
      case 'kingsFinale': return <><img className="tk-finale" id="kingsImg" src="/takraw/finale-kingscup.jpg" alt="Dora and Enzo lifting the golden King's Cup under a thousand paper lanterns in Chiang Mai, Haneul cheering beside them, the coach with his clipboard and the Elephants' captain applauding" /><h2 id="kingsH">King&apos;s Cup champions</h2><p>Singapore, champions of the King&apos;s Cup! Toa Payoh CC won the oldest world championship in takraw under a thousand lanterns in Chiang Mai. Replay any week from the league, or play the King&apos;s Cup sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={league}>Back to the league</button></div></>;
      case 'seaFinale': return <><img className="tk-finale" id="seaImg" src="/takraw/finale-national.jpg" alt="Dora and Enzo holding up their SEA Games gold medals in the National Stadium under the closed roof, Henning cheering beside them, the coach waving a Singapore flag and the Seladang captain applauding" /><h2 id="seaH">SEA Games champions</h2><p>Singapore, SEA Games champions! Gold for Toa Payoh CC in the National Stadium, in front of the whole island. Replay any week from the league, or play the SEA Games sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={league}>Back to the league</button></div></>;
      case 'asiaFinale': return <><img className="tk-finale" id="asiaImg" src="/takraw/finale-igarena.jpg" alt="Dora, Enzo and Bima in Asian Games gold on the podium at IG Arena, the coach beside them, and Kenji, the Snow Monkeys' captain, in silver shaking Dora's hand" /><h2 id="asiaH">Asian Games champions</h2><p>Singapore, Asian Games champions! Gold for Toa Payoh CC at IG Arena in Nagoya, from one void deck to the top of Asia. Replay any week from the league, or play the Asian Games sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={tourInvite}>Continue</button></div></>;
      case 'tourFinale': return <><img className="tk-finale" id="tourImg" src="/takraw/finale-kallang.jpg" style={{ filter: 'hue-rotate(15deg) saturate(1.25)' }} alt="Singapore lifting the ISTAF World Tour trophy under blue and gold spotlights in Paris" /><h2 id="tourH">World Tour champions</h2><p>Singapore, ISTAF World Tour champions! From Copacabana beach in Rio to Palais des Sports in Paris, Dora and Enzo conquered every continent. Replay any stop from the league, or play the World Tour sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={olympicInvite}>Continue</button></div></>;
      case 'olympicFinale': return <><img className="tk-finale" id="olympicImg" src="/takraw/finale-national.jpg" style={{ filter: 'saturate(1.2) brightness(1.06)' }} alt="Singapore celebrating Olympic Exhibition gold under the Los Angeles arena lights" /><h2 id="olympicH">Olympic Exhibition champions</h2><p>Singapore, Olympic Exhibition champions! Gold under the five-ring lights in Los Angeles, with the whole world watching sepak takraw shine. Replay any match from the league, or play the Olympic sides in Quick match.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={legendsInvite}>Continue</button></div></>;
      case 'tourCup': {
        const s = SEASON_BY_N[over.season], stars = s.clubs.filter(c => P.stars[c.id]).length;
        return <><img className="tk-finale" src={VENUES[s.venues[0]].img!} alt={VENUES[s.venues[0]].name} />
          <h2>{s.menuName} champions</h2><p>Toa Payoh CC · {stars} of {s.clubs.length} coach’s stars</p>
          <p>{over.season === 13 ? 'Next stop, Tromsø. Beat the Arctic Foxes to recruit Eira before the Aurora Shield final.' : 'Fourteen seasons won. Take the Shield home to Block 92 and revisit any match for the stars you missed.'}</p>
          <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={league}>{over.season === 13 ? 'Play the Aurora Shield' : 'Back to the league'}</button></div></>;
      }
      case 'legendsFinale': return <><img className="tk-finale" id="legendsImg" src="/takraw/finale.jpg" style={{ filter: 'sepia(0.18) saturate(1.35) brightness(1.06)' }} alt="Toa Payoh CC lifting the World Legends trophy under golden lanterns at their home court" /><h2 id="legendsH">World Legends champions</h2><p>Toa Payoh CC, World Legends champions! Twelve seasons—from one rainy HDB void deck to every championship on earth and back home under our own golden lanterns. The Harbour Cup awaits in Sydney. Beat the Quokkas to recruit Pip.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fB" onClick={league}>Back to the league</button></div></>;
      case 'curve': return <><h2 id="curveH">New: the curve serve</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{CURVE_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="curveHow"><strong>How</strong> Press <kbd>Space</kbd> to toss, then press <kbd>C</kbd> while the serve ring turns gold (<kbd>LT</kbd> on a gamepad). Hold <kbd>←</kbd> or <kbd>→</kbd> to bend it wide. Resin grip chalk in the Kit tab makes the curve sharper, Platinum levels 8–9 are now open, and Kenji has joined the team.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="cT" onClick={() => { audioOn(); startDrills(TRAINING.indexOf(SKILL_DRILLS[0])); }}>Try the drill</button><button type="button" id="cL" onClick={league}>To the World Tour</button></div></>;
      case 'counter': return <><h2 id="counterH">New: the quick counter</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{COUNTER_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="counterHow"><strong>How</strong> Make a perfect dig of their spike (or pop up a dive save) and the rally lights up emerald. Spike on that rally to unleash a Quick Counter—faster over the net and much harder to block. The Video analyst tablet, Li-Ning shoes and Rafael are now open.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="qT" onClick={() => { audioOn(); startDrills(TRAINING.indexOf(SKILL_DRILLS[1])); }}>Try the drill</button><button type="button" id="qL" onClick={league}>To the Olympic Exhibition</button></div></>;
      case 'rally': return <><h2 id="rallyH">New: Captain’s Rally</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{RALLY_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="rallyHow"><strong>How</strong> Once a match, press <kbd>R</kbd> or the <b>Rally</b> button at the top right (<kbd>RT</kbd> on a gamepad). For {CAP_RALLY.rallies} rallies (+1 per Trophy cabinet level), your whole squad runs 15% faster and every perfect touch charges the Sepak meter 40% faster. Juma and Nike Air Zoom Hyperace shoes are now open.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="rT" onClick={() => { audioOn(); startDrills(TRAINING.indexOf(SKILL_DRILLS[2])); }}>Try the drill</button><button type="button" id="rL" onClick={league}>To the Homecoming</button></div></>;
      /* the coach's card for season nine's one new thing, after the call-up (or from the league): no drill, its first use is guided in a match */
      case 'bench': return <><h2 id="benchH">New: the bench</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{BENCH_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="benchHow"><strong>How</strong> In the Teammate tab, press <b>Bench</b> on a second teammate. In a match, once a set, press <kbd>B</kbd>, or the <b>Sub</b> button at the top right (a shoulder button, <kbd>LB</kbd> or <kbd>RB</kbd>, on a gamepad): they come on from the next rally. Bima has joined the team, and the ice box is in the Kit tab.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="sT" onClick={() => { setTab('team'); setTimeout(() => { const el = document.getElementById('benchNow'); if (!el) return; el.scrollIntoView({ block: 'nearest' }); el.classList.remove('tk-flash'); void el.offsetWidth; el.classList.add('tk-flash'); }, 50); }}>Show me the bench picker</button><button type="button" id="sL" onClick={league}>To the Asian Games</button></div></>;
      /* the coach's card for season eight's one new thing, after the call-up (or from the league), with its drill */
      case 'feint': return <><h2 id="feintH">New: the feint</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{FEINT_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="feintHow"><strong>How</strong> Press <kbd>Space</kbd> to call the spike. When their blocker jumps into your lane, a cyan band flashes over him with an arrow: tap the other arrow, the one it shows (<kbd>←</kbd> or <kbd>→</kbd>), straight away, a fresh tap, not one you were holding. You have about half a second. Holding <kbd>↓</kbd> makes it a soft drop instead, and a full Sepak meter makes it the Gunting. Oakley glasses in the Kit tab open the window sooner, and Henning has joined the team: pick him in the side panel.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="fT" onClick={feintDrill}>Try the feint drill</button><button type="button" id="fL" onClick={league}>To the SEA Games</button></div></>;
      case 'feintDone': return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">Three feints, and he was still in the air every time. The SEA Games are ready for you.</p></div></div>
        <div className="tk-row"><button className="tk-go" type="button" id="fDL" onClick={league}>To the SEA Games</button><button type="button" id="fR" onClick={feintDrill}>Again</button><button type="button" id="fM" onClick={menu}>Menu</button></div></>;
      /* the coach's card for season seven's one new thing, after the invitation (or from the league): no drill, its first use is taught in a match */
      case 'timeout': return <><h2 id="timeoutH">New: the timeout</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{TIMEOUT_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="timeoutHow"><strong>How</strong> Once a match, press <kbd>T</kbd> or the <b>Timeout</b> button at the top right (<kbd>Y</kbd> on a gamepad). For {TIMEOUT.rallies} rallies, plus one a level of the coach&apos;s clipboard in the Kit tab, every perfect spot is bigger and their blockers forget what they learnt. Haneul has joined the team: pick him in the side panel.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="toL" onClick={league}>To the King&apos;s Cup</button><button type="button" id="toM" onClick={menu}>Menu</button></div></>;
      /* the coach's card for season six's one new thing, after the invitation */
      case 'dblock': return <><h2 id="dblockH">New: the double block</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{DBLOCK_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="dblockHow"><strong>How</strong> Get Dora near the red lane, hold <kbd>↑</kbd> and it widens; press <kbd>Space</kbd> when it turns gold. Never against a soft drop. Grip gloves in the Kit tab stuff more, and Batu has joined the team: pick him in the side panel.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="bT" onClick={dblockDrill}>Try the double-block drill</button><button type="button" id="bL" onClick={league}>To the league</button></div></>;
      case 'dblockDone': return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">Three double blocks. A wall of two. Now the world can come to Kallang.</p></div></div>
        <div className="tk-row"><button className="tk-go" type="button" id="bDL" onClick={league}>To the World Cup</button><button type="button" id="bR" onClick={dblockDrill}>Again</button><button type="button" id="bM" onClick={menu}>Menu</button></div></>;
      /* the coach's card for season five's one new thing, after the invitation */
      case 'dive': return <><h2 id="diveH">New: the dive save</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{DIVE_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="diveHow"><strong>How</strong> When their spike lands out of reach, a dashed ring shows where. Press <kbd>Space</kbd> as it lights up blue: the nearest player dives and the ball stays alive. Diving pads in the Kit tab keep it lit longer. Wichien has joined the team too: pick him in the side panel.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="vT" onClick={diveDrill}>Try the dive drill</button><button type="button" id="vL" onClick={league}>To the league</button></div></>;
      case 'diveDone': return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">Three dive saves. Not pretty, but the ball stayed up. Now pack your pads: the bumboat leaves for Ubin.</p></div></div>
        <div className="tk-row"><button className="tk-go" type="button" id="vDL" onClick={league}>To the island tour</button><button type="button" id="vR" onClick={diveDrill}>Again</button><button type="button" id="vM" onClick={menu}>Menu</button></div></>;
      /* the coach's card for season four's one new thing, after the invitation */
      case 'kuda': return <><h2 id="kudaH">New: the kuda serve</h2>
        <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p>{KUDA_CARD.map(([, t], j) => <p key={j} className="tk-line">{t}</p>)}</div></div>
        <p className="tk-twist" id="kudaHow"><strong>How</strong> <kbd>Space</kbd> to toss, then <kbd>Space</kbd> again while the serve ring is gold. A kuda serve is always perfect, fast and flat, and much harder to receive.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="kT" onClick={kudaDrill}>Try the kuda drill</button><button type="button" id="kL" onClick={league}>To the league</button></div></>;
      case 'kudaDone': return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">Three kuda serves. Fast and flat, just like the Thais. Now use it against the Tarsiers.</p></div></div>
        <div className="tk-row"><button className="tk-go" type="button" id="dL" onClick={league}>To the invitational</button><button type="button" id="kR" onClick={kudaDrill}>Again</button><button type="button" id="dM" onClick={menu}>Menu</button></div></>;
      case 'pause': { const RG = ragaRef.current, D = !RG && G.G.mode === 'match' ? G.G.daily : null, O = !RG && G.G.mode === 'match' ? G.G.open : null, W = !RG && G.G.mode === 'match' ? G.G.dbl : null, NN = !RG && G.G.mode === 'match' ? G.G.night : null;
        return <><h2>Paused</h2><p>{RG ? `Sepak raga circle · ${RG.R.score} points, ${RG.R.touches} touches` : G.G.mode === 'drill' ? 'Training with Cikgu Salleh.' : `${D ? 'Daily rally · ' : O ? `Toa Payoh Open, match ${O.i + 1} of ${OPEN.matches} · ` : W ? `${W.cup ? `Doubles Cup, ${ROUNDS[W.round].name.toLowerCase()}` : 'Quick doubles'} · ` : NN ? 'Captain’s night · ' : ''}${G.G.club.name} · ${G.G.bo3 ? `Set ${G.G.set} · sets ${G.G.won.us}–${G.G.won.them} · ` : ''}${G.G.us}–${G.G.them}`}</p>
        {!RG && G.G.mode === 'match' && G.G.setStyle && <p className="tk-twist" id="pStyle"><strong>Set {G.G.set} style</strong> {G.G.setStyle}</p>}
        {D && <p className={`tk-twist tk-chal${D.paid ? '' : ' tk-chal-ok'}`} id="pDaily"><strong>{D.paid ? 'Today’s go' : 'Practice'}</strong> {D.paid ? 'Leaving now counts as a loss and ends your streak. Resume to play it out.' : 'Leaving costs nothing: today’s go is already played.'}</p>}
        {O && <p className="tk-twist tk-chal tk-chal-ok" id="pOpen"><strong>The Open</strong> Leaving costs nothing: this match has not counted, and you can play it again from the table.</p>}
        {W && <p className="tk-twist tk-chal tk-chal-ok" id="pDuo"><strong>{W.cup ? 'The Doubles Cup' : 'Doubles'}</strong> Leaving costs nothing: this match has not counted{W.cup ? ', and you can play it again' : ''}.</p>}
        {NN && <p className="tk-twist tk-chal tk-chal-ok" id="pNight"><strong>Tonight’s rule</strong> {NN.txt} Leaving costs nothing: the night has not counted.</p>}
        {!RG && <details className="tk-pctrl" id="pCtrl"><summary>Controls</summary><ul>
          <li><kbd>← → ↑ ↓</kbd> / <kbd>WASD</kbd> run (stand in the white ring to play automatically; gold middle = perfect)</li>
          <li><kbd>Space</kbd> toss serve · call spike · block · skip replay</li>
          <li>Spike aim: hold <kbd>←</kbd> or <kbd>→</kbd> with <kbd>Space</kbd> for corners, <kbd>↓</kbd> for soft drop, <kbd>↑</kbd> deep</li>
          <li>Set: tap <kbd>↑</kbd> for high set, <kbd>↓</kbd> for quick set as the ball reaches your setter</li>
          {W && <li>After your kick goes over, keep running that player to the green COVER ring</li>}
          {P.beaten.gecko && <li><kbd>X</kbd> Dora&apos;s sunback (call early as Enzo sets)</li>}
          {P.beaten.heron && <li><kbd>Space</kbd> again on gold serve ring: kuda serve</li>}
          {P.beaten.siamese && <li><kbd>Space</kbd> on lit blue ring: dive save</li>}
          {!W && P.beaten.peacock && <li><kbd>↑</kbd> + <kbd>Space</kbd> on gold lane: double block (never on soft drops)</li>}
          {P.beaten.sunbear && <li><kbd>T</kbd> timeout (once a match)</li>}
          {P.beaten.elephant && <li><kbd>←</kbd> / <kbd>→</kbd> fresh tap when cyan arrow flashes: feint</li>}
          {!W && P.beaten.gaur && <li><kbd>B</kbd> sub in bench teammate (once a set)</li>}
          {P.beaten.snowmonkey && <li><kbd>C</kbd> on gold serve ring: curve serve</li>}
          {P.beaten.bison && <li>Quick counter: spike right after a perfect dig or dive save</li>}
          {P.beaten.lion && <li><kbd>R</kbd> Captain’s Rally (once a match: +15% speed, +40% meter)</li>}
          <li><kbd>M</kbd> mute sound · <kbd>Esc</kbd> / <kbd>P</kbd> pause</li>
        </ul></details>}
        <div className="tk-row"><button className="tk-go" type="button" id="pR" onClick={togglePause}>Resume</button><button type="button" id="pQ" onClick={leave}>{RG ? 'Leave the circle' : D?.paid ? 'Leave (counts as a loss)' : `Leave ${G.G.mode === 'drill' ? 'training' : 'match'}`}</button></div></>; }
      case 'raga': return <RagaCard best={P.raga} mate={G.mateSel().name} onStart={startRaga} onBack={() => { focusRef.current = 'mRaga'; menu(); }} />;
      case 'ragaDone': return <RagaDone r={over.r} onAgain={startRaga} onMenu={menu} />;
      case 'daily': return <DailyCard P={P} now={now || nowMs()} tier={dailyTier} onTier={setDailyTier} onPlay={startDaily} onBack={() => { focusRef.current = 'mDaily'; menu(); }} />;
      case 'dailyDone': return <DailyDone r={over.r} day={over.day} P={P} now={now || nowMs()} onAgain={startDaily} onMenu={menu} />;
      case 'open': return <OpenCard key={P.open?.cur?.n ?? 0} P={P} onStart={openStart} onNext={openNext} onAbandon={() => { delete P.open!.cur; save(); redraw(); }} onBack={() => { focusRef.current = 'mOpen'; menu(); }} />;
      case 'openSquad': return <OpenSquad P={P} bench={G.benchOpen()} onPick={(ids) => { setSquad(P.open!.cur!, ids); P.open!.told.squad = true; save(); setOver({ k: 'openMatch' }); }} onBack={() => setOver({ k: 'open' })} />;
      case 'openMatch': return <OpenMatchCard key={P.open!.cur!.res.length} P={P} bench={G.benchOpen()} onPlay={openPlay} onBack={() => setOver({ k: 'open' })} />;
      case 'openDone': return <OpenDone r={over.r} st={over.st} onNext={openCard} />;
      case 'duo': return <DuoCard key={`${P.doubles?.cur?.n ?? 0}-${P.doubles?.cur?.res.length ?? 0}`} P={P} onDraw={duoDraw} onPlay={() => duoPlay()} onQuick={() => setOver({ k: 'duoQuick' })} onAbandon={() => { delete P.doubles!.cur; save(); redraw(); }} onBack={() => { focusRef.current = 'mDoubles'; menu(); }} />;
      case 'duoHow': return <DuoHow onPlay={() => duoPlay(over.club, true)} onBack={() => setOver({ k: over.club ? 'duoQuick' : 'duo' })} />;
      case 'duoQuick': return <DuoQuick P={P} onPick={(id) => duoPlay(id)} onBack={() => setOver({ k: 'duo' })} />;
      case 'nights': return <NightsList P={P} onPick={(id) => setOver({ k: 'night', id })} onBack={menu} />;
      case 'night': return <NightCard P={P} id={over.id} onPlay={() => nightPlay(over.id)} onBack={() => setOver({ k: 'nights' })} />;
      case 'nightHow': return <NightHow onPlay={() => nightPlay(over.id, true)} onBack={() => setOver({ k: 'night', id: over.id })} />;
      case 'nightDone': { const i = NIGHTS.findIndex((n) => n.id === over.r.id), nx = NIGHTS.slice(i + 1).find((n) => nightOpen(P.beaten, n.id) && !P.nights?.stars.includes(n.id)) ?? null;
        return <NightDone r={over.r} onAgain={() => nightPlay(over.r.id)} next={nx?.id ?? null} onNext={() => nx && setOver({ k: 'night', id: nx.id })} onList={nightsCard} />; }
      case 'duoDone': return <DuoDone r={over.r} st={over.st} onNext={duoCard} onAgain={() => duoPlay(over.r.club)} onBack={duoCard} />;
      case 'drill': {
        const solo = over.i >= DRILLS.length, d = TRAINING[over.i];
        return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh · {d.title}</p><p className="tk-line">{d.txt}</p></div></div>
          {over.i === 0 && P.beaten.snowmonkey && <div className="tk-row" aria-label="Advanced drills">{SKILL_DRILLS.map(skill => P.beaten[skill.unlock] && <button key={skill.id} type="button" data-practice={skill.id} onClick={() => startDrills(TRAINING.indexOf(skill))}>{skill.title}{P[`${skill.id}Drill` as const] ? ' ✓' : ''}</button>)}</div>}
          {!solo && <div className="tk-prog">{DRILLS.map((x, j) => <i key={x.id} className={j < over.i ? 'tk-f' : ''} />)}</div>}
          <div className="tk-row"><button className="tk-go" type="button" id="dS" onClick={() => { closeBox(); G.drillStart(); flush(); }}>Start drill</button>{!solo && <button type="button" id="dK" onClick={() => { G.drillSkip(over.i); flush(); }}>Skip drill</button>}<button type="button" id="dM" onClick={menu}>Menu</button></div></>;
      }
      case 'skillDone': {
        const d = TRAINING[over.i];
        return <><h2>{d.title} complete</h2><p>{d.id === 'counter' ? 'Two clean counters. In a match, a dive save that pops up to your team can start one too.' : d.id === 'rally' ? 'Three perfect touches under one boost. Save your call for a tight stretch in a match.' : 'Three curve serves. Aim down a sideline to pull the receiver wide.'}</p>
          <div className="tk-row"><button className="tk-go" type="button" onClick={league}>Back to league</button><button type="button" id="skillAgain" onClick={() => startDrills(over.i)}>Again</button><button type="button" onClick={menu}>Menu</button></div></>;
      }
      case 'drilldone': return <><div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div><p className="tk-who">Cikgu Salleh</p><p className="tk-line">{over.skipped ? 'You skipped some drills. Come back and finish them any time; the coins are waiting.' : 'Good. You can receive, spike, aim, set, soft-drop, block and serve. The rest you learn in matches.'}{over.first ? ' Here, 15 coins for new tape.' : ''}</p></div></div>
        <p className="tk-twist" id="dMeter"><strong>In a match: the Sepak meter</strong> Its five boxes sit top left, under the score. Every perfect touch (the gold middle of the ring) fills it; when it is full, Dora&apos;s next spike is the Gunting, a scissor kick that is far harder to return.</p>
        <div className="tk-row"><button className="tk-go" type="button" id="dL" onClick={league}>To the night league</button><button type="button" id="dM" onClick={menu}>Menu</button></div></>;
    }
  };

  const gs = G?.G, meterF = gs ? Math.floor(gs.meter + 1e-6) : 0;
  /** major televised arenas: broadcast scorebug, LIVE badge and replay wipe */
  const tv = !!gs && gs.mode === 'match' && TV_VENUES.includes(gs.venue) && !ragaOn;
  const ssn = gs ? seasonOf(gs.club.id) : 1;
  const isSG = !!gs && gs.story && !!SEASON_BY_N[ssn]?.sg;
  const usTeam = isSG ? 'Singapore' : 'Toa Payoh';
  const canTrain = !!G && !!P && G.proOpen() && MATES.some((m) => {
    if (!G.mateOpen(m.id)) return false;
    const t = P.train[m.id] || 0;
    if (t >= trainMax(m.id) || (t >= TRAIN_CUP && !G.aseanOpen()) || (t >= TRAIN_KINGS && !G.kingsWon()) || (t >= TRAIN_ASIA && !G.asiaWon())) return false;
    return P.coins >= TRAIN_COSTS[t];
  });
  const canBuyKit = !!G && !!P && (
    SHOES.some((s, i) => G.shoeState(i) === 'buy' && P.coins >= s.cost)
    || UPGRADES.some((u) => {
      const lv = P[u.id];
      if (lv >= u.costs.length || (lv >= u.pro && !G.proOpen()) || (u.gold != null && lv >= u.gold && !G.kingsWon()) || (u.plat != null && lv >= u.plat && !G.asiaWon())) return false;
      if (u.opens === 'cup' ? !G.aseanOpen() : !!u.opens && !P.beaten[u.opens]) return false;
      return P.coins >= u.costs[lv];
    })
  );
  const headerText = () => {
    if (ragaOn || over?.k === 'raga' || over?.k === 'ragaDone') return 'Sepak raga circle · Blk 92 void deck · keep the ball off the ground';
    if ((gs?.daily && gs.mode === 'match') || over?.k === 'daily' || over?.k === 'dailyDone' || (over?.k === 'loading' && over.daily)) {
      const champ = gs?.daily?.tier === 'champions' || (over?.k === 'daily' && dailyTier === 'champions') || (over?.k === 'dailyDone' && over.day.tier === 'champions');
      return `${champ ? 'Champions daily' : 'Daily rally'} · the same match for everyone today · first to ${DAILY_TARGET}, win by two`;
    }
    if ((gs?.open && gs.mode === 'match') || over?.k === 'open' || over?.k === 'openSquad' || over?.k === 'openMatch' || over?.k === 'openDone' || (over?.k === 'loading' && over.open)) return `Toa Payoh Open · ${DIVISIONS[over?.k === 'open' && P?.open?.cur?.closed ? P.open.cur.div : P?.open?.cur?.div ?? P?.open?.div ?? 0].name} division · one game to 11, win by two`;
    if (duoOn) return 'Doubles · two against two, the full court · one game to 11, win by two';
    if ((gs?.night && gs.mode === 'match') || over?.k === 'nights' || over?.k === 'night' || over?.k === 'nightHow' || over?.k === 'nightDone' || (over?.k === 'loading' && over.night)) return 'Captain’s nights · the Blk 92 void deck · one rule a night · first to 7';
    const overSeason: Partial<Record<Over['k'], number>> = { legendsFinale: 12, rally: 12, olympicFinale: 11, counter: 11, tourFinale: 10, curve: 10, asiaFinale: 9, bench: 9, seaFinale: 8, feint: 8, feintDone: 8, kingsFinale: 7, timeout: 7, worldFinale: 6, dblock: 6, dblockDone: 6, islandFinale: 5, dive: 5, aseanFinale: 4, kuda: 4 };
    const drillSeason: Record<string, number> = { feint: 8, dblock: 6, dive: 5, kuda: 4 };
    const os = over?.k === 'tourCup' ? over.season : over ? overSeason[over.k] : undefined;
    if (os) return SEASON_BY_N[os].header;
    if (gs?.mode === 'drill' && gs.drill && drillSeason[gs.drill.id]) return SEASON_BY_N[drillSeason[gs.drill.id]].header;
    if (over?.k === 'league' && P?.beaten.worldxi) return SEASON_BY_N[P.beaten.wombat ? 14 : 13].header;
    if (over?.k === 'league' && G?.cupOpen()) {
      if (!G.aseanOpen()) return `League weeks: first to 21, win by two · cup matches: best of three sets, each to ${BO3.to}`;
      const names = ['League', 'invitational', ...(G.islandsOpen() ? ['island'] : []), ...(G.worldOpen() ? ['World Cup'] : []), ...(G.kingsOpen() ? ['King’s Cup'] : []), ...(G.seaOpen() ? ['SEA Games'] : [])];
      const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
      return `${joined} weeks: first to 21, win by two · ${G.asiaOpen() ? 'cup and Asian Games matches' : 'cup matches'}: best of three sets, each to ${BO3.to}`;
    }
    if (gs && ssn >= 4 && ((gs.mode === 'match' && gs.story) || over?.k === 'talk')) return SEASON_BY_N[ssn].header;
    if ((gs?.bo3 && gs.mode === 'match') || (over?.k === 'talk' && over.venue === 'stadium')) return SEASON_BY_N[3].header;
    return SEASON_BY_N[P?.beaten.gecko ? 2 : 1].header;
  };
  return (
    <main className="tk-root" data-ready={ready ? 'true' : 'false'}>
      <div className="tk-wrap">
        <header><h1>Takraw</h1><p>{headerText()}</p><a className="tk-home" href="/">‹ Arcade</a></header>
        <div className="tk-grid">
          <div>
            <div className={`tk-stage${replay ? ' tk-rp' : ''}${tv ? ' tk-tv' : ''}${over && over.k !== 'pause' ? ' tk-boxed' : ''}`} id="stage" ref={stageRef} tabIndex={0} onPointerDown={() => { audioOn(); if (replayRef.current) endReplay(); }}>
              <canvas id="cv" ref={cvRef} width={1536} height={1024} aria-label="The court from behind your baseline: your regu near, the rival club beyond the net" />
              <div className={`tk-bug${gs?.bo3 && gs.mode === 'match' ? ' tk-bo3' : ''}`} id="bug" hidden={!bug}>
                {G?.matchPoint() && !replay && !over && !ragaOn && <strong className="tk-pressure">Match point</strong>}
                <div className="tk-top" id="bugTop">{gs ? (gs.daily && gs.mode === 'match' ? `${gs.daily.tier === 'champions' ? (gs.daily.paid ? 'Champions daily' : 'Champions practice') : (gs.daily.paid ? 'Daily rally' : 'Daily practice')} · ${gs.daily.date.split('-').reverse().join('-')}` : gs.open ? `Toa Payoh Open · ${gs.open.i + 1} of ${OPEN.matches}` : gs.dbl ? (gs.dbl.cup ? `Doubles Cup · ${ROUNDS[gs.dbl.round].name}` : 'Quick doubles') : gs.night && gs.mode === 'match' ? `Captain’s night ${NIGHTS.findIndex((n) => n.id === gs.night!.id) + 1} · first to 7` : gs.story ? (ssn > 1 ? '' : 'Night league · ') + STORY[gs.club.id].title.split(' · ').slice(0, ssn > 1 ? 2 : 1).join(' · ') : gs.venue === 'stadium' ? 'Stadium friendly' : gs.venue !== 'home' ? 'Away friendly' : 'Toa Payoh CC · friendly') : P?.beaten.gecko ? 'Toa Payoh CC' : 'Toa Payoh CC · night league'}</div>
                {gs && gs.mode === 'match' && gs.venue !== 'home' && <div className="tk-vrow" id="bugVenue">{VENUE_TAG[gs.venue] ?? (gs.story && ssn === 7 ? 'King’s Cup' : 'Away')} · {gs.story && ssn === 7 && gs.venue === 'bangkok' ? 'Bangkok' : VENUES[gs.venue].short}</div>}
                {gs?.bo3 && gs.mode === 'match' && <div className="tk-setrow" id="bugSet"><span>Set {gs.set} of 3 · to {BO3.to}</span><span className="tk-setcols"><i>Sets</i><i>Pts</i></span></div>}
                <div className="tk-row"><span className="tk-sw" style={{ background: 'var(--us)' }} /><span id="usName">{gs?.bo3 && gs.mode === 'match' ? usTeam : gs?.dbl ? 'Dora · Enzo' : `Dora · Enzo · ${gs?.mateNow.name ?? 'Tupai'}`}</span><span className="tk-srv" id="usSrv" style={{ visibility: gs?.serve === 'us' ? 'visible' : 'hidden' }} />{gs?.bo3 && gs.mode === 'match' && <i className="tk-setw" id="usSets" title="Sets won">{gs.won.us}</i>}<b id="usS">{gs?.us ?? 0}</b></div>
                <div className="tk-row"><span className="tk-sw" id="thSw" style={{ background: gs?.club.col }} /><span id="thName">{gs ? (gs.bo3 && gs.mode === 'match' || gs.club.name.length > 22 ? gs.club.short : gs.club.name) : 'Rivals'}</span><span className="tk-srv" id="thSrv" style={{ visibility: gs?.serve === 'them' ? 'visible' : 'hidden' }} />{gs?.bo3 && gs.mode === 'match' && <i className="tk-setw" id="thSets" title="Sets won">{gs.won.them}</i>}<b id="thS">{gs?.them ?? 0}</b></div>
                {gs?.daily && gs.mode === 'match' && (() => { const dg = gs.daily.goal, got = Math.max(0, G!.challengeGot(dg.stat)), ok = got >= dg.n; return <div className={`tk-chrow${ok ? ' tk-chok' : ''}`} id="bugGoal" title={dg.txt}><span>Goal</span>{CH_LABEL[dg.stat] ?? dg.stat} {dg.stat === 'margin' ? `+${got}` : chShown(dg.stat, got, dg.n)}/{dg.stat === 'margin' ? `+${dg.n}` : dg.n}{ok ? ' ✓' : ''}</div>; })()}
                {gs?.story && gs.mode === 'match' && CHALLENGES[gs.club.id] && (() => { const ch = CHALLENGES[gs.club.id], got = Math.max(0, G!.challengeGot(ch.stat)), ok = got >= ch.n; return <div className={`tk-chrow${ok ? ' tk-chok' : ''}`} id="bugChal" title={ch.txt}><span>Coach</span>{CH_LABEL[ch.stat] ?? ch.stat} {ch.stat === 'sets' ? (gs.won.them ? 'gone' : `${gs.won.us}/2`) : ch.stat === 'margin' ? `+${got}` : chShown(ch.stat, got, ch.n)}{ch.stat === 'sets' ? '' : '/'}{ch.stat === 'sets' ? '' : ch.stat === 'margin' ? `+${ch.n}` : ch.n}{ok ? ' ✓' : ''}</div>; })()}
                {!gs?.night && <div className={`tk-meter${meterF >= 5 ? ' tk-full' : ''}`} title="Sepak meter: perfect kicks fill it; spike when full for the Gunting"><span>Sepak</span>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < meterF ? 'tk-f' : ''} />)}</div>}
              </div>
              {/* the once-a-match buttons sit in the far corner over the crowd, so the scoreboard never covers the net or a player */}
              <div className="tk-acts" id="acts" hidden={!bug}>
                {gs && gs.mode === 'match' && gs.run && G!.timeoutOpen() && <button type="button" className={`tk-to${gs.toLeft > 0 ? ' tk-to-on' : ''}`} id="toBtn" disabled={gs.toUsed || gs.over || !!gs.brk} onPointerDown={(e) => e.stopPropagation()} onClick={callTimeout} title="Once a match: bigger perfect spots and their blockers start again">{gs.toLeft > 0 ? `${G!.report.plan ? plans[G!.report.plan].title : 'Timeout'} · ${gs.toLeft} rall${gs.toLeft === 1 ? 'y' : 'ies'} left` : gs.toUsed ? 'Timeout used' : <>Timeout <kbd>T</kbd></>}</button>}
                {gs && gs.mode === 'match' && gs.run && !gs.dbl && G!.benchOpen() && (() => { const bm = G!.benchMate(); return <button type="button" className={`tk-to tk-sub${gs.subNext ? ' tk-to-on' : ''}`} id="subBtn" disabled={!G!.subOpen() || gs.subNext || (gs.subUsed && !gs.brk)} onPointerDown={(e) => e.stopPropagation()} onClick={() => { G!.sub(); flush(); stageRef.current?.focus(); }} title="Once a set: your bench teammate comes on from the next rally">{!bm ? 'Sub · no bench picked' : gs.subNext ? `Sub · ${bm.name} on next rally` : gs.subUsed && !gs.brk ? (gs.bo3 ? 'Sub used this set' : 'Sub used') : <>Sub {bm.name} <kbd>B</kbd></>}</button>; })()}
                {gs && gs.mode === 'match' && gs.run && G!.rallyOpen() && <button type="button" className={`tk-to tk-rally${gs.rallyLeft > 0 ? ' tk-to-on' : ''}`} id="rallyBtn" disabled={gs.rallyUsed || gs.over || !!gs.brk} onPointerDown={(e) => e.stopPropagation()} onClick={() => { G!.capRally(); flush(); stageRef.current?.focus(); }} title="Once a match: +15% speed and +40% Sepak meter gain">{gs.rallyLeft > 0 ? `Rally · ${gs.rallyLeft} rall${gs.rallyLeft === 1 ? 'y' : 'ies'} left` : gs.rallyUsed ? 'Rally used' : <>Captain’s Rally <kbd>R</kbd></>}</button>}
                {gs && gs.mode === 'match' && gs.run && gs.counterReady && <div className="tk-counter" id="counterBadge">Quick counter ready!</div>}
                {gs && gs.mode === 'match' && gs.run && gs.iceLeft > 0 && <div className="tk-ice" id="iceBadge">Ice box · {gs.mateNow.name} +1 lv · {gs.iceLeft} left</div>}
                {gs && gs.mode === 'match' && gs.run && !!gs.open?.pairLeft && <div className="tk-ice" id="pairBadge">Pair · {gs.mateNow.name} +1 lv · {gs.open.pairLeft} left</div>}
              </div>
              {gs?.mode === 'drill' && gs.run && gs.drill?.id === 'rally' && <div className="tk-bug">
                <div className="tk-top">Captain’s Rally</div>
                <div className="tk-meter"><span>Sepak</span>{[0,1,2,3,4].map(i => <i key={i} className={meterF > i ? 'tk-f' : ''} />)}</div>
                <button className="tk-to tk-rally" id="rallyPractice" type="button" disabled={gs.rallyUsed} onPointerDown={e => e.stopPropagation()} onClick={() => { G!.capRally(); flush(); stageRef.current?.focus(); }}>{gs.rallyLeft ? `${gs.rallyLeft} left` : 'Call Rally · R'}</button>
              </div>}
              {gs?.mode === 'drill' && gs.run && gs.drill?.id === 'curve' && <div className="tk-bug"><button type="button" className="tk-to" id="curvePractice" onPointerDown={e => e.stopPropagation()} onClick={() => { G!.curveServe(); flush(); stageRef.current?.focus(); }}>Curve · C</button></div>}
              {ragaOn && ragaRef.current && <RagaBug g={ragaRef.current} />}
              <div className="tk-heads">{gs?.night && gs.mode === 'match' && !replay && (!over || over.k === 'pause') && <NightStrip night={{ ...gs.night, lastName: typeof gs.night.last === 'number' ? LANE_NAME[gs.night.last] : gs.night.last }} bit={nightBit} />}<div className="tk-call" id="call" ref={callRef} aria-live="polite" /><div className="tk-tick" id="tick" ref={tickRef} aria-live="polite" /></div>
              {count > 0 && <div className="tk-count" id="ragaCount" role="status"><small>Get ready</small>{count}</div>}
              {tv && !replay && gs?.run && <div className="tk-live" id="live"><span className="tk-dot" />Live</div>}
              {tv && replay && <div className="tk-wipe" id="wipe" />}
              {gs?.brk && gs.run && !replay && <div className="tk-setbrk" id="setBrk" role="status"><small>End of set {gs.brk.n}</small><strong>Set {gs.brk.n} to {gs.brk.us ? usTeam : `the ${gs.club.short}`}</strong><span className="tk-sb-score">{gs.brk.a}–{gs.brk.b}</span><small>Sets · {usTeam} {gs.won.us} · {gs.club.short} {gs.won.them}</small><small>Set {gs.brk.n + 1}: {gs.brk.next === 'us' ? `${usTeam} serve` : `the ${gs.club.short} serve`} first</small>{gs.brk.nextStyle && <p className="tk-sb-style" id="setBrkStyle">{gs.brk.nextStyle}</p>}</div>}
              <div className="tk-replay" id="replay" hidden={!replay}><span className="tk-dot" />Replay{rpLabel && ` · ${rpLabel}`} · Space to skip</div>
              <div className={`tk-over${over?.k === 'menu' ? ' tk-title' : over?.k === 'raga' ? ' tk-rcard' : over?.k.startsWith('open') || (over?.k.startsWith('duo') && over.k !== 'duoHow') || over?.k === 'nights' ? ' tk-wide' : ''}`} id="over" hidden={!over}><div className="tk-box" id="box" ref={boxRef}>{box()}</div></div>
            </div>
            {ragaOn || over?.k === 'raga' || over?.k === 'ragaDone' ? <RagaHelp /> : <div className="tk-help" id="help"><span><kbd>← → ↑ ↓</kbd> or <kbd>WASD</kbd> run</span><span id="helpYou">{duoOn ? 'You play whoever the ball is coming to, and after a kick over, run that player to the green COVER ring' : 'You play whoever the ball is coming to'}</span><span>Stand in the ring: the kick is automatic</span><span><kbd>Space</kbd> call the spike · block · serve</span>{P?.beaten.heron && <span id="helpKuda"><kbd>Space</kbd> on the gold ring: kuda serve</span>}{P?.beaten.snowmonkey && <span id="helpCurve"><kbd>C</kbd> on the gold ring: curve serve</span>}{P?.beaten.siamese && <span id="helpDive"><kbd>Space</kbd> as the ring lights up blue: dive</span>}{P?.beaten.sunbear && <span id="helpTimeout"><kbd>T</kbd> timeout, once a match</span>}{!duoOn && P?.beaten.peacock && <span id="helpDblock">Hold <kbd>↑</kbd> with <kbd>Space</kbd>: double block, never on a soft drop</span>}{P?.beaten.elephant && <span id="helpFeint">Their blocker jumps: tap the other arrow to feint</span>}{!duoOn && P?.beaten.gaur && <span id="helpSub"><kbd>B</kbd> sub, once a set</span>}{P?.beaten.bison && <span id="helpCounter">Spike after a perfect dig or dive: quick counter</span>}{P?.beaten.lion && <span id="helpRally"><kbd>R</kbd> Captain’s Rally, once a match</span>}{P?.beaten.gecko && <span id="helpSun"><kbd>X</kbd> early, as Enzo sets: sunback</span>}<span id="helpAim">Spike: hold <kbd>←</kbd> or <kbd>→</kbd> as you press <kbd>Space</kbd> for a corner, <kbd>↓</kbd> for a soft drop</span><span id="helpSet">Setting: tap <kbd>↑</kbd> as the ball reaches your setter for a high set, <kbd>↓</kbd> for a quick set</span><span><kbd>Esc</kbd> pause</span><span>Gamepad: stick or D-pad, <kbd>A</kbd> for Space, <kbd>Start</kbd> pause{P?.beaten.gecko ? <>, <kbd>X</kbd> the sunback</> : null}{P?.beaten.sunbear ? <>, <kbd>Y</kbd> the timeout</> : null}{!duoOn && P?.beaten.gaur ? <>, <kbd>LB</kbd> or <kbd>RB</kbd> the sub</> : null}{P?.beaten.snowmonkey ? <>, <kbd>LT</kbd> curve serve</> : null}{P?.beaten.lion ? <>, <kbd>RT</kbd> rally</> : null}</span></div>}
          </div>
          <aside className="tk-panel">
            <div className="tk-tabs">{([['tTeam', 'team', 'Teammate', canTrain], ['tKit', 'kit', 'Kit', canBuyKit], ['tSet', 'set', 'Settings', false]] as const).filter(([, t]) => !(duoOn && t === 'team')).map(([id, t, label, dot]) => <button key={id} id={id} type="button" className={(duoOn && tabSel === 'team' ? 'kit' : tabSel) === t ? 'tk-on' : ''} onClick={() => setTab(t)}>{label}{dot && <span className="tk-dot-buy" title="Affordable upgrade available" aria-hidden="true" />}</button>)}</div>
            <p className="tk-coins" id="coins">{P ? P.coins + ' coins' : ''}</p>
            <div id="side">{side()}</div>
          </aside>
        </div>
        <p className="tk-note">Keyboard or gamepad game. On a menu, the stick moves between buttons, A presses one and B goes back. Progress, coins and kit are kept in this browser only, so clearing site data resets them.{!duoOn && ' A teammate swap takes effect from the next rally; once a bench teammate is picked, swap mid-match with the sub.'}</p>
      </div>
    </main>
  );
}

/** the result screen's numbers: this match on the left, the club's bests on the right */
function StatSheet({ o, P }: { o: Extract<Over, { k: 'result' }>; P: ReturnType<Takraw['snapshot']> extends unknown ? Takraw['P'] : never }) {
  const st = o.st, nb = (k: keyof Best) => o.newBest.includes(k) ? <em className="tk-nb">New best</em> : null;
  const acc = st.touches + st.misses ? Math.round(st.perfect / (st.touches + st.misses) * 100) : 0;
  const winners = st.kills + st.drops + st.aces + st.stuffs + st.gunting + (st.sunbacks || 0);   // kuda aces are in aces
  const rows: [string, string | number, ReactNode?][] = [
    ['Perfect touches', `${st.perfect} (${acc}%)`, nb('perfect')],
    ['Longest rally', `${st.longest} touches`, nb('rally')],
    ['Kills', st.kills], ['Soft drops', st.drops], ['Aces', st.aces], ['Stuff blocks', st.stuffs], ['Gunting', st.gunting], ['Sunbacks', st.sunbacks || 0],
    ...(P.beaten.heron || st.kudas ? [['Kuda serves', `${st.kudas || 0} (${st.kudaAces || 0} aces)`] as [string, string]] : []),
    ...(P.beaten.siamese || st.dives ? [['Dive saves', st.dives || 0] as [string, number]] : []),
    ...(P.beaten.peacock || st.dblocks ? [['Double blocks', st.dblocks || 0] as [string, number]] : []),
    ...(P.beaten.elephant || st.feints ? [['Feints', st.feints || 0] as [string, number]] : []),
    ...(P.beaten.snowmonkey || st.curves ? [['Curve serves', st.curves || 0] as [string, number]] : []),
    ...(P.beaten.bison || st.counters ? [['Quick counters', st.counters || 0] as [string, number]] : []),
    ['Digs', st.digs], ['Missed kicks', st.misses],
  ];
  const m = o.best.margin;
  return <><div className="tk-stats" id="rStats">
    <div><p className="tk-sh">This match · {winners} winning shot{winners === 1 ? '' : 's'}{o.newBest.includes('margin') && <em className="tk-nb">Best score</em>}</p>
      <dl>{rows.map(([k, v, b]) => <div key={k}><dt>{k}</dt><dd>{v}{b}</dd></div>)}</dl></div>
    <div><p className="tk-sh">Best against the {o.club.short}</p>
      <dl><div><dt>Score</dt><dd>{m > 0 ? `Won by ${m}` : m === 0 ? 'Level' : `Lost by ${-m}`}</dd></div>
        <div><dt>Longest rally</dt><dd>{o.best.rally}</dd></div><div><dt>Perfect touches</dt><dd>{o.best.perfect}</dd></div></dl></div>
  </div>
  <p className="tk-legend" id="rLegend"><b>Kills</b> spikes they could not return · <b>Soft drops</b> short spikes just over the net · <b>Stuff blocks</b> blocks straight back down · <b>Gunting</b> the scissor-kick spike a full Sepak meter gives · <b>Sunbacks</b> Dora&apos;s backward horse-kick spike · <b>Kuda serves</b> the horse-kick serve, Space again on the gold ring · <b>Dive saves</b> out-of-reach spikes kept alive, Space as the ring lights up blue · <b>Double blocks</b> stuff blocks made with two at the net, ↑ held as you press Space · <b>Feints</b> spikes switched past an early blocker, tap the other arrow · <b>Curve serves</b> bending serves, C on the gold ring · <b>Quick counters</b> fast counter spikes right off a perfect dig or dive save</p></>;
}


const plans = {
  wide: { title: 'Attack wide', effect: 'Corner spikes are harder to dig.' },
  short: { title: 'Play short', effect: 'Soft drops are harder to return.' },
  fast: { title: 'Fast sets', effect: 'Quick set by default. Hold ↑ for high.' },
  cover: { title: 'Defend deep', effect: 'Gain 18 cm of reach on digs.' },
};

function Tactics({ engine, pick }: { engine: Takraw; pick: (plan: MatchPlan) => void }) {
  const { attempts, saves, misses } = engine.report;
  const { us, them, toLeft, mateNow } = engine.G;
  const total = attempts.reduce((sum, n) => sum + n, 0);
  const left = attempts[0] + attempts[3], right = attempts[2] + attempts[5];
  const short = attempts[3] + attempts[4] + attempts[5];
  const receiver = ([['Dora', misses.dora], ['Enzo', misses.enzo], [mateNow.name, misses[mateNow.id]]] as const).filter(([who]) => who);
  const weak = receiver.find(([, count]) => count >= 2);
  let advice = engine.G.club.p.midWall ? 'Their blockers guard the middle. Aim for a corner.'
    : engine.G.club.p.fake ? 'They like to fake. Wait for the lane to settle before you jump.'
    : engine.G.dbl ? 'Watch where the two of them stand. Spike into the half nobody is in.'
    : 'Watch the front pair. If they crowd the net, go deep into a corner.';
  if (weak) advice = weak[0] + ' missed ' + weak[1] + ' first touches. Defend deep for extra reach.';
  else if (short >= 3 && short * 2 >= total) advice = 'You’ve played ' + short + ' drops. Try a deep spike behind ' + (engine.G.dbl ? 'the one at the net.' : 'their front pair.');
  else if (Math.max(left,right) >= 3 && Math.max(left,right)*2 >= total)
    advice = 'You’ve attacked the ' + (left > right ? 'left' : 'right') + ' ' + Math.max(left,right) + ' times. Switch sides on the next set.';
  else if (saves[1] >= 2) advice = 'They dug ' + saves[1] + ' down the middle. Aim for a corner.';
  return <div className="tk-tactics">
    <h2>Timeout · {us}–{them}</h2>
    <div className="tk-talk"><img src="/takraw/coach.jpg" alt="" /><div>
      <p className="tk-who">Cikgu Salleh</p><p className="tk-line">{advice}</p>
    </div></div>
    <p>Their digs / your attacks · far court</p>
    <div className="tk-map">
      {attempts.map((n,i) => <div key={i} style={{backgroundColor:n ? 'rgba(227, 115, 41,'+(.15+.55*saves[i]/n)+')' : undefined}}>
        <small>{i<3?'Deep':'Short'} {['left','centre','right'][i%3]}</small>
        <b>{n ? saves[i]+' / '+n : '—'}</b>
      </div>)}
    </div>
    <p>Choose a plan for {toLeft} rallies. Esc picks Defend deep.</p>
    <div className="tk-plans">{(Object.keys(plans) as MatchPlan[]).map(id =>
      <button type="button" key={id} data-plan={id} onClick={()=>pick(id)}>
        <strong>{plans[id].title}</strong><small>{plans[id].effect}</small>
      </button>)}</div>
  </div>;
}
