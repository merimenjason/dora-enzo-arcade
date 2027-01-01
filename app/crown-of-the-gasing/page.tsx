'use client';
/* oxlint-disable next/no-img-element -- preloaded full-bleed game artwork */
import { useEffect, useRef, useState } from 'react';
import { Room, type View } from './room';
import { Header, Title, Tournament, Settings, Book, School } from './Menu';
import { Brief, Duel, Replay, Results } from './Match';
import Forge from './Forge';
import Career from './Career';
import './gasing.css';

function Screens({ r, s }: View) {
  if (r.watching) return <Replay r={r} s={s} />;
  if (s.phase === 'career')
    return (
      <Career
        career={r.career}
        loadout={s.save.loadout}
        shards={s.save.shards}
        onBack={r.title}
        onChange={r.changeCareer}
        onFight={r.fight}
        onForge={() => r.openForge('career')}
      />
    );
  if (s.phase === 'intro')
    return (
      <>
        <Header r={r} s={s} />
        <Brief s={s} r={r} />
        {r.settings && <Settings s={s} r={r} />}
      </>
    );
  if (s.phase === 'launch' || s.phase === 'duel') return <Duel r={r} s={s} />;
  if (r.finishUntil) {
    const winner = s.phase !== 'defeat' ? 'Dora' : s.mode === 'versus' ? 'Enzo' : s.arena.bossName;
    return (
      <button className="cg-finish" onClick={r.showScore}>
        <small>{s.koMethod === 'ringout' ? 'Ring out' : s.koMethod === 'spinout' ? 'Spin out' : 'Time'}</small>
        <b>{winner} wins</b>
        <span>Show results ›</span>
      </button>
    );
  }
  if (s.phase === 'victory' || s.phase === 'defeat' || s.phase === 'blessing') return <Results r={r} s={s} />;
  return (
    <>
      <Header r={r} s={s} />
      {s.phase === 'title' ? (
        <Title r={r} s={s} />
      ) : s.phase === 'forge' ? (
        <Forge r={r} s={s} />
      ) : s.phase === 'codex' ? (
        <Book r={r} s={s} />
      ) : s.phase === 'school' ? (
        <School r={r} s={s} />
      ) : (
        <Tournament r={r} s={s} />
      )}
      {r.settings && <Settings s={s} r={r} />}
    </>
  );
}
export default function GasingPage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, set] = useState<View | null>(null);
  const point = useRef({ id: -1, x: 0, y: 0 });
  useEffect(() => {
    const r = new Room(canvas.current!, () => set({ r, s: { ...r.s } }));
    r.sync();
    return () => r.dispose();
  }, []);
  const phase = view?.s.phase ?? 'title',
    r = view?.r;
  const painted = ['title', 'map', 'codex', 'school', 'versus-setup'].includes(phase);
  return (
    <main
      className="gasing-root"
      data-ready={!!view}
      data-scene={phase}
      data-still={r?.reduced}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest('button')) r?.audio.playUiClick(510);
      }}
    >
      <canvas
        ref={canvas}
        className="gasing-canvas"
        aria-label="Spinning top arena"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!r || r.watching || r.s.paused) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          point.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (phase === 'launch') r.press('Space');
          if (phase === 'duel' && e.pointerType === 'mouse') {
            const key = e.button === 2 ? 'KeyE' : 'Space';
            r.press(key);
            r.release(key);
          }
        }}
        onPointerMove={(e) => {
          const p = point.current;
          if (!r || p.id !== e.pointerId) return;
          if (phase === 'forge') {
            r.scene?.spinForgePreview((e.clientX - p.x) * 0.014);
            p.x = e.clientX;
          } else if (phase === 'duel' || phase === 'launch') {
            const x = e.clientX - p.x,
              z = e.clientY - p.y,
              n = Math.max(46, Math.hypot(x, z));
            r.steer(x / n, z / n);
          }
        }}
        onLostPointerCapture={(e) => {
          if (!r || point.current.id !== e.pointerId) return;
          point.current.id = -1;
          r.steer(0, 0);
          if (phase === 'launch') r.release('Space');
        }}
      />
      {painted && (
        <div className="cg-art">
          <img src="/art/gasing/title.webp" alt="" fetchPriority="high" />
        </div>
      )}
      {view ? <Screens {...view} /> : <div className="cg-loading">Crown of the Gasing</div>}
      {r?.unsaved && (
        <div role="alert" className="cg-error">
          Storage unavailable · Progress is temporary
        </div>
      )}
      {r && !r.scene && (
        <div role="alert" className="cg-error">
          Enable WebGL 2 and reload to play.
        </div>
      )}
    </main>
  );
}
