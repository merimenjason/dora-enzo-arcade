import { useState } from 'react';
import { ARENAS, BUILDS, type Loadout } from '@/lib/gasing-data';
import { computeLoadoutStats, isBlueprintUnlocked } from '@/lib/gasing-game';
import { MATERIALS } from '@/lib/gasing-career';
import { parts, recipe, quote, slots, owned } from '@/lib/gasing-workshop';
import { Check, LockKeyhole, Rotate3D, Hammer, Save, ChevronRight, Play } from 'lucide-react';
import type { View } from './room';

function stats(k: Loadout) {
  const v = computeLoadoutStats(k);
  return [
    ['Capacity', v.maxRpm, 2200, 1],
    ['Impact', v.knockback, 1.4, 1],
    ['Steer', v.steer, 1.3, 1],
    ['Stability', v.stability, 1.45, 1],
    ['Dash · s', v.dashCd, 1.5, -1],
    ['Whip · s', v.whipCd, 7, -1],
    ['Decay', v.rpmDecayMult, 1.3, -1],
    ['Rim grip', v.rimGrip, 1.4, 1],
  ] as const;
}
export default function Forge({ s, r }: View) {
  const [tab, setTab] = useState<keyof Loadout | 'sets'>('crown');
  const [arena, setArena] = useState(0);
  const [overwrite, confirm] = useState(-1);
  const { draft: k } = r,
    { save } = s;
  const { price, locked, equipped } = quote(save, k),
    set = recipe(k),
    before = stats(save.loadout);
  const material = locked[0]?.unlockArena;
  const slot = tab === 'sets' ? 'crown' : tab;
  const part = parts[slot].find((p) => p.id === k[slot])!;
  return (
    <div className="cg-forge">
      <div
        className="cg-forge-left"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) r.scene?.spinForgePreview(e.movementX * 0.014);
        }}
      >
        <div>
          <small>
            Enzo’s workshop · drag to rotate <Rotate3D size={16} />
          </small>
          <h2>The Gasing Forge</h2>
        </div>
        <div className="cg-kit">
          <small>{set ? 'Signature build' : equipped ? 'Equipped' : 'On the bench'}</small>
          <h3>{set?.name ?? part.name}</h3>
          <p>{r.say ? '“' + r.say + '”' : (set?.effect ?? part.desc)}</p>
          <div className="cg-saves">
            {r.kits.map((kit, i) => (
              <div key={i}>
                <button
                  disabled={!kit}
                  onClick={() => {
                    if (kit) r.inspect(kit);
                    confirm(-1);
                  }}
                  title={kit ? slots.map((t) => kit[t]).join(' · ') : 'Empty slot'}
                >
                  {i + 1} · {kit ? (recipe(kit)?.name ?? kit.crown) : 'Empty'}
                </button>
                <button
                  aria-label={'Save slot ' + (i + 1)}
                  title="Save preview"
                  onClick={() => {
                    if (kit && overwrite !== i) {
                      confirm(i);
                      return;
                    }
                    r.storeKit(i);
                    confirm(-1);
                  }}
                >
                  {overwrite === i ? 'Replace?' : <Save size={15} />}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="cg-drawer">
        <div className="cg-tabs">
          {([...slots, 'sets'] as const).map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === 'sets' ? 'Builds' : t}
            </button>
          ))}
        </div>
        <div className="cg-list">
          {tab === 'sets'
            ? BUILDS.map((b) => (
                <button key={b.id} aria-pressed={b === set} onClick={() => r.inspect(b.kit)}>
                  <b>{b.name}</b>
                  <span>{slots.map((t) => b.kit[t]).join(' · ')}</span>
                  <ChevronRight />
                </button>
              ))
            : parts[tab].map((p) => {
                const have = owned(save, tab, p.id);
                const lock = !have && !isBlueprintUnlocked(save, p.unlockArena);
                const color = 'primaryColor' in p ? p.primaryColor : 'tipColor' in p ? p.tipColor : p.glowColor;
                return (
                  <button
                    key={p.id}
                    aria-pressed={p.id === k[tab]}
                    onClick={() => r.inspect({ ...k, [tab]: p.id })}
                  >
                    <i style={{ backgroundColor: '#' + color.toString(16).padStart(6, '0') }} />
                    <b>{p.name}</b>
                    <span>
                      {save.loadout[tab] === p.id ? (
                        <Check size={16} />
                      ) : have ? (
                        'Owned'
                      ) : lock ? (
                        <>
                          <LockKeyhole size={12} /> {MATERIALS[p.unlockArena - 1]}
                        </>
                      ) : (
                        p.cost + ' shards'
                      )}
                    </span>
                  </button>
                );
              })}
        </div>
        <p className="cg-desc">
          {tab === 'sets' ? slots.map((t) => parts[t].find((p) => p.id === k[t])!.name).join('  /  ') : part.desc}
        </p>
        <div className="cg-stats">
          {stats(k).map(([label, val, max, good], i) => {
            const old = before[i][1],
              diff = (val - old) * good;
            return (
              <div key={label}>
                <span>{label}</span>
                <i>
                  <u style={{ width: (100 * val) / max + '%' }} />
                  <em style={{ left: (100 * old) / max + '%' }} />
                </i>
                <b style={{ color: diff > 0 ? '#07705e' : diff < 0 ? '#a1301c' : 'inherit' }}>
                  {diff !== 0 && <s>{+old.toFixed(2)} → </s>}
                  {+val.toFixed(2)}
                </b>
              </div>
            );
          })}
        </div>
        <div className="cg-materials">
          {MATERIALS.map((m, i) => (
            <span key={m} title={m + ' · ' + ARENAS[i].bossName} data-found={isBlueprintUnlocked(save, i + 1)}>
              {i + 1}
            </span>
          ))}{' '}
          <small>
            {material
              ? 'Beat ' + ARENAS[material - 1].bossName + ' for ' + MATERIALS[material - 1]
              : 'Master materials'}
          </small>
        </div>
        <button
          className="cg-action"
          onClick={r.equip}
          disabled={equipped || !!locked.length || price > save.shards}
        >
          <Hammer size={17} />
          {equipped
            ? 'Equipped'
            : locked.length
              ? 'Blueprint locked'
              : price > save.shards
                ? 'Need ' + (price - save.shards) + ' more shards'
                : price
                  ? 'Forge & equip · ' + price + ' shards'
                  : 'Equip preview'}
        </button>
        <div className="cg-row">
          <select aria-label="Practice opponent" value={arena} onChange={(e) => setArena(+e.target.value)}>
            {ARENAS.map((a, i) => (
              <option key={a.id} value={i}>
                {a.bossName}
              </option>
            ))}
          </select>
          <button className="cg-btn" onClick={() => r.practice(arena, 'forge')}>
            <Play size={15} /> Test in practice
          </button>
        </div>
      </div>
    </div>
  );
}
