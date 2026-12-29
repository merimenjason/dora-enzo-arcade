'use client';
// Matchbox, the page: input, the 60-tick loop, the words on the screen and the save. The rules are lib/matchbox-game.ts,
// the drawing lib/matchbox-scene.ts, the sound ./sound.ts. Desktop: arrows or WASD, and Space (or the mouse button, or A
// on a gamepad).
import { useCallback, useEffect, useRef, useState } from 'react';
import { CHAMP, DOWN_T, KINDS, LADDER, LAST, BELL, LEAVES, NAMES, RIVALS, OVER_T, SAVE_KEY, TIRED, TPS, TRICKS, TWISTS, catchAt, coachStep, fresh, inReach, inStory, inside, newBout, newCatch, newCoach, nextMatch, parseSave, settle, setup, step, stepCatch, type Bout, type CallId, type Catch, type Ev, type Input, type Kind, type RivalId, type Save } from '@/lib/matchbox-game';
import { OWNER, type MatchboxScene } from '@/lib/matchbox-scene';
import { FACE_NAME, MOODS, type Face, type Mood } from '@/lib/matchbox-faces';
import { MatchboxSound } from './sound';
import './matchbox.css';

type Screen = 'load' | 'title' | 'talk' | 'catch' | 'name' | 'tray' | 'bout' | 'result';
type Line = { who: Face; text: string; mood?: Mood };
type Call = { text: string; loud?: boolean; key?: 'tap' | 'hold' | 'let' | 'still' | 'walk' | 'push' | 'left' | 'right' } | null;
type Pop = { id: number; text: string; x: number; y: number; big: boolean };
type Hud = { you: number; foe: number; call: Call; cx: number; cy: number; goal: string; hold: number; fed: boolean; rush: boolean; /** on your back: how far up you are, and where */ up: number | null; ux: number; uy: number; /** how puffed your spider is, 0 to 1, and whether he has to stop for breath */ puff: number; spent: boolean };
const NOHUD: Hud = { you: 0, foe: 0, call: null, cx: 50, cy: 30, goal: '', hold: 0, fed: false, rush: false, up: null, ux: 50, uy: 70, puff: 0, spent: false };
/** a tell Enzo has seen you read rightly this often he leaves to you */
const KNOWN = 3;
type Result = { won: boolean; rival: RivalId; level: number; story: boolean; name: string; how: string; line: string; tip: string; joined: Kind | null; streak: number; best: number };
/** how long a big word stays (ms). Enzo is silent for it, so a call never comes up later than the rules think */
const BIG = 1000;
/** lines about a rival are written with {he} {him} {his} {He} {name}; lines about your own spider are not */
const about = (id: RivalId, t: string) => { const r = RIVALS[id], w: Record<string, string> = r.she ? { he: 'she', him: 'her', his: 'her', He: 'She', His: 'Her' } : { he: 'he', him: 'him', his: 'his', He: 'He', His: 'His' }; return t.replace(/\{(\w+)\}/g, (_, k: string) => (k === 'name' ? r.name : w[k] ?? k)); };
/** which lesson each of Enzo's calls belongs to */
const LESSON: Record<CallId, string> = { poke: 'coil', jump: 'guard', hold: 'guard', let: 'guard', wait: 'fake', still: 'jab', go: 'dizzy', push: 'push', up: 'up' };

const OPENING: Line[] = [
  { who: 'enzo', text: 'Dora! Look at the pandan. Something is shaking it.' },
  { who: 'dora', text: 'A jumping spider! You hold the matchbox. I’ll catch him.' },
];
const BEFORE: Record<RivalId, Line[]> = {
  tiger: [{ who: 'ahboon', text: 'Oi, Dora! You got spider also? Come, match with my Tiger!' }, { who: 'enzo', text: 'I’ll sit here and watch his body. When I call, you go.' }],
  permata: [{ who: 'enzo', text: 'My pa says next year they clear the whole kampong. All of us move into flats.' }, { who: 'dora', text: 'Then this year we find the best spider in Chai Chee.' }, { who: 'siti', text: 'Best? You haven’t met Permata yet.' }],
  dragon: [{ who: 'meng', text: 'Hoo-wah! My Dragon learned everything from the picture show. One-inch poke!' }, { who: 'dora', text: 'He’s all legs.' }, { who: 'enzo', text: 'Let him punch. You just stand still. Trust me.' }],
  wayang: [{ who: 'sweelan', text: 'My grandpa sings in the wayang. My spider also can act. Come and see!' }, { who: 'enzo', text: 'Act? That means she’s going to pretend.' }, { who: 'dora', text: 'Pretend what?' }],
  raja: [{ who: 'muthu', text: 'Now the king. You play to eight sticks with Raja, da. Five is for small boys.' }, { who: 'dora', text: 'Next year we’ll all be in flats. But they’ll remember who beat Raja.' }],
};
const AFTER_RAJA: Line[] = [{ who: 'muthu', text: 'Aiyo, fair is fair. Raja’s cousin goes with you. Careful, that one is hasty.', mood: 'happy' }, { who: 'enzo', text: 'Two boxes! And everybody wants another go. On a matchbox lid, in the rain, in the dark…', mood: 'happy' }];

/** a face in a little round frame */
function Portrait({ who, mood = 'calm', size = 84 }: { who: Face; mood?: Mood; size?: number }) {
  const z = 1.22; // the painting is a bust; the frame wants the face
  return <span className="mb-face" style={{ width: size, height: size, backgroundImage: `url(/matchbox/${who}.webp)`, backgroundSize: `${size * z * 3}px ${size * z}px`, backgroundPosition: `${-size * (MOODS.indexOf(mood) * z + (z - 1) / 2)}px ${-size * 0.07}px` }} aria-hidden />;
}
function Sticks({ n, of, flip }: { n: number; of: number; flip?: boolean }) {
  return <span className={`mb-sticks${flip ? ' flip' : ''}`} aria-label={`${n} of ${of} matchsticks`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'lit' : ''} style={{ '--c': i % 2, '--w': `${(i * 37) % 9 - 4}deg` } as React.CSSProperties}><b /></i>)}</span>;
}
/** a key cap; `fill` (0 to 1) is how much of your own hold is done, and nothing else ever fills it */
const Key = ({ children, wide, press, fill }: { children: React.ReactNode; wide?: boolean; press?: 'tap' | 'let'; fill?: number }) => <kbd className={`${wide ? 'wide' : ''} ${press ?? ''}${fill ? ' held' : ''}`} style={fill ? { background: `linear-gradient(90deg,#ffc21a ${fill * 100}%,#fff ${fill * 100}%)` } : undefined}>{children}</kbd>;

export default function Matchbox() {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<MatchboxScene | null>(null), sound = useRef<MatchboxSound | null>(null);
  const [screen, setScreenS] = useState<Screen>('load'), screenRef = useRef<Screen>('load'), setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenS(s); }, []);
  const [failed, setFailed] = useState(''), [ready, setReady] = useState(false);
  const saveRef = useRef<Save>(fresh()), [save, setSaveS] = useState<Save>(fresh());
  const setSave = useCallback((s: Save) => { saveRef.current = s; setSaveS(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } }, []);
  const [talk, setTalk] = useState<{ lines: Line[]; at: number } | null>(null), talkRef = useRef<{ lines: Line[]; at: number; then: () => void } | null>(null);
  const bout = useRef<Bout | null>(null), hunt = useRef<Catch | null>(null), [hud, setHud] = useState<Hud>(NOHUD), [pops, setPops] = useState<Pop[]>([]), popId = useRef(0);
  const [result, setResult] = useState<Result | null>(null), [paused, setPausedS] = useState(false), pausedRef = useRef(false), setPaused = useCallback((p: boolean) => { pausedRef.current = p; setPausedS(p); }, []);
  const [nameText, setNameText] = useState(''), [naming, setNaming] = useState<'new' | 'tray' | null>(null), [help, setHelp] = useState(false);
  const keys = useRef({ l: false, r: false, u: false, d: false, hold: false, latch: false }), pad = useRef({ hold: false, a: false, start: false, l: false, r: false }), manual = useRef(false), clock = useRef(0), seedRef = useRef(1);
  // the thing Enzo is saying now, and this bout's mistakes. What you have already learned is in the save (`seen`)
  const coach = useRef({ say: null as Call, until: 0, hush: 0, since: 0, told: {} as Record<string, number>, mistakes: {} as Record<string, number>, tell: newCoach(), why: '' });

  // ---- talking
  const say = useCallback((lines: Line[], then: () => void) => { talkRef.current = { lines, at: 0, then }; setTalk({ lines, at: 0 }); setScreen('talk'); }, [setScreen]);
  const nextLine = useCallback(() => { const t = talkRef.current; if (!t) return; sound.current?.ui('line'); if (t.at + 1 < t.lines.length) { t.at++; setTalk({ lines: t.lines, at: t.at }); } else { talkRef.current = null; setTalk(null); t.then(); } }, []);
  const pop = useCallback((text: string, x: number, y: number, big = false) => { const id = ++popId.current; setPops((p) => { const small = p.filter((q) => !big && !q.big && q.text !== text).slice(-2); if (!big) for (const q of [...small].sort((m, n) => m.y - n.y)) if (Math.abs(q.x - x) < 0.2 && Math.abs(q.y - y) < 0.06) y = q.y + 0.06; /* never one word on top of another */ return [...small, ...(big ? [] : p.filter((q) => q.big)), { id, text, x, y, big }]; }); setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), big ? BIG : 950); }, []);

  // ---- places
  const kindNow = () => saveRef.current.boxes[saveRef.current.pick]?.kind ?? 'steady';
  const nameNow = () => saveRef.current.boxes[saveRef.current.pick]?.name ?? 'Spider';
  const goTray = useCallback(() => { const s = saveRef.current; scene.current?.setTray(s.boxes, s.pick); sound.current?.play('morning'); setScreen('tray'); if (s.boxes[s.pick]) scene.current?.prepare(s.boxes[s.pick].kind, nextMatch(s).rival); sound.current?.voice(inStory(s) && !s.tries ? nextMatch(s).rival : null, true); }, [setScreen]);
  const goCatch = useCallback(() => { hunt.current = newCatch(seedRef.current++); scene.current?.setCatch(hunt.current, 'steady'); scene.current?.prepare(kindNow(), nextMatch(saveRef.current).rival); keys.current.latch = false; clock.current = 0; setHud((h) => ({ ...h, call: null })); setScreen('catch'); }, [setScreen]);
  const startBout = useCallback(() => {
    const s = saveRef.current, box = s.boxes[s.pick], b = newBout(setup(s, seedRef.current++)); bout.current = b; clock.current = 0; coach.current = { ...coach.current, say: null, until: 0, hush: 0, mistakes: {}, tell: newCoach(), why: '' }; keys.current.latch = false;
    scene.current?.setBout(b, box.kind); sound.current?.play('duel'); sound.current?.setHeat(0); setPops([]); setHud(NOHUD); setScreen('bout');
  }, [setScreen]);
  const goLeaf = useCallback(() => {
    const s = saveRef.current, m = nextMatch(s); sound.current?.voice(null); sound.current?.ui('go');
    if (inStory(s) && !s.tries && !coach.current.told[m.rival]) { coach.current.told[m.rival] = 1; say(BEFORE[m.rival], startBout); } else startBout();
  }, [say, startBout]);
  const begin = useCallback(() => {
    const s = saveRef.current; sound.current?.unlock(); sound.current?.play('morning'); sound.current?.ui('leap'); scene.current?.leap(); setScreen('load');
    setTimeout(() => { if (s.stage === 0) { scene.current?.setCatch(newCatch(3), 'steady'); scene.current?.prepare(kindNow(), nextMatch(s).rival); /* the first rival is made ready while Enzo talks */ say(OPENING, goCatch); } else goTray(); }, 820);
  }, [goCatch, goTray, say, setScreen]);
  const feed = useCallback(() => { const s = saveRef.current, b = s.boxes[s.pick]; if (!b || b.fed || s.flies < 1) return; sound.current?.ui('munch'); scene.current?.feed(); setSave({ ...s, flies: s.flies - 1, boxes: s.boxes.map((x, i) => (i === s.pick ? { ...x, fed: true } : x)) }); }, [setSave]);
  const pickBox = useCallback((i: number) => { const s = saveRef.current, n = s.boxes.length; if (n < 2) return; const pick = (i + n) % n; if (pick === s.pick) return; sound.current?.ui('slide'); setSave({ ...s, pick }); scene.current?.setTray(s.boxes, pick); scene.current?.prepare(s.boxes[pick].kind, nextMatch(s).rival); }, [setSave]);
  const openName = useCallback((how: 'new' | 'tray') => { setNameText(how === 'tray' ? nameNow() : ''); setNaming(how); }, []);
  const giveName = useCallback((raw: string) => {
    const name = raw.trim().slice(0, 12) || 'Kaya', s = saveRef.current; sound.current?.ui('slide');
    if (naming === 'new') setSave({ ...s, stage: 1, pick: 0, boxes: [{ kind: 'steady', name, fed: false, wins: 0 }] }); else setSave({ ...s, boxes: s.boxes.map((b, i) => (i === s.pick ? { ...b, name } : b)) });
    setNaming(null); goTray();
  }, [goTray, naming, setSave]);
  const afterResult = useCallback(() => { const r = result; if (!r) return; sound.current?.ui('move'); setResult(null); if (r.joined === 'hasty') say(AFTER_RAJA, goTray); else goTray(); }, [goTray, result, say]);

  // ---- what Enzo says. His calls (what to do now) come from `coachStep` in the rules, which only makes one you can win by and
  // drops it the moment its pose ends; `call` here only puts words to it. Everything else is a remark, said once or twice
  // ever, and a call always goes before a remark. He calls a pose until you have read it rightly a few times, then leaves it
  // to you, and comes back to it while you are two sticks down, after a loss, or once you have got it wrong twice.
  const seen = (k: string) => saveRef.current.seen[k] ?? 0;
  const learnt = useCallback((k: string) => { const s = saveRef.current; setSave({ ...s, seen: { ...s.seen, [k]: seen(k) + 1 } }); }, [setSave]);
  const needs = useCallback((k: string, b: Bout) => saveRef.current.calls && b.twist !== 'dusk' && (seen(k) < KNOWN || b.foe.sticks - b.you.sticks >= 2 || (inStory(saveRef.current) && saveRef.current.tries > 0) || (coach.current.mistakes[k] ?? 0) >= 2), []);
  const remark = useCallback((c: Call, ticks: number, b: Bout) => { if (saveRef.current.calls) { coach.current.say = c && { ...c, text: about(b.rival, c.text) }; coach.current.until = b.t + ticks; coach.current.since = b.t; } }, []);
  /** a line worth hearing once or twice, then never again */
  const once = useCallback((k: string, text: string, ticks: number, b: Bout, times = 1) => { if (!saveRef.current.calls || seen('say-' + k) >= times) return; learnt('say-' + k); remark({ text }, ticks, b); }, [learnt, remark]);
  /** the words for a call; the first time, with the reason */
  const call = useCallback((id: CallId, b: Bout): Call => {
    const first = coach.current.why === LESSON[id], t = (text: string, key: NonNullable<Call>['key']): Call => ({ text: about(b.rival, text), key, loud: true });
    switch (id) {
      case 'poke': return t(first ? 'Down low? {He}’s about to jump on you. Poke {him} first!' : b.style.w.some(([, p]) => p.includes('fake')) ? 'Tail’s wagging, it’s real! Poke {him}!' : '{He}’s down low! Poke {him}!', 'tap');
      case 'jump': return t(first ? 'Legs up! Pokes bounce off. Big jump: hold till it’s gold.' : b.brain.bluff ? 'There go the legs! Big jump!' : 'Legs up! Big jump!', 'hold');
      case 'hold': return { text: 'Hold… hold…', key: 'hold' };
      case 'let': return t('Gold! Let go!', 'let');
      case 'wait': return t(first ? 'No wag in {his} tail… {he}’s only acting! Wait.' : 'No wag… {he}’s acting! Wait…', 'still');
      case 'still': return t(first ? 'One leg back means a poke. Stand still, your legs block it.' : '{He}’ll poke! Stand still.', 'still');
      case 'go': return t('{He}’s dizzy! Poke {him} now!', 'tap');
      case 'push': return t(first ? 'On {his} back! Get close and push {him} off the edge.' : 'Push {him} off!', 'push');
      default: return null;
    }
  }, []);
  const listen = useCallback((b: Bout, evs: Ev[]) => {
    const sc = scene.current!, c = coach.current, foe = RIVALS[b.rival].name, miss = (k: string) => { c.mistakes[k] = (c.mistakes[k] ?? 0) + 1; };
    // you read it: count it, and the time he is sure of you, say so
    const read = (k: string, what: string) => { c.mistakes[k] = 0; learnt(k); if (seen(k) === KNOWN && saveRef.current.tries === 0) remark({ text: `You can spot ${what} yourself now. I’ll keep quiet.` }, 130, b); };
    const word = (text: string, p: { x: number; y: number }, big = false) => { if (big) c.hush = performance.now() + BIG + 100; pop(about(b.rival, text), Math.min(big ? 0.7 : 0.8, Math.max(big ? 0.3 : 0.2, p.x)), big ? Math.max(0.24, Math.min(p.y, 0.62) - 0.1) : Math.min(p.y, 0.66) + 0.06 /* on the body: the space above the rival's head is Enzo's */, big); };
    for (const e of evs) {
      if (e.e === 'start') {
        if (saveRef.current.tries > 0 && inStory(saveRef.current)) once('again', 'This time I’ll call everything. Watch {him}, listen to me.', 150, b, 2);
        else if (b.twist) once('tw-' + b.twist, { wet: 'It’s slippery! One good push goes a long way. For both of you.', lid: 'So small! Careful where you stand.', dusk: 'I can’t see a thing from here. You’re on your own! Listen for the purr.', crowd: 'Everybody’s here! Throw {him} off the edge, that’s two sticks.' }[b.twist], 170, b);
        else once('start-' + b.rival, { tiger: 'Don’t rush. Watch {his} body, and wait till {he} goes down low.', permata: 'This one’s careful. Watch {his} front legs.', dragon: 'Look at those legs… Don’t chase {him}.', wayang: 'Something’s funny about {him}. Watch {his} tail.', raja: '{He} does everything. One thing at a time, Dora.' }[b.rival], 130, b);
      }
      else if (e.e === 'tell') { if (e.kind === 'guard' && e.bluff) word('Fake!', { ...sc.head(1), y: sc.head(1).y + 0.12 }); if ((e.counter && c.say?.key) || (c.say && b.t - c.since > 60)) remark(null, 0, b); /* what he said about the last thing goes when the next one starts */ }
      else if (e.e === 'stir') { if (e.side === 1) word('Getting up!', sc.head(1)); }
      else if (e.e === 'stamp') word('STAMP!', { x: 0.62, y: 0.44 }, true);
      else if (e.e === 'over') { if (e.side === 0) { word('Whoosh!', sc.head(1)); miss('coil'); once('over', 'You flew right over {him}! When {he}’s low, poke.', 130, b, 2); } else word('Whoosh!', sc.head(0)); }
      else if (e.e === 'under') { word('Missed!', sc.head(1)); miss('guard'); once('under', '{He} ran right under you! Save the big jump for legs up.', 140, b, 2); }
      else if (e.e === 'tired') { word('Puffed out!', sc.head(0)); miss('tired'); once('tired', 'Too many pokes at nothing. Now your spider has to catch his breath!', 130, b, 2); }
      else if (e.e === 'learnt') { word('You’ve got it!', { x: 0.5, y: 0.4 }); }
      else if (e.e === 'hit') {
        const p = sc.head(e.kind === 'bounce' ? e.by : e.by ? 0 : 1);
        if (e.kind === 'topple') { if (e.by) word(`${foe} flips you!`, p, true); else pop('Flipped!', Math.min(0.7, Math.max(0.3, p.x)), 0.86, true); /* under him: the space above is for what to do next, and there is not long to do it */ if (e.by === 0) { if (e.on === 'coil') read('coil', 'a crouch'); if (e.on === 'guard') read('guard', 'raised legs'); if (e.bluff) read('fake', 'a fake'); if (e.on === 'dizzy') learnt('dizzy'); }
          else { const k = e.how === 'tap' ? (e.on === 'coil' ? 'slow' : 'dizzy') : e.on === 'guard' ? 'stood' : 'dizzy'; miss(k); if (k === 'stood') { miss('coil'); once('stood', 'Raised legs stop a poke. They don’t stop a jump. When {he}’s low, poke first.', 170, b, 2); } else if (k === 'slow') once('slow', 'You stayed down too long, and {he} poked you.', 150, b, 2); } }
        else if (e.kind === 'saved') word('Rolled out of it!', p, true);
        else if (e.kind === 'push') { word(e.by ? 'Pushed!' : 'Push!', p); if (e.by === 0) learnt('push'); }
        else if (e.kind === 'bounce' && e.by === 0) { word('Boing!', p); miss('bounced'); if (e.on === 'coil') { miss('fake'); once('sham', '{He} was waiting for that poke! Look at {his} tail: no wag, no jump.', 190, b, 2); } else { miss('guard'); once('bounced', b.brain.habit > 0.6 ? '{He} knows you’ll poke! Hands off till {he} goes low.' : 'Legs up, so your poke bounced off.', 130, b, 2); } }
        else if (e.kind === 'bounce') { word('Blocked!', p); read('jab', 'a poke coming'); }
        else if (e.kind === 'clash') { word('Clash!', { x: 0.5, y: p.y }); once('clash', e.on === 'cock' ? '{He} was already poking, so you banged heads. Leg back? Let {him} come.' : 'You both went at once, so you both bounced off. No stick for anyone.', 170, b, 2); if (e.on === 'cock') miss('jab'); }
        else if (e.by === 1) { word(e.how === 'tap' ? 'Caught you walking!' : 'Bumped!', p); if (e.how === 'tap') { miss('jab'); once('walking', 'Your legs only go up when you stand still.', 140, b, 2); } else once('bumped', '{He} jumped, but you weren’t dizzy or up on your back legs. Only a bump!', 130, b); }
        else { word('Only a bump', p); if (b.rival === 'tiger') once('nudge', 'That only bumps {him}. Wait till {he} goes low, then poke.', 130, b, 2); }
      }
      else if (e.e === 'rise' && e.side === 0) learnt('up');
      else if (e.e === 'out') { const p = sc.head(e.side); word(e.side ? 'Off the edge!' : 'Over you go!', p, true); once('out' + e.side, e.side ? '{He}’s hanging by {his} own silk! You both start from the middle again.' : 'Hold on to your silk! You both start from the middle again.', 100, b); }
      else if (e.e === 'angry') {
        if (b.rival === 'raja') { sound.current?.setHeat(3); word(e.temper === 1 ? 'Raja is cross!' : 'Raja goes quiet…', { x: 0.65, y: 0.4 }, true); remark({ text: e.temper === 1 ? 'He’s coming for you! Poke after poke. Stand still, and keep off the edge.' : 'Why so quiet? Now he’s pretending. Look for the tail!' }, 260, b); }
        else { word('{name} is cross!', sc.head(1)); once('angry', b.need - b.you.sticks === 1 ? 'One more stick! And now {he}’s serious.' : 'Two more sticks! And now {he}’s serious.', 90, b, 2); }
      }
      else if (e.e === 'bell') { word('Tok, tok, tok!', { x: 0.5, y: 0.4 }, true); remark({ text: 'The mee man is coming, so it’s nearly breakfast! Most sticks wins.' }, 220, b); }
      else if (e.e === 'time') word('Mee’s here! Time!', { x: 0.5, y: 0.4 }, true);
      else if (e.e === 'win') remark(null, 0, b);
    }
    // what to do about the pose he is in now; the first time, with the reason
    const was = c.tell.id; coachStep(c.tell, b, (id) => (id === 'up' || performance.now() < c.hush || b.twist === 'dusk' ? false : id === 'push' ? saveRef.current.calls && seen('push') < KNOWN : id === 'go' && b.rival !== 'dragon' ? saveRef.current.calls && seen('dizzy') < 1 : needs(LESSON[id], b)));
    const id = c.tell.id; if (id && id !== was) { const k = LESSON[id]; if (id !== 'hold' && id !== 'let') { c.why = seen('why-' + k) ? '' : k; if (c.why) learnt('why-' + k); } }
  }, [learnt, needs, once, pop, remark]);
  const finishBout = useCallback((b: Bout) => {
    const won = b.winner === 0, s = saveRef.current, r = RIVALS[b.rival], { save: n, joined } = settle(s, won, b.heat), top = Object.entries(coach.current.mistakes).sort((x, y) => y[1] - x[1])[0]?.[0];
    const tips: Record<string, string> = { coil: 'When {he} goes down low with {his} tail wagging, poke {him} before {he} jumps.', guard: 'Save the big jump for raised legs: hold, then let go on gold.', bounced: '{His} legs were up when you poked. Legs up: hold, then let go on gold.', fake: 'Down low but no wag is a fake. Wait for {his} legs to go up, then big jump.', jab: 'One leg back means a poke. Stand still, block it, then poke while {he}’s dizzy.', stood: 'Raised legs don’t stop a jump. When {he} goes low, poke {him} first.', slow: 'You sat low for too long. Let go as soon as the ring is gold.', dizzy: 'Missing leaves you dizzy. Wait for a clear sign, then go.', tired: 'Poking at nothing wears your spider out. Watch, then poke once.', time: `Level at the end stays with the champion. Be a stick ahead when the mee man comes.` };
    setSave(n); setResult({ won, rival: b.rival, level: b.level, story: inStory(s), name: nameNow(), how: b.how === 'edge' ? 'over the edge' : b.how === 'time' ? 'a stick or more behind when the mee came' : about(b.rival, 'flat on {his} back'), line: won ? r.lose : r.win, tip: won ? '' : about(b.rival, tips[b.how === 'time' ? 'time' : top ?? 'stood'] ?? tips.stood), joined, streak: n.streak, best: n.best }); setScreen('result');
  }, [setSave, setScreen]);

  // ---- a tick
  const input = useCallback((): Input => { const k = keys.current, p = pad.current, gp = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g?.connected) : null; let mx = (k.r ? 1 : 0) - (k.l ? 1 : 0), my = (k.u ? 1 : 0) - (k.d ? 1 : 0); if (gp) { const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0; if (Math.hypot(ax, ay) > 0.3) { mx = ax; my = -ay; } if (gp.buttons[14]?.pressed) mx = -1; if (gp.buttons[15]?.pressed) mx = 1; if (gp.buttons[12]?.pressed) my = 1; if (gp.buttons[13]?.pressed) my = -1; } const hold = k.hold || k.latch || p.hold; k.latch = false; return { mx, my, hold }; }, []);
  const tick = useCallback((i: Input) => {
    const sc = scene.current!, so = sound.current;
    if (screenRef.current === 'bout' && bout.current) {
      const b = bout.current; step(b, i); if (b.events.length) { const evs = [...b.events]; sc.events(evs); for (const e of evs) so?.event(e, b.brain.dur / TPS); const m = Math.max(b.you.sticks, b.foe.sticks) / b.need; so?.setHeat(m >= 0.75 ? 3 : m >= 0.4 ? 2 : b.phase === 'fight' ? 1 : 0); }
      listen(b, [...b.events]);
      if (b.phase === 'over' && b.phaseT === 1) { so?.play('none'); so?.hushPurr(); } if (b.phase === 'over' && b.phaseT > OVER_T) finishBout(b);
    } else if (screenRef.current === 'catch' && hunt.current) { const c = hunt.current; stepCatch(c, i); if (c.events.length) { const evs = [...c.events]; sc.catchEvents(evs); for (const e of evs) so?.catchEvent(e); } if (c.st === 'caught' && c.stT === 130) { openName('new'); setScreen('name'); } }
  }, [finishBout, listen, openName, setScreen]);
  const huntCall = (c: Catch): Call => {
    if (c.st === 'caught') return c.stT < 60 ? { text: 'Got him!', loud: true } : { text: 'Look at that face.' };
    if (c.st === 'coil') return inReach(c) ? { text: 'He’s down low! Now!', key: 'tap', loud: true } : { text: 'He’s about to jump, and your hands are too far away. Closer!', key: 'walk', loud: true };
    if (c.st === 'peek') return inReach(c) ? { text: 'Shh… he sees you. Wait till he goes down low.' } : { text: 'There he is! Bring your hands right up to him.', key: 'walk' };
    if (c.st === 'hop') return { text: c.misses ? 'Too soon! Wait till he’s down low.' : 'See? Low, a wiggle, then jump. After him!' };
    return { text: c.hops === 0 ? 'That leaf is shaking! Bring your hands over there.' : 'There! He went to that leaf.', key: 'walk' };
  };
  const paint = useCallback(() => {
    const sc = scene.current!; if (screenRef.current === 'bout' && bout.current) {
      const b = bout.current, c = coach.current, h = sc.frame(1), me = sc.frame(0), fight = b.phase === 'fight', y = b.you, holding = y.st === 'coil';
      const brink = fight && y.st === 'idle' && b.foe.st !== 'down' && b.foe.st !== 'out' && inside(b.leafId, y.x, y.y) < 0.62 && y.x * (b.foe.x - y.x) < 0;
      const says = !saveRef.current.calls || performance.now() < c.hush || y.st === 'out' ? null : fight && c.tell.id ? call(c.tell.id, b) : b.t < c.until ? c.say : brink && b.twist !== 'dusk' ? { text: 'The edge is right behind you! Walk in.', key: y.x < 0 ? 'right' as const : 'left' as const } : null;
      const left = Math.ceil((BELL + LAST - b.stats.ticks) / TPS), rush = fight && b.stats.ticks >= BELL;
      const goal = b.phase === 'face' ? `First to ${b.need} matchsticks` : b.phase === 'over' ? '' : rush ? `${left} s till the mee man comes. ${b.you.sticks === b.foe.sticks ? `Level, and ${RIVALS[b.rival].name} keeps a draw!` : 'Most sticks wins!'}` : b.you.sticks === b.need - 1 ? 'One more stick wins it!' : b.twist ? TWISTS[b.twist].short : 'Flip: 1 stick · Then off the edge: 1 more';
      if (!(says && c.tell.id === 'hold')) sound.current?.voice(says?.loud && fight && c.tell.id && c.tell.id !== 'let' ? c.tell.id : null); /* on the same tick as the bubble, and gone with it */
      setHud({ you: Math.min(b.need, b.you.sticks), foe: Math.min(b.need, b.foe.sticks), call: says, cx: h.x * 100, cy: h.top * 100, goal, hold: holding ? Math.min(1, y.t / y.full) : 0, fed: y.fed, rush, up: fight && y.st === 'down' ? Math.min(1, y.t / (DOWN_T / y.up)) : null, ux: me.x * 100, uy: me.foot * 100, puff: fight ? Math.min(1, y.wind / (TIRED + (b.teach ? 0.8 : 0))) : 0, spent: fight && y.st === 'dizzy' && y.tired });
    } else if (screenRef.current === 'catch' && hunt.current) { const c = hunt.current, h = sc.head(1); setHud({ ...NOHUD, call: huntCall(c), cx: h.x * 100, cy: h.y * 100 - 8, goal: c.st === 'caught' ? '' : 'Catch the jumping spider' }); }
  }, [call]);

  // ---- the loop
  useEffect(() => {
    let alive = true, raf = 0, last = 0, since = 0; const s0 = parseSave((() => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } })()); saveRef.current = s0; setSaveS(s0); seedRef.current = Number(new URLSearchParams(location.search).get('seed')) || 1 + Math.floor(Math.random() * 1e6); const so = sound.current = new MatchboxSound(s0.muted);
    void import('@/lib/matchbox-scene').then((m) => m.MatchboxScene.create(canvas.current!)).then((sc) => { if (!alive) { sc.dispose(); return; } scene.current = sc; sc.reduced = s0.calm; sc.onStep = (w, x) => so.tick(w, x); sc.setTitle(s0.boxes[s0.pick]?.kind ?? 'steady'); setScreen('title'); setReady(true); }).catch((e: unknown) => { console.error(e); setFailed(String(e)); });
    const frame = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(frame); const sc = scene.current, dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (!sc || manual.current) return;
      pads(); const live = !pausedRef.current && (screenRef.current === 'bout' || screenRef.current === 'catch'); let a = 1;
      if (live) { const b = bout.current, scale = screenRef.current === 'bout' ? b?.scale ?? 1 : hunt.current?.scale ?? 1; clock.current += dt * TPS * scale; let n = 0; while (clock.current >= 1 && n++ < 6) { clock.current -= 1; tick(input()); } if (n >= 6) clock.current = 0; a = Math.min(1, clock.current); }
      sc.render(pausedRef.current ? 0 : dt, a); since += dt; if (live && since > 0.045) { since = 0; paint(); }
    };
    // a gamepad: A is Space
    const pads = () => { const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected); if (!gp) return; const A = !!gp.buttons[0]?.pressed, S = !!gp.buttons[9]?.pressed, p = pad.current, L = !!gp.buttons[14]?.pressed || (gp.axes[0] ?? 0) < -0.6, R = !!gp.buttons[15]?.pressed || (gp.axes[0] ?? 0) > 0.6; if (A && !p.a) act.current('go'); if (S && !p.start) act.current('pause'); if (L && !p.l) act.current('left'); if (R && !p.r) act.current('right'); p.a = A; p.hold = A; p.start = S; p.l = L; p.r = R; };
    raf = requestAnimationFrame(frame);
    const rs = () => scene.current?.resize(), bl = () => { const k = keys.current; k.l = k.r = k.u = k.d = k.hold = k.latch = false; if (screenRef.current === 'bout' && !manual.current) setPaused(true); };
    window.addEventListener('resize', rs); window.addEventListener('blur', bl);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', rs); window.removeEventListener('blur', bl); scene.current?.dispose(); scene.current = null; so.dispose(); };
  }, [input, paint, setPaused, setScreen, tick]);

  // ---- keys
  const act = useRef<(k: 'go' | 'pause' | 'left' | 'right') => void>(() => {});
  useEffect(() => { act.current = (k) => {
    const s = screenRef.current; sound.current?.unlock();
    if (k === 'pause') { if (help) setHelp(false); else if (s === 'bout' || s === 'catch') setPaused(!pausedRef.current); return; }
    if (help || naming) return; if (k === 'go') { if (pausedRef.current) setPaused(false); else if (s === 'title') begin(); else if (s === 'talk') nextLine(); else if (s === 'tray') goLeaf(); else if (s === 'result') afterResult(); }
    else if (s === 'tray') pickBox(saveRef.current.pick + (k === 'left' ? -1 : 1));
  }; }, [afterResult, begin, goLeaf, help, naming, nextLine, pickBox, setPaused]);
  useEffect(() => {
    const map: Record<string, 'l' | 'r' | 'u' | 'd'> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    const down = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.tagName === 'INPUT'; if (typing || e.metaKey || e.ctrlKey) return; const m = map[e.code], play = screenRef.current === 'bout' || screenRef.current === 'catch';
      if (m) { e.preventDefault(); keys.current[m] = true; if (!e.repeat && (m === 'l' || m === 'r')) act.current(m === 'l' ? 'left' : 'right'); return; }
      if (e.code === 'Space' || e.code === 'Enter') { const btn = (e.target as HTMLElement)?.tagName === 'BUTTON' && e.code === 'Enter'; if (btn) return; e.preventDefault(); if (e.repeat) return; if (play && !pausedRef.current && e.code === 'Space') { sound.current?.unlock(); keys.current.hold = keys.current.latch = true; } else act.current('go'); return; }
      if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') act.current('pause'); else if (e.code === 'KeyM') toggle('muted'); else if (e.code === 'KeyF' && screenRef.current === 'tray') feed();
    };
    const up = (e: KeyboardEvent) => { const m = map[e.code]; if (m) keys.current[m] = false; if (e.code === 'Space') keys.current.hold = false; }, mu = () => { keys.current.hold = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('pointerup', mu); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('pointerup', mu); };
  });
  const toggle = (k: 'muted' | 'calm' | 'calls') => { const s = { ...saveRef.current, [k]: !saveRef.current[k] }; setSave(s); if (k === 'muted') sound.current?.setMuted(s.muted); if (k === 'calm' && scene.current) scene.current.reduced = s.calm; };
  useEffect(() => { if (paused) sound.current?.suspend(); else sound.current?.resume(); }, [paused]);
  useEffect(() => {
    (window as unknown as { __matchbox: () => unknown }).__matchbox = () => ({
      screen: screenRef.current, bout: bout.current, hunt: hunt.current, save: saveRef.current, scene: scene.current, keys: keys.current,
      get manual() { return manual.current; }, set manual(v: boolean) { manual.current = v; },
      /** step the running game n ticks by hand, drawing each, with the keys as they are or with this input */
      step: (n = 1, i?: Input) => { for (let k = 0; k < n; k++) { tick(i ?? input()); scene.current?.render(1 / TPS, 1); } paint(); },
      still: (n = 1) => { for (let k = 0; k < n; k++) scene.current?.render(1 / TPS, 1); },
      sound: sound.current,
      seen: (k: string) => seen(k), load: (s: Partial<Save>) => { setSave(parseSave(JSON.stringify({ ...fresh(), ...s }))); goTray(); }, start: startBout, hunting: goCatch,
    });
  }, [goCatch, goTray, input, paint, setSave, startBout, tick]);

  const m = nextMatch(save), box = save.boxes[save.pick], rv = RIVALS[m.rival], b = bout.current, playing = screen === 'bout' || screen === 'catch', says = hud.call, story = inStory(save), tw = m.twist ? TWISTS[m.twist] : null;
  const line = talk?.lines[talk.at];
  return (
    <main className={`mb-shell on-${screen}`} data-ready={ready ? 'true' : 'false'} data-screen={screen}>
      <canvas ref={canvas} className="mb-canvas" tabIndex={-1} aria-label="The leaf" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); scene.current?.pointer(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); }} onPointerDown={() => { if (playing && !paused) { sound.current?.unlock(); keys.current.hold = keys.current.latch = true; } else if (screen === 'talk') act.current('go'); }} />
      <a className="mb-home" href="/">← Arcade</a>
      <div className="mb-corner">{playing && <button onClick={() => act.current('pause')}>{paused ? 'Resume' : 'Pause'}</button>}<button onClick={() => toggle('muted')} aria-pressed={save.muted}>{save.muted ? 'Sound off' : 'Sound on'}</button></div>

      {failed && <div className="mb-card mid"><h2>The leaf wouldn’t draw</h2><p>{failed}</p><button className="go" onClick={() => location.reload()}>Try again</button></div>}
      {!ready && !failed && <div className="mb-load"><p>Opening the matchbox…</p></div>}

      {screen === 'title' && <div className="mb-title"><p className="mb-year">Kampong Chai Chee, Singapore. 1973.</p><h1>Matchbox</h1><p className="mb-sub">Catch a jumping spider. Keep him in a matchbox. Match him on a leaf.</p><div className="mb-row"><button className="go" onClick={() => { sound.current?.unlock(); begin(); }}><Key wide>Space</Key> {save.stage ? `Carry on with ${box?.name}` : 'Start'}</button>{save.stage > 0 && <button onClick={() => { if (confirm('Let all your spiders go and start again?')) { setSave({ ...fresh(), muted: save.muted, calm: save.calm, calls: save.calls }); scene.current?.setTitle('steady'); } }}>Start again</button>}</div></div>}

      {line && screen === 'talk' && <button className="mb-talk" onClick={nextLine}><Portrait who={line.who} mood={line.mood} size={124} /><span><b>{FACE_NAME[line.who]}</b><q>{line.text}</q></span><em><Key wide>Space</Key></em></button>}

      {playing && <div className="mb-hud">
        {screen === 'bout' && b && <>
          <div className="mb-side you"><Sticks n={hud.you} of={b.need} /><b>{box?.name}{hud.fed && <small className="full">Full tummy</small>}</b></div>
          <div className="mb-side foe"><Sticks n={hud.foe} of={b.need} flip /><b>{RIVALS[b.rival].name}{b.level > 0 && <small>new trick</small>}</b></div>
        </>}
        {hud.goal && <div className={`mb-goal${hud.rush ? ' rush' : ''}`}>{hud.goal}</div>}
        {pops.map((p) => <span key={p.id} className={`mb-pop${p.big ? ' big' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>{p.text}</span>)}
        {says && <div className={`mb-call${says.loud ? ' loud' : ''}`} style={{ left: `${Math.min(says.text.length > 34 ? 63 : says.text.length > 22 ? 68 : says.key === 'push' ? 66 : 73, Math.max(says.text.length > 34 ? 44 : 40, hud.cx))}%` /* clear of the sticks on both sides */, bottom: `${Math.min(says.key === 'hold' && says.text.length < 23 ? 83.5 : 80, Math.max(40, 100 - hud.cy + 2.5))}%` }}><Portrait who="enzo" size={58} mood={says.loud ? 'gasp' : 'calm'} /><span>{says.text}{says.key === 'tap' && <em>tap <Key wide press="tap">Space</Key></em>}{says.key === 'hold' && <em>hold <Key wide fill={hud.hold}>Space</Key></em>}{says.key === 'let' && <em>let go <Key wide press="let">Space</Key></em>}{says.key === 'walk' && <em><Key>←</Key><Key>↑</Key><Key>↓</Key><Key>→</Key></em>}{(says.key === 'left' || says.key === 'right') && <em><Key>{says.key === 'left' ? '←' : '→'}</Key></em>}{says.key === 'push' && <em><Key>←</Key><Key>→</Key> then tap <Key wide press="tap">Space</Key></em>}{says.key === 'still' && <em>hands off</em>}</span></div>}
        {hud.up !== null && <div className="mb-up" style={{ left: `${Math.min(84, Math.max(16, hud.ux))}%`, top: `${Math.min(80, hud.uy + 2)}%` }}><b>{seen('up') < 3 ? 'On your back! Tap, tap, tap!' : 'Tap to get up!'}</b> <Key wide press="tap">Space</Key><i><u style={{ width: `${hud.up * 100}%` }} /></i></div>}
        {hud.up === null && (hud.spent || hud.puff > 0.06) && <div className={`mb-puff${hud.spent ? ' spent' : hud.puff > 0.55 ? ' high' : ''}`} style={{ left: `${Math.min(84, Math.max(16, hud.ux))}%`, top: `${Math.min(80, hud.uy + 2)}%` }}><b>{hud.spent ? 'Catching his breath' : 'Puff'}</b><i><u style={{ width: `${hud.spent ? 100 : hud.puff * 100}%` }} /></i></div>}
        {screen === 'catch' && hud.goal && <div className="mb-keys"><span className={says?.key === 'walk' ? 'on' : ''}><Key>←</Key><Key>→</Key><Key>↑</Key><Key>↓</Key> <i>move your hands</i></span><span className={says?.key === 'tap' ? 'on' : ''}>tap <Key wide>Space</Key> <i>cup him</i></span></div>}
        {screen === 'bout' && b && <div className="mb-keys"><span className={says?.key === 'tap' ? 'on' : ''}>tap <Key wide>Space</Key> <i>poke</i></span>{(save.stage > 1 || b.rival !== 'tiger') && <span className={says?.key === 'hold' || says?.key === 'let' ? 'on' : ''}>hold <Key wide fill={hud.hold}>Space</Key>, let go on gold <i>big jump</i></span>}<span className={says?.key === 'push' ? 'on' : ''}><Key>←</Key><Key>→</Key> <i>walk</i></span>{(save.stage > 2 || !story) && <span className={says?.key === 'still' ? 'on' : ''}>stand still <i>blocks pokes, not jumps</i></span>}</div>}
      </div>}

      {screen === 'tray' && box && !naming && <div className="mb-tray">
        <div className="mb-next"><Portrait who={OWNER[m.rival]} size={92} /><span><small>{story ? `Match ${save.stage} of ${LADDER.length}` : save.best < CHAMP ? `For champion of Chai Chee: ${save.streak} of ${CHAMP} wins` : save.streak ? `${save.streak} in a row` : 'They all want to beat the champion'}</small><b>{rv.owner}’s {rv.name}{m.level > 0 && <i> back for more</i>}</b><q>{save.tries ? rv.taunt[(save.tries - 1) % rv.taunt.length] : story ? rv.line : rv.again[save.bouts % rv.again.length]}</q><small>{tw ? `${tw.name}. ${tw.rule}` : rv.blurb}</small>{m.level > 0 && <small className="trick">{TRICKS[m.rival].text}</small>}<small>First to {rv.need} sticks{!tw && `, on ${LEAVES[rv.leaf].name}`}</small></span></div>
        <div className="mb-box"><h2>{box.name}</h2><p><b>{KINDS[box.kind].label}.</b> {KINDS[box.kind].blurb}{box.wins > 0 && ` ${box.wins} ${box.wins === 1 ? 'win' : 'wins'}.`}</p>{(box.fed || save.flies > 0) && <p className="fed">{box.fed ? 'Full tummy! The first flip won’t count: he rolls right out of it.' : 'Enzo caught a fly! A fed spider rolls out of the first flip against him.'}</p>}
          <div className="mb-row">{!box.fed && save.flies > 0 && <button onClick={feed}><Key>F</Key> Feed him a fly{save.flies > 1 && ` (${save.flies} in the jar)`}</button>}<button onClick={() => openName('tray')}>Rename</button></div>
          {save.boxes.length > 1 && <div className="mb-row pick"><button onClick={() => pickBox(save.pick - 1)} aria-label="Box to the left"><Key>←</Key></button><span>Pick a matchbox</span><button onClick={() => pickBox(save.pick + 1)} aria-label="Box to the right"><Key>→</Key></button></div>}
          <button className="go" onClick={goLeaf}><Key wide>Space</Key> To the leaf</button>{save.best >= CHAMP && <p className="best">Champion of Chai Chee. Best run: {save.best} in a row</p>}
          <div className="mb-row set"><button onClick={() => toggle('calls')} aria-pressed={save.calls}>Enzo’s calls: {save.calls ? 'on' : 'off'}</button><button onClick={() => toggle('calm')} aria-pressed={save.calm}>Less shaking: {save.calm ? 'on' : 'off'}</button><button onClick={() => setHelp(true)}>How to read a spider</button></div></div>
      </div>}

      {naming && <form className="mb-card low" onSubmit={(e) => { e.preventDefault(); giveName(nameText); }}><h2>{naming === 'new' ? 'What will you call him?' : 'A new name?'}</h2><div className="mb-chips">{NAMES.slice(0, 8).map((n) => <button type="button" key={n} className={nameText === n ? 'on' : ''} onClick={() => setNameText(n)}>{n}</button>)}</div><div className="mb-row"><input value={nameText} maxLength={12} placeholder="or type a name" aria-label="Spider’s name" onChange={(e) => setNameText(e.target.value)} /><button className="go" type="submit">{naming === 'new' ? 'Into the matchbox' : 'Done'}</button></div></form>}

      {result && screen === 'result' && <div className={`mb-card low ${result.won ? 'won' : 'lost'}`}><h2>{result.won ? `${result.name} wins!` : `${RIVALS[result.rival].name} wins this one`}</h2><div className="mb-say"><Portrait who={OWNER[result.rival]} mood={result.won ? 'gasp' : 'happy'} size={78} /><q>{result.line}</q></div>{result.won ? <p>{RIVALS[result.rival].name} ended up {result.how}. {RIVALS[result.rival].she ? 'She' : 'He'}’ll be back tomorrow.</p> : <div className="mb-say tip"><Portrait who="enzo" size={62} /><p>{result.tip}</p></div>}{result.joined && <p className="join">{result.joined === 'hasty' ? 'Raja’s cousin joins your matchboxes!' : 'Three trained spiders beaten! Ah Boon trades you Batu, the stubborn one.'}</p>}{!result.story && !result.joined && (result.won || result.streak > 0 || result.best >= CHAMP) && <p className={result.streak === CHAMP && result.won ? 'join' : ''}>{result.best >= CHAMP ? (result.won && result.streak === CHAMP ? `${result.name} is the champion spider of Chai Chee!` : result.won ? `${result.streak} in a row. Best: ${result.best}.` : `Best run: ${result.best} in a row.`) : `${result.streak} of ${CHAMP} wins for champion.${result.won ? '' : ' You keep them.'}`}</p>}<button className="go" onClick={afterResult}><Key wide>Space</Key> {result.won ? 'Back to the boxes' : 'Try again'}</button></div>}

      {(help || paused) && <div className="mb-shade"><div className="mb-card mid"><h2>{paused ? 'Paused' : 'How to read a spider'}</h2><table><tbody><tr><th>Down low, tail wagging</th><td>About to jump and flip you. <b>Tap</b> to poke, and he flips instead.</td></tr><tr><th>Down low, tail still</th><td>A fake. He’s ready for your poke, so <b>wait</b>. His legs go up, or the tail starts to wag.</td></tr><tr><th>Up tall, front legs high</th><td>Pokes bounce off. <b>Hold</b> till gold, let go, and jump on top.</td></tr><tr><th>Leaning back, one leg drawn</th><td>A poke. <b>Stand still</b> and your own legs block it. Then poke him while he’s dizzy.</td></tr><tr><th>Reeling, stars round the head</th><td>Dizzy. Anything works. Go!</td></tr><tr><th>On his back</th><td>Get close and <b>tap</b> to push him. Off the edge is one more stick, then you both start from the middle. An orange ring and he’s about to get up.</td></tr></tbody></table><p>Leave any of these alone and he comes for you. A big jump flies over a low spider. Too many pokes at nothing tire yours out. On your own back, tap quickly to get up.</p><div className="mb-row"><button className="go" onClick={() => { setHelp(false); setPaused(false); }}>{paused ? 'Carry on' : 'Got it'}</button>{paused && <button onClick={() => { setPaused(false); if (screen === 'catch') goCatch(); else { sound.current?.hushPurr(); startBout(); } }}>Start this over</button>}{paused && screen === 'bout' && <button onClick={() => { setPaused(false); sound.current?.hushPurr(); goTray(); }}>Back to the boxes</button>}</div></div></div>}
    </main>
  );
}
