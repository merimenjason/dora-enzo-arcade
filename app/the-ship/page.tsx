'use client';
// The Ship: Marina Bay Sands — the page. Keys and gamepad, the fixed-step loop, the overlays (title, pause, map,
// settings, controls, the end), the dialogue box, saving and sound. Rules in lib/the-ship-game.ts, drawing in
// lib/the-ship-scene.ts. Test hooks: window.__ship() reads a snapshot, window.__shipG is the running game.
import { useEffect, useRef, useState } from 'react';
import { DT, SAVE_KEY, Ship, type Inp, type SaveData, type Settings } from '@/lib/the-ship-game';
import { AREA, ROOM, type Who } from '@/lib/the-ship-world';
import { loadAll, portrait, render } from '@/lib/the-ship-scene';
import { ShipSound } from './sound';
import './the-ship.css';

const SET_KEY = 'the-ship-settings-v1';
type Over = 'title' | 'pause' | 'settings' | 'controls' | 'map' | 'end' | null;
type TalkView = { who: Who; text: string; n: number; of: number; top: boolean } | null;
declare global { interface Window { __ship?: () => unknown; __shipG?: Ship } }

const SAVE_ON = new Set(['save', 'pickup', 'open', 'bossdown', 'done']);
const NAME: Record<Who, string> = { dora: 'Dora', enzo: 'Enzo', both: 'Dora and Enzo' };

const readSave = (): SaveData | null => { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch { return null; } };
const readSettings = (): Settings | null => { try { const s = localStorage.getItem(SET_KEY); return s ? JSON.parse(s) : null; } catch { return null; } };

function Portrait({ who }: { who: 'dora' | 'enzo' }) {
  const [bad, setBad] = useState(false);
  return <img src={portrait(who)} alt={NAME[who]} className={bad ? 'sh-miss' : ''} onError={() => setBad(true)} />;
}

export default function TheShipPage() {
  const gRef = useRef<Ship | null>(null), cvRef = useRef<HTMLCanvasElement>(null), stageRef = useRef<HTMLDivElement>(null), boxRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<ShipSound | null>(null);
  const [over, setOverS] = useState<Over>('title'), overRef = useRef<Over>('title');
  const backRef = useRef<Over>('title');
  const [talk, setTalk] = useState<TalkView>(null);
  const [ready, setReady] = useState(false), [hasSave, setHasSave] = useState(false), [, bump] = useState(0);
  const setOver = (o: Over) => { overRef.current = o; setOverS(o); };
  const g = () => gRef.current!;
  const focusStage = () => stageRef.current?.focus({ preventScroll: true });

  const save = () => { const G = gRef.current; if (!G || G.title) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.toSave())); setHasSave(true); } catch { /* ignore */ } };
  const saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(g().settings)); } catch { /* ignore */ } };

  const newGame = () => { soundRef.current?.audioOn(); g().newGame(); setOver(null); focusStage(); };
  const cont = () => {
    soundRef.current?.audioOn();
    const s = readSave(); if (!s) return;
    const keep = readSettings();
    if (g().fromSave(s)) { if (keep) g().settings = { ...keep }; setOver(null); focusStage(); }
  };
  const openSettings = () => { backRef.current = overRef.current; setOver('settings'); };
  const openControls = () => { backRef.current = overRef.current; setOver('controls'); };
  const back = () => setOver(backRef.current);
  const pause = () => { const G = gRef.current; if (!G || G.title || overRef.current) return; setOver('pause'); };
  const resume = () => { setOver(null); focusStage(); };
  const restartBell = () => { g().respawn(); setOver(null); focusStage(); };
  const quit = () => { save(); g().title = true; setTalk(null); setOver('title'); };
  const keepExploring = () => { g().keepExploring(); save(); setOver(null); focusStage(); };
  const toTitle = () => { save(); g().title = true; setTalk(null); setOver('title'); };

  useEffect(() => {
    const G = new Ship(7); gRef.current = G;
    const st = readSettings(); if (st) G.settings = { ...G.settings, ...st };
    setHasSave(!!readSave());
    soundRef.current = new ShipSound(() => G.settings.sound);
    window.__ship = () => G.snapshot();
    window.__shipG = G;
    const cx = cvRef.current!.getContext('2d')!;

    /* input: held keys plus edge latches that last until the next step */
    const held = new Set<string>();
    const latch = { jump: false, act: false, swap: false };
    const L = ['ArrowLeft', 'KeyA'], R = ['ArrowRight', 'KeyD'], U = ['ArrowUp', 'KeyW'], D = ['ArrowDown', 'KeyS'];
    const any = (ks: string[]) => ks.some((k) => held.has(k));
    const GAME = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyX', 'KeyJ']);
    const press = (code: string, repeat = false) => {
      held.add(code);
      if (repeat) return;
      if (code === 'Space') latch.jump = true;
      if (code === 'KeyX' || code === 'KeyJ') latch.act = true;
      if (code === 'Tab') latch.swap = true;
    };
    const playing = () => !overRef.current && !G.title;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (overRef.current === 'pause') resume(); else if (overRef.current === 'settings' || overRef.current === 'controls' || overRef.current === 'map') back(); else pause();
        return;
      }
      if (!playing()) return;
      if (GAME.has(e.code)) e.preventDefault();
      soundRef.current?.audioOn();
      press(e.code, e.repeat);
    };
    const up = (e: KeyboardEvent) => { if (playing() && GAME.has(e.code)) e.preventDefault(); held.delete(e.code); };
    const blur = () => held.clear();
    const vis = () => { if (document.hidden) pause(); };

    /* the gamepad: A jumps, X or B acts, Y swaps, Start pauses; on an overlay the stick moves between buttons */
    let padHeld = new Set<string>();
    const padCodes = (p: Gamepad) => {
      const b = (i: number) => !!p.buttons[i]?.pressed, x = p.axes[0] || 0, y = p.axes[1] || 0, out: string[] = [];
      if (b(14) || x < -0.4) out.push('ArrowLeft'); else if (b(15) || x > 0.4) out.push('ArrowRight');
      if (b(12) || y < -0.4) out.push('ArrowUp'); else if (b(13) || y > 0.4) out.push('ArrowDown');
      if (b(0)) out.push('Space'); if (b(2) || b(1)) out.push('KeyX'); if (b(3)) out.push('Tab'); if (b(9)) out.push('Escape');
      return out;
    };
    const onBox = (code: string) => {
      const box = boxRef.current; if (!box) return;
      const bs = [...box.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]; if (!bs.length) return;
      const at = bs.indexOf(document.activeElement as HTMLButtonElement);
      if (code === 'Space') { (at < 0 ? bs[0] : bs[at]).click(); return; }
      const step = code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : code === 'ArrowDown' || code === 'ArrowRight' ? 1 : 0; if (!step) return;
      bs[at < 0 ? 0 : (at + step + bs.length) % bs.length].focus({ preventScroll: true });
    };
    const pollPad = () => {
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      const now = new Set<string>();
      for (const p of pads) if (p && p.connected) for (const c of padCodes(p)) now.add(c);
      for (const c of now) if (!padHeld.has(c)) {
        soundRef.current?.audioOn();
        if (c === 'Escape') { if (overRef.current === 'pause') resume(); else pause(); }
        else if (overRef.current || G.title) onBox(c);
        else press(c);
      }
      for (const c of padHeld) if (!now.has(c)) held.delete(c);
      padHeld = now;
    };

    /* the loop: fixed 1/60 s steps with an accumulator */
    let last = performance.now(), acc = 0, raf = 0, alive = true, drew = false, loaded = false, talkSig = '';
    let wasPeel = false;
    const frame = (now: number) => {
      if (!alive) return;
      pollPad();
      acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
      let dirty = false;
      if (!overRef.current && !G.title) {
        while (acc >= DT) {
          acc -= DT;
          const inp: Inp = { l: any(L), r: any(R), u: any(U), d: any(D), jump: held.has('Space'), jumpP: latch.jump, act: latch.act, swap: latch.swap };
          latch.jump = latch.act = latch.swap = false;
          G.step(inp);
          for (const e of G.events) { soundRef.current?.play(e); if (SAVE_ON.has(e)) dirty = true; }
          if (wasPeel && !G.peel) dirty = true;
          wasPeel = !!G.peel;
          if (overRef.current) break;
        }
      } else acc = 0;
      if (dirty) save();
      if (G.done && !G.landed && !overRef.current && !G.talk && !G.cut) setOver('end');
      // the dialogue box
      const t = G.talk, top = G.b.y > 420, sig = t && !G.title ? `${t.key}:${t.i}:${top}` : '';
      if (sig !== talkSig) { talkSig = sig; setTalk(t && sig ? { who: t.lines[t.i][0], text: t.lines[t.i][1], n: t.i + 1, of: t.lines.length, top } : null); }
      render(cx, G);
      if (!drew) { drew = true; if (loaded) setReady(true); }
      raf = requestAnimationFrame(frame);
    };
    loadAll().then(() => { loaded = true; if (drew) setReady(true); });
    raf = requestAnimationFrame(frame);
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur); document.addEventListener('visibilitychange', vis);
    const onUnload = () => save();
    addEventListener('pagehide', onUnload);
    bump((v) => v + 1);
    return () => {
      alive = false; cancelAnimationFrame(raf);
      removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); removeEventListener('pagehide', onUnload);
      document.removeEventListener('visibilitychange', vis);
      soundRef.current?.dispose(); delete window.__ship; delete window.__shipG;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* the first button of every new overlay takes the focus */
  useEffect(() => { if (!over) return; boxRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }); }, [over, ready]);

  const G = gRef.current;
  const mapView = () => {
    if (!G) return null;
    const regions: Record<string, { id: string; x: number; y: number; ship: boolean }[]> = {};
    for (const id of Object.keys(G.seen)) {
      if (id.includes(':') || !ROOM[id]) continue;
      const [rg, x, y] = G.posOf(id);
      (regions[rg] ??= []).push({ id, x, y, ship: G.stateOf(id) === 'ship' });
    }
    const CW = 42, CH = 24;
    return <div className="sh-map">
      {Object.entries(regions).map(([rg, cells]) => {
        const x0 = Math.min(...cells.map((c) => c.x)), y0 = Math.min(...cells.map((c) => c.y));
        const w = (Math.max(...cells.map((c) => c.x)) - x0 + 1) * CW + 16, h = (Math.max(...cells.map((c) => c.y)) - y0 + 1) * CH + 16;
        return <div key={rg}>
          <h3>{rg === 'air' ? 'In the air' : 'Marina Bay Sands'}</h3>
          <div className="sh-grid" style={{ width: w, height: h, maxWidth: '100%' }}>
            {cells.map((c) => <div key={c.id} title={ROOM[c.id].name} data-room={c.id} className={`sh-cell${c.ship ? ' sh-ship' : ''}${c.id === G.room ? ' sh-here' : ''}`}
              style={{ left: 8 + (c.x - x0) * CW, top: 8 + (c.y - y0) * CH, width: CW - 4, height: CH - 4 }} />)}
          </div>
        </div>;
      })}
      <div className="sh-key"><span><i style={{ background: '#ffcf5a' }} />You are here</span><span><i style={{ background: '#3d5a8c' }} />Hotel</span><span><i style={{ background: '#8a3a25' }} />Ship</span></div>
    </div>;
  };

  const box = () => {
    if (!over || !G) return null;
    if (over === 'title') return <div className="box" ref={boxRef} data-over="title">
      <h2>The Ship: Marina Bay Sands</h2>
      <p>Closing time at the Shoppes. Under the polished stone there is red steel, and it is waking up. Peel the hotel back, tower by tower, and bring her home.</p>
      <div className="sh-btns">
        <button type="button" id="bNew" className="sh-go" onClick={newGame}>New game</button>
        {hasSave && <button type="button" id="bCont" onClick={cont}>Continue</button>}
        <button type="button" id="bSet" onClick={openSettings}>Settings</button>
        <button type="button" id="bCtl" onClick={openControls}>Controls</button>
      </div>
    </div>;
    if (over === 'pause') return <div className="box" ref={boxRef} data-over="pause">
      <h2>Paused</h2>
      <p>{AREA[G.def.area].name} · {G.def.name}</p>
      <p className="sh-soft">{G.goal().text}</p>
      <div className="sh-btns">
        <button type="button" id="bResume" className="sh-go" onClick={resume}>Resume</button>
        <button type="button" id="bMap" onClick={() => { backRef.current = 'pause'; setOver('map'); }}>Map</button>
        <button type="button" id="bSet" onClick={openSettings}>Settings</button>
        <button type="button" id="bCtl" onClick={openControls}>Controls</button>
        <button type="button" id="bBell" onClick={restartBell}>Restart from bell</button>
        <button type="button" id="bQuit" onClick={quit}>Quit to title</button>
      </div>
    </div>;
    if (over === 'map') return <div className="box" ref={boxRef} data-over="map">
      <h2>Map</h2>
      <p className="sh-soft">Every room you have been in. Next: {G.goal().text}</p>
      {mapView()}
      <div className="sh-btns"><button type="button" id="bBack" className="sh-go" onClick={back}>Back</button></div>
    </div>;
    if (over === 'settings') return <div className="box" ref={boxRef} data-over="settings">
      <h2>Settings</h2>
      <div className="sh-btns">
        <button type="button" id="bAssist" aria-pressed={G.settings.assist} onClick={() => { G.settings.assist = !G.settings.assist; G.hp = Math.min(G.hp, G.maxHp); saveSettings(); bump((v) => v + 1); }}>Assist: {G.settings.assist ? 'on' : 'off'}</button>
        <p className="sh-soft">Assist gives more hearts, slower enemies and bosses, and no heart lost for a fall.</p>
        <button type="button" id="bSound" aria-pressed={G.settings.sound} onClick={() => { G.settings.sound = !G.settings.sound; saveSettings(); if (G.settings.sound) soundRef.current?.audioOn(); bump((v) => v + 1); }}>Sound: {G.settings.sound ? 'on' : 'off'}</button>
        <button type="button" id="bBack" className="sh-go" onClick={back}>Back</button>
      </div>
    </div>;
    if (over === 'controls') return <div className="box" ref={boxRef} data-over="controls">
      <h2>Controls</h2>
      <dl>
        <dt>Arrows / WASD</dt><dd>Walk, climb ladders, swim</dd>
        <dt>Space</dt><dd>Jump (hold for higher); Down + Space drops through a thin ledge</dd>
        <dt>X or J</dt><dd>Dora swings her suitcase; Enzo works valves, hatches and breakers; ride, fire the line</dd>
        <dt>Tab</dt><dd>Swap who leads</dd>
        <dt>Esc</dt><dd>Pause, map and settings</dd>
        <dt>Gamepad</dt><dd>A jump, X or B act, Y swap, Start pause</dd>
      </dl>
      <div className="sh-btns"><button type="button" id="bBack" className="sh-go" onClick={back}>Back</button></div>
    </div>;
    if (over === 'end') return <div className="box" ref={boxRef} data-over="end">
      <h2>Home again</h2>
      <p>The ship is back on her three towers, with a crew of two. Time aboard: {Math.floor(G.time / 60)} min.</p>
      <div className="sh-btns">
        <button type="button" id="bKeep" className="sh-go" onClick={keepExploring}>Keep exploring</button>
        <button type="button" id="bTitle" onClick={toTitle}>Title</button>
      </div>
    </div>;
    return null;
  };

  return <main className="sh-root" data-ready={ready ? 'true' : 'false'}>
    <div className="sh-wrap">
      <header>
        <a href="/">← Arcade</a>
        <h1>The Ship: Marina Bay Sands</h1>
        <p>Best with a keyboard.</p>
      </header>
      <div className="sh-stage" ref={stageRef} tabIndex={0} aria-label="The Ship game">
        <canvas ref={cvRef} width={1280} height={720} />
        {talk && !over && <div className={`box sh-talk${talk.top ? ' sh-top' : ''}`} data-over="talk">
          <div className="sh-pics">{talk.who === 'both' ? <><Portrait key="d" who="dora" /><Portrait key="e" who="enzo" /></> : <Portrait key={talk.who} who={talk.who} />}</div>
          <div>
            <p className="sh-who">{NAME[talk.who]}</p>
            <p className="sh-line">{talk.text}</p>
            <p className="sh-next">Space / X: next ({talk.n}/{talk.of})</p>
          </div>
        </div>}
        {over && <div className="sh-over">{box()}</div>}
      </div>
      <p className="sh-help"><b>Arrows/WASD</b> move · <b>Space</b> jump · <b>X</b> act · <b>Tab</b> swap Dora and Enzo · <b>Esc</b> pause</p>
    </div>
  </main>;
}
