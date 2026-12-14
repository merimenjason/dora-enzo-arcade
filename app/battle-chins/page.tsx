'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ALLIES, ALLY_BY_ID, BASE_UPGRADE_COST, BASE_UPGRADES, CHAPTERS, ENEMIES, EVOLVE_LV,
  STAGES, UNIT_MAX_LV, UNIT_UPGRADE_COST, type AllyId, type TreasureTier,
} from '@/lib/battle-chins-data';
import {
  allyUnlocked, baseStats, createBattleChins, parseSave, SAVE_KEY, stageUnlocked,
  treasureBonuses, unitStats, type BattleChins,
} from '@/lib/battle-chins-game';
import { ALLY_PORTRAIT, loadAllArt, renderBattle } from '@/lib/battle-chins-scene';
import { BattleChinsSound } from './sound';
import './battle-chins.css';

type ViewTab = 'map' | 'shop' | 'almanac';
type ResultInfo = {
  won: boolean;
  stageIdx: number;
  pellets: number;
  firstClear: boolean;
  treasure: TreasureTier;
  newTreasure: boolean;
  unlockedUnit: AllyId | null;
};

declare global {
  interface Window { __bc?: () => unknown }
}

const TREASURE_ICON = ['', '🥉 Inferior', '🥈 Normal', '🥇 Superior'] as const;

export default function BattleChinsPage() {
  const gRef = useRef<BattleChins | null>(null);
  const soundRef = useRef<BattleChinsSound | null>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);

  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<ViewTab>('map');
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [resetArm, setResetArm] = useState(false);
  const [, bump] = useState(0);
  const redraw = () => bump((v) => v + 1);

  const saveNow = (g: BattleChins) => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(g.P)); } catch { /* ignore */ }
  };

  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* ignore */ }
    const g = createBattleChins({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, save: parseSave(raw) });
    gRef.current = g;
    const snd = new BattleChinsSound(() => g.P.sound);
    soundRef.current = snd;
    window.__bc = () => g.snapshot();

    void loadAllArt().then(() => redraw());

    let raf = 0;
    let last = performance.now();
    let hudAcc = 0;
    let alive = true;

    const flush = () => {
      const evs = g.events.splice(0);
      let dirty = false;
      for (const e of evs) {
        if (e.type === 'sfx') snd.play(e.n);
        else if (e.type === 'save') { saveNow(g); dirty = true; }
        else if (e.type === 'hud') dirty = true;
        else if (e.type === 'result') {
          setResult({
            won: e.won, stageIdx: e.stageIdx, pellets: e.pellets, firstClear: e.firstClear,
            treasure: e.treasure, newTreasure: e.newTreasure, unlockedUnit: e.unlockedUnit,
          });
          dirty = true;
        }
      }
      if (dirty) redraw();
    };

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (g.G.mode === 'battle') {
        g.advance(dt);
        flush();
        const cx = cvRef.current?.getContext('2d');
        if (cx) renderBattle(cx, g);
        hudAcc += dt;
        if (hudAcc >= 0.08) { hudAcc = 0; redraw(); }
      } else {
        flush();
      }
      raf = requestAnimationFrame(frame);
    };

    const onKey = (e: KeyboardEvent) => {
      if (g.G.mode !== 'battle') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      snd.wake();
      if (e.key >= '1' && e.key <= '6') { g.spawnAlly(Number(e.key) - 1); flush(); }
      else if (e.code === 'KeyW' && !e.repeat) { g.upgradeWorker(); flush(); }
      else if (e.code === 'Space' && !e.repeat) { e.preventDefault(); g.fireCannon(); flush(); }
      else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && !g.G.over) { g.setPaused(!g.G.paused); flush(); }
      else if (e.code === 'KeyM' && !e.repeat) { g.setSound(!g.P.sound); flush(); }
    };

    window.addEventListener('keydown', onKey);
    setReady(true);
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      snd.dispose();
      delete window.__bc;
    };
  }, []);

  const g = gRef.current;
  const P = g?.P;
  const G = g?.G;

  const launchStage = (idx: number) => {
    if (!g) return;
    soundRef.current?.wake();
    setResult(null);
    g.startStage(idx);
    redraw();
  };

  const backToMap = () => {
    if (!g) return;
    setResult(null);
    g.toMenu();
    setTab('map');
    redraw();
  };

  const clearedCount = P ? STAGES.filter((s) => P.cleared[s.id]).length : 0;
  const treasureTotal = P ? STAGES.reduce((acc, s) => acc + (P.treasures[s.id] || 0), 0) : 0;
  const tb = P ? treasureBonuses(P) : { incomeMult: 1, atkMult: 1, fortMult: 1 };
  const bs = P ? baseStats(P) : null;
  const wi = g ? g.workerInfo() : null;

  return (
    <main className="bc-root" data-ready={ready ? 'true' : 'false'}>
      <div className="bc-wrap">
        <header className="bc-head">
          <div>
            <h1>The Battle Chins</h1>
            <p>March Dora, Enzo &amp; their Toa Payoh buddies across Singapore to topple rival forts.</p>
          </div>
          <div className="bc-head-right">
            {P && <span className="bc-pellets" id="pellets">{P.pellets} Hay Pellets</span>}
            {P && g && (
              <button type="button" className="bc-sm-btn" onClick={() => { g.setSound(!P.sound); redraw(); }}>
                {P.sound ? 'Sound: On' : 'Sound: Off'}
              </button>
            )}
            <a className="bc-home" href="/">‹ Arcade</a>
          </div>
        </header>

        {/* ===================== LIVE BATTLE VIEW ===================== */}
        {g && P && G && G.mode === 'battle' && wi ? (
          <section className="bc-battle-shell">
            <div className="bc-hud">
              <div className="bc-hp-grp">
                <strong style={{ color: 'var(--bc-red)' }}>{G.stage.baseName}</strong>
                <div className="bc-hp-bar">
                  <div className="bc-hp-fill" style={{ width: `${(G.enemyHp / G.enemyMax) * 100}%`, background: 'var(--bc-red)' }} />
                </div>
                <span style={{ fontFamily: 'ui-monospace, monospace' }}>{G.enemyHp}/{G.enemyMax}</span>
              </div>

              <div className="bc-cash" id="cashHud">¢ {Math.floor(G.cash)} / {wi.max}</div>

              <div className="bc-hp-grp">
                <strong style={{ color: 'var(--bc-green)' }}>Block 92 Fort</strong>
                <div className="bc-hp-bar">
                  <div className="bc-hp-fill" style={{ width: `${(G.allyHp / G.allyMax) * 100}%`, background: 'var(--bc-green)' }} />
                </div>
                <span style={{ fontFamily: 'ui-monospace, monospace' }}>{G.allyHp}/{G.allyMax}</span>
              </div>

              <div className="bc-ctrl-btns">
                <button type="button" className="bc-sm-btn" onClick={() => { g.setSpeed(P.speed === 1 ? 2 : 1); redraw(); }}>
                  {P.speed}× Speed
                </button>
                <button type="button" className="bc-sm-btn" onClick={() => { g.setPaused(!G.paused); redraw(); }}>
                  {G.paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" className="bc-sm-btn" onClick={backToMap}>
                  Map
                </button>
              </div>
            </div>

            <div className="bc-stage-wrap">
              <canvas ref={cvRef} width={960} height={380} aria-label="The Battle Chins 2D battlefield" />

              {G.bossToastT > 0 && (
                <div className="bc-boss-toast" role="status">
                  BOSS APPROACHES: {G.bossName.toUpperCase()}!
                </div>
              )}

              {G.paused && !result && (
                <div className="bc-overlay">
                  <div className="bc-modal">
                    <h2>Paused</h2>
                    <p>{G.stage.code} · {G.stage.name}</p>
                    <p>{G.stage.tip}</p>
                    <div className="bc-modal-row">
                      <button type="button" className="bc-buy" onClick={() => { g.setPaused(false); redraw(); }}>Resume</button>
                      <button type="button" className="bc-sm-btn" onClick={() => launchStage(G.stageIdx)}>Restart</button>
                      <button type="button" className="bc-sm-btn" onClick={backToMap}>Back to Map</button>
                    </div>
                  </div>
                </div>
              )}

              {result && (
                <div className="bc-overlay">
                  <div className="bc-modal" id="resultBox">
                    <div style={{ fontSize: 12, fontWeight: 800, color: result.won ? 'var(--bc-green)' : 'var(--bc-red)', letterSpacing: 1 }}>
                      {result.won ? (result.firstClear ? 'FIRST CLEAR!' : 'STAGE CLEAR!') : 'DEFEAT'}
                    </div>
                    <h2>{result.won ? `${G.stage.baseName} Conquered!` : 'Block 92 Fort Fell'}</h2>
                    <p>
                      Earned <strong>+{result.pellets} Hay Pellets</strong>
                      {result.won && result.treasure > 0 ? ` · Treasure: ${TREASURE_ICON[result.treasure]} ${G.stage.treasureName}${result.newTreasure ? ' (NEW!)' : ''}` : ''}
                    </p>
                    {result.unlockedUnit && (
                      <p style={{ color: 'var(--bc-gold)', fontWeight: 800 }}>
                        New Buddy Recruited: {ALLY_BY_ID[result.unlockedUnit].name}!
                      </p>
                    )}
                    {!result.won && <p>{G.stage.tip}</p>}
                    <div className="bc-modal-row">
                      {result.won && result.stageIdx + 1 < STAGES.length && (
                        <button type="button" className="bc-buy" onClick={() => launchStage(result.stageIdx + 1)}>Next Stage</button>
                      )}
                      <button type="button" className="bc-sm-btn" onClick={() => launchStage(result.stageIdx)}>Replay</button>
                      <button type="button" className="bc-sm-btn" onClick={() => { setResult(null); g.toMenu(); setTab('shop'); redraw(); }}>
                        Upgrade Shop
                      </button>
                      <button type="button" className="bc-sm-btn" onClick={backToMap}>Map</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Iconic Battle Cats Bottom Control Deck */}
            <div className="bc-deck">
              <div className="bc-deck-grid">
                <button
                  type="button"
                  id="workerBtn"
                  className="bc-side-btn"
                  disabled={wi.isMax || G.cash < wi.cost || !!G.over || G.paused}
                  onClick={() => { soundRef.current?.wake(); g.upgradeWorker(); redraw(); }}
                >
                  <div className="bc-st-top">
                    <span>Worker Chin</span>
                    <span>{wi.isMax ? 'MAX' : `Lv.${G.workerLv + 1}`}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--bc-soft)' }}>Boost ¢/s &amp; wallet cap</div>
                  <div className="bc-slot-foot">
                    <span>{wi.isMax ? `+${Math.round(wi.rate)}/s` : `¢${wi.cost}`}</span>
                    <kbd>W</kbd>
                  </div>
                </button>

                <div className="bc-slots">
                  {ALLIES.map((a, i) => {
                    const unlocked = allyUnlocked(P, a.id);
                    const st = unitStats(P, a.id);
                    const cd = G.cooldowns[i];
                    const canBuy = unlocked && cd <= 0 && G.cash >= a.cost && !G.over && !G.paused;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        data-slot={a.id}
                        className={`bc-slot${st.evolved ? ' bc-evo' : ''}`}
                        disabled={!canBuy}
                        onClick={() => { soundRef.current?.wake(); g.spawnAlly(i); redraw(); }}
                      >
                        <div className="bc-slot-art">
                          <img src={ALLY_PORTRAIT[a.id]} alt="" />
                        </div>
                        <div className="bc-slot-name">{unlocked ? st.name : 'Locked'}</div>
                        <div className="bc-slot-foot">
                          <span>{unlocked ? `¢${a.cost}` : `Ch.${STAGES[a.unlockStage - 1].code}`}</span>
                          <kbd>{a.key}</kbd>
                        </div>
                        <div className="bc-cd" style={{ transform: `scaleY(${unlocked ? cd / a.cd : 0})` }} />
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  id="cannonBtn"
                  className={`bc-side-btn${G.cannon >= 100 && !G.over && !G.paused ? ' bc-cannon-ready' : ''}`}
                  disabled={G.cannon < 100 || !!G.over || G.paused}
                  onClick={() => { soundRef.current?.wake(); g.fireCannon(); redraw(); }}
                >
                  <div className="bc-st-top">
                    <span>Dust Cannon</span>
                    <kbd style={{ color: 'var(--bc-soft)' }}>Space</kbd>
                  </div>
                  <div className="bc-cannon-bar">
                    <div className="bc-cannon-fill" style={{ width: `${G.cannon}%` }} />
                  </div>
                  <div className="bc-slot-foot">
                    <span>{G.cannon >= 100 ? 'READY!' : `${Math.floor(G.cannon)}%`}</span>
                    <span style={{ fontSize: 11, color: 'var(--bc-soft)' }}>{bs?.cannonDmg} dmg</span>
                  </div>
                </button>
              </div>
              <p className="bc-tip">
                <span><strong>1–6</strong> deploy buddies · <strong>W</strong> Worker Chin · <strong>Space</strong> Dust Cannon · <strong>P</strong> pause</span>
                <span>{G.stage.tip}</span>
              </p>
            </div>
          </section>
        ) : (
          /* ===================== MENU / CAMPAIGN / SHOP / ALMANAC ===================== */
          P && g && bs && (
            <>
              <div className="bc-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === 'map'} className={`bc-tab${tab === 'map' ? ' bc-on' : ''}`} onClick={() => setTab('map')}>
                  Campaign Map ({clearedCount}/{STAGES.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'shop'} className={`bc-tab${tab === 'shop' ? ' bc-on' : ''}`} onClick={() => setTab('shop')}>
                  Upgrade Shop &amp; Evolutions
                </button>
                <button type="button" role="tab" aria-selected={tab === 'almanac'} className={`bc-tab${tab === 'almanac' ? ' bc-on' : ''}`} onClick={() => setTab('almanac')}>
                  Enemy Almanac
                </button>
              </div>

              {tab === 'map' && (
                <>
                  <div className="bc-hero">
                    <img src="/battle-chins/hero.webp" alt="Dora in a red headband and Enzo in front of the Block 92 Pavilion Fort" />
                    <div>
                      <h2>Block 92’s Cutest Army</h2>
                      <p>
                        Build your cash wallet with Worker Chin, send cheap meatshields in front of ranged attackers,
                        level your buddies to <strong>Lv.10</strong> for Evolved Forms, and fire the Dust Bath Cannon
                        to send rival bosses flying!
                      </p>
                      <div className="bc-hero-stats">
                        <span className="bc-pill">Stages: {clearedCount}/{STAGES.length}</span>
                        <span className="bc-pill">Treasures: {treasureTotal}/27</span>
                        <span className="bc-pill">Income ×{tb.incomeMult.toFixed(2)}</span>
                        <span className="bc-pill">Squad ATK ×{tb.atkMult.toFixed(2)}</span>
                        <span className="bc-pill">Fort &amp; Cannon ×{tb.fortMult.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {CHAPTERS.map((ch) => {
                    const chStages = STAGES.map((s, idx) => ({ s, idx })).filter(({ s }) => s.chapter === ch.n);
                    const nextIdx = STAGES.findIndex((s) => !P.cleared[s.id]);
                    return (
                      <div key={ch.n} className="bc-chapter">
                        <div className="bc-ch-head">
                          <h3>{ch.title}</h3>
                          <span>{ch.bonusDesc}</span>
                        </div>
                        <div className="bc-stages">
                          {chStages.map(({ s, idx }) => {
                            const open = stageUnlocked(P, idx);
                            const done = !!P.cleared[s.id];
                            const tr = P.treasures[s.id] || 0;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                data-stage={s.id}
                                className={`bc-stage-btn${idx === nextIdx && open ? ' bc-next' : ''}`}
                                disabled={!open}
                                onClick={() => launchStage(idx)}
                              >
                                <div className="bc-st-top">
                                  <span>{s.code} · {s.bossType ? 'BOSS' : 'STAGE'}</span>
                                  <span>{done ? (tr ? TREASURE_ICON[tr] : 'Cleared ✓') : open ? 'Play ▶' : 'Locked'}</span>
                                </div>
                                <div className="bc-st-name">{s.name}</div>
                                <div className="bc-st-sub">Base: {s.baseName} ({s.baseHp} HP) · +{s.pelletReward} Pellets</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {tab === 'shop' && (
                <>
                  <h3 style={{ margin: '0 0 10px', color: 'var(--bc-gold)', fontSize: 16 }}>
                    Squad Upgrades (Lv.{EVOLVE_LV} unlocks Evolved Forms!)
                  </h3>
                  <div className="bc-shop-grid">
                    {ALLIES.map((a) => {
                      const open = allyUnlocked(P, a.id);
                      const st = unitStats(P, a.id);
                      const max = st.lv >= UNIT_MAX_LV;
                      const cost = max ? 0 : UNIT_UPGRADE_COST(a.id, st.lv);
                      return (
                        <div key={a.id} className={`bc-ucard${st.evolved ? ' bc-evo' : ''}`}>
                          <div className="bc-portrait">
                            <img src={ALLY_PORTRAIT[a.id]} alt="" />
                          </div>
                          <div className="bc-uinfo">
                            <h4>
                              {st.name}
                              <span className="bc-badge">Lv.{st.lv}{st.evolved ? ' · EVOLVED ★' : ''}</span>
                            </h4>
                            <p>{open ? st.desc : `Recruit by clearing Stage ${STAGES[a.unlockStage - 1].code} (${STAGES[a.unlockStage - 1].name}).`}</p>
                            <div className="bc-ustats">
                              <span>HP {st.hp}</span>
                              <span>ATK {st.atk}</span>
                              <span>RNG {a.range}</span>
                              <span>¢{a.cost}</span>
                            </div>
                            <button
                              type="button"
                              className="bc-buy"
                              disabled={!open || max || P.pellets < cost}
                              onClick={() => { soundRef.current?.wake(); g.upgradeUnit(a.id); redraw(); }}
                            >
                              {!open ? 'Locked' : max ? 'MAX LEVEL' : `Upgrade to Lv.${st.lv + 1} · ${cost} Pellets`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <h3 style={{ margin: '0 0 10px', color: 'var(--bc-gold)', fontSize: 16 }}>
                    Block 92 Fort &amp; Base Facilities
                  </h3>
                  <div className="bc-shop-grid">
                    {BASE_UPGRADES.map((b) => {
                      const lv = P.baseLv[b.id];
                      const max = lv >= b.maxLv;
                      const cost = max ? 0 : BASE_UPGRADE_COST(b.id, lv);
                      return (
                        <div key={b.id} className="bc-ucard">
                          <div className="bc-uinfo">
                            <h4>{b.name} <span className="bc-badge">Lv.{lv}/{b.maxLv}</span></h4>
                            <p>{b.desc}</p>
                            <button
                              type="button"
                              className="bc-buy"
                              disabled={max || P.pellets < cost}
                              onClick={() => { soundRef.current?.wake(); g.upgradeBase(b.id); redraw(); }}
                            >
                              {max ? 'MAX LEVEL' : `Upgrade · ${cost} Pellets`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="bc-sm-btn"
                      onClick={() => {
                        if (!resetArm) { setResetArm(true); setTimeout(() => setResetArm(false), 3500); return; }
                        setResetArm(false);
                        g.resetSave();
                        redraw();
                      }}
                    >
                      {resetArm ? 'Click again to erase Battle Chins progress' : 'Reset Progress'}
                    </button>
                  </div>
                </>
              )}

              {tab === 'almanac' && (
                <div className="bc-shop-grid">
                  {Object.values(ENEMIES).map((e) => (
                    <div key={e.id} className="bc-ucard">
                      <div className="bc-uinfo">
                        <h4>
                          {e.name}
                          <span className="bc-badge" style={{ textTransform: 'uppercase' }}>{e.trait}</span>
                        </h4>
                        <p>{e.desc}</p>
                        <div className="bc-ustats">
                          <span>HP {e.hp}</span>
                          <span>ATK {e.atk}</span>
                          <span>RNG {e.range}</span>
                          <span>Bounty +¢{e.reward}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )
        )}
      </div>
    </main>
  );
}
