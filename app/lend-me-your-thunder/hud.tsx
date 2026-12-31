// Lend Me Your Thunder: what stands on the screen during play, and what is said, once each and one at a time.
import { useState, type CSSProperties } from 'react';
import { ISLES, beatOf, gripOf, mothy, promised, roomOf, slid, stepOf, stepsOf, tips, type Game } from '@/lib/thunder-game';
export interface Hud {
  hp: number;
  max: number;
  name: string;
  /** one pip for every crowd, or every wound; a gap between two masts */ pips: string;
  cue: string;
  key: string;
  hot: boolean;
  /** Dora says what blue is */ blue: boolean;
  /** nothing at all: the sky is being looked at */ bare: boolean;
}
export type Did = Record<string, number>;
/** the next thing to do, and only until it has been done */
export function cueOf(g: Game, D: Did, calm: boolean): [key: string, say: string, hot?: boolean] | null {
  const p = g.p,
    d = (k: string) => D[k] ?? 0;
  if (g.state === 'day') return g.near === 'stall' ? ['Space', 'the stall'] : g.near === 'boat' ? ['Space', g.isle > 3 ? 'home' : 'sail on'] : g.near ? ['Space', 'talk'] : d('walked') > 2 ? null : ['Arrows', 'walk to the stall, or to the boat'];
  // the picture is still flying in
  if (g.state !== 'play' || g.time < 0.8) return null;
  if (d('stuck') && !p.hold) return ['Let go of Space', 'then hold it again', true];
  if (g.sail) {
    const A = g.sail.ask;
    if (A && A.t > 0 && d(`ask-${A.kind}`) < (A.kind === 'lamps' ? 6 : 2)) {
      if (A.kind === 'save') return ['Arrows', 'to the rail: somebody sits on that roof', true];
      if (A.kind === 'hush') return p.hold ? ['Let go of Space', 'it hears the bolt', true] : ['Arrows', 'keep out of its look, and leave the bolt alone', true];
      return p.lit ? ['Arrows', 'into the rings: light the lanterns again', true] : ['Hold Space', 'the lanterns are out: catch a bolt for them', true];
    }
    if (g.marks.some((m) => m.kind === 'surge') && d('toll') < 3) return ['Arrows', 'the bell calls a wave over the rail: to the other side', true];
    if (mothy(g)) return d('rail') > 1 ? null : p.lit && g.hit ? ['Let go!', '', true] : ['', 'They swim after your light: run along the rail, past the arches'];
    // each night has one thing of its own, said until it has been done twice
    if (d(`sea-${g.sail.sea}`) > 1) return null;
    if (g.sail.sea === 'spouts') {
      const circle = g.marks.some((m) => m.kind === 'bolt'),
        S = g.goal?.steps ?? [],
        n = g.path.lit ? promised(g) : 0;
      // as long as another one can come, and there is time for it, nobody is told to let go
      if (p.lit && g.hit) return n >= (S[S.length - 1] ?? 0) || p.held > gripOf(g) - 0.6 ? ['Let go!', '', true] : ['', 'Enough! One more circle?', true];
      if (circle) return p.lit ? ['Arrows', 'into the bright circle: its bolt adds 8', true] : ['Hold Space', 'and run into the bright circle', true];
      return p.lit ? null : ['Hold Space', 'call the bolt'];
    }
    if (p.lit && g.hit) return ['Let go!', '', true];
    if (g.sail.sea === 'swell') return ['', 'The bolt only jumps to those the wave lifts up. Light the buoy'];
    if (g.sail.sea === 'town') return ['', 'The mast of the boat closes the gap between the roofs'];
    return ['', 'Every arch the chain touches counts. It trembles before it goes'];
  }
  // pink under her while she holds a bolt: nobody guesses that the bolt stays with her
  if (g.stage && p.lit && d('keep') < 1 && g.marks.some((m) => m.kind !== 'bolt' && m.kind !== 'gaze' && m.kind !== 'surge' && Math.hypot(m.x - p.x, m.z - p.z) < m.r)) return ['Shift', 'dash, the bolt stays', true];
  if (g.glass) return ['Arrows', 'over the glass, before it breaks', true];
  if (!g.fight && g.masts[g.room].lit && g.room < 2) return d('room') < 2 ? ['↑', 'over the stones'] : null;
  const job = g.fight ? 'beast' : roomOf(g).job;
  if (g.kit.powers.includes('ride') && g.glow && !g.p.hold && d('ride') < 2) return ['Shift', 'ride along the bright road', true];
  if (!g.goal) return null;
  if (p.lit && p.wet) return ['', 'Out of the water!', true];
  if (g.stage === 0 && d('hit') < 2) {
    if (!p.hold) return d('hit') ? ['Hold Space', 'once more'] : ['Hold Space', 'call the bolt'];
    if (g.hit) return ['Let go!', '', true];
    const n = g.path.lit ? g.path.links[g.path.lit - 1].sum : 0;
    return n >= g.goal.need ? ['Arrows', 'the chain must touch the mast'] : ['', 'Keep holding'];
  }
  if (g.stage === 0 && !g.room) return p.hold && g.hit ? ['Let go!', '', true] : p.lit && p.lit < 3 ? ['Hold on', 'the bolt learns to jump the gap'] : p.lit ? null : ['Arrows', 'the chain begins at the marked one: start at the end of the line'];
  if (g.stage === 0 && calm && d('dash') < 1 && g.marks.length) return ['Shift', 'dash out of the pink', true];
  // a power that is new is pointed at the first time it is at work
  // the two islands where she makes the line herself
  if (mothy(g) && !p.lit && d('moth') > 0 && beatOf(g).leg === 'other') return ['', 'The other leg now'];
  if (mothy(g) && !p.lit && d('moth') > 0 && beatOf(g).leg === 'guard') return ['', 'Two big ones stand guard. Each counts for three'];
  if (mothy(g) && d('moth') < 2) return !p.lit ? ['Hold Space', 'and run: they come after your light'] : g.hit ? ['Let go!', '', true] : g.path.lit < g.goal.need ? ['Arrows', 'keep running, past ' + (job === 'thief' ? 'the thief' : !g.fight ? 'the mast' : g.isle > 3 ? 'a leg' : 'the head')] : ['Arrows', job === 'thief' ? 'past the thief' : !g.fight ? 'run past the mast' : g.isle > 3 ? 'run past a leg' : 'run past the head'];
  // first that they slide, and only when they have: that they stay
  if (tips(g) && d('slid') < 1) return p.hold ? ['Let go of Space', 'and walk to one side: they slide', true] : ['Arrows', 'walk to one side: they slide'];
  if (tips(g) && d('tilt') < 3) return p.lit ? (g.hit ? ['Let go!', '', true] : ['Arrows', 'to the end of the row']) : slid(g) < 0.8 ? ['Arrows', 'walk to one side: they slide'] : ['Hold Space', 'the stone keeps still'];
  if (g.giants.length) return p.hold && g.hit ? ['Let go!', '', true] : ['', 'Each of the four counts for ten'];
  if (g.L.id === 'storm' && g.fight && d('take') < 1 && g.marks.some((m) => m.kind === 'bolt')) return ['Hold Space', 'in the bright circle: catch its bolt', true];
  if (g.kit.powers.includes('fork') && d('leap') < 2 && beatOf(g).shape === 'two') return ['', 'Leap: take one whole line, and the bolt leaps to the next'];
  if (g.kit.powers.includes('anchor') && g.rod && d('anchor') < 2) return ['', 'Anchor: a chain through the rod you left gets 3 more'];
  if (job === 'thief' && d('thief-miss') > 1 && d('job-thief') < 1) return ['', 'It runs from you: drive it into the line'];
  if (job === 'thief' && d('job-thief') < 1) return ['', 'The chain must touch the thief'];
  if (d('hit') > 1 && d('twice') < 1 && g.goal.steps.length > 1 && g.stage < 2) return ['', `${g.goal.need} is enough. ${g.goal.steps[1]} counts twice`];
  if (d('twice') && d('thrice') < 1 && g.goal.steps.length > 2) return ['', `Hold on longer: ${g.goal.steps[2]} counts three times`];
  if (job === 'pair' && d('job-pair') < 1) return ['', 'One chain, both masts'];
  if (job === 'glass' && d('job-glass') < 1) return ['', 'Lead the chain to the lamp in the water'];
  if (job === 'escort' && d('job-escort') < 2) return ['', 'A chain past your friend clears the way'];
  if (job === 'duel' && d('job-duel') < 1) return ['', 'A rival. Touch it with the chain'];
  if (job === 'duel' && g.cub?.st === 'aim' && d('snatch') < 1) return ['', 'It aims at you. Throw first, through its line', true];
  if (g.kit.powers.includes('home') && d('home') < 1 && !p.hold && g.time < 9) return ['', 'Homecoming: end a chain beside you, and the bolt comes back'];
  if (g.fight && g.isle === 0 && d('wound') < 1) return p.hold && g.hit ? ['Let go!', '', true] : ['', 'The chain must touch a hoof'];
  if (g.isle === 1 && !g.fight && d('punt') < 1 && g.foes.some((f) => f.kind === 'dud')) return ['Shift', 'dash into the pale sleeper. It eats bolts'];
  if (g.L.id === 'bell' && g.fight && g.b.turned && d('crown') < 1) return ['', 'The chain must touch the crown she stands on'];
  if (g.L.id === 'bell' && g.fight && d('string') < 1) return ['', 'Up a white string: the chain must touch its end'];
  if (g.L.id === 'heron' && g.fight && d('heron') < 1) return ['', 'The chain must touch its leg, or its water'];
  if (g.isle === 3 && !g.fight && d('catch3') < 2) return ['', 'The bolt lights the holes. Remember them'];
  if (g.L.id === 'eel' && g.fight && d('eel') < 1) return ['', 'The chain must touch the head'];
  if (g.L.id === 'storm' && g.fight && d('take') < 1 && g.marks.some((m) => m.kind === 'bolt')) return ['Hold Space', 'in the bright circle: catch its bolt', true];
  return null;
}
export function pipsOf(g: Game) {
  if (g.state === 'day') return '';
  if (g.sail) return roomOf(g).beats.map((_, i) => (i < g.beat ? 'x' : 'o')).join('');
  if (g.fight) return g.L.fight.beats.map((_, i) => (i < g.b.i ? 'x' : 'o')).join('');
  return g.L.rooms.map((r, i) => Array.from({ length: stepsOf(r) }, (_, k) => (i < g.room || g.masts[i].lit || (i === g.room && k < stepOf(g)) ? 'x' : 'o')).join('')).join(' ');
}
export function Play({ h, coins, word }: { h: Hud; coins: number; word: { id: number; text: string } | null }) {
  // what counts twice fills two at once: they light up one after the other
  const [was, setWas] = useState(h.pips),
    [now, setNow] = useState(h.pips);
  if (now !== h.pips) {
    setWas(now.length === h.pips.length ? now : h.pips);
    setNow(h.pips);
  }
  let fresh = 0;
  if (h.bare) return null;
  return (
    <div className={`ty-hud${h.pips ? '' : ' day'}`}>
      <div className="ty-hearts" aria-label={`${h.hp} hearts`}>
        {Array.from({ length: h.max }, (_, i) => (
          <i key={i} className={i < h.hp ? 'on' : ''} />
        ))}
      </div>
      <div className="ty-name">
        <b>{h.name}</b>
        <span className="ty-pips" aria-hidden>
          {[...h.pips].map((c, i) => (
            <i key={i} className={c === 'x' ? 'on' : c === ' ' ? 'gap' : ''} style={c === 'x' && was[i] === 'o' ? ({ '--k': fresh++ } as CSSProperties) : undefined} />
          ))}
        </span>
      </div>
      <div className="ty-coins">
        <i />
        {coins}
      </div>
      {word && (
        <div key={word.id} className="ty-word">
          {word.text}
        </div>
      )}
      {(h.key || h.cue) && (
        <div className={`ty-cue${h.hot ? ' hot' : ''}`} key={h.key + h.cue}>
          {h.key && <kbd>{h.key}</kbd>}
          {h.cue && <span>{h.cue}</span>}
        </div>
      )}
    </div>
  );
}
export { ISLES };
